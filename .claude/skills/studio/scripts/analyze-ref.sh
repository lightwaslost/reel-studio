#!/usr/bin/env bash
# Standard measurements for one reference reel (style-analysis.md §1, §4, §5). Writes into <outdir>:
#   summary.json   cuts/min, layout-change proxy/min, motion stats, loudness, language, transcript path
#   sheet_*.jpg    2 fps contact sheets (6x3) — look at them
#   burst_*.jpg    8 fps bursts of 2.5 s at 15 % / 50 % / 85 % — tells animation from stills
#   transcript.srt whisper (library/models/ggml-small.bin), language auto-detected
# usage: .claude/skills/studio/scripts/analyze-ref.sh <video> <outdir>
set -euo pipefail
v="$1"; out="$2"; mkdir -p "$out"
root="$(cd "$(dirname "$0")/../../../.." && pwd)"
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$v")

cuts=$(ffmpeg -i "$v" -vf "select='gt(scene,0.25)',showinfo" -f null - 2>&1 | grep -c 'pts_time' || true)
soft=$(ffmpeg -i "$v" -vf "select='gt(scene,0.10)',showinfo" -f null - 2>&1 | grep -c 'pts_time' || true)
motion=$(ffmpeg -i "$v" -vf "fps=10,scale=360:-1,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG" -f null - 2>&1 \
  | grep -o 'YAVG=[0-9.]*' | cut -d= -f2 | awk '{s+=$1; n++; if ($1<0.5) z++} END {printf "{\"meanDelta\":%.2f,\"staticShare\":%.2f}", s/n, z/n}')
lufs=$(ffmpeg -i "$v" -af ebur128 -f null - 2>&1 | grep -E '^\s+I:' | tail -1 | awk '{print $2}')

ffmpeg -v error -y -i "$v" -vf "fps=2,scale=270:-1,tile=6x3" "$out/sheet_%02d.jpg"
for p in 15 50 85; do
  t=$(awk -v d="$dur" -v p="$p" 'BEGIN{printf "%.2f", d*p/100}')
  ffmpeg -v error -y -ss "$t" -t 2.5 -i "$v" -vf "fps=8,scale=180:-1,tile=10x2" -frames:v 1 "$out/burst_$p.jpg"
done

ffmpeg -v error -y -i "$v" -ar 16000 -ac 1 "$out/audio.wav"
whisper-cli -m "$root/library/models/ggml-small.bin" -f "$out/audio.wav" -l auto -osrt -of "$out/transcript" > "$out/whisper.log" 2>&1 || true
lang=$(grep -o "auto-detected language: [a-z]*" "$out/whisper.log" | awk '{print $3}' | head -1)

per_min=$(awk -v d="$dur" 'BEGIN{print 60/d}')
cat > "$out/summary.json" <<JSON
{
  "file": "$v",
  "duration": $dur,
  "hardCuts": $cuts,
  "hardCutsPerMin": $(awk -v c="$cuts" -v m="$per_min" 'BEGIN{printf "%.1f", c*m}'),
  "softChangesPerMin": $(awk -v c="$soft" -v m="$per_min" 'BEGIN{printf "%.1f", c*m}'),
  "motion": $motion,
  "integratedLUFS": ${lufs:-null},
  "language": "${lang:-unknown}",
  "transcript": "$out/transcript.srt",
  "notes": "softChanges approximates layout/graphic changes (scene > 0.10). staticShare near 1 = mostly stills; low = continuous motion."
}
JSON
cat "$out/summary.json"
