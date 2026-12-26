#!/usr/bin/env python3
"""Original background music + sound effects + final mix for Unseen Layer.
usage: python3 tools/mix.py <episode_dir> <prod_dir> <video_silent.mp4> <final.mp4>

Everything audible here except the voice is synthesised from scratch with numpy (no samples,
no third-party music), so there is nothing to license. The music is a slow, dark pad in the
brand's calm/curious mood; it is ducked under the narration and the result is brought to
-14 LUFS (a common target for short-form mobile video) with a -1.5 dBTP ceiling.
"""
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf

SR = 48000
rng = np.random.default_rng(7)  # fixed seed: the same episode always gets the same bed

def env(n, a, r):
    e = np.ones(n); a = min(n, int(a * SR)); r = min(n, int(r * SR))
    if a: e[:a] = np.linspace(0, 1, a)
    if r: e[-r:] *= np.linspace(1, 0, r)
    return e

def lowpass(x, cutoff):
    # one-pole low-pass, applied twice: cheap and smooth
    a = np.exp(-2 * np.pi * cutoff / SR); y = np.zeros_like(x); s = 0.0
    for _ in range(2):
        out = np.empty_like(x)
        for i, v in enumerate(x):
            s = (1 - a) * v + a * s; out[i] = s
        x = out
    return x

def music(dur):
    """Am - Fmaj7 - C - G pad, 8 s per chord, soft sub pulse; a quiet bed, not a song."""
    n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    chords = [[57, 60, 64, 69], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]]
    L = 8.0
    for ci in range(int(np.ceil(dur / L)) + 1):
        notes = chords[ci % 4]; s0 = int(ci * L * SR); s1 = min(n, int((ci + 1) * L * SR + 1.5 * SR))
        if s0 >= n: break
        tt = t[s0:s1] - ci * L; seg = np.zeros(s1 - s0)
        for m in notes:
            f = 440 * 2 ** ((m - 69) / 12)
            for det in (-0.12, 0.12):
                seg += np.sin(2 * np.pi * f * (1 + det / 100) * tt + rng.uniform(0, 6)) * 0.5
                seg += 0.18 * np.sin(2 * np.pi * 2 * f * tt)
        seg *= env(len(seg), 1.8, 1.8)
        out[s0:s1] += seg
    sub = 0.35 * np.sin(2 * np.pi * 55 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * t / 4)) ** 2
    out = out / (np.max(np.abs(out)) + 1e-9) * 0.6 + sub
    out *= env(n, 0.6, 1.2)
    return out

def sfx(kind):
    d = {"click": .08, "tick": .06, "toss": .35, "thud": .4, "whoosh": .9, "scratch": .5, "rise": .7, "ping": .6, "sweep": 1.1, "lock": .35, "sig": 1.4}[kind]
    n = int(d * SR); t = np.arange(n) / SR; noise = rng.standard_normal(n)
    if kind in ("click", "tick"):
        return np.sin(2 * np.pi * (2400 if kind == "click" else 1800) * t) * np.exp(-t * 90) * .6
    if kind == "toss":
        return lowpass(noise, 1800) * np.sin(np.pi * t / d) ** 2 * .8
    if kind == "thud":
        return np.sin(2 * np.pi * (90 - 40 * t / d) * t) * np.exp(-t * 9) * .9
    if kind == "whoosh":
        e = np.sin(np.pi * t / d) ** 2
        return lowpass(noise, 900) * e * 1.6
    if kind == "scratch":
        return lowpass(noise, 3000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 14 * t))) * env(n, .02, .15) * .5
    if kind == "rise":
        return np.sin(2 * np.pi * (300 + 500 * (t / d) ** 2) * t) * env(n, .1, .2) * .25
    if kind == "ping":
        return (np.sin(2 * np.pi * 880 * t) + .4 * np.sin(2 * np.pi * 1320 * t)) * np.exp(-t * 7) * .35
    if kind == "sweep":
        return (lowpass(noise, 700) * (1 - t / d) + lowpass(noise, 2600) * (t / d) * .6) * env(n, .2, .4) * .9
    if kind == "lock":
        return (np.sin(2 * np.pi * 300 * t) * np.exp(-t * 40) + lowpass(noise, 4000) * np.exp(-t * 60) * .6) * .8
    if kind == "sig":
        return (np.sin(2 * np.pi * 110 * t) + .5 * np.sin(2 * np.pi * 220 * t) + .25 * np.sin(2 * np.pi * 330 * t)) * np.exp(-t * 2.2) * .4
    raise ValueError(kind)

def resolve(expr, timing):
    m = re.match(r"(seg|chunk):([\w-]+)(?:\.(\d+))?\.(start|end)([+-][\d.]+)?$", expr)
    kind, sid, ci, edge, off = m.groups()
    s = next(x for x in timing["segments"] if x["id"] == sid)
    base = (s["chunks"][int(ci)] if kind == "chunk" else s)[edge]
    return base + float(off or 0)

def loudness(path):
    r = subprocess.run(["ffmpeg", "-i", path, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+([-\d.]+) LUFS", r)[-1])

def compress(x):
    """Even out the narrator (3:1 above -20 dB) so quiet words survive a phone speaker."""
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                        "-af", "acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=1", "-f", "f32le", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    y = np.frombuffer(p.stdout, np.float32).astype(np.float64)
    return np.pad(y, (0, max(0, len(x) - len(y))))[:len(x)]

def main(ep, prod, silent, final):
    timing = json.load(open(os.path.join(prod, "timing.json")))
    dur = timing["duration"]; n = int(dur * SR)
    voice, vsr = sf.read(os.path.join(prod, "narration.wav"), dtype="float64")
    voice = np.interp(np.arange(n) / SR, np.arange(len(voice)) / vsr, voice)[:n]
    voice = compress(voice)
    bed = music(dur)
    # ducking: a smoothed voice envelope pulls the bed down ~9 dB while someone speaks
    venv = np.convolve(np.abs(voice), np.ones(int(.25 * SR)) / int(.25 * SR), mode="same")
    duck = 1 - 0.65 * np.clip(venv / (np.percentile(venv, 95) + 1e-9), 0, 1)
    fx = np.zeros(n)
    cues_p = os.path.join(ep, "cues.json")
    for c in (json.load(open(cues_p)) if os.path.exists(cues_p) else []):
        at = int(resolve(c["at"], timing) * SR); s = sfx(c["type"])
        e = min(n, at + len(s));
        if at < n: fx[at:e] += s[:e - at]
    vpk = np.max(np.abs(voice)) + 1e-9
    mix = voice / vpk * 0.8 + bed * duck * 0.075 + fx * 0.18
    wav = os.path.join(prod, "mix_pre.wav"); sf.write(wav, mix.astype(np.float32), SR, subtype="FLOAT")
    # one static gain to -14 LUFS, then a limiter: loudnorm alone stalls at -16..-17 when peaks are high
    gain = -14 - loudness(wav)
    lim = f"volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.82:attack=2:release=60:level=disabled,aresample=48000"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", silent, "-i", wav,
                    "-filter_complex", f"[1:a]{lim}[a]",
                    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                    "-movflags", "+faststart", "-shortest", final], check=True)
    os.remove(wav)
    print("mixed ->", final)

if __name__ == "__main__":
    main(*sys.argv[1:5])
