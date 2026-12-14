# Thai Voiceover & Shorts-Safe Captions

## Articulate Thai TTS Rules

- **Default Voice:** `th-TH-NiwatNeural` (warm male) or `th-TH-PremwadeeNeural` (clear female).
- **Articulate Speed ("ชัดถ้อยชัดคำ"):** Use `--rate +10% --tempo 1.0` (`+8%` to `+12%` range).
- **Avoid Audio Smearing:** Never stack high `edge-tts` rate (`+25%`) with FFmpeg `atempo=1.4`. Keep `TEMPO = 1.0`.
- **Natural Breath Gaps:** Use `beat.pause` (default `0.12s`, `0.25–0.40s` before a twist reveal) and write numbers as Thai words (`สาม`, `หกสิบ`) for clean pronunciation and subtitle splitting.
- **Command:**
  ```bash
  node scripts/gen-thai-voice.mjs --story stories/<slug>/story.json --voice th-TH-NiwatNeural --rate +10% --tempo 1.0
  ```

## Thai Font & Unicode Tokenization Fixes

- Bundled Thai fonts live in `assets/fonts/` (`Kanit-Bold.ttf`, `Kanit-Medium.ttf`) and `engines/roblox-shorts/fonts/`. Never use English-only fonts for Thai captions.
- Any keyword matching or subtitle word normalization MUST preserve Unicode letters and Thai tone/vowel marks using `/[^\p{L}\p{N}\p{M}']/gu` (implemented in `engines/roblox-shorts/lib/blocky/thai.js` via `normalizeToken`), NEVER `/[^a-z0-9']/g`.
- Provide explicit `tokens: ["ในเมืองนี้", "ห้ามหันหลัง"]` arrays per beat in `story.json` so Thai phrases segment at natural word boundaries rather than breaking mid-syllable.

## Shorts-Safe Caption Layout

- Keep caption baselines clear of YouTube Shorts / TikTok UI overlays: **68%–72% of frame height** (`y = 0.70 * H`), centered horizontally.
- Auto-fit caption width to **`W * 0.88`** max (`~950px` on `1080×1920`) so long Thai lines never clip off screen edges.
- Highlight 1–2 power keywords per phrase in yellow (`#ffd21f`) with thick black outline (`#000000`).
- Target audio loudness `-14 LUFS` (voice ducking BGM cleanly during dialogue).
