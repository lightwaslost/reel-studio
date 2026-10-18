#!/usr/bin/env python3
"""collage-camera SFX kit (grid-collage's paper + hand foley, plus camera whooshes): paper + hand foley one-shots rendered with mgaudio (MIT; synthesised, no samples).
Run: vendor/mgaudio/.venv/bin/python packs/collage-camera/sfx/kit.py  → sfx/collage-camera-<key>.wav + sfx/index.json.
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

def take(sound, dur=None):
    """Optionally cut a sound to `dur` s with a 15 ms fade (a short 'tack' from a full sticker slap)."""
    d = np.asarray(sound.data)
    if dur:
        n = int(dur * 48000)
        d = d[..., :n].copy()
        f = int(0.015 * 48000)
        d[..., -f:] *= np.linspace(1, 0, f)
    return d


# key: (description, [take, take, …]) — several takes per material, round-robined by assets.mjs ("variants"),
# so a run of labels never fires the identical sample twice. Paper materials only: no raw sines (a falling-sine
# "mouth pop" on every label read as a chiptune).
KIT = {
    'pop': ('label tacked onto the page (short sticker contact)', [lambda s=s: take(sfx.sticker_slap(seed=s), 0.14) for s in (1, 2, 3)]),
    'slap': ('cut-out slapped onto the page', [lambda s=s: take(sfx.sticker_slap(seed=s)) for s in (4, 5, 6)]),
    'flip': ('card flip (page turn)', [lambda s=s: take(sfx.paper(kind='flip', dur=0.45, seed=s)) for s in (1, 2, 3)]),
    'rustle': ('paper rustle', [lambda s=s: take(sfx.paper(kind='rustle', dur=0.4, seed=s)) for s in (1, 2, 3)]),
    'slide': ('sheet sliding over paper', [lambda s=s: take(sfx.paper(kind='slide', dur=0.35, seed=s)) for s in (1, 2)]),
    'tape': ('tape strip pulled and pressed', [lambda s=s: take(sfx.tape_rip(dur=0.35, seed=s)) for s in (1, 2)]),
    'snip': ('scissor snip', [lambda s=s: take(sfx.scissors(seed=s)) for s in (1, 2)]),
    'peel': ('sticker peeled off', [lambda s=s: take(sfx.sticker_peel(seed=s)) for s in (1, 2)]),
    'punch': ('fist punch impact', [lambda: take(sfx.impact(kind='punch', size=0.8))]),
    'click': ('button press click', [lambda: take(sfx.click(kind='mech'))]),
    'swish': ('hand swish in', [lambda s=s: take(sfx.swish(dur=0.22, seed=s)) for s in (1, 2)]),
    'sparkle': ('yellow sparks', [lambda: take(sfx.sparkle(dur=0.6, density=20))]),
    'tap': ('finger tap', [lambda: take(sfx.tick(kind='wood'))]),
    'stamp': ('rubber stamp', [lambda: take(sfx.stamp(kind='rubber'))]),
    # camera moves over the table: air, not paper. The sync point (the pass-by peak) lands mid-move.
    'whoosh': ('camera pan across the table', [lambda s=s, d=d: take(sfx.whoosh(dur=0.6, kind='air', direction=d, peak=0.5, seed=s)) for s, d in ((1, 1), (2, -1), (3, 1))]),
    'whip': ('camera whip pan', [lambda s=s, d=d: take(sfx.whoosh(dur=0.36, kind='swoosh', direction=d, peak=0.45, doppler=0.5, seed=s)) for s, d in ((4, 1), (5, -1))]),
    'dive': ('camera pull-back / dive (deep)', [lambda s=s: take(sfx.whoosh(dur=1.0, kind='heavy', direction=0, peak=0.55, doppler=0.45, seed=s)) for s in (6, 7)]),
}
SYNC = {'pop': 0.0, 'slap': 0.0, 'stamp': 0.0}
index = []
for f in os.listdir(HERE):
    if (f.startswith('collage-camera-') or f.startswith('grid-collage-')) and f.endswith('.wav'):
        os.remove(os.path.join(HERE, f))
for key, (desc, takes) in KIT.items():
    files = []
    for i, make in enumerate(takes):
        f = f'collage-camera-{key}.wav' if i == 0 else f'collage-camera-{key}-{i + 1}.wav'
        write(os.path.join(HERE, f), level(make()))
        files.append(f)
    probe = {'punch': sfx.impact(kind='punch', size=0.8), 'swish': sfx.swish(dur=0.22, seed=1), 'flip': sfx.paper(kind='flip', dur=0.45, seed=1), 'whoosh': sfx.whoosh(dur=0.6, kind='air', direction=1, peak=0.5, seed=1), 'whip': sfx.whoosh(dur=0.36, kind='swoosh', direction=1, peak=0.45, doppler=0.5, seed=4), 'dive': sfx.whoosh(dur=1.0, kind='heavy', direction=0, peak=0.55, doppler=0.45, seed=6)}.get(key)
    entry = {'key': key, 'file': files[0], 'sync': round(float(probe.sync), 4) if probe is not None else SYNC.get(key, 0.0), 'gainOffsetDb': 0, 'description': f'{desc} (mgaudio)'}
    if len(files) > 1:
        entry['variants'] = files[1:]
    index.append(entry)
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(f'{len(index)} materials, {sum(1 + len(i.get("variants", [])) for i in index)} takes:', ', '.join(f"{i['key']}×{1 + len(i.get('variants', []))}" for i in index))
