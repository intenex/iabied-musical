"""Whisper word timestamps (HF transformers) on the vocal stem, segmented by vocal activity."""
from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np

from common import normalize_token

SR = 16000


def frame_db(y: np.ndarray, sr: int, hop_s: float = 0.01, win_s: float = 0.03) -> np.ndarray:
    hop, win = int(sr * hop_s), int(sr * win_s)
    if len(y) < win:
        return np.full(1, -120.0)
    n = 1 + (len(y) - win) // hop
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    rms = np.sqrt((y[idx] ** 2).mean(axis=1) + 1e-12)
    return 20 * np.log10(rms + 1e-9)


def activity_segments(y: np.ndarray, sr: int = SR, is_stem: bool = True, max_len: float = 28.0,
                      min_gap: float = 0.8, pad: float = 0.25) -> list[tuple[float, float]]:
    """Split audio into <= max_len regions of vocal activity (stem) or plain
    windows cut at quiet points (full mix)."""
    db = frame_db(y, sr)
    hop = 0.01
    dur = len(y) / sr
    if is_stem:
        ref = np.percentile(db, 97)
        thr = max(ref - 32.0, -55.0)
        act = db > thr
        # dilate
        k = int(pad / hop)
        if k > 0:
            act = np.convolve(act.astype(float), np.ones(2 * k + 1), mode='same') > 0
        regions = []
        i, n = 0, len(act)
        while i < n:
            if act[i]:
                j = i
                while j < n and act[j]:
                    j += 1
                regions.append([i * hop, j * hop])
                i = j
            else:
                i += 1
        merged: list[list[float]] = []
        for r in regions:
            if merged and r[0] - merged[-1][1] < min_gap and r[1] - merged[-1][0] <= max_len:
                merged[-1][1] = r[1]
            else:
                merged.append(r)
        regions = [r for r in merged if r[1] - r[0] >= 0.25]
    else:
        regions = [[0.0, dur]]

    out: list[tuple[float, float]] = []
    for s, e in regions:
        while e - s > max_len:
            # cut at the quietest 100 ms in the last 40% of the window
            a, b = int((s + max_len * 0.6) / hop), int((s + max_len) / hop)
            seg = db[a:b]
            if len(seg) == 0:
                break
            sm = np.convolve(seg, np.ones(10) / 10, mode='same')
            cut = (a + int(np.argmin(sm))) * hop
            out.append((s, cut))
            s = cut
        out.append((s, min(e, dur)))
    return out


def transcribe_words(y16: np.ndarray, model_id: str, device: str, is_stem: bool, cache: Path | None = None,
                     batch_size: int = 1, prompt: str | None = None, log=print) -> list[dict]:
    """Returns [{text, norm:[...], t0, t1, seg}] over the whole track."""
    if cache and cache.exists():
        data = json.loads(cache.read_text())
        log(f'  asr: cached ({cache.name}, {len(data["words"])} words)')
        return data['words']

    import torch
    from transformers import AutoModelForSpeechSeq2Seq, AutoProcessor, pipeline

    from common import pick_device

    dev = pick_device(device)
    dtype = torch.float16 if dev.type in ('mps', 'cuda') else torch.float32
    t = time.time()
    model = AutoModelForSpeechSeq2Seq.from_pretrained(model_id, dtype=dtype, attn_implementation='eager',
                                                      low_cpu_mem_usage=True).to(dev)
    proc = AutoProcessor.from_pretrained(model_id)
    pipe = pipeline('automatic-speech-recognition', model=model, tokenizer=proc.tokenizer,
                    feature_extractor=proc.feature_extractor, dtype=dtype, device=dev)
    segs = activity_segments(y16, SR, is_stem=is_stem)
    log(f'  asr: {model_id} on {dev} ({dtype}), {len(segs)} segments, loaded in {time.time() - t:.1f}s')
    gen = {'language': 'en', 'task': 'transcribe'}
    if prompt:
        gen['prompt_ids'] = torch.tensor(proc.get_prompt_ids(prompt)).to(dev)
    t = time.time()

    def run(p, dev_):
        out = []
        for s0, e0 in segs:
            g = dict(gen)
            # cap decoding: sung lines run ~2-4 words/s; runaway hallucination loops are the main slowdown
            g['max_new_tokens'] = int(min(440, 16 + 7 * (e0 - s0)))
            x = {'raw': y16[int(s0 * SR):int(e0 * SR)].astype(np.float32), 'sampling_rate': SR}
            out.append(p(x, batch_size=batch_size, return_timestamps='word', generate_kwargs=g))
        return out

    try:
        results = run(pipe, dev)
    except Exception as e:
        if dev.type == 'cpu':
            raise
        log(f'  asr on {dev} failed ({type(e).__name__}: {str(e)[:160]}); retrying on CPU fp32')
        model = model.to('cpu', dtype=torch.float32)
        if 'prompt_ids' in gen:
            gen['prompt_ids'] = gen['prompt_ids'].cpu()
        pipe = pipeline('automatic-speech-recognition', model=model, tokenizer=proc.tokenizer,
                        feature_extractor=proc.feature_extractor, dtype=torch.float32, device='cpu')
        results = run(pipe, torch.device('cpu'))
    words: list[dict] = []
    for si, ((s, e), res) in enumerate(zip(segs, results)):
        for ch in res.get('chunks', []):
            a, b = ch.get('timestamp', (None, None))
            if a is None:
                continue
            if b is None or b <= a:
                b = a + 0.3
            text = ch['text'].strip()
            if not text:
                continue
            words.append({'text': text, 'norm': normalize_token(text), 't0': round(s + float(a), 3),
                          't1': round(min(e, s + float(b)), 3), 'seg': si})
    log(f'  asr: {len(words)} words in {time.time() - t:.1f}s')
    if cache:
        cache.write_text(json.dumps({'model': model_id, 'segments': segs, 'words': words}, indent=0))
    return words
