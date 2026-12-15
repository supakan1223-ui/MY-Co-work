#!/bin/sh
# One-command reproducible build for "ตู้โทรศัพท์ที่โทรหาพรุ่งนี้ได้ (The Tomorrow Payphone)"
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-/data/data/com.termux/files/home/lemo-opuscar}
export LIB

# Termux Android Chromium + Mesa llvmpipe shim (harmless no-op if running on Linux/macOS)
if [ "$(uname -o 2>/dev/null || true)" = "Android" ]; then
  export NODE_OPTIONS="--import $HERE/scripts/termux_shim.mjs"
  export PLAYWRIGHT_CHROME=${PLAYWRIGHT_CHROME:-/data/data/com.termux/files/usr/bin/chromium-browser}
  export LIBGL_ALWAYS_SOFTWARE=${LIBGL_ALWAYS_SOFTWARE:-1}
  export GALLIUM_DRIVER=${GALLIUM_DRIVER:-llvmpipe}
  export LP_NUM_THREADS=${LP_NUM_THREADS:-4}
  export NO_AT_BRIDGE=1
  export DBUS_SESSION_BUS_ADDRESS=/dev/null
  export LEMO_ANGLE=${LEMO_ANGLE:-gles-egl}
fi

FPS=${FPS:-24}
WORKERS=${WORKERS:-2}

[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the lemo-opuscar folder"; exit 1; }
cd "$LIB"
node core/render/events.mjs "$HERE"
python3 "$LIB/core/render/srt.py" "$HERE/cues.json" "$HERE/subtitles.srt"
python3 "$HERE/mix.py"
node core/render/video.mjs "$HERE" --size 1080x1920 --fps "$FPS" --workers "$WORKERS" --out "$HERE/out/video.mp4"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/the-tomorrow-payphone.mp4" "$FPS" 0
echo "Done: $HERE/the-tomorrow-payphone.mp4"
