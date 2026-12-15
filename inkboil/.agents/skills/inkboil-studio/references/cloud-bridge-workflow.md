# School / Cloud Bridge Workflow (No-PC Mode)

Use this workflow when away from a PC (e.g., at school on Android Termux) to divide work cleanly between **Gemini (story + cloud pure-Python rendering)** and **Termux CLI (Thai voice/foley + `remix3d` layered snapshots & asset packing + FFmpeg audio muxing)**.

## Architecture (`gdrive:AI_BRIDGE/inkboil/`)

```text
AI_BRIDGE/inkboil/
├── inbox/              ◀── Gemini uploads SCRIPT_<slug>.txt (or Google Doc)
├── outbox/<slug>/      ──▶ Termux pushes verified snapshots/ + CLOUD_BUNDLE_<slug>.zip + render_<slug>.py
└── renders/            ◀── Gemini uploads silent_<slug>.mp4 (rendered via Pillow+NumPy+OpenCV, NO ffmpeg)
```

*Separate from `AI_BRIDGE/` root so `roblox-story-studio` scripts and renders never collide.*

## Why This Architecture Works Reliably
1. **Gemini Cloud sandbox has `Pillow + NumPy + OpenCV` but NO `ffmpeg` and often lacks Thai `libraqm` shaping.**
   - Termux pre-renders the rich `remix3d` 3D background plates (`bg_XX.jpg`), variable-width hand-inked character mouth/blink PNG sprites (`actor_XX_YY_m0..m3/blink.png`), and HarfBuzz-shaped Thai word-wrapped caption PNGs (`cap_KK.png`) inside Chromium.
   - Gemini runs the self-contained `render_<slug>.py` (zero `ffmpeg`, uses `cv2.VideoWriter`) to animate camera pan/zoom/shake, squash-and-stretch breathing, lip-sync mouth switching, drifting spores, speed-lines, transitions, and film grain at `1080×1920 @ 30fps`.
2. **Separate Snapshots + Anti-Mismatch `BUILD_ID` Guard:**
   - `cloud-pack` outputs **every shot and cover as a separate image** in `out/snapshots/` (`cover-v1.jpg`, `cover-v2.jpg`, `01_<id>.jpg`, ...) and mirrors them to `/storage/emulated/0/Download/ANIMATION/output/<slug>/snapshots/` alongside `SNAPSHOT_INDEX.txt`.
   - `show.toon.json`, `audio/timing.json`, and `audio/mouth-curve.json` are hashed into a 12-char `BUILD_ID` stamped into `VERIFY_MANIFEST.json` and `render_<slug>.py`.
   - `bridge push <slug>` refuses to upload if any snapshot is missing, `show.toon.json` was edited after packing, or `BUILD_ID`/SHA-256 differs.

## Exact Step-by-Step Commands

```bash
# 0. One-time remote bridge setup
node pipeline/cli.mjs bridge init

# 1. Pull scripts written by Gemini from Google Drive
node pipeline/cli.mjs bridge pull

# 2. Scaffold show & convert script to shows/<slug>/show.toon.json (engine: remix3d)
node pipeline/cli.mjs init <slug> --title "ถ้าสมมุติว่า..."

# 3. Synthesize bright child-like Thai voiceover & adaptive foley/music on Termux
node pipeline/cli.mjs voice <slug> --preset kid-bright
node pipeline/cli.mjs sound <slug>

# 4. Generate SEPARATE snapshots + verified pure-Python cloud render bundle
node pipeline/cli.mjs cloud-pack <slug>

# 5. Inspect separate snapshots first, then push verified bundle to gdrive:AI_BRIDGE/inkboil/outbox/<slug>/
node pipeline/cli.mjs bridge push <slug>

# 6. [In Gemini Chat] Extract CLOUD_BUNDLE_<slug>.zip & run render_<slug>.py -> silent_<slug>.mp4
#    Save silent_<slug>.mp4 into Google Drive folder AI_BRIDGE/inkboil/renders/

# 7. Pull silent cloud video & mux with audio/mix.wav via Termux FFmpeg -> out/final.mp4
node pipeline/cli.mjs bridge pull-renders
node pipeline/cli.mjs mux <slug>
```
