#!/usr/bin/env bash
# Footage → sprite sheet for the `clip` block (12 fps, the pack's drawing rate).
# usage: clip-sheet.sh <video> <start s> <dur s> <frame width> <out.jpg>
# prints the row fields: "frames": N, "cols": C, "fw": W, "fh": H, "pad": 2
# The sheet gets a 2 px white border (frames start at pad, pad): assets.mjs auto-trims dark borders off every `file`
# image (cropdetect), which on a sheet with dark footage or empty black tiles shifted the whole frame grid.
set -euo pipefail
src=$1 ss=$2 dur=$3 fw=$4 out=$5
n=$(python3 -c "import math;print(math.ceil($dur*12))")
IFS=x read vw vh < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$src")
fh=$(( (fw * vh / vw) / 2 * 2 ))
cols=$(( (8192 - 4) / fw )); [ $cols -gt $n ] && cols=$n
rows=$(( (n + cols - 1) / cols ))
ffmpeg -v error -y -ss "$ss" -t "$dur" -i "$src" -vf "fps=12,scale=$fw:$fh,tile=${cols}x${rows}:color=white,pad=iw+4:ih+4:2:2:color=white" -frames:v 1 -q:v 3 "$out"
echo "\"frames\": $n, \"cols\": $cols, \"fw\": $fw, \"fh\": $fh, \"pad\": 2"
