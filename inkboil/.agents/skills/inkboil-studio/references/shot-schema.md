# Shot Sheet Schema (`show.toon.json`)

```json
{
  "slug": "my-show",
  "engine": "remix3d",
  "title": "ถ้าสมมุติว่า...",
  "coverTitle": "ถ้าสมมุติว่า...",
  "coverSub": "ฉลาดกว่าที่คิด?!",
  "voicePreset": "kid-bright",
  "coverActor": { "type": "tabby-cat", "palette": {} },
  "beats": [
    {
      "line": "ถ้าสมมุติว่า การ์ฟิวไม่ได้ขี้เกียจล่ะ?!",
      "say": "ถ้าสมมุติว่า การ์ฟิว ไม่ได้ขี้เกียจล่ะ",
      "tokens": ["ถ้าสมมุติว่า...", "การ์ฟิว", "ไม่ได้ขี้เกียจล่ะ?!"],
      "pause": 0.22
    }
  ],
  "shots": [
    {
      "id": "hook-stage",
      "beat": 0,
      "set": "spotlight-stage",
      "mood": "cuphead-stage",
      "enter": "iris-in",
      "exit": "cut",
      "camera3d": {
        "preset": "push-in",
        "from": [0.15, 1.35, 3.15],
        "to": [0.0, 1.15, 2.35],
        "lookAt": [0.05, 0.72, -0.15],
        "fov": 42
      },
      "bannerTitle": "ถ้าสมมุติว่า...",
      "bannerSub": "การ์ฟิวฉลาดกว่าที่คิด?!",
      "actors": [
        {
          "type": "tabby-cat",
          "model": "cat-option-b-base",
          "pos3d": [-0.08, 0, 0.15],
          "height3d": 1.05,
          "rotY": 0.18,
          "action": "smug-lean",
          "face": "smug",
          "lookAt": "camera",
          "accessory": "monocle",
          "cloak": false,
          "speaks": true
        }
      ],
      "fx": [
        { "type": "comic-burst", "x": 835, "y": 670, "text": "?!" },
        { "type": "speed-lines", "x": 540, "y": 860 }
      ],
      "sfx": [{ "name": "rubber-boing", "offset": 0.25, "gain": 0.5 }]
    }
  ]
}
```

## Available Options
- **Engines:** `remix3d` *(default — Lit 2D Hand-Inked Cards + Two-Tone 3D World + InkPass/DoF/Bloom)*, `three3d` *(Polyfork `.glb` 3D Toon + Ink Outline)*, `2d` *(legacy 2D procedural canvas)*
- **Cast (`remix3d`):** `tabby-cat`, `lantern-knight`, `nervous-human`, `floppy-hound`
- **3D Sets:** `living-room`, `kitchen-chaos`, `spotlight-stage`, `hollow-vault`, `mind-chalkboard`
- **Moods:** `cuphead-sun`, `cuphead-stage`, `hollow-lantern`, `sketch-blueprint`
- **Transitions (`enter` / `exit`):** `cut`, `iris-in`, `iris-out`, `fade-in`, `fade-out`
- **Starter GLB Models (`assets/models/`):**
  - Characters: `cat-option-b-base`, `lounging-cat-a35803`, `dog-base`, `leading-man-d3366a`, `slim-knight-base`
  - Props/Furniture: `lounge-sofa-c34b3e`, `armchair-980c7c`, `gilded-throne-chair-95cc12`, `crown-a4a427`, `silver-cloche-platter-25dd3e`, `wool-rug-ab2bd1`, `alcove-bookcase-83894d`, `flat-screen-television-97b1f3`, `cat-food-bowl-584f56`, `street-oil-lamp-d246ea`, `scribe-s-writing-table-968322`
- **Accessories:** `none`, `monocle`, `glasses`, `crown`, `cloak`
- **2D Comic FX Overlays:** `speed-lines`, `comic-burst`, `thought-lasagna`, `letterbox`
