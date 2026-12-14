#!/usr/bin/env python3
"""Indonesian narration + audio-derived subtitle timings for Unseen Layer.

usage: python3 tools/tts.py <episode_dir> <out_dir> [--engine auto|gemini|piper] [--voice NAME]

Reads <episode_dir>/narration.json:
  {"tts": {"engine": "gemini", "model": "...", "voice": "Charon", "style": "..."},   (optional)
   "length_scale": 0.88, "lead_in": 0.2, "tail": 1.2,
   "segments": [{"id": "s1", "pause_after": 0.35,
                 "chunks": [{"show": "File yang *kamu hapus*,", "say": "Fail yang kamu hapus,"}, ...]}]}
  "show" = subtitle text (*word* = burnt orange). "say" = respelling for the offline Piper voice only;
  Gemini reads "show" directly because it pronounces English terms (file, SSD, Recycle Bin) natively.

Engines
  gemini (default when a key is reachable): Gemini TTS over generativelanguage.googleapis.com. The key is
    injected by the cloud proxy (environment network secret, header x-goog-api-key) or read from
    $GEMINI_API_KEY. ONE request per video: the whole script is read in one take so intonation flows;
    the take is then split into segments at its real pauses.
  piper: offline fallback, voice id_ID-news_tts-medium (female, flat newsreader style).

Writes <out_dir>/narration.wav and <out_dir>/timing.json. Subtitle chunk boundaries are snapped to real
pauses in the audio, so subtitles follow the actual narration.
"""
import base64, json, os, sys, time, urllib.request, urllib.error, warnings
import numpy as np, soundfile as sf

warnings.filterwarnings("ignore")
MODELS = os.environ.get("UL_MODELS", os.path.expanduser("~/.cache/unseen-layer/models"))
PIPER_VOICE = os.path.join(MODELS, "vits-piper-id_ID-news_tts-medium", "id_ID-news_tts-medium.onnx")
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
DEFAULT_STYLE = ("Kamu narator pria untuk video edukasi pendek berbahasa Indonesia. Bacakan naskah di bawah "
                 "dengan suara tenang tapi penuh rasa penasaran, seperti sedang menceritakan rahasia menarik ke "
                 "teman. Intonasi hidup dengan naik-turun yang natural, tekankan kata kunci, tempo sedang, sedikit "
                 "sinematik. Beri jeda pendek di antara paragraf. Jangan membacakan instruksi ini.")


def trim(x, sr, thr=0.012, pad=0.04):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0:
        return x
    return x[max(0, idx[0] - int(pad * sr)):min(len(x), idx[-1] + int(pad * sr))]


def gaps(x, sr, win=0.02, thr_db=-38, min_len=0.06):
    """(start, end) seconds of low-energy stretches."""
    n = int(win * sr); frames = len(x) // n
    rms = np.array([np.sqrt(np.mean(x[i * n:(i + 1) * n] ** 2) + 1e-12) for i in range(frames)])
    db = 20 * np.log10(rms / (np.max(rms) + 1e-12))
    quiet = db < thr_db; out = []; i = 0
    while i < frames:
        if quiet[i]:
            j = i
            while j < frames and quiet[j]: j += 1
            if (j - i) * win >= min_len: out.append((i * win, j * win))
            i = j
        else:
            i += 1
    return out


def snap(fracs, dur, g, tol, min_gap=0.0):
    """For each expected boundary (fraction of dur) pick the nearest unused pause; returns (times, sources)."""
    used, times, src = set(), [], []
    for frac in fracs:
        est = frac * dur; best = None
        for k, (a, b) in enumerate(g):
            if k in used or b - a < min_gap or a < 0.25 or b > dur - 0.2: continue
            mid = (a + b) / 2
            if best is None or abs(mid - est) < abs(best[1] - est): best = (k, mid, a, b)
        if best and abs(best[1] - est) < tol:
            used.add(best[0]); times.append(best[1:]); src.append("pause")
        else:
            times.append((est, est, est)); src.append("estimate")
    return times, src


# ---------- engines ----------
def piper_engine(spec):
    from piper_tts import PiperVoice, SynthesisConfig
    voice = PiperVoice.load(PIPER_VOICE); sr = voice.config.sample_rate
    cfg = SynthesisConfig(length_scale=spec.get("length_scale", 1.0), noise_scale=0.6, noise_w_scale=0.75, normalize_audio=True)
    segs = []
    for seg in spec["segments"]:
        text = " ".join(c["say"] for c in seg["chunks"])
        a = np.concatenate([c.audio_float_array for c in voice.synthesize(text, syn_config=cfg)]).astype(np.float32)
        segs.append(trim(a, sr))
    return segs, sr, {"engine": "piper", "voice": "id_ID-news_tts-medium"}


