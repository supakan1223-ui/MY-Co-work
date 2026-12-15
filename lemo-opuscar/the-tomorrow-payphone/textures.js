// Procedural voxel/pixel textures and expressive Roblox-style face canvases
import { mulberry, clamp } from '/core/lib.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toNearestTex(THREE, canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createTexturePack(THREE) {
  // 1. Damp brick wall (32x32 pixel blocks)
  const brickC = makeCanvas(32, 32);
  {
    const g = brickC.getContext('2d');
    const rnd = mulberry(101);
    g.fillStyle = '#241c1b';
    g.fillRect(0, 0, 32, 32);
    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * 4;
      for (let col = -1; col < 5; col++) {
        const v = Math.floor(rnd() * 24);
        const moss = rnd() < 0.14;
        g.fillStyle = moss
          ? `rgb(${38 + v},${54 + v},${36})`
          : `rgb(${68 + v},${34 + Math.floor(v * 0.5)},${30 + Math.floor(v * 0.4)})`;
        g.fillRect(col * 8 + off + 1, row * 4 + 1, 7, 3);
      }
    }
  }

  // 2. Wet asphalt (32x32)
  const asphaltC = makeCanvas(32, 32);
  {
    const g = asphaltC.getContext('2d');
    const rnd = mulberry(202);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const v = 20 + Math.floor(rnd() * 14);
        g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  // 3. Peeling mint-green apartment corridor concrete (32x32)
  const mintC = makeCanvas(32, 32);
  {
    const g = mintC.getContext('2d');
    const rnd = mulberry(303);
    g.fillStyle = '#759f90';
    g.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 64; i++) {
      const x = Math.floor(rnd() * 32);
      const y = Math.floor(rnd() * 32);
      const w = 1 + Math.floor(rnd() * 3);
      const h = 1 + Math.floor(rnd() * 3);
      g.fillStyle = rnd() < 0.35 ? '#4c5753' : '#8cb3a4';
      g.fillRect(x, y, w, h);
    }
    // Lower grime band
    g.fillStyle = 'rgba(30,38,34,0.38)';
    g.fillRect(0, 24, 32, 8);
  }

  // 4. Rooftop cracked concrete + gravel (32x32)
  const roofC = makeCanvas(32, 32);
  {
    const g = roofC.getContext('2d');
    const rnd = mulberry(404);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const v = 54 + Math.floor(rnd() * 20);
        g.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
        g.fillRect(x, y, 1, 1);
      }
    }
    g.fillStyle = '#2d3036';
    for (let i = 0; i < 12; i++) {
      g.fillRect(Math.floor(rnd() * 28), Math.floor(rnd() * 28), 4, 1);
    }
  }

  // 5. Brushed stainless steel tank (32x32)
  const steelC = makeCanvas(32, 32);
  {
    const g = steelC.getContext('2d');
    const rnd = mulberry(505);
    for (let y = 0; y < 32; y++) {
      const band = y % 8 === 0 ? -18 : 0;
      const v = 152 + band + Math.floor(rnd() * 14);
      g.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      g.fillRect(0, y, 32, 1);
    }
  }

  // 6. Zebra crosswalk (32x32)
  const crossC = makeCanvas(32, 32);
  {
    const g = crossC.getContext('2d');
    g.fillStyle = '#2c3038';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#eceef2';
    for (let x = 2; x < 30; x += 7) {
      g.fillRect(x, 4, 4, 24);
    }
  }

  // 7. Office floor tile (16x16)
  const officeFloorC = makeCanvas(16, 16);
  {
    const g = officeFloorC.getContext('2d');
    g.fillStyle = '#d8d4c8';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#c5c0b2';
    g.fillRect(0, 0, 8, 8);
    g.fillRect(8, 8, 8, 8);
  }

  // 8. Wood desk (16x16)
  const woodC = makeCanvas(16, 16);
  {
    const g = woodC.getContext('2d');
    const rnd = mulberry(606);
    g.fillStyle = '#a87544';
    g.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y += 2) {
      g.fillStyle = rnd() > 0.5 ? '#966335' : '#b78350';
      g.fillRect(0, y, 16, 1);
    }
  }

  // 9. Building facade windows (16x32)
  const cityWinC = makeCanvas(16, 32);
  {
    const g = cityWinC.getContext('2d');
    const rnd = mulberry(707);
    g.fillStyle = '#0d1322';
    g.fillRect(0, 0, 16, 32);
    for (let y = 2; y < 30; y += 4) {
      for (let x = 2; x < 14; x += 4) {
        const lit = rnd();
        if (lit < 0.28) {
          g.fillStyle = lit < 0.12 ? '#ffd27d' : '#7cc8ff';
          g.fillRect(x, y, 2, 2);
        } else {
          g.fillStyle = '#182238';
          g.fillRect(x, y, 2, 2);
        }
      }
    }
  }

  // 10. Office wall clock face (64x64 -> 09:00)
  const clockC = makeCanvas(64, 64);
  {
    const g = clockC.getContext('2d');
    g.fillStyle = '#f4f6fa';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#1e2430';
    g.lineWidth = 5;
    g.strokeRect(3, 3, 58, 58);
    g.fillStyle = '#1e2430';
    // Ticks at 12, 3, 6, 9
    g.fillRect(30, 7, 4, 7);
    g.fillRect(50, 30, 7, 4);
    g.fillRect(30, 50, 4, 7);
    g.fillRect(7, 30, 7, 4);
    // Hour hand pointing left (9), minute hand pointing up (12)
    g.fillRect(14, 30, 18, 4);
    g.fillStyle = '#d62828';
    g.fillRect(31, 12, 3, 21);
    g.fillRect(29, 29, 6, 6);
  }

  // 11. Door number plaques ("402", "403", "404")
  function makeDoorTex(num) {
    const c = makeCanvas(64, 128);
    const g = c.getContext('2d');
    g.fillStyle = '#536267';
    g.fillRect(0, 0, 64, 128);
    g.fillStyle = '#3f4b4f';
    g.fillRect(6, 8, 52, 50);
    g.fillRect(6, 70, 52, 50);
    g.fillStyle = '#e8ecf0';
    g.fillRect(18, 22, 28, 16);
    g.fillStyle = '#182026';
    g.font = 'bold 12px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(num, 32, 30);
    // Doorknob
    g.fillStyle = '#c8a656';
    g.fillRect(48, 62, 6, 6);
    return toNearestTex(THREE, c, 1, 1);
  }

  // 12. Payphone small green LCD screen
  const payLcdC = makeCanvas(64, 32);
  {
    const g = payLcdC.getContext('2d');
    g.fillStyle = '#0f2818';
    g.fillRect(0, 0, 64, 32);
    g.fillStyle = '#48ff8a';
    g.font = 'bold 18px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('23:55', 32, 16);
  }

  return {
    brick: toNearestTex(THREE, brickC, 4, 3),
    asphalt: toNearestTex(THREE, asphaltC, 6, 12),
    mint: toNearestTex(THREE, mintC, 3, 2),
    roof: toNearestTex(THREE, roofC, 6, 6),
    steel: toNearestTex(THREE, steelC, 4, 2),
    crosswalk: toNearestTex(THREE, crossC, 1, 1),
    officeFloor: toNearestTex(THREE, officeFloorC, 8, 8),
    wood: toNearestTex(THREE, woodC, 1, 1),
    cityWin: toNearestTex(THREE, cityWinC, 2, 4),
    clock: toNearestTex(THREE, clockC, 1, 1),
    payLcd: toNearestTex(THREE, payLcdC, 1, 1),
    door402: makeDoorTex('402'),
    door403: makeDoorTex('403'),
    door404: makeDoorTex('404'),
  };
}

