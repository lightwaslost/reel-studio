#!/usr/bin/env python3
"""Listen-equivalent audio report for a reel mix (runs in vendor/mgaudio/.venv).

usage: audio-report.py <stems_dir> <audio.json> [--label name] [--png out.png] [--mix final.mp4]

Reads the stems mix.py wrote (voice / sfx / music) and the SFX cue list, and reports what a listener would
notice:
  - sfx_vs_music_db: SFX RMS minus music RMS inside each cue's window (cue −20 ms … +250 ms). Negative tens
    of dB = inaudible effects (a rejected mix in the onetake notes sat 27–35 dB under its music).
  - sfx_vs_voice_db: the same against the voice (effects should not shout over speech either).
  - hits_louder: for impact cues (punch, slam, slap, stamp), the mix's momentary loudness on the hit vs the
    400 ms before it; a landing has to read louder than the move into it.
  - mud: share of mix energy in 100–300 Hz per 0.5 s window (worst windows listed; > 0.45 reads muddy).
  - integrated LUFS and sample peak of the summed stems (or of --mix when given, after loudness).
Prints JSON; --png writes a spectrogram with the cue times marked.
"""
import argparse
import json
import os
import subprocess

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy import signal

SR = 48000
IMPACTS = {"punch", "slam", "slap", "stamp", "impact", "thud"}


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(np.square(x))) + 1e-9)


def load_any(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("stems")
    ap.add_argument("audio_json")
    ap.add_argument("--label", default="mix")
    ap.add_argument("--png")
    ap.add_argument("--mix")
    a = ap.parse_args()

    st = {k: sf.read(os.path.join(a.stems, f"{k}.wav"), dtype="float32")[0] for k in ("voice", "sfx", "music")}
    n = min(len(v) for v in st.values())
    st = {k: v[:n] for k, v in st.items()}
    mix = st["voice"] + st["sfx"] + st["music"]
    cues = json.load(open(a.audio_json))["sfx"]
    meter = pyln.Meter(SR)

    rows = []
    for c in cues:
        t = c.get("visualAt", c["at"])
        i0, i1 = int((t - 0.02) * SR), int((t + 0.25) * SR)
        if i0 < 0 or i1 > n:
            continue
        s, m, v = rms_db(st["sfx"][i0:i1]), rms_db(st["music"][i0:i1]), rms_db(st["voice"][i0:i1])
        rows.append({"t": round(t, 2), "key": c["key"], "sfx_vs_music_db": round(s - m, 1), "sfx_vs_voice_db": round(s - v, 1)})

    def mom(t0, t1):
        i0, i1 = max(0, int(t0 * SR)), min(n, int(t1 * SR))
        if i1 - i0 <= int(0.41 * SR):
            return -70.0
        v = meter.integrated_loudness(mix[i0:i1])
        return v if np.isfinite(v) else -70.0

    hits = []
    for c in cues:
        if c["key"] in IMPACTS:
            t = c.get("visualAt", c["at"])
            on, before = mom(t - 0.05, t + 0.40), mom(t - 0.50, t - 0.05)
            hits.append({"t": round(t, 2), "key": c["key"], "on": round(on, 1), "before": round(before, 1), "louder": bool(on > before + 0.5)})

    # Mud: 100–300 Hz share of energy per 0.5 s window.
    mono = mix.mean(axis=1)
    f, tt, S = signal.stft(mono, SR, nperseg=4096, noverlap=2048)
    P = np.abs(S) ** 2
    band = (f >= 100) & (f < 300)
    audible = (f >= 40) & (f < 16000)
    hop = 2048 / SR
    per = int(round(0.5 / hop))
    mud = []
    for k in range(0, P.shape[1] - per, per):
        e = P[audible, k:k + per].sum()
        if e > 1e-6:
            mud.append((round(tt[k], 1), float(P[band, k:k + per].sum() / e)))
    mud_worst = sorted(mud, key=lambda x: -x[1])[:5]

    final = load_any(a.mix) if a.mix else mix
    lufs = meter.integrated_loudness(final)
    peak = 20 * np.log10(np.abs(signal.resample_poly(final, 4, 1, axis=0)).max() + 1e-9)

    def q(xs, p):
        return round(float(np.percentile(xs, p)), 1) if xs else None

    svm = [r["sfx_vs_music_db"] for r in rows]
    svv = [r["sfx_vs_voice_db"] for r in rows]
    report = {
        "label": a.label,
        "cues": len(cues),
        "cues_per_min": round(len(cues) / (n / SR) * 60, 1),
        "sfx_vs_music_db": {"median": q(svm, 50), "p10": q(svm, 10), "p90": q(svm, 90)},
        "sfx_vs_voice_db": {"median": q(svv, 50), "p10": q(svv, 10), "p90": q(svv, 90)},
        "hits_louder": f"{sum(h['louder'] for h in hits)}/{len(hits)}",
        "hits": hits,
        "mud_mean": round(float(np.mean([m for _, m in mud])), 3) if mud else None,
        "mud_worst": mud_worst,
        "lufs": round(float(lufs), 1),
        "true_peak_dbfs": round(float(peak), 2),
    }
    print(json.dumps(report, indent=1))

    if a.png:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        fig, ax = plt.subplots(3, 1, figsize=(16, 8), sharex=True)
        tsec = np.arange(n) / SR
        dec = 240
        for i, (k, col) in enumerate((("voice", "#555"), ("sfx", "#d4a20a"), ("music", "#4a7bd0"))):
            ax[0].plot(tsec[::dec], st[k][::dec, 0] + i * 0.0, color=col, lw=0.4, label=k, alpha=0.8)
        ax[0].legend(loc="upper right")
        ax[0].set_title(f"{a.label}: stems")
        ax[1].pcolormesh(tt, f[f < 8000], 10 * np.log10(P[f < 8000] + 1e-12), shading="auto", cmap="magma", vmin=-110, vmax=-20)
        ax[1].set_ylabel("Hz")
        for c in cues:
            ax[1].axvline(c.get("visualAt", c["at"]), color="cyan", lw=0.4, alpha=0.5)
        ax[2].plot([m[0] for m in mud], [m[1] for m in mud], color="#b33")
        ax[2].axhline(0.45, ls="--", color="#999")
        ax[2].set_ylabel("100–300 Hz share")
        ax[2].set_xlabel("s")
        fig.tight_layout()
        fig.savefig(a.png, dpi=90)


if __name__ == "__main__":
    main()
