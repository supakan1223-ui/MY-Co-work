#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if ! rclone listremotes 2>/dev/null | grep -qx "gdrive:"; then
  echo "Error: rclone remote 'gdrive' is not configured yet. Run 'rclone config' first." >&2
  exit 1
fi

mkdir -p ./bridge/outbox
rclone copy ./bridge/outbox gdrive:AI_BRIDGE
echo "Pushed ./bridge/outbox to gdrive:AI_BRIDGE."
