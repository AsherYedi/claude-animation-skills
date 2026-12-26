#!/usr/bin/env python3
"""Transcribe Indonesian audio with Whisper small (sherpa-onnx, CPU) for QA.
usage: python3 tools/transcribe.py <audio.wav|mp4> [timing.json]
Prints the transcript per narration segment (cut by timing.json) or whole-file in 25 s windows."""
import json, os, subprocess, sys, tempfile, warnings
import numpy as np, soundfile as sf
warnings.filterwarnings("ignore")
import sherpa_onnx

M = os.path.join(os.environ.get("UL_MODELS", os.path.expanduser("~/.cache/unseen-layer/models")), "sherpa-onnx-whisper-small")

def load16k(path):
    tmp = tempfile.mktemp(suffix=".wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", tmp], check=True)
    x, sr = sf.read(tmp, dtype="float32"); os.remove(tmp); return x, sr

def main():
    rec = sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=f"{M}/small-encoder.int8.onnx", decoder=f"{M}/small-decoder.int8.onnx",
        tokens=f"{M}/small-tokens.txt", language="id", task="transcribe", num_threads=4)
    x, sr = load16k(sys.argv[1])
    if len(sys.argv) > 2:
        segs = [(s["id"], s["start"], s["end"]) for s in json.load(open(sys.argv[2]))["segments"]]
    else:
        segs = [(f"w{i}", t, min(t + 25, len(x) / sr)) for i, t in enumerate(np.arange(0, len(x) / sr, 25))]
    out = []
    for sid, a, b in segs:
        st = rec.create_stream()
        try: st.set_option("max_tokens_per_second", "20")  # fast speech was cut short without it
        except Exception: pass
        st.accept_waveform(sr, x[int(max(0, a - 0.1) * sr):int((b + 0.1) * sr)])
        rec.decode_stream(st)
        out.append({"id": sid, "text": st.result.text.strip()})
        print(f"{sid:10s} {st.result.text.strip()}")
    return out

if __name__ == "__main__":
    main()
