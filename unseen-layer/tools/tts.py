#!/usr/bin/env python3
"""Indonesian narration + audio-derived subtitle timings for Unseen Layer.

usage: python3 tools/tts.py <episode_dir> <out_dir>

Reads <episode_dir>/narration.json:
  {"length_scale": 1.0, "lead_in": 0.3, "tail": 2.4,
   "segments": [{"id": "s1", "pause_after": 0.35,
                 "chunks": [{"show": "File yang *kamu hapus*,", "say": "File yang kamu hapus,"}, ...]}]}
  "show" is the subtitle text (wrap a word in *stars* to colour it burnt orange),
  "say" is what the voice reads (respell English terms here so the Indonesian voice pronounces them well).

Writes <out_dir>/narration.wav (mono, 22.05 kHz) and <out_dir>/timing.json.

Why per-segment synthesis: each segment is synthesised as one utterance so intonation stays natural.
Subtitle chunk boundaries inside a segment are then found in the real audio: we look for the
silent gap (a comma pause) closest to where the text proportion says the boundary should be.
So subtitles follow the actual narration, not an estimate.
"""
import json, os, sys, warnings
import numpy as np, soundfile as sf

warnings.filterwarnings("ignore")
from piper_tts import PiperVoice, SynthesisConfig  # noqa: E402

MODELS = os.environ.get("UL_MODELS", os.path.expanduser("~/.cache/unseen-layer/models"))
VOICE = os.path.join(MODELS, "vits-piper-id_ID-news_tts-medium", "id_ID-news_tts-medium.onnx")


def trim(x, sr, thr=0.012, pad=0.04):
    a = np.abs(x)
    idx = np.where(a > thr)[0]
    if len(idx) == 0:
        return x
    s = max(0, idx[0] - int(pad * sr))
    e = min(len(x), idx[-1] + int(pad * sr))
    return x[s:e]


def gaps(x, sr, win=0.02, thr_db=-38, min_len=0.06):
    """Return list of (start,end) seconds of low-energy stretches."""
    n = int(win * sr)
    frames = len(x) // n
    rms = np.array([np.sqrt(np.mean(x[i * n:(i + 1) * n] ** 2) + 1e-12) for i in range(frames)])
    db = 20 * np.log10(rms / (np.max(rms) + 1e-12))
    quiet = db < thr_db
    out, i = [], 0
    while i < frames:
        if quiet[i]:
            j = i
            while j < frames and quiet[j]:
                j += 1
            if (j - i) * win >= min_len:
                out.append((i * win, j * win))
            i = j
        else:
            i += 1
    return out


def main(ep, out):
    os.makedirs(out, exist_ok=True)
    spec = json.load(open(os.path.join(ep, "narration.json")))
    voice = PiperVoice.load(VOICE)
    sr = voice.config.sample_rate
    cfg = SynthesisConfig(length_scale=spec.get("length_scale", 1.0), noise_scale=spec.get("noise_scale", 0.6),
                          noise_w_scale=spec.get("noise_w", 0.75), normalize_audio=True)
    lead, tail = spec.get("lead_in", 0.3), spec.get("tail", 2.4)
    pieces = [np.zeros(int(lead * sr), dtype=np.float32)]
    t = lead
    segs = []
    for seg in spec["segments"]:
        text = " ".join(c["say"] for c in seg["chunks"])
        audio = np.concatenate([c.audio_float_array for c in voice.synthesize(text, syn_config=cfg)]).astype(np.float32)
        audio = trim(audio, sr)
        dur = len(audio) / sr
        # boundaries between chunks: proportional estimate snapped to the nearest real pause
        lens = [len(c["say"]) for c in seg["chunks"]]
        cum = np.cumsum(lens)[:-1] / sum(lens)
        g = gaps(audio, sr)
        bounds, used = [], set()
        for frac in cum:
            est = frac * dur
            best = None
            for k, (a, b) in enumerate(g):
                if k in used or a < 0.25 or b > dur - 0.2:
                    continue
                mid = (a + b) / 2
                if best is None or abs(mid - est) < abs(best[1] - est):
                    best = (k, mid)
            if best is not None and abs(best[1] - est) < 0.9:
                used.add(best[0]); bounds.append(best[1]); src = "pause"
            else:
                bounds.append(est); src = "estimate"
        bounds = sorted(bounds)
        edges = [0.0] + bounds + [dur]
        chunks = []
        for k, c in enumerate(seg["chunks"]):
            chunks.append({"show": c["show"], "say": c["say"], "start": round(t + edges[k], 3), "end": round(t + edges[k + 1], 3)})
        segs.append({"id": seg["id"], "start": round(t, 3), "end": round(t + dur, 3), "chunks": chunks,
                     "boundary_source": "audio-pauses" if len(g) else "estimate"})
        pieces.append(audio)
        pause = seg.get("pause_after", 0.32)
        pieces.append(np.zeros(int(pause * sr), dtype=np.float32))
        t += dur + pause
    pieces.append(np.zeros(int(tail * sr), dtype=np.float32))
    wav = np.concatenate(pieces)
    sf.write(os.path.join(out, "narration.wav"), wav, sr, subtype="PCM_16")
    total = len(wav) / sr
    json.dump({"duration": round(total, 3), "voice": "piper id_ID-news_tts-medium", "length_scale": cfg.length_scale,
               "segments": segs}, open(os.path.join(out, "timing.json"), "w"), indent=1, ensure_ascii=False)
    print(f"narration {total:.2f}s, {len(segs)} segments -> {out}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
