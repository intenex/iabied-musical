#!/usr/bin/env python3
"""Render a 16:9 dialogue edit from local takes. See show/seedance/01/EDIT.md.

A cut may take its sound from another take: "audio_file" and "audio_in_frame" (same length as the
picture). Use it for cutaways, so a sentence keeps one voice while the picture shows the listener.

Frames in the edit count on the --fps timeline (default 24, the rate Seedance delivers, so no
frame is duplicated or dropped). Each take is scaled to cover --size (default 1280x720) and
centre-cropped, so takes of slightly different shapes (1256x720, 864x496) fill the frame.
"""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FPS = 24
SIZE = "1280x720"
RATE = 48000
EDGE_FADE = 0.01  # seconds of fade at each cut's audio edges, so hard cuts don't click


def probe(path):
    result = subprocess.run(
        ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)],
        check=True, capture_output=True, text=True,
    )
    return json.loads(result.stdout)["streams"]


def find(edit, name):
    path = edit.parent / name
    if not path.exists():  # paths like out/seedance/01/takes/... are relative to the repo
        path = ROOT / name
    return path.resolve(strict=True)


def render(edit, output, master_audio, fps=FPS, size=SIZE):
    FPS = fps
    width, height = (int(n) for n in size.lower().split("x"))
    if RATE % FPS:
        raise ValueError(f"{RATE} Hz audio needs a frame rate that divides it, not {FPS}")
    cuts = json.loads(edit.read_text())
    if not isinstance(cuts, list) or not cuts:
        raise ValueError("The edit needs at least one cut")
    inputs, filters, labels = [], [], []
    total = 0
    for index, cut in enumerate(cuts):
        path = find(edit, cut["file"])
        if path == output or master_audio == output:
            raise ValueError("Output must be separate from the source media")
        start, end = cut["in_frame"], cut["out_frame"]
        if type(start) is not int or type(end) is not int or not 0 <= start < end:
            raise ValueError(f"Invalid {FPS} fps cut range for {path.name}")
        streams = probe(path)
        video = next((s for s in streams if s["codec_type"] == "video"), None)
        if not video:
            raise ValueError(f"Missing video in {path.name}")
        if video.get("duration") and end > round(float(video["duration"]) * FPS):
            raise ValueError(f"Cut extends beyond {path.name}")
        v_in = len(inputs) // 2
        inputs.extend(["-i", str(path)])
        filters.append(
            f"[{v_in}:v:0]setpts=PTS-STARTPTS,fps={FPS},trim=start_frame={start}:end_frame={end},"
            f"setpts=PTS-STARTPTS,scale={width}:{height}:force_original_aspect_ratio=increase:"
            f"flags=lanczos,crop={width}:{height},setsar=1,format=yuv420p[v{index}]"
        )
        labels.append(f"[v{index}]")
        if master_audio is None:
            # a cutaway can carry another take's sound (audio_file, audio_in_frame), so a line keeps one voice
            a_path, a_start, a_in = path, start, v_in
            if cut.get("audio_file"):
                a_path, a_start = find(edit, cut["audio_file"]), cut["audio_in_frame"]
                a_in = len(inputs) // 2
                inputs.extend(["-i", str(a_path)])
                streams = probe(a_path)
            if not any(s["codec_type"] == "audio" for s in streams):
                raise ValueError(f"{a_path.name} needs dialogue audio or --master-audio")
            filters.append(
                f"[{a_in}:a:0]aresample={RATE},aformat=channel_layouts=stereo,"
                f"asetpts=PTS-STARTPTS,atrim=start_sample={a_start*(RATE//FPS)}:"
                f"end_sample={(a_start+end-start)*(RATE//FPS)},asetpts=PTS-STARTPTS,"
                f"apad,atrim=end_sample={(end-start)*(RATE//FPS)},"
                f"afade=t=in:d={EDGE_FADE},afade=t=out:st={(end-start)/FPS-EDGE_FADE:.4f}:d={EDGE_FADE}[a{index}]"
            )
            labels.append(f"[a{index}]")
        total += end - start
    filters.append("".join(labels) + f"concat=n={len(cuts)}:v=1:a={int(master_audio is None)}"
                   + ("[video][audio]" if master_audio is None else "[video]"))
    if master_audio is not None:
        inputs.extend(["-i", str(master_audio)])
        filters.append(f"[{len(inputs)//2 - 1}:a:0]aresample={RATE},atrim=end_sample={total*(RATE//FPS)},"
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
    parser.add_argument("--fps", type=int, default=FPS, help="timeline frame rate of the edit's frame numbers")
    parser.add_argument("--size", default=SIZE, help="output WIDTHxHEIGHT")
    args = parser.parse_args()
    render(args.edit.resolve(strict=True), args.output.resolve(),
           args.master_audio.resolve(strict=True) if args.master_audio else None, args.fps, args.size)
