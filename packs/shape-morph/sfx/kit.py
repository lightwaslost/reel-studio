#!/usr/bin/env python3
"""shape-morph SFX kit, rendered with mgaudio (MIT). Sounds from the 08-morph style's palette
('morph stretch whoosh(kind="sci") pop blip'): a pitched morph sweep per beat (morph-1..4, cycle them so the
chain climbs), a sci whoosh whose pass-by peaks on the landing, landing pops, a stretch and a field whoosh.
Run: vendor/mgaudio/.venv/bin/python packs/shape-morph/sfx/kit.py → sfx/shape-morph-<key>.wav + sfx/index.json.
Levelled like pixel-quest's kit: −16 LUFS max short-term, peak ≤ −1 dBFS; `sync` = the landing / pass-by."""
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


def at_end(s, frac):
    """Put the sync point at `frac` of the sound (the moment the shape lands)."""
    s.sync = frac * s.data.shape[-1] / 48000
    return s


KIT = {
    'morph-1': ('tonal morph sweep, A3', lambda: at_end(sfx.morph(0.6, True, 'A3'), 0.85)),
    'morph-2': ('tonal morph sweep, C4', lambda: at_end(sfx.morph(0.6, True, 'C4'), 0.85)),
    'morph-3': ('tonal morph sweep, E4', lambda: at_end(sfx.morph(0.6, True, 'E4'), 0.85)),
    'morph-4': ('tonal morph sweep, G4', lambda: at_end(sfx.morph(0.6, True, 'G4'), 0.85)),
    'morph': ('sci whoosh, peak on the landing', lambda: sfx.whoosh(0.6, 'sci', 0, peak=0.85)),
    'land': ('soft landing pop', lambda: sfx.pop('soft')),
    'pop': ('bubble pop', lambda: sfx.pop('bubble')),
    'blip': ('sine blip', lambda: sfx.blip(note='E6')),
    'stretch': ('rubbery stretch', lambda: at_end(sfx.stretch(0.45), 0.8)),
    'whoosh': ('air whoosh (colour field)', lambda: sfx.whoosh(0.8, 'air', 0, peak=0.6)),
    'swish': ('short swish (layout change)', lambda: sfx.swish(0.28, 0)),
}
index = []
for key, (desc, make) in KIT.items():
    s = make()
    f = f'shape-morph-{key}.wav'
    write(os.path.join(HERE, f), level(s.data))
    index.append({'key': key, 'file': f, 'sync': round(float(s.sync), 4), 'gainOffsetDb': 0, 'description': f'{desc} (mgaudio)'})
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(f'{len(index)} sounds:', ', '.join(f"{i['key']} (sync {i['sync']}s)" for i in index))
