#!/usr/bin/env bash
# Preflight for reel-edit: what is installed, what is configured, what each gap costs you.
# Exit 0 if everything /studio needs is present (optional gaps only warn), 1 otherwise.
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
[ -f .env ] && set -a && . ./.env && set +a

HF_VERSION="hyperframes@0.8.124"
WHISPER_MODEL_PATH="${WHISPER_MODEL:-$ROOT/library/models/ggml-small.bin}"

if [ -t 1 ]; then B=$'\033[1m'; D=$'\033[2m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; N=$'\033[0m'
else B=""; D=""; G=""; Y=""; R=""; N=""; fi

fail=0; warn=0

section() { printf '\n%s%s%s\n' "$B" "$1" "$N"; }
ok()    { printf '  %s✓%s %-16s %s%s%s\n' "$G" "$N" "$1" "$D" "${2-}" "$N"; }
miss()  { printf '  %s✗%s %-16s %s\n'     "$R" "$N" "$1" "$2"; fail=$((fail+1)); }
opt()   { printf '  %s○%s %-16s %s\n'     "$Y" "$N" "$1" "$2"; warn=$((warn+1)); }

have() { command -v "$1" >/dev/null 2>&1; }

printf '%sreel-edit · preflight%s  %s%s%s\n' "$B" "$N" "$D" "$ROOT" "$N"

# ─────────────────────────── required ───────────────────────────
section "Required — /studio cannot run without these"

if have node; then
  v=$(node -v); major=${v#v}; major=${major%%.*}
  if [ "$major" -ge 22 ] 2>/dev/null; then ok node "$v"; else miss node "$v found, need ≥ 22 — https://nodejs.org"; fi
else miss node "not installed — https://nodejs.org (need ≥ 22)"; fi

if have ffmpeg; then ok ffmpeg "$(ffmpeg -version 2>/dev/null | head -1 | awk '{print $3}')"
else miss ffmpeg "not installed — brew install ffmpeg"; fi

if have ffprobe; then ok ffprobe "$(ffprobe -version 2>/dev/null | head -1 | awk '{print $3}')"
else miss ffprobe "not installed — ships with ffmpeg"; fi

if [ -d node_modules ]; then ok "npm deps" "node_modules present"
else miss "npm deps" "run: npm install"; fi

# HyperFrames renders the build; npx fetches it, but it needs its own Chrome.
if have npx; then
  if [ -d "$HOME/.cache/hyperframes" ] || [ -d "$HOME/Library/Caches/hyperframes" ]; then
    ok hyperframes "$HF_VERSION · browser cached"
  else
    opt hyperframes "browser not cached yet — run: npx --yes $HF_VERSION browser ensure"
  fi
else miss npx "not installed — ships with node"; fi
if [ -d /Applications/HyperFrames.app ] || [ -d "$HOME/Applications/HyperFrames.app" ]; then
  ok "hyperframes app" "installed · node pipeline/open.mjs <slug> opens a reel on its timeline"
else
  opt "hyperframes app" "optional — without it, open.mjs uses the browser preview"
fi

# ─────────────────────── transcription (pick one) ───────────────────────
section "Transcription — one of these two is required"

asr_ok=0
if have whisper-cli; then
  if [ -f "$WHISPER_MODEL_PATH" ]; then
    ok whisper-cli "local · free · model $(du -h "$WHISPER_MODEL_PATH" | awk '{print $1}')"; asr_ok=1
  else
    opt whisper-cli "installed, model missing at library/models/ggml-small.bin — run scripts/setup.sh"
  fi
else
  opt whisper-cli "not installed (local, free ASR) — see scripts/setup.sh"
fi

if [ -n "${ELEVENLABS_API_KEY:-}" ]; then
  ok ELEVENLABS_API_KEY "set · cloud ASR + voice cloning"; asr_ok=1
else
  opt ELEVENLABS_API_KEY "unset — cloud ASR and voice cloning unavailable (elevenlabs.io)"
fi

if [ "$asr_ok" -eq 0 ]; then
  miss "transcription" "neither whisper-cli+model nor ELEVENLABS_API_KEY — /studio stops at stage 2"
fi

# ─────────────────────────── optional ───────────────────────────
section "Optional — each gap disables one feature, nothing else"

if [ -n "${OPENROUTER_API_KEY:-}" ]; then
  ok OPENROUTER_API_KEY "set · AI images, capped at \$${OPENROUTER_MONTHLY_BUDGET_USD:-5}/mo"
else
  opt OPENROUTER_API_KEY "unset — storyboard \`image\` rows with a prompt fall back to the local library"
fi

if [ -n "${HEYGEN_API_KEY:-}" ]; then
  ok HEYGEN_API_KEY "set · avatar video, music and stock catalog"
else
  opt HEYGEN_API_KEY "unset — no AI-avatar reels; music falls back to library/music + mgaudio"
fi

if have heygen; then ok "heygen CLI" "$(heygen --version 2>/dev/null | head -1)"
else opt "heygen CLI" "not installed — needed for the HeyGen music/stock catalog"; fi

if have yt-dlp; then ok yt-dlp "$(yt-dlp --version 2>/dev/null)"
else opt yt-dlp "not installed — /studio (new style) cannot fetch reference reels (brew install yt-dlp)"; fi

if have agent-browser; then ok agent-browser "present"
else opt agent-browser "not installed — /studio (new style) cannot fetch Instagram references"; fi

if [ -x library/.venv-cutout/bin/python ]; then ok "cutout venv" "library/.venv-cutout · rembg background removal"
else opt "cutout venv" "missing — collage packs cannot auto-cut-out new library assets"; fi

if [ -x vendor/mgaudio/.venv/bin/python ]; then ok "mgaudio venv" "vendor/mgaudio/.venv · generated music beds"
else opt "mgaudio venv" "missing — run: npm run setup:audio (needs the mg-styles-15 clone)"; fi

if have vercel || [ -d gallery/node_modules ]; then ok "gallery deploy" "vercel available via npx"
else opt "gallery deploy" "optional — only needed to publish the public style gallery"; fi

# ─────────────────────────── pages ───────────────────────────
if [ -d pages ] && ls pages/*/page.json >/dev/null 2>&1; then
  section "Pages"
  for f in pages/*/page.json; do
    h=$(basename "$(dirname "$f")")
    if out=$(node pipeline/page/requirements.mjs "$h" 2>&1); then
      ok "$h" "$(printf '%s' "$out" | head -1 | sed 's/^[^:]*: //')"
    else
      opt "$h" "$(printf '%s' "$out" | head -1 | sed 's/^[^:]*: //')"
    fi
  done
fi

# ─────────────────────────── summary ───────────────────────────
printf '\n'
if [ "$fail" -eq 0 ] && [ "$warn" -eq 0 ]; then
  printf '%s✓ everything is in place.%s  Run: claude  →  /studio <video.mp4>\n\n' "$G" "$N"
elif [ "$fail" -eq 0 ]; then
  printf '%s✓ ready to edit.%s  %s optional feature(s) unavailable — see ○ above.\n\n' "$G" "$N" "$warn"
else
  printf '%s✗ %s required item(s) missing.%s  Fix the ✗ lines, or run scripts/setup.sh.\n\n' "$R" "$fail" "$N"
  exit 1
fi
