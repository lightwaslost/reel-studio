#!/usr/bin/env python3
"""Reel audio mix: voice + SFX bus (panned, one shared room) + music bed (ducked under voice and SFX hits).

Runs in vendor/mgaudio/.venv (numpy, scipy, soundfile). Called by pipeline/render.mjs with a JSON spec:

  {"sr": 48000, "duration": D, "mode": "room" | "legacy", "out": "mix.wav", "stems": "dir" | null,
   "voice": {"path": ..., "gain_db": 0},
   "sfx": [{"path", "at", "gain_db", "duration", "send", "pan"}],
   "music": {"path", "gain_db", "fade_in", "fade_out", "duck": true, "duck_sfx_db": 5} | null,
   "room": {"t60": 1.1, "predelay": 0.012, "lowpass": 5500}}

Why one room: sounds that each sit dry on top of the picture read as stickers on the soundtrack; one shared
space (a single impulse response, a per-sound send) is what makes many separate effects sound like one film.
"legacy" reproduces the previous mix (dry, centred, music ducked under voice only) for A/B measurements.
Writes the summed float mix (pre-loudness) and, with "stems", voice.wav / sfx.wav / music.wav.
"""
import json
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000


def load(path, sr=SR):
    """Any file → float32 stereo (n, 2) at sr, via ffmpeg (wav, mp4, m4a all go the same way)."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-f", "f32le", "-ac", "2", "-ar", str(sr), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def db(x):
    return 10 ** (x / 20)


def room_ir(t60=1.1, predelay=0.012, lowpass=5500.0, sr=SR, seed=7):
    """Synthetic small-hall impulse response, stereo, unit energy per channel.

    Exponentially decaying noise (independent per side → decorrelated stereo), highs decaying ~1.8x faster than
    lows (air absorption), low-passed, after a short pre-delay and three discrete early reflections.
    """
    rng = np.random.default_rng(seed)
    n = int(sr * t60 * 1.4)
    t = np.arange(n) / sr
    lo_b, lo_a = signal.butter(2, 2500 / (sr / 2), "low")
    hi_b, hi_a = signal.butter(2, 2500 / (sr / 2), "high")
    lp_b, lp_a = signal.butter(2, lowpass / (sr / 2), "low")
    pre = int(predelay * sr)
    ir = np.zeros((n + pre, 2), np.float32)
    for ch in range(2):
        noise = rng.standard_normal(n)
        lows = signal.lfilter(lo_b, lo_a, noise) * np.exp(-6.91 * t / t60)
        highs = signal.lfilter(hi_b, hi_a, noise) * np.exp(-6.91 * t / (t60 / 1.8))
        tail = signal.lfilter(lp_b, lp_a, lows + highs)
        tail *= np.minimum(1.0, t / 0.008)  # soft onset so the tail doesn't click
        ir[pre:, ch] = tail
        # Early reflections: different spacing per side widens the image.
        for ms, g in ((7, 0.5), (13, 0.35), (21, 0.25)) if ch == 0 else ((9, 0.45), (16, 0.32), (24, 0.22)):
            ir[pre + int(ms * sr / 1000), ch] += g * np.abs(tail).max() * 4
    ir /= np.sqrt((ir ** 2).sum(axis=0, keepdims=True))
    return ir


def clean_voice(v, sr=SR):
    """Gentle phone-mic clean-up: rumble high-pass, less 250 Hz box (the measured mud was the voice: 80–90 % of
    its energy at 100–300 Hz), a little 4 kHz presence, light 2.5:1 levelling. Subtle on purpose."""
    from pedalboard import Compressor, HighpassFilter, PeakFilter, Pedalboard

    board = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=80),
        PeakFilter(cutoff_frequency_hz=250, gain_db=-3.0, q=0.9),
        PeakFilter(cutoff_frequency_hz=4200, gain_db=2.0, q=0.8),
        Compressor(threshold_db=-22, ratio=2.5, attack_ms=6, release_ms=90),
    ])
    return board(v.T.astype(np.float32), sr).T.copy()


def pan_gains(p):
    """Constant-power pan, p in [-1, 1]; centre = unity on both sides."""
    th = (np.clip(p, -1, 1) + 1) * np.pi / 4
    return np.cos(th) * np.sqrt(2), np.sin(th) * np.sqrt(2)


def envelope(x, attack, release, sr=SR):
    """Peak envelope follower (mono), attack/release in seconds."""
    a = np.exp(-1 / (attack * sr))
    r = np.exp(-1 / (release * sr))
    x = np.abs(x)
    y = np.empty_like(x)
    e = 0.0
    for i, v in enumerate(x):  # numba-free but fine: called on a 1 kHz-decimated signal
        e = (a * e + (1 - a) * v) if v > e else (r * e + (1 - r) * v)
        y[i] = e
    return y


def duck_gain(key, n, threshold, ratio, attack, release, max_db, sr=SR):
    """Gain curve (n,) that ducks by up to max_db when key exceeds threshold (dBFS), compressor-style."""
    dec = 48  # follow the envelope at 1 kHz, then interpolate back
    k = np.abs(key).max(axis=1)[: n]
    k = np.pad(k, (0, max(0, n - len(k))))
    kd = k[: len(k) // dec * dec].reshape(-1, dec).max(axis=1)
    env = envelope(kd, attack, release, sr / dec)
    lvl = 20 * np.log10(np.maximum(env, 1e-6))
    over = np.maximum(0, lvl - threshold)
    red = np.minimum(max_db, over * (1 - 1 / ratio))
    g = db(-red)
    return np.interp(np.arange(n), np.arange(len(g)) * dec, g).astype(np.float32)


def main(spec_path):
    spec = json.load(open(spec_path))
    sr = spec.get("sr", SR)
    n = int(round(spec["duration"] * sr))
    legacy = spec.get("mode") == "legacy"

    voice = np.zeros((n, 2), np.float32)
    if spec.get("voice"):
        v = load(spec["voice"]["path"], sr)[:n] * db(spec["voice"].get("gain_db", 0))
        if not legacy and spec["voice"].get("clean", True):
            v = clean_voice(v, sr)[: len(v)]
        voice[: len(v)] = v

    dry = np.zeros((n, 2), np.float32)
    send = np.zeros((n, 2), np.float32)
    cache = {}
    for c in spec.get("sfx", []):
        if c["path"] not in cache:
            cache[c["path"]] = load(c["path"], sr)
        s = cache[c["path"]]
        i0 = int(round(c["at"] * sr))
        if i0 >= n:
            continue
        seg = s[: min(len(s), n - i0, int((c.get("duration") or len(s) / sr) * sr) + 1)] * db(c["gain_db"])
        if legacy:
            dry[i0: i0 + len(seg)] += seg
            continue
        gl, gr = pan_gains(c.get("pan", 0.0))
        seg = seg * np.array([gl, gr], np.float32)
        dry[i0: i0 + len(seg)] += seg
        send[i0: i0 + len(seg)] += seg * c.get("send", 0.25)
    if legacy or not send.any():
        sfx = dry
    else:
        rm = spec.get("room", {})
        ir = room_ir(rm.get("t60", 1.1), rm.get("predelay", 0.012), rm.get("lowpass", 5500.0), sr)
        wet = np.stack([signal.fftconvolve(send[:, ch], ir[:, ch])[:n] for ch in range(2)], axis=1).astype(np.float32)
        sfx = dry + wet

    music = np.zeros((n, 2), np.float32)
    m = spec.get("music")
    if m:
        bed = load(m["path"], sr)
        reps = int(np.ceil(n / len(bed)))
        bed = np.tile(bed, (reps, 1))[:n] * db(m.get("gain_db", -20))
        t = np.arange(n) / sr
        fin, fout = m.get("fade_in", 1.5), m.get("fade_out", 2.5)
        fade = np.minimum(1, t / max(fin, 1e-3)) * np.clip((spec["duration"] - t) / max(fout, 1e-3), 0, 1)
        bed *= fade[:, None]
        if m.get("duck", True):
            # Under the voice (as before: the key used to be voice + SFX from the HyperFrames render).
            key = voice + (dry if legacy else 0)
            # Legacy ducked up to ~12 dB, which left the bed ~30 dB under the speech (inaudible); the room mix
            # ducks 7 dB so the bed sits ~20 dB under the voice and comes up in the gaps.
            bed *= duck_gain(key, n, threshold=-34, ratio=8, attack=0.03, release=0.45, max_db=12 if legacy else m.get("duck_db", 7), sr=sr)[:, None]
            if not legacy and m.get("duck_sfx_db", 5) > 0 and dry.any():
                # Extra dip under SFX hits so the hits stay audible over the bed (fast in, quick out).
                bed *= duck_gain(dry, n, threshold=-40, ratio=4, attack=0.005, release=0.25, max_db=m.get("duck_sfx_db", 5), sr=sr)[:, None]
        music = bed

    mix = voice + sfx + music
    sf.write(spec["out"], mix, sr, subtype="FLOAT")
    if spec.get("stems"):
        import os

        os.makedirs(spec["stems"], exist_ok=True)
        for name, y in (("voice", voice), ("sfx", sfx), ("music", music)):
            sf.write(os.path.join(spec["stems"], f"{name}.wav"), y, sr, subtype="FLOAT")
    print(json.dumps({"out": spec["out"], "seconds": round(n / sr, 2), "sfx": len(spec.get("sfx", [])), "mode": spec.get("mode", "room"),
                      "peak_dbfs": round(float(20 * np.log10(np.abs(mix).max() + 1e-9)), 2)}))


if __name__ == "__main__":
    main(sys.argv[1])
