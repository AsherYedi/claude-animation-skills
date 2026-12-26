#!/usr/bin/env bash
# Render a whole episode in 4 parallel ranges and join them (about 4x faster than one process).
#   bash tools/render.sh <episode-slug> <production-dir>   -> <production-dir>/video_silent.mp4
set -euo pipefail
cd "$(dirname "$0")/.."
EP=$1; P=$2; N=${3:-4}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
D=$(python3 -c "import json;print(json.load(open('$P/timing.json'))['duration'])")
pids=()
for i in $(seq 0 $((N-1))); do
  # cut on whole frames so no frame is lost or doubled at the joins
  read -r A B < <(python3 -c "f=round($D*30);print(round(f*$i/$N)/30, round(f*($i+1)/$N)/30)")
  node engine/render.mjs "$EP" "$P" video "$T/$i.mp4" 30 "$A" "$B" > "$T/$i.log" 2>&1 & pids+=($!)
  echo "file '$T/$i.mp4'" >> "$T/list.txt"
done
ok=1; for p in "${pids[@]}"; do wait "$p" || ok=0; done
grep -hE "page errors|pageerror|video:" "$T"/*.log
[ $ok = 1 ] || { cat "$T"/*.log; exit 1; }
ffmpeg -y -v error -f concat -safe 0 -i "$T/list.txt" -c copy "$P/video_silent.mp4"
ffprobe -v error -count_packets -show_entries stream=nb_read_packets,duration -of csv=p=0 "$P/video_silent.mp4"
