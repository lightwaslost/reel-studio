#!/usr/bin/env bash
# One-shot setup for reel-edit on macOS or Debian/Ubuntu.
# Installs only what is missing, never overwrites an existing .env, and finishes with the preflight report.
# Safe to re-run.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"

HF_VERSION="hyperframes@0.8.124"
WHISPER_MODEL_URL="https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin"
WHISPER_MODEL="$ROOT/library/models/ggml-small.bin"

if [ -t 1 ]; then B=$'\033[1m'; D=$'\033[2m'; N=$'\033[0m'; else B=""; D=""; N=""; fi
step() { printf '\n%s▸ %s%s\n' "$B" "$1" "$N"; }
note() { printf '  %s%s%s\n' "$D" "$1" "$N"; }
have() { command -v "$1" >/dev/null 2>&1; }

case "$(uname -s)" in
  Darwin) OS=mac ;;
  Linux)  OS=linux ;;
  *) echo "Unsupported platform: $(uname -s). Install the requirements from README.md by hand."; exit 1 ;;
esac

install_pkg() {
  # install_pkg <command> <brew formula> <apt package>
  have "$1" && { note "$1 already installed"; return 0; }
  if [ "$OS" = mac ]; then
    have brew || { echo "  ! Homebrew not found — install it from https://brew.sh, then re-run."; return 1; }
    note "brew install $2"; brew install "$2"
  else
    note "apt-get install $3"; sudo apt-get update -qq && sudo apt-get install -y --no-install-recommends "$3"
  fi
}

printf '%sreel-edit · setup%s  %s%s%s\n' "$B" "$N" "$D" "$ROOT" "$N"

# ─────────────────────────── node ───────────────────────────
step "Node ≥ 22"
if have node; then
  major=$(node -v); major=${major#v}; major=${major%%.*}
  if [ "$major" -ge 22 ] 2>/dev/null; then note "node $(node -v)"
  else echo "  ! node $(node -v) is too old. Install Node 22+ from https://nodejs.org, then re-run."; exit 1; fi
else
  echo "  ! node not found. Install Node 22+ from https://nodejs.org, then re-run."; exit 1
fi

# ─────────────────────── system packages ───────────────────────
step "System tools"
install_pkg ffmpeg ffmpeg ffmpeg || true
install_pkg yt-dlp yt-dlp yt-dlp || true

# ─────────────────────── npm dependencies ───────────────────────
step "npm dependencies"
npm install --no-audit --no-fund
note "root dependencies installed"

# ──────────────────── HyperFrames render browser ────────────────────
step "HyperFrames render browser"
npx --yes "$HF_VERSION" browser ensure
note "Chrome for headless rendering is cached"

# ─────────────────────── whisper.cpp (local ASR) ───────────────────────
step "whisper.cpp — local, free transcription"
if have whisper-cli; then
  note "whisper-cli already installed"
else
  if [ "$OS" = mac ] && have brew; then
    note "brew install whisper-cpp"; brew install whisper-cpp
  else
    note "building whisper.cpp from source"
    install_pkg cmake cmake cmake || true
    tmp=$(mktemp -d)
    git clone --depth 1 https://github.com/ggml-org/whisper.cpp "$tmp/whisper"
    cmake -S "$tmp/whisper" -B "$tmp/whisper/build" -DCMAKE_BUILD_TYPE=Release \
          -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF
    cmake --build "$tmp/whisper/build" -j --config Release --target whisper-cli
    sudo install -m 755 "$tmp/whisper/build/bin/whisper-cli" /usr/local/bin/whisper-cli
    rm -rf "$tmp"
  fi
fi

if [ -f "$WHISPER_MODEL" ]; then
  note "model already present ($(du -h "$WHISPER_MODEL" | awk '{print $1}'))"
else
  note "downloading ggml-small.bin (~465 MB, one time)"
  mkdir -p "$(dirname "$WHISPER_MODEL")"
  curl -fL --progress-bar -o "$WHISPER_MODEL.part" "$WHISPER_MODEL_URL"
  mv "$WHISPER_MODEL.part" "$WHISPER_MODEL"
fi

# ─────────────────────────── .env ───────────────────────────
step "Environment file"
if [ -f .env ]; then
  note ".env already exists — left untouched"
else
  cp .env.example .env
  note "created .env from .env.example — every key in it is optional; see README.md"
fi

# ──────────────────────── preferences ────────────────────────
step "Your studio preferences"
PREFS=.claude/skills/studio/preferences.md
if [ -f "$PREFS" ]; then
  note "$PREFS already exists, left untouched"
else
  cp .claude/skills/studio/preferences.example.md "$PREFS"
  note "created $PREFS: /studio saves your choices here (voice, avatar, music, spend) and reads them every run"
fi

# ─────────────────────── optional extras ───────────────────────
step "Optional extras (skipped if the prerequisites are absent)"
if [ -d library/.venv-cutout ]; then
  note "cutout venv present"
elif have python3; then
  note "creating library/.venv-cutout (rembg background removal, ~1 GB of wheels)"
  note "skip with Ctrl-C — collage packs still work with the assets already in library/"
  python3 -m venv library/.venv-cutout
  library/.venv-cutout/bin/pip install -q --upgrade pip
  library/.venv-cutout/bin/pip install -q pillow numpy "rembg[cpu]" onnxruntime
fi

if [ -d vendor/mgaudio/.venv ]; then
  note "mgaudio venv present"
else
  note "music generation needs the mg-styles-15 sample clone — run 'npm run setup:audio' once you have it"
fi

printf '\n%s▸ Preflight%s\n' "$B" "$N"
bash scripts/doctor.sh || true

cat <<EOF

${B}Next${N}
  1. Add any API keys you want to ${B}.env${N} (all optional — see the table in README.md).
  2. Start Claude Code in this directory:  ${B}claude${N}
  3. Hand it a video:                      ${B}/reel my-recording.mp4${N}

EOF
