# Run: vendor/mgaudio/.venv/bin/python -m unittest pipeline/test/music_gen_test.py
import importlib.util, os, unittest
spec = importlib.util.spec_from_file_location('mg', os.path.join(os.path.dirname(__file__), '..', 'music-gen.py'))
mg = importlib.util.module_from_spec(spec); spec.loader.exec_module(mg)

SEGS = [{'start': 0, 'end': 4, 'layout': 'face'}, {'start': 4, 'end': 20, 'layout': 'split'},
        {'start': 20, 'end': 26, 'layout': 'full'}, {'start': 26, 'end': 40, 'layout': 'split'}]
GEN = {'recipe': 'chiptune', 'energy': {'full': 0.8, 'split': 0.45}, 'default': 0.4}


class Plan(unittest.TestCase):
    def test_drop_is_hero_when_set(self):
        p = mg.plan({'duration': 40, 'hero': 12.5, 'hits': [1, 2], 'segments': SEGS, 'generate': GEN})
        self.assertEqual(p['kwargs']['drop'], 12.5)

    def test_drop_falls_back_to_first_peak_segment(self):
        p = mg.plan({'duration': 40, 'hero': None, 'hits': [], 'segments': SEGS, 'generate': GEN})
        self.assertEqual(p['kwargs']['drop'], 20)

    def test_energy_curve_follows_segments_and_lifts_the_tail(self):
        e = mg.plan({'duration': 40, 'hero': None, 'hits': [], 'segments': SEGS, 'generate': GEN})['kwargs']['energy']
        self.assertEqual(e[0], (0, 0.4))           # face → default
        self.assertIn((20, 0.8), e)                # full
        self.assertIn((26, 0.6), e)                # last segment lifted
        self.assertEqual(e[-1], (40, 0.6))         # tail
        self.assertNotIn((26, 0.45), e)

    def test_recipe_extras_pass_through(self):
        g = dict(GEN, recipe='lofi', flavor='boombap', keys='piano', vinyl=True)
        k = mg.plan({'duration': 30, 'hero': None, 'hits': [], 'segments': SEGS[:2], 'generate': g})['kwargs']
        self.assertEqual((k['flavor'], k['keys'], k['vinyl']), ('boombap', 'piano', True))
        self.assertNotIn('energy', g.keys() - {'energy'})
        self.assertNotIn('default', k)
        self.assertNotIn('recipe', k)


class Shape(unittest.TestCase):
    def test_cutoff_tracks_energy(self):
        self.assertEqual(mg.lpf_hz(0.4), 1400)
        self.assertEqual(mg.lpf_hz(0.8), 18000)
        self.assertLess(mg.lpf_hz(0.5), mg.lpf_hz(0.6))

    def test_steps_get_a_ramp_before_each_change(self):
        lpf, gain = mg.shape([(0, 0.4), (10, 0.8), (14, 0.4)])
        self.assertEqual(lpf, [(0, 1400), (9.75, 1400), (10, 18000), (13.75, 18000), (14, 1400)])
        self.assertEqual(gain[0], (0, -3.2))
        self.assertEqual(gain[2], (10, 0.0))


if __name__ == '__main__':
    unittest.main()
