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


def prompt(style, text):
    # Newer TTS models read a plain style preamble aloud; this layout keeps directions out of the take.
    return "### DIRECTOR'S NOTES\n" + style + "\n\n#### TRANSCRIPT\n" + text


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
            raw, mime = base64.b64decode(part["data"]), part.get("mimeType", "")
            if raw[:4] == b"RIFF" or "wav" in mime:          # newer models answer a WAV container
                import io, soundfile as sf
                a, rate = sf.read(io.BytesIO(raw), dtype="float32")
                return (a.mean(axis=1) if a.ndim > 1 else a), rate
            # older models answer raw 16-bit PCM, e.g. "audio/L16;codec=pcm;rate=24000"
            rate = int(mime.split("rate=")[-1].split(";")[0]) if "rate=" in mime else 24000
            return np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768, rate
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:400]
            if e.code in (429, 500, 503) and attempt < 3:
                print(f"gemini {e.code}, retrying in {20 * (attempt + 1)} s: {msg[:120]}"); time.sleep(20 * (attempt + 1)); continue
            raise SystemExit(f"Gemini TTS failed: HTTP {e.code}: {msg}")
        except (KeyError, IndexError) as e:
            raise SystemExit(f"Gemini TTS returned no audio: {json.dumps(res)[:400]}")
    raise SystemExit("Gemini TTS failed after retries")


def per_segment(model, voice, style, paras):
    segs = []
    for i, p in enumerate(paras):
        a, sr = gemini_request(model, voice, prompt(style, p)); segs.append(trim(a, sr))
        print(f"  segment {i + 1}/{len(paras)}: {len(a) / sr:.2f} s")
        time.sleep(2)
    return segs, sr, {"engine": "gemini", "model": model, "voice": voice, "mode": "per-segment"}


def gemini_engine(spec):
    t = spec.get("tts", {})
    model = t.get("model", "gemini-2.5-flash-preview-tts"); voice = t.get("voice", "Charon")
    style = t.get("style", DEFAULT_STYLE)
    paras = [" ".join(c["show"].replace("*", "") for c in s["chunks"]) for s in spec["segments"]]
    if t.get("mode", "single-take") == "per-segment":
        return per_segment(model, voice, style, paras)
    # Single take: one request keeps the delivery natural and stable (short per-segment requests
    # made the model improvise or read the directions). Keep the raw take for re-splitting.
    if os.environ.get("UL_TAKE_IN"):                     # reuse a saved take (saves API quota)
        import soundfile as sf; audio, sr = sf.read(os.environ["UL_TAKE_IN"], dtype="float32")
    else:
        audio, sr = gemini_request(model, voice, prompt(style, "\n\n".join(paras)))
        if os.environ.get("UL_RAW_OUT"):
            import soundfile as sf; sf.write(os.environ["UL_RAW_OUT"], audio, sr)
    audio, hear = trim(audio, sr), recogniser()
    audio = cap_pauses(drop_preamble(audio, sr, paras, hear), sr, float(t.get("max_pause", 0.4)))
    tempo = float(t.get("tempo", 1.0))
    if abs(tempo - 1.0) > 1e-3:
        audio = atempo(audio, sr, tempo)
    return split_take(audio, sr, paras, hear) + ({"engine": "gemini", "model": model, "voice": voice,
                                            "mode": "single-take", "tempo": tempo},)


def atempo(x, sr, f):
    """Speed up/down without changing pitch (ffmpeg atempo)."""
    import soundfile as sf, subprocess, tempfile
    a, b = tempfile.mktemp(suffix=".wav"), tempfile.mktemp(suffix=".wav")
    sf.write(a, x, sr)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", a, "-filter:a", f"atempo={f}", b], check=True)
    y, _ = sf.read(b, dtype="float32"); os.remove(a); os.remove(b); return y


def first_word(s):
    w = "".join(ch for ch in s.lower() if ch.isalnum() or ch == " ").split()
    return w[0] if w else ""


def same_word(a, b):
    """Fuzzy: ASR misspells ("Cipnya" for "Chip-nya")."""
    import difflib
    return bool(a and b) and difflib.SequenceMatcher(None, a, b).ratio() >= 0.7


def letters(s):
    return sum(ch.isalnum() for ch in s)


