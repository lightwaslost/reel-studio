#!/usr/bin/env python3
"""cel-boil SFX kit: cartoon one-shots rendered with mgaudio (MIT).
Run: vendor/mgaudio/.venv/bin/python packs/cel-boil/sfx/kit.py  → sfx/cel-boil-<key>.wav + sfx/index.json.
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
    'pop': ('mouth pop', lambda: sfx.pop(kind='mouth')),
    'bubble': ('rising bubble pop', lambda: sfx.pop(kind='bubble')),
    'boing': ('cartoon boing', lambda: sfx.boing(pitch=1.1, dur=0.5)),
    'fwoosh': ('cloth fwoosh', lambda: sfx.whoosh(dur=0.45, kind='cloth', seed=3)),
    'swish': ('quick swish', lambda: sfx.swish(dur=0.25, seed=5)),
    'poof': ('paper flip poof', lambda: sfx.paper(kind='flip', dur=0.4, seed=7)),
    'strike': ('cork pop strike', lambda: sfx.pop(kind='cork')),
    'sparkle': ('sparkle twinkle', lambda: sfx.sparkle(dur=0.7, seed=9)),
    'scribble': ('pencil scribble', lambda: sfx.pen(kind='pencil', dur=0.5, seed=11)),
}
index = []
for key, (desc, make) in KIT.items():
    s = make()
    f = f'cel-boil-{key}.wav'
    write(os.path.join(HERE, f), level(s.data))
    index.append({'key': key, 'file': f, 'sync': round(float(s.sync), 4), 'gainOffsetDb': 0, 'description': f'{desc} (mgaudio)'})
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(f'{len(index)} sounds:', ', '.join(f"{i['key']} (sync {i['sync']}s)" for i in index))
