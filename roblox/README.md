# Roblox Story Studio (Phone Termux ↔ PC Antigravity IDE)

โปรเจกต์รวมร่าง **สกิล + 3 เอนจิน 3D สไตล์ Roblox** สำหรับสร้างคลิปสั้น 9:16 พากย์ไทยแบบ **Co-Work ข้ามเครื่อง** ระหว่าง **มือถือ (Termux)** กับ **คอมพิวเตอร์ (Antigravity IDE)**

- **Skill หลักที่รวมไว้ในตัว:** `.agents/skills/roblox-story-studio/` (Antigravity IDE โหลดให้อัตโนมัติทันทีที่เปิดโฟลเดอร์โปรเจกต์นี้)
- **3 เอนจินในโปรเจกต์เดียว:**
  1. `engines/roblox-reels/` — **#3 (หลัก):** Three.js Toon + เส้นขอบหมึกดำ + หน้าวาด 2D + สติกเกอร์
  2. `engines/roblox-shorts/` — **#1:** โลก 3D + เงาจริง + โมเดล Polyfork + ลิปซิงค์
  3. `engines/roblox-style-video/` — **#2:** R6 Software Rasterizer (ไม่ใช้ Chromium) + AI Prompt Compiler

---

## 1. นำขึ้น GitHub ครั้งแรก (ทำบนมือถือ Termux หรือคอม)

1. สร้าง **Private Repository** เปล่าบน GitHub (เช่นชื่อ `roblox-story-studio` — ไม่ต้องติ๊ก README / .gitignore)
2. ในโฟลเดอร์ `roblox-story-studio` รันคำสั่ง:
   ```bash
   git remote add origin https://github.com/supakan1223-ui/MY-Co-work.git
   git push -u origin main
   ```

---

## 2. ติดตั้งบนคอมพิวเตอร์ (Windows / macOS / Linux + Antigravity IDE)

1. โคลน Repo แล้วเปิดใน Antigravity IDE:
   ```bash
   git clone https://github.com/supakan1223-ui/MY-Co-work.git
   cd MY-Co-work
   ```
2. ติดตั้ง Dependencies:
   - Node.js 20+:
     ```bash
     npm install
     npm run build:reels
     ```
   - Python `edge-tts` สำหรับพากย์ไทย + `ffmpeg`:
     ```bash
     pip install edge-tts
     ```
     *(ติดตั้ง `ffmpeg` เพิ่มใน PATH เช่น `winget install Gyan.FFmpeg` บน Windows หรือ `brew install ffmpeg` บน Mac)*
3. *(ทางเลือก)* ติดตั้งสกิลแบบ **Global** ให้ใช้ได้ทุกโปรเจกต์ใน Antigravity IDE:
   ```bash
   npm run install-skill
   ```
   *(หรือแตกไฟล์ `roblox-story-studio-skill.zip` ไปวางไว้ที่ `~/.gemini/config/skills/roblox-story-studio/`)*
4. เช็กความพร้อมเครื่อง:
   ```bash
   npm run check-platform
   npm test
   ```
   จะเห็น `"profile": "pc"` พร้อมค่าเรนเดอร์ระดับ PC (`30 fps`, `glScale: 1.0`, `shadow: 2048`, `workers: 4`) อัตโนมัติ

---

## 3. วิธี Co-Work มือถือ ↔ คอม (ไม่เปลืองพื้นที่ GitHub)

### ฝั่งมือถือ (Termux): คิดเรื่อง + พากย์ + HTML พรีวิว
```bash
node scripts/gen-thai-voice.mjs --story stories/<slug>/story.json --voice th-TH-NiwatNeural --rate +10% --tempo 1.0
node engines/roblox-reels/render.mjs --stills 0,45,90,135 --stills-dir stories/<slug>/stills
node scripts/build-preview-html.mjs --story stories/<slug>

git add stories/<slug>
git commit -m "feat(story): add <slug> script, thai voice, and html preview"
git push
```

### ฝั่งคอม (Antigravity IDE): ดึงงานแล้วเรนเดอร์คลิปเต็ม 1080×1920 30fps แบบไวๆ
```bash
git pull
npm run build:reels
node engines/roblox-reels/render.mjs --frames 1200 --fps 30 --audio stories/<slug>/voice/voice.mp3 --out stories/<slug>/out/video.mp4
```

> ไฟล์ `.gitignore` ตั้งไว้ไม่ให้ `node_modules/`, `out/frames/`, และ `.mp4` หลุดขึ้น GitHub เพื่อความเร็วและเบาในการซิงก์ข้ามเครื่องครับ

---

## 4. ระบบ Gemini Bridge (รับ-ส่งบทผ่าน Google Drive ด้วย `rclone`)

ใช้สำหรับเชื่อมต่อรับ-ส่งไฟล์ระหว่าง Termux CLI กับ Gemini ผ่าน Google Drive (`gdrive`):

- `bridge/inbox/` — รับไฟล์บท `SCRIPT_*` จาก Google Drive (แปลง Google Doc เป็น `.txt` อัตโนมัติ)
- `bridge/outbox/` — ส่งไฟล์สกิล (`CLI_SKILLS.txt`) และรายงานสถานะ (`CLI_STATUS.txt`) ขึ้น `gdrive:AI_BRIDGE`
- `./bridge/pull.sh` — ดึงบทใหม่จาก `gdrive:` ลง `bridge/inbox/`
- `./bridge/push.sh` — ส่งไฟล์จาก `bridge/outbox/` ขึ้น `gdrive:AI_BRIDGE`

### กฎการทำงานของ Agent
1. เมื่อสั่ง **"ดึงงานจาก Gemini"** ให้รัน `./bridge/pull.sh` อ่านไฟล์ล่าสุดใน `bridge/inbox/` และทำตาม `CLI Directive` ในบท (เลือกใช้สกิลแอนิเมชันที่เหมาะสมเอง) แล้วทำงานต่อ
2. เมื่อทำงานเสร็จหรือต้องการแจ้งข้อมูลกลับให้ Gemini ให้เขียนสรุปลง `bridge/outbox/CLI_STATUS.txt` แล้วรัน `./bridge/push.sh`
