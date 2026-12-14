#!/usr/bin/env bash
# One-time (per container) setup for the Unseen Layer pipeline. Safe to re-run.
# Installs: Node deps of the animation kit (three.js, Playwright), piper-tts,
# the Indonesian Piper voice and a multilingual Whisper model for QA transcription.
# Everything comes from npm, PyPI and GitHub releases (allowed by the cloud network policy).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODELS="${UL_MODELS:-$HOME/.cache/unseen-layer/models}"
mkdir -p "$MODELS"
say() { printf '\033[1m[bootstrap] %s\033[0m\n' "$*"; }

command -v ffmpeg >/dev/null || { echo "ffmpeg missing"; exit 1; }
say "node deps (three.js, playwright) in kit/"
[ -d "$ROOT/kit/node_modules/three" ] || (cd "$ROOT/kit" && npm install --silent --no-audit --no-fund)

say "python deps"
python3 -c "import piper_tts, sherpa_onnx, soundfile, numpy" 2>/dev/null || \
  pip install -q --disable-pip-version-check piper-tts sherpa-onnx soundfile numpy 2>&1 | grep -v -i warning || true

REL=https://github.com/k2-fsa/sherpa-onnx/releases/download
V=vits-piper-id_ID-news_tts-medium
if [ ! -s "$MODELS/$V/id_ID-news_tts-medium.onnx" ]; then
  say "Indonesian Piper voice ($V, ~60 MB)"
  curl -fsSL --retry 3 -o "$MODELS/v.tar.bz2" "$REL/tts-models/$V.tar.bz2"
  tar xjf "$MODELS/v.tar.bz2" -C "$MODELS" && rm "$MODELS/v.tar.bz2"
fi
W=sherpa-onnx-whisper-small
if [ ! -s "$MODELS/$W/small-encoder.int8.onnx" ]; then
  say "Whisper small for QA transcription (~600 MB download)"
  curl -fsSL --retry 3 -o "$MODELS/w.tar.bz2" "$REL/asr-models/$W.tar.bz2"
  tar xjf "$MODELS/w.tar.bz2" -C "$MODELS" && rm "$MODELS/w.tar.bz2"
  rm -f "$MODELS/$W/small-encoder.onnx" "$MODELS/$W/small-decoder.onnx"
fi
CHROME=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -1 || true)
[ -n "$CHROME" ] && say "chromium: $CHROME" || say "no preinstalled chromium found; render.mjs falls back to Playwright's own"
echo "UL_MODELS=$MODELS"
say "ready"
