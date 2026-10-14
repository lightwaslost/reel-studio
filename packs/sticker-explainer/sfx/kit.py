#!/usr/bin/env python3
"""sticker-explainer SFX kit: paper/sticker/UI one-shots rendered with mgaudio (MIT).
Run: vendor/mgaudio/.venv/bin/python packs/pixel-quest/sfx/kit.py  → sfx/sticker-explainer-<key>.wav + sfx/index.json.
Each sound is levelled to −16 LUFS max short-term (peak ≤ −1 dBFS) so pack gains of −7…−12 dB sit like the
HyperFrames library cues, and carries its sync point (the hit)."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', '..', 'vendor', 'mgaudio'))
from mgaudio import sfx, write
import numpy as np, pyloudnorm as pyln

TARGET = -16.0  # max short-term (400 ms) LUFS per one-shot: between the library's pop (−21) and whoosh (−15)


def st_max(y, sr=48000):
    m, n, best = pyln.Meter(sr, block_size=0.4), int(0.4 * sr), -99.0
    y = np.pad(y, ((0, max(0, n + 1 - len(y))), (0, 0)))
    for i in range(0, len(y) - n + 1, int(0.05 * sr)):
        v = m.integrated_loudness(y[i:i + n])
        if np.isfinite(v): best = max(best, v)
    return best


def level(data):
    y = np.atleast_2d(data).T if np.ndim(data) == 1 else np.asarray(data).T   # (n, ch)
    g = 10 ** ((TARGET - st_max(y)) / 20)
    g = min(g, 10 ** (-1 / 20) / max(1e-9, np.abs(y).max()))                    # peak ≤ −1 dBFS
    return (y * g).T

KIT = {
    'slap': ('sticker slapped on', sfx.sticker_slap),
    'peel': ('sticker peel', sfx.sticker_peel),
    'pop': ('soft pop', lambda: sfx.pop(kind='mouth')),
    'click': ('UI click', lambda: sfx.click(kind='soft')),
    'tick': ('count-up tick', lambda: sfx.tick(kind='clock')),
    'swish': ('camera swish', sfx.swish),
    'paper': ('paper rustle', lambda: sfx.paper(kind='rustle', dur=0.4)),
}
index = []
for key, (desc, make) in KIT.items():
    s = make()
    f = f'sticker-explainer-{key}.wav'
    write(os.path.join(HERE, f), level(s.data))
    sync = float(s.sync)
    index.append({'key': key, 'file': f, 'sync': round(sync, 4), 'gainOffsetDb': 0, 'description': f'{desc} (mgaudio)'})
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(f'{len(index)} sounds:', ', '.join(f"{i['key']} (sync {i['sync']}s)" for i in index))
