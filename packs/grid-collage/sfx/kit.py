#!/usr/bin/env python3
"""grid-collage SFX kit: paper + hand foley one-shots rendered with mgaudio (MIT; synthesised, no samples).
Run: vendor/mgaudio/.venv/bin/python packs/grid-collage/sfx/kit.py  → sfx/grid-collage-<key>.wav + sfx/index.json.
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
    'slap': ('cut-out slapped onto the page', sfx.sticker_slap),
    'flip': ('card flip (page turn)', lambda: sfx.paper(kind='flip', dur=0.45)),
    'rustle': ('paper rustle', lambda: sfx.paper(kind='rustle', dur=0.5)),
    'pop': ('paper pop', lambda: sfx.pop(kind='mouth')),
    'punch': ('fist punch impact', lambda: sfx.impact(kind='punch', size=0.8)),
    'click': ('button press click', lambda: sfx.click(kind='mech')),
    'swish': ('hand swish in', lambda: sfx.swish(dur=0.22)),
    'sparkle': ('yellow sparks', lambda: sfx.sparkle(dur=0.6, density=20)),
    'tap': ('finger tap', lambda: sfx.tick(kind='wood')),
    'stamp': ('rubber stamp', lambda: sfx.stamp(kind='rubber')),
}
index = []
for key, (desc, make) in KIT.items():
    s = make()
    f = f'grid-collage-{key}.wav'
    write(os.path.join(HERE, f), level(s.data))
    index.append({'key': key, 'file': f, 'sync': round(float(s.sync), 4), 'gainOffsetDb': 0, 'description': f'{desc} (mgaudio)'})
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(f'{len(index)} sounds:', ', '.join(f"{i['key']} (sync {i['sync']}s)" for i in index))
