#!/usr/bin/env bash
# Footage → sprite sheet for the `clip` block (12 fps, the pack's drawing rate).
# usage: clip-sheet.sh <video> <start s> <dur s> <frame width> <out.jpg>
# prints the row fields: "frames": N, "cols": C, "fw": W, "fh": H
set -euo pipefail
src=$1 ss=$2 dur=$3 fw=$4 out=$5
n=$(python3 -c "import math;print(math.ceil($dur*12))")
read vw vh < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=' ' "$src")
fh=$(( (fw * vh / vw) / 2 * 2 ))
cols=$(( 8192 / fw )); [ $cols -gt $n ] && cols=$n
rows=$(( (n + cols - 1) / cols ))
ffmpeg -v error -y -ss "$ss" -t "$dur" -i "$src" -vf "fps=12,scale=$fw:$fh,tile=${cols}x${rows}" -frames:v 1 -q:v 3 "$out"
echo "\"frames\": $n, \"cols\": $cols, \"fw\": $fw, \"fh\": $fh"
