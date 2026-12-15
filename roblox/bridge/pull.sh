#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if ! rclone listremotes 2>/dev/null | grep -qx "gdrive:"; then
  echo "Error: rclone remote 'gdrive' is not configured yet. Run 'rclone config' first." >&2
  exit 1
fi

mkdir -p ./bridge/inbox
rclone copy gdrive: ./bridge/inbox --include "SCRIPT_*" --max-depth 2 --drive-export-formats txt
echo "Pulled latest SCRIPT_* files into ./bridge/inbox:"
ls -lt ./bridge/inbox