// Expressive Roblox-style face texture (128x128) updated deterministically per frame
export function updateFaceCanvas(canvas, opts = {}) {
  const {
    mood = 'curious',      // curious | smirk | confused | shock | panic | relieved | horror | cold_double | wet_shock
    blink = 0,             // 0..1
    mouth = 0,             // 0..1 speaking openness
    lookX = 0,             // -1..1
    lookY = 0,             // -1..1
    glasses = false,
    sweat = false,
    skinColor = '#f2c8a0',
    pale = 0,              // 0..1 horror paleness
  } = opts;

  const g = canvas.getContext('2d');
  const W = 128, H = 128;

  // Skin fill (pale shift during Beat 9/10 horror)
  g.fillStyle = pale > 0.2 ? '#d7d5cc' : skinColor;
  g.fillRect(0, 0, W, H);

  // Subtle dark under-eye circles (characteristic of Win / Double)
  g.fillStyle = 'rgba(70, 58, 72, 0.25)';
  g.fillRect(22, 66, 26, 7);
  g.fillRect(80, 66, 26, 7);

  const lx = Math.round(clamp(lookX, -1, 1) * 5);
  const ly = Math.round(clamp(lookY, -1, 1) * 4);

  // Eyes
  const eyeY = 52;
  const eyeH = blink > 0.65 ? 4 : mood === 'shock' || mood === 'horror' || mood === 'panic' ? 22 : mood === 'relieved' ? 4 : 18;

  if (mood === 'relieved' || blink > 0.65) {
    g.fillStyle = '#181a20';
    g.fillRect(26, eyeY + 4, 22, 5);
    g.fillRect(80, eyeY + 4, 22, 5);
  } else {
    // Sclera whites on big shock/horror/cold_double
    if (mood === 'shock' || mood === 'horror' || mood === 'panic' || mood === 'cold_double') {
      g.fillStyle = '#ffffff';
      g.fillRect(24, eyeY - 6, 26, eyeH);
      g.fillRect(78, eyeY - 6, 26, eyeH);
    }
    const pupilW = mood === 'horror' ? 9 : mood === 'cold_double' ? 11 : 14;
    const pupilH = mood === 'horror' ? 10 : mood === 'cold_double' ? 12 : 16;
    g.fillStyle = '#111319';
    g.fillRect(37 - pupilW / 2 + lx, eyeY + 4 - pupilH / 2 + ly, pupilW, pupilH);
    g.fillRect(91 - pupilW / 2 + lx, eyeY + 4 - pupilH / 2 + ly, pupilW, pupilH);
    // Specular catchlight (removed on cold_double for dead stare!)
    if (mood !== 'cold_double') {
      g.fillStyle = '#ffffff';
      g.fillRect(33 + lx, eyeY - 2 + ly, 4, 4);
      g.fillRect(87 + lx, eyeY - 2 + ly, 4, 4);
    }
  }

  // Eyebrows (expressive tilt!)
  g.fillStyle = '#1b1d24';
  if (mood === 'curious' || mood === 'confused') {
    g.fillRect(22, 34, 26, 6);
    g.fillRect(78, 30, 26, 6); // raised right brow
  } else if (mood === 'smirk') {
    g.fillRect(22, 35, 26, 6);
    g.fillRect(78, 31, 26, 6);
  } else if (mood === 'shock' || mood === 'panic' || mood === 'horror' || mood === 'wet_shock') {
    // Worried/terrified upturned inner brows (V inverted: outer lower, inner higher)
    g.save();
    g.translate(35, 32); g.rotate(-0.28); g.fillRect(-13, -3, 26, 6); g.restore();
    g.save();
    g.translate(93, 32); g.rotate(0.28); g.fillRect(-13, -3, 26, 6); g.restore();
  } else if (mood === 'cold_double') {
    g.fillRect(22, 36, 26, 6);
    g.fillRect(78, 36, 26, 6);
  } else {
    g.fillRect(22, 36, 26, 5);
    g.fillRect(78, 36, 26, 5);
  }

  // Mouth
  g.fillStyle = '#1d1418';
  const openH = Math.round(mouth * 10);
  if (mood === 'smirk') {
    g.fillRect(46, 88, 30, 6);
    g.fillRect(74, 83, 8, 6);
  } else if (mood === 'cold_double') {
    // Unsettling calm half-smile
    g.fillRect(44, 88, 34, 5);
    g.fillRect(76, 84, 9, 5);
  } else if (mood === 'relieved') {
    g.fillRect(48, 86, 32, 5);
    g.fillRect(44, 83, 5, 4);
    g.fillRect(79, 83, 5, 4);
  } else if (mood === 'panic' || mood === 'horror' || mood === 'wet_shock') {
    g.fillStyle = '#291015';
    g.fillRect(46, 82, 36, 14 + openH);
    g.fillStyle = '#f2f2f2';
    g.fillRect(50, 82, 28, 4); // upper teeth
  } else if (mood === 'shock') {
    g.fillRect(52, 84, 24, 14 + openH);
  } else if (mood === 'confused') {
    g.fillRect(48, 88, 28, 6);
  } else {
    g.fillRect(48, 87, 30, 5 + Math.round(openH * 0.7));
  }

  // Sweat drop
  if (sweat) {
    g.fillStyle = '#8be4ff';
    g.fillRect(108, 32, 8, 12);
    g.fillRect(110, 28, 4, 4);
  }

  // Round glasses for Pond
  if (glasses) {
    g.strokeStyle = '#151820';
    g.lineWidth = 4;
    g.strokeRect(20, 42, 34, 26);
    g.strokeRect(74, 42, 34, 26);
    g.fillStyle = '#151820';
    g.fillRect(54, 51, 20, 4);
  }
}
