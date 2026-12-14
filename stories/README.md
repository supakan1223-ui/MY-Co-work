# Stories Workspace (`stories/`)

สร้างโฟลเดอร์ย่อยตามชื่อเรื่อง เช่น `stories/02-dont-turn-around/`:

```text
stories/<slug>/
├── story.json        # บทพูดภาษาไทย + กฎของเมือง + ปม + แผนช็อต
├── stills/           # ภาพ Keyframe สำหรับเช็กมุมกล้องใน HTML Preview (push ขึ้น Git ได้)
├── voice/            # voice.mp3 + timing.json (cache/ ถูก ignore อัตโนมัติ)
├── preview.html      # หน้า HTML พรีวิวก่อนเรนเดอร์จริง (สร้างด้วย build-preview-html.mjs)
└── out/              # คลิป .mp4 และเฟรมดิบ (ถูก gitignore ไม่ต้อง push ขึ้น GitHub)
```
