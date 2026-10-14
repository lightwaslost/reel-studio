#!/usr/bin/env python3
"""Generate a reel's music bed with mgaudio from projects/<slug>/music/cues.json (written by assets.mjs).

usage: vendor/mgaudio/.venv/bin/python pipeline/music-gen.py <slug>
Writes music/bed.wav (-14 LUFS; render.mjs applies gainDb, ducks under the voice and masters the mix),
music/bed.png (spectrogram) and music/bed.json (cache key + summary); prints one JSON line.
"""
import hashlib, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VENDOR = os.path.join(ROOT, 'vendor', 'mgaudio')
RESERVED = {'recipe', 'energy', 'default'}
TAIL = 0.6  # energy of the last segment to the end: the outro lifts a little


def plan(c):
    """cues.json -> {recipe, kwargs}. Pure; unit-tested in pipeline/test/music_gen_test.py."""
    g, D, segs = c['generate'], float(c['duration']), c['segments']
    emap, base = g.get('energy', {}), g.get('default', 0.4)
    level = lambda s: emap.get(s['layout'], base)
    # Step curve: hold each segment's level until just before the next segment starts.
    energy = []
    for k, s in enumerate(segs):
        lv = TAIL if (k == len(segs) - 1 and k > 0) else level(s)
        energy += [(s['start'], lv), (max(s['start'], s['end'] - 0.05), lv)]
    energy.append((D, TAIL))
    energy = sorted(set(energy))
    peak = next((s['start'] for s in segs if level(s) >= 0.7), None)
    drop = c.get('hero') if c.get('hero') is not None else peak
    kw = {k: v for k, v in g.items() if k not in RESERVED}
    kw.update(duration=D, hits=tuple(c.get('hits') or ()), energy=energy)
    if drop is not None:
        kw['drop'] = drop
    return {'recipe': g['recipe'], 'kwargs': kw}


def tree_hash(path):
    h = hashlib.sha256()
    for d, _, files in sorted(os.walk(path)):
        for f in sorted(files):
            if f.endswith('.py'):
                h.update(open(os.path.join(d, f), 'rb').read())
    return h.hexdigest()[:16]


def main(slug):
    proj = os.environ.get('REEL_PROJECTS_DIR') or os.path.join(ROOT, 'projects')
    mdir = os.path.join(proj, slug, 'music')
    cues = json.load(open(os.path.join(mdir, 'cues.json')))
    key = hashlib.sha256((json.dumps(cues, sort_keys=True) + tree_hash(os.path.join(VENDOR, 'mgaudio'))).encode()).hexdigest()[:16]
    out, meta_f = os.path.join(mdir, 'bed.wav'), os.path.join(mdir, 'bed.json')
    if os.path.exists(out) and os.path.exists(meta_f):
        meta = json.load(open(meta_f))
        if meta.get('key') == key:
            print(json.dumps({**meta, 'cached': True}))
            return
    sys.path.insert(0, VENDOR)
    from mgaudio import recipes
    p = plan(cues)
    m = recipes.recipe(p['recipe'], **p['kwargs'])
    m.export(out, lufs=-14, tp=-1, spectrogram=os.path.join(mdir, 'bed.png'))
    f = m.form
    meta = {'key': key, 'path': out, 'recipe': p['recipe'], 'bpm': round(f.bpm, 2), 'drop': round(f.drop, 3),
            'duration': cues['duration']}
    json.dump(meta, open(meta_f, 'w'), indent=1)
    print(json.dumps({**meta, 'cached': False}))


if __name__ == '__main__':
    main(sys.argv[1])