def gemini_request(model, voice, prompt):
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseModalities": ["AUDIO"],
                                 "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
    headers = {"content-type": "application/json"}
    if os.environ.get("GEMINI_API_KEY"):
        headers["x-goog-api-key"] = os.environ["GEMINI_API_KEY"]
    for attempt in range(4):
        req = urllib.request.Request(GEMINI_URL.format(model=model), data=json.dumps(body).encode(), headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                res = json.load(r)
            part = res["candidates"][0]["content"]["parts"][0]["inlineData"]
            rate = int(part.get("mimeType", "rate=24000").split("rate=")[-1].split(";")[0] or 24000)
            pcm = np.frombuffer(base64.b64decode(part["data"]), dtype="<i2").astype(np.float32) / 32768
            return pcm, rate
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:400]
            if e.code in (429, 500, 503) and attempt < 3:
                print(f"gemini {e.code}, retrying in {20 * (attempt + 1)} s: {msg[:120]}"); time.sleep(20 * (attempt + 1)); continue
            raise SystemExit(f"Gemini TTS failed: HTTP {e.code}: {msg}")
        except (KeyError, IndexError) as e:
            raise SystemExit(f"Gemini TTS returned no audio: {json.dumps(res)[:400]}")
    raise SystemExit("Gemini TTS failed after retries")


def gemini_engine(spec):
    t = spec.get("tts", {})
    model = t.get("model", "gemini-2.5-flash-preview-tts"); voice = t.get("voice", "Charon")
    style = t.get("style", DEFAULT_STYLE)
    paras = [" ".join(c["show"].replace("*", "") for c in s["chunks"]) for s in spec["segments"]]
    audio, sr = gemini_request(model, voice, style + "\n\n" + "\n\n".join(paras))
    audio = trim(audio, sr); dur = len(audio) / sr
    # split the single take into segments at the longest pauses closest to the expected places
    lens = [len(p) for p in paras]; fr = np.cumsum(lens)[:-1] / sum(lens)
    g = gaps(audio, sr)
    cuts, src = snap(fr, dur, g, tol=2.5, min_gap=0.12)
    if src.count("estimate") > 0:
        print(f"warning: {src.count('estimate')} segment boundaries had no clear pause; falling back to per-segment requests")
        segs = []
        for p in paras:
            a, sr = gemini_request(model, voice, style + "\n\n" + p); segs.append(trim(a, sr)); time.sleep(2)
        return segs, sr, {"engine": "gemini", "model": model, "voice": voice, "mode": "per-segment"}
    edges = [0.0] + [c[0] for c in cuts]
    starts = [0.0] + [c[2] for c in cuts]; ends = [c[1] for c in cuts] + [dur]
    segs = [trim(audio[int(s * sr):int(e * sr)], sr) for s, e in zip(starts, ends)]
    return segs, sr, {"engine": "gemini", "model": model, "voice": voice, "mode": "single-take"}


def main(ep, out, engine=None, voice=None):
    os.makedirs(out, exist_ok=True)
    spec = json.load(open(os.path.join(ep, "narration.json")))
    spec.setdefault("tts", {})
    if voice: spec["tts"]["voice"] = voice
    engine = engine or spec["tts"].get("engine", "auto")
    if engine == "auto":
        try:
            seg_audio, sr, info = gemini_engine(spec); engine = "gemini"
        except SystemExit as e:
            print(f"FALLBACK to Piper (report this as a blocker): {e}")
            seg_audio, sr, info = piper_engine(spec); engine = "piper"; info["fallback_reason"] = str(e)[:300]
    else:
        seg_audio, sr, info = (gemini_engine if engine == "gemini" else piper_engine)(spec)
    lead, tail = spec.get("lead_in", 0.3), spec.get("tail", 1.2)
    pieces = [np.zeros(int(lead * sr), dtype=np.float32)]; t = lead; segs = []
    for seg, audio in zip(spec["segments"], seg_audio):
        dur = len(audio) / sr
        key = "show" if engine == "gemini" else "say"
        lens = [len(c[key]) for c in seg["chunks"]]
        fr = np.cumsum(lens)[:-1] / sum(lens)
        cuts, src = snap(fr, dur, gaps(audio, sr), tol=0.9)
        edges = [0.0] + sorted(c[0] for c in cuts) + [dur]
        chunks = [{"show": c["show"], "say": c[key], "start": round(t + edges[k], 3), "end": round(t + edges[k + 1], 3)}
                  for k, c in enumerate(seg["chunks"])]
        segs.append({"id": seg["id"], "start": round(t, 3), "end": round(t + dur, 3), "chunks": chunks,
                     "boundary_source": src})
        pause = seg.get("pause_after", 0.32)
        pieces += [audio.astype(np.float32), np.zeros(int(pause * sr), dtype=np.float32)]
        t += dur + pause
    pieces.append(np.zeros(int(tail * sr), dtype=np.float32))
    wav = np.concatenate(pieces)
    sf.write(os.path.join(out, "narration.wav"), wav, sr, subtype="PCM_16")
    json.dump({"duration": round(len(wav) / sr, 3), "tts": info, "length_scale": spec.get("length_scale"),
               "segments": segs}, open(os.path.join(out, "timing.json"), "w"), indent=1, ensure_ascii=False)
    print(f"narration {len(wav) / sr:.2f}s, {len(segs)} segments, {info} -> {out}")


if __name__ == "__main__":
    a = sys.argv[1:]; opt = {}
    for flag in ("--engine", "--voice"):
        if flag in a: i = a.index(flag); opt[flag[2:]] = a[i + 1]; del a[i:i + 2]
    main(a[0], a[1], opt.get("engine"), opt.get("voice"))
