#!/usr/bin/env python3
"""cyber-hud SFX kit: HUD one-shots rendered with mgaudio (MIT; synthesised, no samples).
Run: vendor/mgaudio/.venv/bin/python packs/cyber-hud/sfx/kit.py  → sfx/cyber-hud-<key>.wav + sfx/index.json.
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
    'hud_beep': ('interface beep', lambda: sfx.hud_beep()),
    'hud_scan': ('scanning sweep', lambda: sfx.hud_scan(dur=0.8)),
    'lock_on': ('target lock: accelerating beeps -> confirm tone (sync on the lock)', lambda: sfx.lock_on(dur=0.7)),
    'hud_data': ('computing blips', lambda: sfx.hud_data(dur=0.5)),
    'hud_open': ('panel open: rising glassy tone', lambda: sfx.hud_open(dur=0.6)),
    'hud_alert': ('alarm', lambda: sfx.hud_alert(cycles=2)),
    'hud_ping': ('sonar ping', lambda: sfx.hud_ping()),
    'data_chirp': ('computer chirps', lambda: sfx.data_chirp(n_chirps=4)),
}
index = []
for key, (desc, make) in KIT.items():
    s = make()
    f = f'cyber-hud-{key}.wav'
    write(os.path.join(HERE, f), level(s.data))
    sync = float(s.sync)
    index.append({'key': key, 'file': f, 'sync': round(sync, 4), 'gainOffsetDb': 0, 'description': f'{desc} (mgaudio)'})
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(f'{len(index)} sounds:', ', '.join(f"{i['key']} (sync {i['sync']}s)" for i in index))
