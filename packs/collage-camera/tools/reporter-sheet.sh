#!/usr/bin/env bash
# collage-camera: the speaker as a cut-out "reporter" standing in the collage world (row type `reporter`).
# Cuts <dur> s of the cut footage from <start> (reel seconds) at 12 fps, removes the background LOCALLY
# (npx hyperframes remove-background: on-device model, free, no HeyGen), and tiles the frames into one transparent
# sprite sheet. Prints the row fields to paste.
#   packs/collage-camera/tools/reporter-sheet.sh <project dir> <start> <dur> <name> [frame width=360] [crop=w:h:x:y]
# crop defaults to the centre 1040 × 1080 of a 1920 × 1080 source (head, shoulders, hands).
set -euo pipefail
P="$1"; START="$2"; DUR="$3"; NAME="$4"; FW="${5:-360}"; CROP="${6:-1040:1080:440:0}"
TMP="$P/media/reporter/tmp-$NAME"; mkdir -p "$TMP"
ffmpeg -v error -y -ss "$START" -t "$DUR" -i "$P/media/cut.mp4" -an -vf "crop=$CROP,fps=12" -c:v libx264 -crf 14 "$TMP/src.mp4"
npx --yes hyperframes@0.8.124 remove-background "$TMP/src.mp4" -o "$TMP/cut.webm" --quality best >/dev/null
ffmpeg -v error -y -c:v libvpx-vp9 -i "$TMP/cut.webm" -vf "fps=12,scale=$FW:-2" "$TMP/f%03d.png"
N=$(ls "$TMP"/f*.png | wc -l | tr -d ' '); COLS=$(( (8192 / FW) < N ? (8192 / FW) : N )); ROWS=$(( (N + COLS - 1) / COLS ))
FH=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$TMP/f001.png")
ffmpeg -v error -y -i "$TMP/f%03d.png" -vf "tile=${COLS}x${ROWS}" -frames:v 1 "$P/media/reporter/$NAME.png"
rm -rf "$TMP"
echo "{ \"type\": \"reporter\", \"sheet\": \"media/reporter/$NAME.png\", \"frames\": $N, \"cols\": $COLS, \"fw\": $FW, \"fh\": $FH, \"from\": $START }"
