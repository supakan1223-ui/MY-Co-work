# MY-Co-work — Unified Workspace Rules

This monorepo holds two top-level animation studios on both **PC Antigravity IDE** and **Android Termux (`agy` CLI)**:

## 1. `roblox/` — Roblox Story Studio
- Follow `roblox/AGENTS.md` and skill `roblox/.agents/skills/roblox-story-studio/SKILL.md`.
- Keep heavy `roblox/**/out/`, `voice/cache/`, `bundle.js`, and `.mp4` files untracked.

## 2. `inkboil/` — Inkboil Studio (`remix3d`)
- Follow skill `inkboil/.agents/skills/inkboil-studio/SKILL.md`.
- **Two Workflows Supported:**
  - **Mobile / School (No-PC Cloud Bridge):** `gdrive:AI_BRIDGE/inkboil/` (`bridge pull` → `voice` → `sound` → `cloud-pack` → `bridge push` → Gemini pure-Python render → `bridge pull-renders` → `mux`).
  - **PC Master (GitHub → Antigravity IDE):** `pc-prep <slug>` (separate snapshots in `out/snapshots/`) → approval → `pc-push <slug>` → on PC: `git pull && cd inkboil && node pipeline/cli.mjs pc-run` → distribute using `shows/<slug>/PUBLISH_METADATA.json`.
- **Render Queue:** Approved PC jobs live in `inkboil/pc-queue/QUEUE.json` and `inkboil/shows/<slug>/PC_RENDER_JOB.json`.
- **Keep Git Clean:** Never commit `node_modules/`, `*.mp4`, `*.wav`, `inkboil/shows/*/out/cloud/`, or `inkboil/bridge/`. Keep `inkboil/shows/*/out/snapshots/` tracked for preview approval.
