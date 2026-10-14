#!/usr/bin/env python3
"""pixel-quest SFX kit: 8-bit one-shots rendered with mgaudio (MIT; chip voices, no samples).
Run: vendor/mgaudio/.venv/bin/python packs/pixel-quest/sfx/kit.py  → sfx/pixel-quest-<key>.wav + sfx/index.json.
Each sound is loudness-normalised by mgaudio (≈ −18 dB short-term) and carries its sync point (the hit)."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', '..', 'vendor', 'mgaudio'))
from mgaudio import sfx, write

KIT = {
    'blip': ('menu blip', lambda: sfx.blip(note='C6', kind='square')),
    'coin': ('8-bit coin', sfx.coin),
    'jump': ('8-bit jump', sfx.jump),
    'powerup': ('8-bit power-up arpeggio', sfx.powerup),
    'levelup': ('8-bit 1-up fanfare', sfx.oneup),
    'chest': ('8-bit burst (chest opens)', sfx.explosion_8bit),
    'select': ('menu select', lambda: sfx.ui(kind='confirm')),
}
GAIN = {}  # key → gainOffsetDb, calibrated against the HyperFrames library (pack REFERENCE.md)
index = []
for key, (desc, make) in KIT.items():
    s = make()
    f = f'pixel-quest-{key}.wav'
    write(os.path.join(HERE, f), s.data)
    index.append({'key': key, 'file': f, 'sync': round(float(s.sync), 4), 'gainOffsetDb': GAIN.get(key, 0), 'description': f'{desc} (mgaudio)'})
json.dump(index, open(os.path.join(HERE, 'index.json'), 'w'), indent=1)
print(f'{len(index)} sounds:', ', '.join(f"{i['key']} (sync {i['sync']}s)" for i in index))
