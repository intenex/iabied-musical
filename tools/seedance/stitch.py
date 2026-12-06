#!/usr/bin/env python3
"""Render a 16:9 dialogue edit from local takes. See show/seedance/01/EDIT.md."""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

FPS = 30
RATE = 48000
EDGE_FADE = 0.01  # seconds of fade at each cut's audio edges, so hard cuts don't click


def probe(path):
    result = subprocess.run(
        ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)],
        check=True, capture_output=True, text=True,
    )
    return json.loads(result.stdout)["streams"]


def render(edit, output, master_audio):
    cuts = json.loads(edit.read_text())
    if not isinstance(cuts, list) or not cuts:
        raise ValueError("The edit needs at least one cut")
    inputs, filters, labels = [], [], []
    total = 0
    for index, cut in enumerate(cuts):
        path = (edit.parent / cut["file"]).resolve(strict=True)
        if path == output or master_audio == output:
            raise ValueError("Output must be separate from the source media")
        start, end = cut["in_frame"], cut["out_frame"]
        if type(start) is not int or type(end) is not int or not 0 <= start < end:
            raise ValueError(f"Invalid 30 fps cut range for {path.name}")
        streams = probe(path)
        video = next((s for s in streams if s["codec_type"] == "video"), None)
        if not video:
            raise ValueError(f"Missing video in {path.name}")
        if video.get("duration") and end > round(float(video["duration"]) * FPS):
            raise ValueError(f"Cut extends beyond {path.name}")
        inputs.extend(["-i", str(path)])
        filters.append(
            f"[{index}:v:0]setpts=PTS-STARTPTS,fps={FPS},trim=start_frame={start}:end_frame={end},"
            f"setpts=PTS-STARTPTS,scale=854:480:force_original_aspect_ratio=decrease:"
            f"force_divisible_by=2,pad=854:480:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v{index}]"
        )
        labels.append(f"[v{index}]")
        if master_audio is None:
            if not any(s["codec_type"] == "audio" for s in streams):
                raise ValueError(f"{path.name} needs dialogue audio or --master-audio")
            filters.append(
                f"[{index}:a:0]aresample={RATE},aformat=channel_layouts=stereo,"
                f"asetpts=PTS-STARTPTS,atrim=start_sample={start*(RATE//FPS)}:"
                f"end_sample={end*(RATE//FPS)},asetpts=PTS-STARTPTS,"
                f"apad,atrim=end_sample={(end-start)*(RATE//FPS)},"
                f"afade=t=in:d={EDGE_FADE},afade=t=out:st={(end-start)/FPS-EDGE_FADE:.4f}:d={EDGE_FADE}[a{index}]"
            )
            labels.append(f"[a{index}]")
        total += end - start
    filters.append("".join(labels) + f"concat=n={len(cuts)}:v=1:a={int(master_audio is None)}"
                   + ("[video][audio]" if master_audio is None else "[video]"))
    if master_audio is not None:
        inputs.extend(["-i", str(master_audio)])
        filters.append(f"[{len(cuts)}:a:0]aresample={RATE},atrim=end_sample={total*(RATE//FPS)},"
                       "asetpts=PTS-STARTPTS[audio]")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as directory:
        tmp = Path(directory) / "render.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", *inputs, "-filter_complex",
                        ";".join(filters), "-map", "[video]", "-map", "[audio]", "-c:v", "libx264",
                        "-crf", "17", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
                        str(tmp)], check=True)
        streams = probe(tmp)
        video = next(s for s in streams if s["codec_type"] == "video")
        audio = next(s for s in streams if s["codec_type"] == "audio")
        if int(video["nb_frames"]) != total or abs(float(audio["duration"])-total/FPS) > 0.025:
            raise ValueError("Rendered length differs from the edit. Check source cut ranges and audio length.")
        tmp.replace(output)
    print(f"{output} ({total} frames, {total/FPS:.3f} seconds)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("edit", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--master-audio", type=Path)
    args = parser.parse_args()
    render(args.edit.resolve(strict=True), args.output.resolve(),
           args.master_audio.resolve(strict=True) if args.master_audio else None)
