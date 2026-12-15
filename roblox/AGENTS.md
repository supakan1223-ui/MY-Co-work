# Roblox Story Studio — Workspace Rules

Always follow these workspace conventions on both **PC Antigravity IDE** and **Android Termux (`agy` CLI)**:

1. **Use the Fused Skill:** Activate `roblox-story-studio` (`.agents/skills/roblox-story-studio/SKILL.md`) for all Roblox story scripting, voiceover, HTML preview, and rendering tasks.
2. **Direct-to-Render Default:** Skip `preview.html` and keyframe-still approval gates unless the user explicitly asks for a preview. Go straight from script + Thai voice + animated 3D scene to rendering (or pushing to GitHub for PC rendering).
3. **Articulate Thai Voice:** Always generate Thai voiceovers via `node scripts/gen-thai-voice.mjs` with `--rate +10% --tempo 1.0` (clear pronunciation; never stack speed multipliers via FFmpeg `atempo`). Keep Thai font `Kanit` (`assets/fonts/`) and Unicode token regexes intact.
4. **Cross-Platform Rendering:** Always rely on `scripts/detect-platform.mjs` (`--profile auto`) so Termux uses `llvmpipe` safe flags and PC uses native hardware WebGL + multi-core speeds.
5. **Keep Git Clean & Lightweight:**
   - **Commit:** `story.json`, custom scene code, `voice/voice.mp3`, `voice/timing.json`, `stills/*.jpg`, `preview.html`, scripts, and docs.
   - **Never commit:** `node_modules/`, `**/out/`, raw frame JPG dumps, `bundle.js`, or `.mp4` video renders.
6. **Gemini Bridge (Google Drive via `rclone`):**
   - เมื่อผู้ใช้สั่ง **"ดึงงานจาก Gemini"** ให้รัน `./bridge/pull.sh` อ่านไฟล์ล่าสุดใน `bridge/inbox/` แล้วทำตาม `CLI Directive` ในบท (เลือกสกิลแอนิเมชันที่เหมาะสมจากที่มีในเครื่องและทำงานต่อตามขั้นตอนของสตูดิโอ)
   - เมื่อทำงานเสร็จหรือต้องการแจ้งข้อมูล/สถานะกลับให้ Gemini ให้เขียนสรุปลง `bridge/outbox/CLI_STATUS.txt` แล้วรัน `./bridge/push.sh`
