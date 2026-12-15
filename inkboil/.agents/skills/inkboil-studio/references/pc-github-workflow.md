# PC / GitHub / Antigravity IDE Workflow (Full-Quality Master Mode)

Use this workflow alongside [cloud-bridge-workflow.md](cloud-bridge-workflow.md) to run **2 separate versions** of each episode cleanly:

- **Version 1 — Mobile / Cloud Version (School / Away from PC):**
  `bridge pull` → Termux audio + separate snapshots + `cloud-pack` → `bridge push` → Gemini Python (`Pillow + NumPy + OpenCV`, no `ffmpeg`) silent MP4 → Termux `mux <slug>`.
- **Version 2 — PC Master Version (GitHub → PC Antigravity IDE + FFmpeg):**
  `pc-prep <slug>` (separate preview snapshots + `PC_RENDER_JOB.json` + `PUBLISH_METADATA.json`) → user inspects & approves → `pc-push <slug>` pushes approved show to GitHub → PC Antigravity IDE runs `git pull` + `pc-run` → full 3D WebGL2 + FFmpeg audio master (`1080p@30` or `2K 1440×2560 @ 60fps`) → distribute to YouTube Shorts, TikTok, and Instagram Reels using `PUBLISH_METADATA.json`.

## Exact PC Master Command Sequence

### On Termux CLI (After `bridge pull` + `init` + `voice` + `sound`)
```bash
# 1. Prep PC-spec job (default: pc 1080x1920@30fps, or --profile pc-ultra for 2K 60fps)
#    Also generates SEPARATE preview snapshots in out/snapshots/ & Download/ANIMATION/output/<slug>/snapshots/
node pipeline/cli.mjs pc-prep <slug> --profile pc

# 2. User reviews separate snapshots. Once approved, push ONLY verified snapshots + approved job to MY-Co-work:
node pipeline/cli.mjs pc-push <slug>
```

> **Note:** Both studios share the single GitHub monorepo `git@github.com:supakan1223-ui/MY-Co-work.git` with two top-level folders: `roblox/` and `inkboil/`. `pc-push` auto-detects the monorepo root (`MY-Co-work/`) and excludes `*.mp4`, `*.wav`, `out/cloud/`, and `bridge/` via root `.gitignore`.

### On PC Antigravity IDE (At Home / Desktop GPU)
```bash
git pull
cd inkboil
node pipeline/cli.mjs pc-run        # picks next approved job from pc-queue/QUEUE.json automatically
# or target a specific episode:
node pipeline/cli.mjs pc-run <slug> --profile pc-ultra
```

What `pc-run` does automatically:
1. Rebuilds `audio/voice.wav` (`kid-bright`) and `audio/mix.wav` (`-13 LUFS` EBU R128 + `-11 dB` voice ducking) if `.wav` files are absent after `git pull`.
2. Renders full PC-quality WebGL2 `remix3d` (`3–4` parallel CDP Chromium workers, `1024–2048px` textures, `2048px` shadow maps, `24–36`-tap DoF bokeh, watercolor `wetEdge`, `HalfFloat` post-FX) directly into FFmpeg BT.709 `libx264`.
3. Produces audio-included `shows/<slug>/out/final.mp4`, `out/final-nomusic.mp4`, `out/cover-pair.jpg`, and `out/contact-sheet.jpg`.
4. Marks `PC_RENDER_JOB.json` & `pc-queue/QUEUE.json` as `rendered-ready-to-publish` so Antigravity IDE can read `shows/<slug>/PUBLISH_METADATA.json` and distribute to YouTube Shorts, TikTok, and Instagram Reels.

## Gemini Cloud vs PC Master Spec Comparison

| Spec Item | Gemini Cloud Render (Python + Termux `mux`) | PC / Antigravity IDE Master (`pc` / `pc-ultra`) |
|---|---|---|
| **Resolution / FPS** | `1080×1920 @ 30fps` *(default; configurable)* | `1080×1920 @ 30fps` (`pc`) / `1440×2560 @ 60fps` (`pc-ultra`) |
| **Raw Output Before Mux** | Silent `mp4v` `.mp4` *(no ffmpeg on cloud)* | Native FFmpeg `libx264` High Profile `crf 14–16`, `BT.709` |
| **Final Output After Audio** | Termux `mux`: H.264 `BT.709` `crf 17` + AAC `192k` | Native `crf 14–16` `slow` preset + AAC `192k` + `nomusic` |
| **3D Camera / Lighting** | 2.5D animated camera (`warpAffine`) over pre-baked 3D plates + live sprites/mouths/spores | True live 3D perspective/parallax every single frame (`twoTone`, dynamic shadows, DoF bokeh, `InkPass` boil, `wetEdge`) |
| **Best Use Case** | Fast shipping from phone at school without a PC | Highest-clarity flagship masters & multi-platform publishing |