def recogniser():
    """Whisper as a function (samples at 16 kHz -> text). The token cap stops it cutting fast speech short."""
    import sherpa_onnx
    M = os.path.join(MODELS, "sherpa-onnx-whisper-small")
    rec = sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=f"{M}/small-encoder.int8.onnx", decoder=f"{M}/small-decoder.int8.onnx",
        tokens=f"{M}/small-tokens.txt", language="id", task="transcribe", num_threads=4)
    def hear(x16):
        st = rec.create_stream()
        try: st.set_option("max_tokens_per_second", "20")
        except Exception: pass
        st.accept_waveform(16000, x16); rec.decode_stream(st); return st.result.text
    return hear


def drop_preamble(audio, sr, paras, hear):
    """Gemini often reads the director's notes aloud (20-30 s) before the script. Find the pause after
    which the speech matches the start of the script and cut everything before it. Refuses the take if
    the script's opening is nowhere (the model sometimes skips the hook)."""
    import difflib
    want = "".join(ch for ch in " ".join(paras).lower() if ch.isalnum())[:45]
    dur = len(audio) / sr
    x16 = np.interp(np.arange(0, len(audio), sr / 16000), np.arange(len(audio)), audio).astype(np.float32)
    best = (0.0, 0.0)
    for s0 in [0.0] + [b - 0.08 for a, b in gaps(audio, sr, min_len=0.12) if b < dur * 0.7]:
        got = "".join(ch for ch in hear(x16[int(s0 * 16000):int((s0 + 6) * 16000)]).lower() if ch.isalnum())[:45]
        r = difflib.SequenceMatcher(None, want, got).ratio()
        if r > best[0] + 0.02: best = (r, s0)
        if r > 0.9: break
    print(f"  script starts at {best[1]:.2f} s (match {best[0]:.2f})")
    if best[0] < 0.6:
        raise SystemExit("the take does not contain the script's opening line (hook skipped?): request a new take")
    return trim(audio[int(best[1] * sr):], sr)


def cap_pauses(audio, sr, cap):
    """Shorten every silence longer than `cap` seconds: dead air is where viewers leave."""
    out, pos = [], 0
    for a, b in gaps(audio, sr, min_len=cap):
        out.append(audio[pos:int((a + cap / 2) * sr)]); pos = int((b - cap / 2) * sr)
    return np.concatenate(out + [audio[pos:]])


def split_take(audio, sr, paras, hear):
    """Cut a single take into the script's segments. The model adds dramatic pauses inside
    sentences ("Tapi... ayo"), so timing alone misplaces cuts. Instead every stretch between
    pauses is transcribed (Whisper) and a cut is placed at the pause where the spoken text
    so far best matches the script text so far."""
    dur = len(audio) / sr
    g = [(a, b) for a, b in gaps(audio, sr, min_len=0.1) if a > 0.25 and b < dur - 0.2]
    x16 = np.interp(np.arange(0, len(audio), sr / 16000), np.arange(len(audio)), audio).astype(np.float32)
    bounds = [0.0] + [(a + b) / 2 for a, b in g] + [dur]
    counts, texts = [], []
    for s0, s1 in zip(bounds[:-1], bounds[1:]):
        texts.append(hear(x16[int(s0 * 16000):int(s1 * 16000)])); counts.append(letters(texts[-1]))
    cum = np.cumsum(counts)[:-1] * (sum(letters(p) for p in paras) / max(1, sum(counts)))
    target = np.cumsum([letters(p) for p in paras])[:-1]
    picks, k0 = [], 0
    for j, tg in enumerate(target):
        left = len(target) - j - 1                       # keep room for the remaining cuts
        cand = range(k0, len(g) - left)
        # a cut is better where the speech after it starts with the next segment's first word
        # (the narrator also pauses dramatically inside sentences, e.g. after "Chip-nya,")
        nxt = first_word(paras[j + 1])
        k = min(cand, key=lambda k: abs(cum[k] - tg) - (8 if same_word(first_word(texts[k + 1]), nxt) else 0))
        picks.append(k); k0 = k + 1
    print("  cuts at", [round((g[k][0] + g[k][1]) / 2, 2) for k in picks],
          "error (letters)", [int(cum[k] - tg) for k, tg in zip(picks, target)])
    starts = [0.0] + [g[k][1] for k in picks]; ends = [g[k][0] for k in picks] + [dur]
    return [trim(audio[int(a * sr):int(b * sr)], sr) for a, b in zip(starts, ends)], sr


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
