#!/usr/bin/env python3
"""paper-collage SFX kit: paper foley one-shots rendered with mgaudio (MIT; synthesised, no samples).
Run: vendor/mgaudio/.venv/bin/python packs/paper-collage/sfx/kit.py  → sfx/paper-collage-<key>.wav + sfx/index.json.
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

class tack:
    """First 0.14 s of a sound with a 15 ms fade: the 'tack' of a sticker without its thump tail."""
    def __init__(self, s, dur=0.14):
        d = np.asarray(s.data)[..., :int(dur * 48000)].copy()
        f = int(0.015 * 48000)
        d[..., -f:] *= np.linspace(1, 0, f)
        self.data, self.sync = d, s.sync


KIT = {
    'slap': ('paper piece slapped onto the page', sfx.sticker_slap),
    'scissors': ('scissor snip', sfx.scissors),
    'tape': ('tape pulled and torn', sfx.tape_rip),
    'rustle': ('paper rustle', lambda: sfx.paper(kind='rustle', dur=0.5)),
    'flip': ('page flip', lambda: sfx.paper(kind='flip', dur=0.6)),
    'crumple': ('paper crumple', lambda: sfx.paper(kind='crumple', dur=0.6)),
    # A short sticker contact, not the falling-sine 'mouth' pop (a raw sine on every label read as a chiptune).
    'pop': ('label tacked onto the page', lambda: tack(sfx.sticker_slap(seed=1))),
    'crackle': ('vinyl crackle', lambda: sfx.vinyl(dur=0.8)),
}
index = []
for key, (desc, make) in KIT.items():
    s = make()
    f = f'paper-collage-{key}.wav'
    write(os.path.join(HERE, f), level(s.data))
    index.append({'key': key, 'file': f, 'sync': round(float(s.sync), 4), 'gainOffsetDb': 0, 'description': f'{desc} (mgaudio)'})
# Extra takes (round-robined by assets.mjs) so a run of labels / pieces never repeats one sample.
VARIANTS = {}
for key, makes in {'pop': [lambda: tack(sfx.sticker_slap(seed=2)), lambda: tack(sfx.sticker_slap(seed=3))],
                   'slap': [lambda: sfx.sticker_slap(seed=5), lambda: sfx.sticker_slap(seed=6)],
                   'rustle': [lambda: sfx.paper(kind='rustle', dur=0.5, seed=2)]}.items():
    entry = next(i for i in index if i['key'] == key)
    entry['variants'] = []
    for n, make in enumerate(makes, 2):
        f = f'paper-collage-{key}-{n}.wav'
        write(os.path.join(HERE, f), level(make().data))
        entry['variants'].append(f)
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(f'{len(index)} sounds:', ', '.join(f"{i['key']} (sync {i['sync']}s)" for i in index))
