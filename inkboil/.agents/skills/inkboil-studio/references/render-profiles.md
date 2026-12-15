# Render Quality Profiles (`mobile` vs `pc` vs `pc-ultra`)

`inkboil-studio` automatically selects `mobile` when running on Android Termux and `pc` when running on Windows/macOS/Linux desktop, or can be overridden per command via `--profile <name>`.

## Profile Comparison Table

| Setting | `mobile` *(alias `termux`)* | `pc` *(Desktop GPU default)* | `pc-ultra` *(2K Cinema Master)* |
|---|---|---|---|
| **Final Video Resolution** | `540×960` | `1080×1920` | `1440×2560` |
| **Preview Stills Resolution** | `1080×1920` | `1080×1920` | `1440×2560` |
| **Frame Rate** | `24 fps` | `30 fps` | `60 fps` |
| **Concurrent CDP Workers** | `1` *(low RAM on phone)* | `3` *(parallel Chrome tabs)* | `4` *(parallel Chrome tabs)* |
| **3D World Texture Size** | `512×512` | `1024×1024` | `2048×2048` |
| **2D Character Card Scale** | `0.8×` (`614×1024`) | `1.15×` (`883×1472`) | `1.5×` (`1152×1920`) |
| **Shadow Map Resolution** | `512×512` | `2048×2048` | `2048×2048` |
| **Thin-Lens `LensBlur` DoF** | `12`-tap Vogel disc | `24`-tap Vogel disc | `36`-tap Vogel disc |
| **Highlight Bloom** | `8`-tap | `16`-tap | `24`-tap |
| **World InkPass AA** | `4` steps, 5-tap cross AA | `6` steps, `3×3` tent AA | `8` steps, `3×3` tent AA |
| **Watercolor Wet-Edge Pooling** | Off *(fast)* | On | On |
| **FBO Precision / WebGL AA** | `RGBA8` (`antialias: false`) | `HalfFloat` (`antialias: true`) | `HalfFloat` (`antialias: true`) |
| **FFmpeg Mastering** | `-preset medium -crf 19` | `-preset slow -crf 16` + BT.709 | `-preset slow -crf 14` + BT.709 |

## Commands

```bash
# Inspect active host detection and profile specs
node pipeline/cli.mjs spec
node pipeline/cli.mjs spec --profile pc-ultra

# On Android Termux (auto-selects mobile)
node pipeline/cli.mjs preview <slug>
node pipeline/cli.mjs render <slug>

# On Desktop PC (auto-selects pc; or upgrade to 2K 60fps master)
node pipeline/cli.mjs render <slug> --profile pc
node pipeline/cli.mjs render <slug> --profile pc-ultra
node pipeline/cli.mjs render <slug> --profile pc --workers 4 --fps 30
```

## Notes for Cross-Device Workflow (Phone -> PC)
1. Author script, voiceover (`kid-bright`), and stills QA quickly on **Termux (`mobile`)** using `preview` (~15–45s).
2. Copy `inkboil-studio/shows/<slug>/` to PC (or sync via Git/Drive).
3. Run `node pipeline/cli.mjs render <slug> --profile pc-ultra` on PC GPU to export the full `1440×2560 @ 60fps` BT.709 master in a fraction of the time!
