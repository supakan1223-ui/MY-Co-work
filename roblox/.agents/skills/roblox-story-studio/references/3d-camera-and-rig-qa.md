# 9:16 3D Camera Framing, R6 Rig Grounding & Visual QA

Reusable production rules for vertical 9:16 Three.js / WebGL 3D shorts (`1080×1920`, `aspect = 0.5625`).

## 1. 9:16 Vertical FOV Trap & Framing Distances

Three.js `PerspectiveCamera(fov, aspect)` defines **vertical FOV**. At `aspect = 0.5625`:

| Vertical FOV | Horizontal FOV | Framing Effect |
|---|---|---|
| `29°` | `16.7°` | Extreme macro — crops into neck/chest box (avoid!) |
| `46°` | `26.8°` | Tight — 16:9 distances become extreme face close-ups |
| **`52°–56°`** | **`31°–34°`** | **Recommended default** for 9:16 medium & wide shots |
| `60°–66°` | `36°–41°` | Wide chase / Vertigo dolly-zoom peak |

**Safe camera distances (for ~1.85m tall R6 character, 0.66m torso width):**
- **Solo medium shot (head-to-thighs):** `3.2–4.2m` away at `fov 52°–54°`
- **Two-shot (two characters side-by-side):** `4.0–5.0m` away at `fov 54°`
- **Street / vehicle / crowd wide shot:** `6.0–7.0m` away at `fov 54°`
- **Behind-back chase cam:** `4.0–4.5m` behind character at `fov 56°`
- **HUD safe bands:** Keep top `0–28%` (`y: 0..540`) clear for diegetic cards and bottom `75–85%` (`y: 1440..1630`) clear for Shorts-safe captions. Frame character heads in the middle `30–60%` band.

## 2. R6 / Blocky Character Rig & Grounding Rules

| Bug / Symptom | Root Cause | Fix Pattern |
|---|---|---|
| Front shirt/zipper pokes out character's back in chase shots | Decal box centered at `z = 0` with `depth > torsoDepth` | Use thin front-only slab: `depth = 0.02`, `z = torsoDepth / 2 + 0.004` |
| Feet float during `runPose` | `pelvisY = 0.80 + Math.abs(Math.cos(phase)) * 0.08` lifts hips at mid-stance | Dip hips on stride: `pelvisY = 0.82 * Math.cos(Math.abs(legAng) * 0.55) + 0.02 * (1 - Math.abs(s))` |
| Sitting character levitates with stiff angled legs | `pelvisY = 0.42`, `legX = -1.2` leaves hips 24cm above floor | Use grounded `sitPose`: `pelvisY: 0.20`, `legLX = legRX = -1.52`, splay `legLZ: +0.10, legRZ: -0.10` |
| Legs sink into stairs while climbing | Linear `lerp(0, topY, progress)` misaligned with step Z bounds | Compute `wy` directly from step geometry: `wz > zStart ? 0 : Math.min(topY, ((zStart - wz) / stepDepth) * stepRise + 0.12)` |
| Character clips booth post / sinks into plinth | `root.y = 0` on raised plinth (`h`), or `x/z` overlaps corner post | Stand on plinth (`root.y = plinthH`), center inside interior bounds, and keep camera-side doorway open (no front glass/post blocking face) |
| Held umbrella / pole slices through character's face | Prop child of `palmAnchor` inherits forward `armLX` rotation | Use modest lift (`armLX = -0.55`) and counter-rotate prop (`prop.rotation.x = -armLX - 0.12`) so canopy stays upright overhead |

### Reusable Grounded Pose Helpers

```js
export function runPose(phase, amp = 0.72) {
  const s = Math.sin(phase);
  const legAng = s * amp;
  const groundedY = 0.82 * Math.cos(Math.abs(legAng) * 0.55) + 0.02 * (1 - Math.abs(s));
  return {
    pelvisY: groundedY,
    torsoX: 0.18,
    torsoY: s * 0.12,
    headX: -0.08,
    armLX: -s * amp * 0.85,
    armLZ: 0.14,
    armRX: s * amp * 0.85,
    armRZ: -0.14,
    legLX: legAng,
    legRX: -legAng,
  };
}

export function sitPose(extra = {}) {
  return {
    pelvisY: 0.20,
    torsoX: -0.06,
    legLX: -1.52,
    legRX: -1.52,
    legLZ: 0.10,
    legRZ: -0.10,
    ...extra,
  };
}
```

## 3. Mandatory Visual QA Checklist (Before Claiming Complete)

1. Generate a contact sheet covering the entire timeline (skip `drawtext` on Windows if Fontconfig is unconfigured):
   ```bash
   ffmpeg -y -i out/video.mp4 -vf "fps=1/3.5,scale=270:480,tile=6x5" -frames:v 1 contact_sheet.jpg
   ```
2. Visually inspect every beat in `contact_sheet.jpg` + key close-up stills:
   - [ ] No face or head cropped by top/side edges or covered by HUD cards
   - [ ] No posts, walls, or props (umbrellas, doors) slicing through characters
   - [ ] Shoes grounded on floor, plinth, or stair steps (no floating or sinking)
   - [ ] Back-facing shots clean (no front shirt/zipper poking through torso)
   - [ ] Dark/night sets readable (sufficient hemisphere/rim fill to see silhouettes and hero props)
