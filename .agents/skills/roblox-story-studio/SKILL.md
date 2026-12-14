---
name: roblox-story-studio
description: >-
  Use when creating vertical 9:16 Roblox-style 3D story shorts or reels ("In this town..." / "ในเมืองนี้..."), generating articulate Thai narration with synchronized captions, building HTML visual previews before full renders, or rendering and syncing story projects across Android Termux and PC Antigravity IDE using roblox-reels, roblox-shorts, or roblox-style-video.
---

# Roblox Story Studio (Fused Skill)

A single cross-platform pipeline fusing viral rule-story directing, Thai TTS + Shorts-safe captions, HTML-Preview-First approval gates, and three 3D rendering engines designed to run on both **Android Termux** (story drafting, voice, HTML previews) and **PC Antigravity IDE** (high-speed 30fps native renders).

## Mandatory 4-Phase Workflow

1. **Phase 1 — Script & Viral Directing**
   Read [references/viral-story-formula.md](references/viral-story-formula.md). Design the hook, escalation, `...except me`, 2–3 planted details, and twist ending. Confirm the Thai script and beat list with the user before generating media.

2. **Phase 2 — Articulate Thai Voice & Timing**
   Read [references/thai-voice-and-captions.md](references/thai-voice-and-captions.md). Generate clear Thai speech (`--rate +10% --tempo 1.0`, never `atempo` speedup distortion):
   ```bash
   node scripts/gen-thai-voice.mjs --story stories/<slug>/story.json --voice th-TH-NiwatNeural --rate +10% --tempo 1.0
   ```

3. **Phase 3 — HTML-Preview-First Gate (MANDATORY)**
   Never run a full-length video render without user approval of a preview first.
   - Render keyframe stills (or a 5s sample clip) for `<slug>`.
   - Generate the review page:
     ```bash
     node scripts/build-preview-html.mjs --story stories/<slug>
     ```
   - Inspect keyframe images visually, present `stories/<slug>/preview.html` to the user, and wait for approval or edits.

4. **Phase 4 — Cross-Platform Render & Visual QA**
   Read [references/cross-platform-render.md](references/cross-platform-render.md). Detect the active machine (`pc` vs `termux`) and run the selected engine's renderer with per-frame resumable saves, then verify output duration, resolution, and frame content via `ffprobe` + contact sheet inspection before reporting completion.

## Engine Selection Guide

Default primary engine is **#3 (`roblox-reels`)** unless the user requests realism/Polyfork props (`#1`) or ultra-fast pure Node.js R6 / AI prompts (`#2`). Full CLI flags are in [references/engines-guide.md](references/engines-guide.md).

| # | Engine | Visual Style | When to Use |
|---|---|---|---|
| **3** | `engines/roblox-reels` | Three.js Toon shading + bold black ink outlines + 2D faces + comic stickers | Mystery/horror/viral "In this town" stories needing sharp cartoon readability |
| **1** | `engines/roblox-shorts` | Standard Three.js 3D town + real shadows + Polyfork GLB models + lip-sync | Comedy/town stories needing cars, tables, houses, or GLB props |
| **2** | `engines/roblox-style-video` | Pure Node.js SDF 3D R6 rasterizer (zero Chromium) + AI prompt compiler | Fast renders on low-RAM devices or generating Kling/Seedance/Wan I2V prompts |

## Phone (Termux) ↔ PC (Antigravity IDE) Git Co-Work

- **Draft & Preview on Phone (Termux):** Write `stories/<slug>/story.json`, generate `voice/`, render keyframe stills + `preview.html`, review, then commit lightweight assets (`story.json`, `voice/voice.mp3`, `voice/timing.json`, `stills/`, `preview.html`) and `git push`.
- **Fast Render on PC (Antigravity IDE):** `git pull`, verify `node scripts/detect-platform.mjs` shows `profile: "pc"`, render full 1080×1920 @ 30fps native WebGL (`npm run build:reels` if using #3), inspect contact sheet, and deliver MP4.
- **Never commit** `node_modules/`, `**/out/`, raw frame dumps, or `.mp4` binaries to Git.
