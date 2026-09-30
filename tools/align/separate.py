"""Vocal separation with Demucs (htdemucs, two stems: vocals / no_vocals), cached."""
from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np
import soundfile as sf

from common import file_hash, load_audio, pick_device


def separate(audio: Path, stems_root: Path, model_name: str = 'htdemucs', device: str = 'auto',
             shifts: int = 1, log=print) -> dict[str, Path]:
    """Returns {'vocals': path, 'no_vocals': path}. Cached by audio hash + model."""
    key = file_hash(audio, model_name)
    out = stems_root / key
    paths = {'vocals': out / 'vocals.wav', 'no_vocals': out / 'no_vocals.wav'}
    if all(p.exists() for p in paths.values()):
        log(f'  stems: cached ({out})')
        return paths

    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    t = time.time()
    model = get_model(model_name)
    model.eval()
    sr = model.samplerate
    wav = torch.from_numpy(load_audio(audio, sr, mono=False))
    ref = wav.mean(0)
    mean, std = ref.mean(), ref.std() + 1e-8
    x = ((wav - mean) / std)[None]

    dev = pick_device(device)
    sources = None
    for d in ([dev, torch.device('cpu')] if dev.type != 'cpu' else [dev]):
        try:
            with torch.no_grad():
                sources = apply_model(model, x, device=d, shifts=shifts, split=True, overlap=0.25, progress=False)[0]
            used = d
            break
        except Exception as e:  # MPS op gaps etc.
            log(f'  demucs on {d} failed ({type(e).__name__}: {str(e)[:120]}); retrying on CPU')
    if sources is None:
        raise RuntimeError('demucs failed')
    sources = sources * std + mean
    names = list(model.sources)
    vi = names.index('vocals')
    vocals = sources[vi]
    rest = sources.sum(0) - vocals
    out.mkdir(parents=True, exist_ok=True)
    sf.write(str(paths['vocals']), vocals.T.cpu().numpy().astype(np.float32), sr, subtype='FLOAT')
    sf.write(str(paths['no_vocals']), rest.T.cpu().numpy().astype(np.float32), sr, subtype='FLOAT')
    (out / 'meta.json').write_text(json.dumps({'audio': str(audio), 'model': model_name, 'device': str(used),
                                               'seconds': round(time.time() - t, 1)}))
    log(f'  stems: {model_name} on {used} in {time.time() - t:.1f}s -> {out}')
    return paths
