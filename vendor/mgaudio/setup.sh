#!/usr/bin/env bash
# Creates the mgaudio venv, copies the CC0 samples from the pinned clone, warms numba's JIT cache.
set -euo pipefail
cd "$(dirname "$0")"
SRC=../../references/mg-styles-15/lib/audio/samples
[ -d "$SRC" ] || { echo "missing $SRC — clone mg-styles-15 @49052d80 into references/ first"; exit 1; }
python3 -m venv .venv
.venv/bin/pip install -q -r requirements.txt
rm -rf samples && cp -R "$SRC" samples
# The published repo ships 103 of the 598 samples its index lists: keep only entries whose file exists.
.venv/bin/python - <<'PY'
import json, os
def keep(o):
    if isinstance(o, dict):
        if 'file' in o:
            return o if os.path.exists(os.path.join('samples', o['file'])) else None
        return {k: v for k, v in ((k, keep(v)) for k, v in o.items()) if v not in (None, [], {})}
    if isinstance(o, list):
        return [v for v in (keep(x) for x in o) if v not in (None, [], {})]
    return o
idx = keep(json.load(open('samples/index.json')))
json.dump(idx, open('samples/index.json', 'w'))
print('samples: ' + ', '.join(sorted(idx)))
PY
.venv/bin/python - <<'PY'
import sys, time; sys.path.insert(0, '.')
from mgaudio import recipes
for name, kw in [('chiptune', {}), ('variety', {'flavor': 'bouncy'}), ('future_bass', {}),
                 ('lofi', {'flavor': 'boombap', 'keys': 'piano'})]:
    t = time.time(); recipes.recipe(name, duration=10, **kw).export('/tmp/mgaudio-warm.wav', analyze=False)
    print(f'warm {name}: {time.time() - t:.1f}s')
PY
echo "mgaudio ready"
