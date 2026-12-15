# Engines Guide (3 Bundled Renderers)

## Engine #3 (Primary): `engines/roblox-reels`

**Look:** Toon shading, crisp black ink outlines, custom 2D drawn faces, comic stickers (`+1`, `???`, `!!!`).

1. Edit or duplicate scene modules under `engines/roblox-reels/hat/`.
2. Bundle browser script:
   ```bash
   npm run build:reels
   ```
3. **HTML-Preview-First Stills:**
   ```bash
   node engines/roblox-reels/render.mjs --stills 0,45,90,135,180 --stills-dir stories/<slug>/stills
   node scripts/build-preview-html.mjs --story stories/<slug>
   ```
4. **Full Video Render (auto PC or Termux):**
   ```bash
   node engines/roblox-reels/render.mjs --frames 900 --fps 30 --audio stories/<slug>/voice/voice.mp3 --out stories/<slug>/out/video.mp4
   ```

---

## Engine #1: `engines/roblox-shorts`

**Look:** 3D town environments (`places.js`), real shadows, mouth lip-sync, Polyfork `.glb` 3D props (tables, cars, houses).

1. Author scene module under `engines/roblox-shorts/scenes/` and config in `story.json`.
2. Download any needed Polyfork models with `node engines/roblox-shorts/pf.mjs search <term>` & `download <id>`.
3. Generate voice + lip-sync (`--mouth`), render preview stills via `render.mjs stills`, then build `preview.html`.
4. Full resilient render:
   ```bash
   node engines/roblox-shorts/scripts/safe_render.mjs --out ../../stories/<slug>/out/video.mp4
   ```

---

## Engine #2: `engines/roblox-style-video`

**Look:** Fast pure Node.js R6 software 3D rasterizer (zero Chromium needed) + strict anti-drift AI Video prompt compiler (Kling / Seedance / Hailuo / Wan / Sora / Runway).

1. See `engines/roblox-style-video/SKILL.md` and `engines/roblox-style-video/references/` for storyboard JSON schema and prompt anti-drift rules (4-finger Lego claw ban, smooth limb block lock).
2. Render animatic MP4 offline on CPU via `engines/roblox-style-video/scripts/` tools, then pair with `scripts/gen-thai-voice.mjs` and `scripts/build-preview-html.mjs`.
