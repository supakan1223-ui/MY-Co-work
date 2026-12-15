---
name: inkboil-studio
description: >-
  Use when creating vertical 9:16 hand-drawn 2.5D/3D cartoon storytelling shorts blending Cuphead, Hollow Knight, and classic American cartoon styles ("ถ้าสมมุติว่า...", cartoon parodies, lit 2D characters in 3D two-tone worlds, bright child-like Thai voiceover) on Android Termux or PC.
---

# Inkboil Studio

A 100% original **Fused 3D Diorama + Hand-Inked 2D Character Animation Studio** (`remix3d` flagship engine) with automatic **Mobile (Termux)** vs **PC / PC-Ultra** hardware quality scaling ([references/render-profiles.md](references/render-profiles.md)).

Combines:
- **Lit 2D Hand-Inked Character Cards (`cardShade` + `inkRing`)** inside **Two-Tone 3D Stylized Worlds (`twoTone` + `NOINK`)**
- **Screen-Space World `InkPass` + Thin-Lens `LensBlur` DoF + Highlight Bloom + Fibrous Watercolor Paper Tooth**
- **Adaptive Dual-Mood Ragtime ↔ Hollow Knight Audio + Bright Child-Like Thai Voiceover (`kid-bright`)**

## Mandatory 5-Step Workflow

Run all commands from `/data/data/com.termux/files/home/inkboil-studio` (or repo root on PC):

1. **Step 1 — Check Render Profile Spec & Scaffold Shot Sheet**
   - Inspect device detection and Mobile vs PC quality specs:
     ```bash
     node pipeline/cli.mjs spec
     ```
   - Follow [references/what-if-craft.md](references/what-if-craft.md) for the 5-act Thai parody structure.
   - Create a fresh show folder (defaults to `"engine": "remix3d"`):
     ```bash
     node pipeline/cli.mjs init <slug> --title "ถ้าสมมุติว่า..."
     ```
   - Edit `shows/<slug>/show.toon.json` using [references/shot-schema.md](references/shot-schema.md).

2. **Step 2 — Synthesize Bright Child-Like Thai Voiceover (or Import Audio)**
   - **TTS Mode (default `kid-bright` preset):**
     ```bash
     node pipeline/cli.mjs voice <slug> --preset kid-bright
     ```
   - **External Audio Mode (user/ElevenLabs/AI voiceover):**
     ```bash
     node pipeline/cli.mjs voice <slug> --audio path/to/child-voice.mp3
     ```
   - Presets and foley details: [references/voice-and-foley.md](references/voice-and-foley.md).

3. **Step 3 — Synthesize Cartoon Foley & Dual-Mood Score**
   ```bash
   node pipeline/cli.mjs sound <slug>
   ```
   Generates 48kHz stereo `audio/mix.wav` (EBU R128 `-13 LUFS`, automatic `-11 dB` voice ducking) and `audio/mix-nomusic.wav`.

4. **Step 4 — Visual Preview Gate (MANDATORY)**
   Never run a full video render before inspecting the generated stills and covers:
   ```bash
   node pipeline/cli.mjs preview <slug>
   ```
   - Inspect `shows/<slug>/out/stills-grid.jpg` and `shows/<slug>/out/cover-pair.jpg`.
   - Or open `shows/<slug>/lightbox.html` over local HTTP to scrub frames (`-1f/+1f`) and toggle Safe-Zone guides.

5. **Step 5 — Profile-Scaled Video Render & Verification**
   - **Mobile / Termux** (`540×960 @ 24fps`, 1 worker, fast software WebGL2):
     ```bash
     node pipeline/cli.mjs render <slug>
     ```
   - **PC / PC-Ultra** (`1080×1920 @ 30fps` 3 workers, or `1440×2560 @ 60fps` 4 workers, 2K textures, `2048px` shadows, `24–36`-tap DoF, BT.709 `crf 14–16`):
     ```bash
     node pipeline/cli.mjs render <slug> --profile pc
     node pipeline/cli.mjs render <slug> --profile pc-ultra
     ```
   - Verify `out/final.mp4` via `ffprobe` and inspect `out/contact-sheet.jpg` before delivering.

## Quick Reference

| Aspect | Available Options |
|---|---|
| **Engines** | `remix3d` *(default — Lit 2D Hand-Inked Cards + Two-Tone 3D World + InkPass/DoF/Bloom)*, `three3d` *(Polyfork `.glb` 3D)*, `2d` *(legacy 2D canvas)* |
| **Render Profiles** | `auto`, `mobile` / `termux` (`540p@24`), `pc` (`1080p@30`, 3 workers), `pc-ultra` (`1440p@60`, 4 workers) |
| **Stage Sets** | `living-room`, `kitchen-chaos`, `spotlight-stage`, `hollow-vault`, `mind-chalkboard` |
| **Lighting Moods** | `cuphead-sun`, `cuphead-stage`, `hollow-lantern`, `sketch-blueprint` |
| **Cast (`remix3d`)** | `tabby-cat`, `lantern-knight`, `nervous-human`, `floppy-hound` |
| **Accessories & FX** | `monocle`, `glasses`, `crown`, `cloak` / `comic-burst`, `speed-lines`, `letterbox` |
| **Local Render** | `node pipeline/cli.mjs render <slug> [--profile auto\|mobile\|pc\|pc-ultra]` |
| **Cloud / School Mode** | `bridge pull` → `voice` → `sound` → `cloud-pack <slug>` *(separate snapshots + Python bundle)* → `bridge push <slug>` → `bridge pull-renders` → `mux <slug>` ([references/cloud-bridge-workflow.md](references/cloud-bridge-workflow.md)) |
| **PC / GitHub Master Mode** | Monorepo `MY-Co-work` (`roblox/` + `inkboil/`): `pc-prep <slug> --profile pc` → approve snapshots → `pc-push <slug>` → PC Antigravity IDE `git pull && cd inkboil && node pipeline/cli.mjs pc-run` → publish ([references/pc-github-workflow.md](references/pc-github-workflow.md)) |
| **Voice Presets** | `kid-bright` *(default)*, `kid-playful`, `kid-soft`, `story-warm` |
