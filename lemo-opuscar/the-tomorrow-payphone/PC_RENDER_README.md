# PC Render Guide — ตู้โทรศัพท์ที่โทรหาพรุ่งนี้ได้ (The Tomorrow Payphone)

โปรเจกต์ 9:16 Blocky 3D (Three.js + Lemo-Opuscar) พร้อมเสียงมิกซ์ `-14.0 LUFS` (`out/mix_master.m4a`) และซับไทย (`subtitles.srt`)

## วิธีเรนเดอร์บนคอม (Windows / macOS / Linux)

ต้องมี **Node.js 20+** และ **ffmpeg** บนเครื่อง:

1. ดึงโค้ดล่าสุดจาก GitHub:
   ```sh
   git pull origin main
   ```
2. เข้าโฟลเดอร์โปรเจกต์ แล้วสั่งเรนเดอร์:
   - **Windows (ดับเบิลคลิกหรือรันใน Terminal):**
     ดับเบิลคลิก `RENDER_ON_PC.bat` หรือรัน:
     ```bat
     cd lemo-opuscar\the-tomorrow-payphone
     node pc-render.mjs
     ```
   - **macOS / Linux:**
     ```sh
     cd lemo-opuscar/the-tomorrow-payphone
     node pc-render.mjs
     ```

สคริปต์จะติดตั้ง `playwright-core` + `three` + `chromium-headless-shell` ให้อัตโนมัติในครั้งแรก ทดสอบ WebGL แล้วเรนเดอร์ Full HD `1080×1920 30fps` และรวมเสียงออกมาเป็นไฟล์:
- `lemo-opuscar/the-tomorrow-payphone/the-tomorrow-payphone.mp4`
- `lemo-opuscar/the-tomorrow-payphone/subtitles.srt`

*(ตัวเลือกเพิ่มเติม: `node pc-render.mjs --fps 24 --workers 6`)*

## เปลี่ยนเป็นเสียงพากย์จาก Google AI Studio ภายหลัง (ถ้ามี)
1. นำไฟล์เสียง `.wav` (1 ไฟล์ หรือโฟลเดอร์ `b01.wav..b10.wav`) ไปรันคำสั่งสร้างไทม์ไลน์ + มิกซ์ใหม่:
   ```sh
   node scripts/build_voice.mjs --audio /path/to/voice
   python3 mix.py
   node pc-render.mjs
   ```
