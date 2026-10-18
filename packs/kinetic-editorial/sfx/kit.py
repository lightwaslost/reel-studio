#!/usr/bin/env python3
"""kinetic-editorial SFX kit: camera air, whip-pans, risers into reveals, cinematic slams, glitches, tape rips and
phone power sounds, rendered with mgaudio (MIT; synthesised, no samples).
Run: vendor/mgaudio/.venv/bin/python packs/kinetic-editorial/sfx/kit.py  → sfx/kinetic-editorial-<key>.wav + index.json.
Each one-shot is levelled to −16 LUFS max short-term (peak ≤ −1 dBFS) and carries its sync point (the hit, the
pass-by peak, or the riser's end), which assets.mjs lands on the visual time."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', '..', 'vendor', 'mgaudio'))
from mgaudio import sfx, write
import numpy as np, pyloudnorm as pyln

TARGET = -16.0
P = 'kinetic-editorial'


def st_max(y, sr=48000):
    m, n, best = pyln.Meter(sr, block_size=0.4), int(0.4 * sr), -99.0
    y = np.pad(y, ((0, max(0, n + 1 - len(y))), (0, 0)))
    for i in range(0, len(y) - n + 1, int(0.05 * sr)):
        v = m.integrated_loudness(y[i:i + n])
        if np.isfinite(v): best = max(best, v)
    return best


def level(data, target=TARGET):
    y = np.atleast_2d(data).T if np.ndim(data) == 1 else np.asarray(data).T
    g = 10 ** ((target - st_max(y)) / 20)
    g = min(g, 10 ** (-1 / 20) / max(1e-9, np.abs(y).max()))
    return (y * g).T


# key: (description, [makers]) — each maker returns an mgaudio Sound (.data, .sync)
KIT = {
    'whoosh': ('camera drift / push between shots (air)', [lambda s=s, d=d: sfx.whoosh(dur=0.6, kind='air', direction=d, peak=0.5, seed=s) for s, d in ((1, 1), (2, -1), (3, 1))]),
    'whip': ('whip-pan: footage or a card flies in', [lambda s=s, d=d: sfx.whoosh(dur=0.34, kind='swoosh', direction=d, peak=0.5, doppler=0.55, seed=s) for s, d in ((4, 1), (5, -1), (6, 1))]),
    'swish': ('small object swishes in', [lambda s=s: sfx.swish(dur=0.24, seed=s) for s in (7, 8)]),
    'riser': ('tension riser into a reveal (sync = its end)', [lambda: sfx.riser(dur=1.4, kind='hybrid', note='A3', intensity=1.0, end='cut', seed=3)]),
    'riser-long': ('long riser into the hero slam (sync = its end)', [lambda: sfx.riser(dur=2.2, kind='hybrid', note='E3', intensity=1.1, end='cut', seed=4)]),
    'slam': ('word slam: cinematic hit', [lambda: sfx.impact(kind='cinematic', size=1.0, seed=1), lambda: sfx.impact(kind='punch', size=1.0, seed=2)]),
    'boom': ('hero hit with sub tail', [lambda: sfx.impact(kind='trailer', size=1.0, seed=5)]),
    'hit': ('soft impact (a card lands)', [lambda s=s: sfx.impact(kind='punch', size=0.6, vel=0.8, seed=s) for s in (6, 7)]),
    'glitch': ('digital glitch burst', [lambda s=s: sfx.glitch(dur=0.35, kind='digital', seed=s) for s in (1, 2)]),
    'crack': ('glass crack (glitch-crunch)', [lambda: sfx.glitch(dur=0.25, kind='crunch', seed=9)]),
    'tape': ('caution tape whipped across', [lambda s=s: sfx.tape_rip(dur=0.4, seed=s) for s in (1, 2)]),
    'tick': ('a word lands (soft UI tick)', [lambda: sfx.click(kind='soft'), lambda: sfx.tick(kind='clock')]),
    'type': ('keyboard keys (typing a comment)', [lambda: sfx.typing(n_keys=6, rate=11.0, kind='typewriter', seed=3)]),
    'click': ('button click', [lambda: sfx.click(kind='mech')]),
    'ding': ('positive ding (update OK)', [lambda: sfx.ui(kind='confirm')]),
    'powerdown': ('phone powers off', [lambda: sfx.power_down(dur=0.45)]),
    'powerup': ('phone powers on (CRT on)', [lambda: sfx.crt_on(seed=2)]),
    'pop': ('chip / bubble pops in', [lambda: sfx.pop(kind='mouth', pitch=1.2), lambda: sfx.pop(kind='mouth', pitch=0.9)]),
    'blur': ('word dissolves (reverse air)', [lambda: sfx.whoosh(dur=0.8, kind='soft', direction=0, peak=0.8, seed=11)]),
}
LEVELS = {'tick': -19.0, 'pop': -18.0, 'type': -18.0}
for f in os.listdir(HERE):
    if f.startswith(P + '-') and f.endswith('.wav'):
        os.remove(os.path.join(HERE, f))
index = []
for key, (desc, makers) in KIT.items():
    files, sync = [], 0.0
    for i, make in enumerate(makers):
        snd = make()
        if i == 0:
            sync = float(getattr(snd, 'sync', 0.0) or 0.0)
        f = f'{P}-{key}.wav' if i == 0 else f'{P}-{key}-{i + 1}.wav'
        write(os.path.join(HERE, f), level(np.asarray(snd.data), LEVELS.get(key, TARGET)))
        files.append(f)
    e = {'key': key, 'file': files[0], 'sync': round(sync, 4), 'gainOffsetDb': 0, 'description': f'{desc} (mgaudio)'}
    if len(files) > 1:
        e['variants'] = files[1:]
    index.append(e)
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(len(index), 'sounds →', HERE)
