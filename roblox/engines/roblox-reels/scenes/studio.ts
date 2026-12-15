import * as THREE from "three";
import { box, toon, canvasTex, ink, smooth, INK } from "../hat/kit";
import { Char, Expr } from "../hat/chars";

export type TimingWord = { word: string; start: number; end: number };
export type TimingLine = { index: number; text: string; start: number; end: number; words: TimingWord[] };
export type TimingData = { duration: number; lines: TimingLine[] };
export type StoryBeat = { id: number; label: string; line: string; tokens?: string[]; shot?: string; sticker?: string };
export type StoryData = { slug: string; title: string; beats: StoryBeat[] };

export type StudioDirector = {
  update: (t: number, camera: THREE.PerspectiveCamera) => void;
  overlay: (ctx: CanvasRenderingContext2D, t: number, W: number, H: number) => void;
};

type V3 = [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function camGlide(
  cam: THREE.PerspectiveCamera,
  lt: number,
  dur: number,
  p0: V3,
  p1: V3,
  l0: V3,
  l1: V3,
  opts: { shakeAmp?: number; shakeWindow?: [number, number] } = {}
) {
  const u = smooth(Math.min(1, Math.max(0, lt / Math.max(0.2, dur))));
  const p = lerp3(p0, p1, u);
  const l = lerp3(l0, l1, u);
  let sx = 0;
  let sy = 0;
  if (opts.shakeAmp && opts.shakeWindow) {
    const [sa, sb] = opts.shakeWindow;
    if (lt >= sa && lt <= sb) {
      const k = 1 - (lt - sa) / Math.max(0.05, sb - sa);
      sx = Math.sin(lt * 65) * opts.shakeAmp * k;
      sy = Math.cos(lt * 53) * opts.shakeAmp * k * 0.7;
    }
  }
  cam.position.set(p[0] + sx, p[1] + sy, p[2]);
  cam.lookAt(l[0] + sx * 0.5, l[1] + sy * 0.5, l[2]);
}

function makePillSprite(text: string, bg: string, fg: string, scaleW = 3.2, scaleH = 1.2) {
  const W = 512;
  const H = Math.round((512 * scaleH) / scaleW);
  const tex = canvasTex(W, H, (g) => {
    const r = Math.min(34, H * 0.35);
    g.fillStyle = bg;
    g.strokeStyle = INK;
    g.lineWidth = 14;
    g.beginPath();
    g.roundRect(10, 10, W - 20, H - 20, r);
    g.fill();
    g.stroke();

    g.fillStyle = fg;
    const fs =
      text.length <= 2
        ? Math.round(H * 0.66)
        : text.length <= 4
          ? Math.round(H * 0.56)
          : text.length <= 9
            ? Math.round(H * 0.44)
            : Math.round(H * 0.34);
    g.font = `700 ${fs}px "Kanit", "DejaVu Sans", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, W / 2, H / 2 + 2, W - 40);
  });
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  const sw = scaleW * 0.72;
  const sh = scaleH * 0.72;
  sp.scale.set(sw, sh, 1);
  sp.userData.baseScale = [sw, sh];
  sp.renderOrder = 20;
  return sp;
}

function bobBadge(sp: THREE.Sprite, x: number, y: number, z: number, gt: number, lt: number, phase = 0) {
  sp.visible = true;
  const pop = lt < 0.25 ? 0.55 + 0.45 * smooth(lt / 0.25) : 1;
  const [bw, bh] = (sp.userData.baseScale as [number, number]) || [2, 1];
  sp.scale.set(bw * pop, bh * pop, 1);
  sp.position.set(x, y + Math.sin(gt * 3.5 + phase) * 0.14, z);
}

function makeBoardSign(parent: THREE.Object3D, text: string, bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, ry = 0) {
  const W = 640;
  const H = Math.max(160, Math.round((W * h) / w));
  const tex = canvasTex(W, H, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = INK;
    g.lineWidth = 18;
    g.strokeRect(9, 9, W - 18, H - 18);
    g.fillStyle = fg;
    const lines = text.split("\n");
    const fs = lines.length > 1 ? Math.round(H / (lines.length * 1.45)) : text.length > 12 ? 54 : 76;
    g.font = `700 ${fs}px "Kanit", "DejaVu Sans", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((ln, idx) => {
      const yy = H / 2 + (idx - (lines.length - 1) / 2) * (fs * 1.25);
      g.fillText(ln, W / 2, yy, W - 48);
    });
  });
  const face = new THREE.MeshBasicMaterial({ map: tex });
  const side = toon(bg);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), [side, side, side, side, face, side]);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  ink(m, w, h, 0.18, 0.04);
  parent.add(m);
  return m;
}

function makeBuilding(
  parent: THREE.Object3D,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wall: string,
  roof: string,
  ry = 0,
  opts: { label?: string; awning?: string; winColor?: string; floors?: number } = {}
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, w, h, d, wall, 0, h / 2, 0);
  box(g, w + 0.5, 0.65, d + 0.5, roof, 0, h + 0.32, 0);
  box(g, 1.8, 0.7, 1.8, "#64748b", -w * 0.2, h + 0.95, 0, 0.03); // AC unit
  box(g, 1.6, 2.5, 0.14, "#3e2723", 0, 1.25, d / 2 + 0.05, 0.03);

  const winCol = opts.winColor ?? "#bae6fd";
  const floors = opts.floors ?? Math.max(1, Math.floor((h - 2.5) / 3.4));
  const winMat = new THREE.MeshBasicMaterial({ color: winCol });
  for (let fl = 0; fl < floors; fl++) {
    const wy = 4.2 + fl * 3.2;
    if (wy > h - 1.2) break;
    for (const wx of [-w * 0.28, w * 0.28]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 0.12), winMat);
      win.position.set(wx, wy, d / 2 + 0.05);
      ink(win, 1.3, 1.4, 0.12, 0.025);
      g.add(win);
    }
  }
  if (opts.awning) {
    const aw = box(g, w * 0.88, 0.35, 1.5, opts.awning, 0, 3.0, d / 2 + 0.75, 0.03);
    aw.rotation.x = 0.22;
  }
  if (opts.label) {
    makeBoardSign(g, opts.label, "#fffbeb", INK, Math.min(w * 0.82, 4.4), 1.05, 0, 4.1, d / 2 + 0.16);
  }
  parent.add(g);
  return g;
}

function makeTree(parent: THREE.Object3D, x: number, z: number, leaf = "#3fb950") {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  box(g, 0.85, 3.0, 0.85, "#7d5130", 0, 1.5, 0);
  box(g, 2.9, 2.3, 2.9, leaf, 0, 3.8, 0);
  box(g, 2.0, 1.4, 2.0, leaf, 0, 5.4, 0);
  parent.add(g);
  return g;
}

function makeLamp(parent: THREE.Object3D, x: number, z: number, ry = 0, bulb = "#ffe88a") {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, 0.28, 6.2, 0.28, "#2a303c", 0, 3.1, 0);
  box(g, 1.1, 0.24, 0.24, "#2a303c", 0.45, 6.1, 0);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.6), new THREE.MeshBasicMaterial({ color: bulb }));
  b.position.set(0.95, 5.85, 0);
  ink(b, 0.6, 0.45, 0.6, 0.03);
  g.add(b);
  parent.add(g);
  return g;
}

function makeCar(bodyColor: string, roofColor = "#f8fafc", police = false) {
  const g = new THREE.Group();
  box(g, 4.2, 1.15, 2.1, bodyColor, 0, 0.95, 0);
  box(g, 2.3, 0.95, 1.9, roofColor, -0.2, 1.95, 0);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.65, 1.72), new THREE.MeshBasicMaterial({ color: "#93c5fd" }));
  wind.position.set(-0.2, 1.95, 0);
  g.add(wind);
  for (const [wx, wz] of [[-1.3, 1.05], [1.3, 1.05], [-1.3, -1.05], [1.3, -1.05]]) {
    box(g, 0.78, 0.78, 0.35, "#111827", wx, 0.42, wz);
  }
  const headMat = new THREE.MeshBasicMaterial({ color: "#fef08a" });
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.35, 0.4), headMat);
  h1.position.set(2.12, 0.95, 0.65);
  const h2 = h1.clone();
  h2.position.z = -0.65;
  g.add(h1, h2);
  let barR: THREE.Mesh | undefined;
  let barB: THREE.Mesh | undefined;
  if (police) {
    barR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.7), new THREE.MeshBasicMaterial({ color: "#ef4444" }));
    barR.position.set(-0.2, 2.55, 0.4);
    barB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.7), new THREE.MeshBasicMaterial({ color: "#3b82f6" }));
    barB.position.set(-0.2, 2.55, -0.4);
    g.add(barR, barB);
  }
  return { g, barR, barB };
}

type StreetTheme = {
  ground: string;
  road: string;
  sidewalk: string;
  line: string;
  walls: string[];
  roofs: string[];
  awnings: string[];
  winColor: string;
  lampBulb: string;
  treeLeaf: string;
  labelsL: string[];
  labelsR: string[];
  carColor: string;
  clouds?: boolean;
  skyline?: boolean;
  walkers?: boolean;
};

function buildLivingStreet(parent: THREE.Object3D, th: StreetTheme) {
  const street = new THREE.Group();
  parent.add(street);

  // Ground, road, raised sidewalks, curbs & zebra crosswalk
  box(street, 110, 0.4, 110, th.ground, 0, -0.2, -16, false);
  box(street, 8.6, 0.44, 100, th.road, 0, -0.18, -16, false);
  box(street, 88, 0.45, 6.0, th.road, 0, -0.17, -14, false); // cross-street at z=-14 for live car traffic
  box(street, 6.5, 0.56, 100, th.sidewalk, -7.5, -0.12, -16, false);
  box(street, 6.5, 0.56, 100, th.sidewalk, 7.5, -0.12, -16, false);

  for (let z = 6; z >= -46; z -= 5) {
    box(street, 0.35, 0.46, 2.2, th.line, 0, -0.16, z, false);
  }
  for (let x = -3.4; x <= 3.4; x += 1.15) {
    box(street, 0.65, 0.47, 2.4, "#f8fafc", x, -0.16, -4.5, false);
  }

  // Dense multi-story buildings RIGHT INSIDE the 9:16 frame (facades at x = ±4.5)
  const zSlots = [3, -6, -21, -31];
  zSlots.forEach((bz, idx) => {
    const hL = 10 + ((idx * 3) % 7);
    const hR = 11 + (((idx + 1) * 4) % 7);
    makeBuilding(street, -8.3, bz, 7.6, hL, 7.4, th.walls[idx % th.walls.length], th.roofs[idx % th.roofs.length], Math.PI / 2, {
      label: th.labelsL[idx],
      awning: th.awnings[idx % th.awnings.length],
      winColor: th.winColor,
    });
    makeBuilding(street, 8.3, bz, 7.6, hR, 7.4, th.walls[(idx + 2) % th.walls.length], th.roofs[(idx + 1) % th.roofs.length], -Math.PI / 2, {
      label: th.labelsR[idx],
      awning: th.awnings[(idx + 1) % th.awnings.length],
      winColor: th.winColor,
    });
  });

  // Curb lamps & trees tucked along the avenue
  for (const lz of [1, -10, -23]) {
    makeLamp(street, -4.6, lz, 0, th.lampBulb);
    makeLamp(street, 4.6, lz - 3, Math.PI, th.lampBulb);
  }
  for (const [tx, tz] of [[-5.1, -1.5], [5.1, -1.5], [-5.2, -18.5], [5.2, -26.5]]) {
    makeTree(street, tx, tz, th.treeLeaf);
  }

  // Distant city skyline at the end of the avenue (z = -40..-46)
  if (th.skyline !== false) {
    makeBuilding(street, -6.5, -42, 7, 17, 7, th.walls[1 % th.walls.length], th.roofs[0], 0, { winColor: th.winColor, floors: 4 });
    makeBuilding(street, 0.5, -45, 8, 22, 7, th.walls[0], th.roofs[1 % th.roofs.length], 0, { winColor: th.winColor, floors: 5 });
    makeBuilding(street, 7.2, -41, 7, 15, 7, th.walls[2 % th.walls.length], th.roofs[2 % th.roofs.length], 0, { winColor: th.winColor, floors: 3 });
  }

  // Drifting blocky clouds
  const clouds: THREE.Group[] = [];
  if (th.clouds !== false) {
    for (let i = 0; i < 4; i++) {
      const cg = new THREE.Group();
      box(cg, 4.8, 1.3, 2.2, "#ffffff", 0, 0, 0, 0.03);
      box(cg, 2.8, 1.1, 2.0, "#ffffff", 0.5, 0.9, 0, 0.03);
      cg.position.set(-14 + i * 9, 20 + (i % 2) * 2.5, -28 - (i % 2) * 8);
      street.add(cg);
      clouds.push(cg);
    }
  }

  // Cruising car on the cross-street (z = -14)
  const car = makeCar(th.carColor);
  car.g.position.set(-18, 0, -14);
  street.add(car.g);

  // Sidewalk walkers
  const walkers = th.walkers !== false
    ? [
        new Char({ skin: "#f5c9a6", shirt: "#14b8a6", pants: "#1e293b", hair: "#2b1d14", hat: "#fff", hairStyle: "short" }, 0),
        new Char({ skin: "#edc09c", shirt: "#fb7185", pants: "#334155", hair: "#475569", hat: "#fff", hairStyle: "pony" }, 0),
        new Char({ skin: "#f4cba8", shirt: "#a855f7", pants: "#1e293b", hair: "#1f2937", hat: "#fff", hairStyle: "short" }, 0),
      ]
    : [];
  walkers.forEach((w) => street.add(w.root));

  return {
    street,
    tick(gt: number, opts: { carEnabled?: boolean; walkerExpr?: Expr; bow?: number } = {}) {
      clouds.forEach((c, i) => {
        c.position.x = ((((gt * (0.9 + i * 0.25) + i * 9) % 36) + 36) % 36) - 18;
      });
      car.g.visible = opts.carEnabled !== false;
      if (car.g.visible) {
        const cx = ((((gt * 6.5) % 44) + 44) % 44) - 22;
        car.g.position.set(cx, 0, -14);
      }
      walkers.forEach((w, i) => {
        const sideX = i % 2 === 0 ? -5.0 : 5.0;
        const dir = i === 1 ? -1 : 1;
        const wz = -7 - ((((gt * (1.8 + i * 0.3) * dir + i * 7) % 18) + 18) % 18);
        poseChar(w, sideX, wz, dir > 0 ? Math.PI : 0, opts.walkerExpr ?? "neutral", gt, 20 + i, {
          walk: gt * 4.5,
          bow: opts.bow ?? 0,
        });
      });
    },
  };
}

type PoseOpts = {
  walk?: number;
  talk?: boolean;
  armL?: number;
  armR?: number;
  armLZ?: number;
  armRZ?: number;
  waveL?: boolean;
  waveR?: boolean;
  bow?: number;
  kneel?: boolean;
  headTilt?: number;
  headYaw?: number;
  shiver?: boolean;
  jump?: boolean;
  frozen?: boolean;
};

function poseChar(c: Char, x: number, z: number, ry: number, expr: Expr, gt: number, seed: number, opts: PoseOpts = {}) {
  const w = opts.walk ?? 0;
  const isWalking = w !== 0;
  const walkBounce = isWalking ? Math.abs(Math.sin(w)) * 0.14 : 0;
  const jumpY = opts.jump ? Math.abs(Math.sin(gt * 8.2 + seed)) * 0.85 : 0;
  const shiverX = opts.shiver ? Math.sin(gt * 48 + seed) * 0.06 : 0;
  const idleY = opts.frozen ? 0 : Math.sin(gt * 3.1 + seed * 1.7) * 0.05;

  c.root.position.set(x + shiverX, (opts.kneel ? -0.9 : 0) + jumpY, z);
  c.root.rotation.set(0, ry, 0);

  c.hips.position.y = idleY + walkBounce;
  c.hips.rotation.set(opts.bow ?? 0, 0, opts.frozen ? 0 : Math.sin(gt * 1.9 + seed) * 0.025);

  c.legL.rotation.set(isWalking ? Math.sin(w) * 0.62 : 0, 0, 0);
  c.legR.rotation.set(isWalking ? -Math.sin(w) * 0.62 : 0, 0, 0);

  const talkGest = opts.talk ? Math.sin(gt * 8.5 + seed) * 0.18 : 0;
  const armLX = opts.waveL ? -2.45 : (opts.armL ?? (isWalking ? -Math.sin(w) * 0.5 : 0));
  const armRX = opts.waveR ? -2.45 : (opts.armR ?? (isWalking ? Math.sin(w) * 0.5 : -talkGest));
  const armLZ = opts.waveL ? 0.25 + Math.sin(gt * 10 + seed) * 0.35 : (opts.armLZ ?? 0.08);
  const armRZ = opts.waveR ? -0.25 - Math.sin(gt * 10 + seed) * 0.35 : (opts.armRZ ?? -0.08);
  c.armL.rotation.set(armLX, 0, armLZ);
  c.armR.rotation.set(armRX, 0, armRZ);

  const talkNod = opts.talk ? Math.sin(gt * 11 + seed) * 0.06 : 0;
  const idleHead = opts.frozen ? 0 : Math.sin(gt * 2.2 + seed * 2.1) * 0.03;
  c.head.rotation.set(
    (opts.headTilt ?? 0) + talkNod + idleHead,
    opts.headYaw ?? 0,
    opts.shiver ? Math.sin(gt * 40 + seed) * 0.05 : 0
  );

  const talking = Boolean(opts.talk) && Math.sin(gt * 22 + seed * 2.3) > -0.15;
  const blink = !opts.frozen && ((Math.floor(gt * 30) + seed * 41) % 85) < 3;
  c.setFace(expr, talking, blink);
}

function setLights(
  scene: THREE.Scene,
  hemi: THREE.HemisphereLight,
  sun: THREE.DirectionalLight,
  skyHex: string,
  hemiTop: string,
  hemiBot: string,
  hemiInt: number,
  sunHex: string,
  sunInt: number,
  sunPos: [number, number, number] = [18, 28, 16]
) {
  scene.background = new THREE.Color(skyHex);
  scene.fog = new THREE.Fog(skyHex, 55, 175);
  hemi.color.set(hemiTop);
  hemi.groundColor.set(hemiBot);
  hemi.intensity = hemiInt;
  sun.color.set(sunHex);
  sun.intensity = sunInt;
  sun.position.set(...sunPos);
}

function buildCountdownWords(scene: THREE.Scene, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight) {
  const g = new THREE.Group();
  scene.add(g);

  const city = buildLivingStreet(g, {
    ground: "#6ec16e",
    road: "#475569",
    sidewalk: "#cbd5e1",
    line: "#facc15",
    walls: ["#ffcf70", "#9ce2ff", "#ffd2e4", "#bbf7d0"],
    roofs: ["#e65c4f", "#3b82f6", "#ec4899", "#16a34a"],
    awnings: ["#ef4444", "#2563eb", "#f59e0b", "#ec4899"],
    winColor: "#e0f2fe",
    lampBulb: "#fef08a",
    treeLeaf: "#22c55e",
    labelsL: ["ตลาดเช้า", "ร้านขนม", "คาเฟ่", "ห้องสมุด"],
    labelsR: ["ร้านผลไม้", "โรงเรียน", "เบเกอรี่", "มินิมาร์ท"],
    carColor: "#f59e0b",
  });

  // Market fruit stall at curbside
  const stall = new THREE.Group();
  stall.position.set(3.2, 0, -2.0);
  stall.rotation.y = -0.35;
  box(stall, 3.6, 1.5, 1.8, "#a3683b", 0, 0.75, 0);
  box(stall, 4.0, 0.3, 2.3, "#ef4444", 0, 3.6, 0);
  box(stall, 0.2, 2.1, 0.2, "#7c4a25", -1.6, 2.5, 0.8);
  box(stall, 0.2, 2.1, 0.2, "#7c4a25", 1.6, 2.5, 0.8);
  for (let i = -1.1; i <= 1.1; i += 0.55) {
    box(stall, 0.4, 0.4, 0.4, i < 0 ? "#ef4444" : "#f59e0b", i, 1.7, 0.15);
  }
  g.add(stall);

  const hero = new Char({ skin: "#f5c9a6", shirt: "#2563eb", pants: "#1e293b", hair: "#2b1d14", hat: "#ffd21f", hairStyle: "messy" }, 0);
  const uncle = new Char({ skin: "#edc09c", shirt: "#22c55e", pants: "#334155", hair: "#94a3b8", hat: "#fff", apron: "#fef3c7", hairStyle: "short" }, 0);
  const friend = new Char({ skin: "#f4cba8", shirt: "#f97316", pants: "#1e293b", hair: "#3b2314", hat: "#fff", hairStyle: "short" }, 0);
  const npcA = new Char({ skin: "#eac09a", shirt: "#ec4899", pants: "#334155", hair: "#1f2937", hat: "#fff", hairStyle: "pony" }, 0);
  const npcB = new Char({ skin: "#f3cbab", shirt: "#8b5cf6", pants: "#1f2937", hair: "#4b2e1e", hat: "#fff", hairStyle: "short" }, 0);
  [hero, uncle, friend, npcA, npcB].forEach((c) => g.add(c.root));

  const heroInf = makePillSprite("∞", "#ffd21f", INK, 2.1, 1.25);
  const b10 = makePillSprite("10", "#38bdf8", INK, 1.7, 1.1);
  const b8 = makePillSprite("8", "#38bdf8", INK, 1.5, 1.1);
  const b5 = makePillSprite("5", "#38bdf8", INK, 1.5, 1.1);
  const b1 = makePillSprite("1", "#f97316", "#fff", 1.5, 1.1);
  const b0 = makePillSprite("0", "#64748b", "#e2e8f0", 1.5, 1.1);
  const bRed1 = makePillSprite("1", "#ef4444", "#fff", 1.6, 1.15);
  const bRed0 = makePillSprite("0", "#ef4444", "#fff", 1.6, 1.15);
  const chalkSign = makeBoardSign(g, "20 บาท / ขอทาง", "#1f3a2e", "#f8fafc", 3.0, 1.3, -2.5, 3.6, 0.2, 0.2);
  const uncleSign = makeBoardSign(g, "หยุดพูดเถอะ!\nเหลือ 1 คำ!", "#7f1d1d", "#fef2f2", 2.9, 1.55, 1.2, 3.4, 1.0, -0.15);
  const bubble1 = makePillSprite("สวัสดีทุกคน!", "#ffffff", INK, 3.8, 1.15);
  const beam = box(g, 0.35, 0.35, 4.5, "#ffd21f", 1.2, 4.5, 0.2, false);
  (beam.material as THREE.MeshToonMaterial).emissive = new THREE.Color("#ffd21f");
  [heroInf, b10, b8, b5, b1, b0, bRed1, bRed0, bubble1].forEach((s) => g.add(s));

  return (beatIdx: number, lt: number, dur: number, gt: number, cam: THREE.PerspectiveCamera) => {
    const u = Math.min(1, lt / Math.max(0.2, dur));
    const tense = beatIdx >= 5;
    setLights(scene, hemi, sun, tense ? "#94a3b8" : "#7dd3fc", tense ? "#cbd5e1" : "#e0f2fe", "#475569", tense ? 0.72 : 0.95, "#fff7ed", tense ? 1.0 : 1.5);
    city.tick(gt, { walkerExpr: tense ? "shocked" : "neutral" });
    [heroInf, b10, b8, b5, b1, b0, bRed1, bRed0, bubble1].forEach((s) => (s.visible = false));
    chalkSign.visible = false;
    uncleSign.visible = false;
    beam.visible = false;

    if (beatIdx === 0) {
      const hx = lerp(-0.5, 0.4, u);
      const hz = lerp(0.8, 2.2, u);
      poseChar(hero, hx, hz, 0.08, "smile", gt, 1, { walk: gt * 6.5, talk: true });
      poseChar(npcA, -2.6, lerp(-3.5, -1.4, u), 0.2, "neutral", gt, 2, { walk: gt * 5 });
      poseChar(npcB, 2.5, lerp(-1.2, -3.4, u), Math.PI - 0.2, "neutral", gt, 3, { walk: gt * 5 });
      poseChar(friend, -1.2, -5.6, 0.15, "neutral", gt, 4);
      poseChar(uncle, 2.9, -4.5, -0.3, "neutral", gt, 5);
      bobBadge(heroInf, hx, 6.2, hz, gt, lt, 0);
      bobBadge(b10, -2.6, 6.1, lerp(-3.5, -1.4, u), gt, lt, 1);
      bobBadge(b8, 2.5, 6.1, lerp(-1.2, -3.4, u), gt, lt, 2);
      bobBadge(b5, -1.2, 6.1, -5.6, gt, lt, 3);
      camGlide(cam, lt, dur, [-0.5, 5.5, 13.0], [0.2, 5.1, 11.2], [0, 3.6, -6.0], [0, 3.7, -5.0]);
    } else if (beatIdx === 1) {
      poseChar(hero, 2.1, 1.8, -0.45, "neutral", gt, 1, { headYaw: Math.sin(gt * 2) * 0.25 });
      poseChar(npcA, -2.2, -0.8, 0.25, "worried", gt, 2, { armR: -1.1 + Math.sin(gt * 4) * 0.2, headYaw: Math.sin(gt * 3.5) * 0.25 });
      poseChar(npcB, 0.4, -3.6, 0, "bored", gt, 3, { armL: -1.1 + Math.cos(gt * 3) * 0.15 });
      poseChar(friend, lerp(-3.4, -2.2, u), -4.5, 0.4, "neutral", gt, 4, { walk: gt * 4.5 });
      poseChar(uncle, 3.0, -4.2, -0.3, "neutral", gt, 5);
      chalkSign.visible = true;
      chalkSign.position.set(-2.3, 3.5 + Math.sin(gt * 3) * 0.15, 0.2);
      bobBadge(b8, -2.2, 6.1, -0.8, gt, lt, 1);
      bobBadge(b5, 0.4, 6.1, -3.6, gt, lt, 2);
      bobBadge(heroInf, 2.1, 6.2, 1.8, gt, lt, 0);
      camGlide(cam, lt, dur, [-0.9, 5.4, 12.2], [0.2, 5.1, 10.6], [-0.4, 3.4, -4.0], [-0.1, 3.3, -3.0]);
    } else if (beatIdx === 2) {
      const fallen = u > 0.35;
      const fz = fallen ? 0.5 : lerp(-2.2, 0.5, u / 0.35);
      poseChar(friend, 0, fz, 0.2, "shocked", gt, 4, { walk: fallen ? 0 : gt * 9, kneel: fallen, armL: fallen ? -1.7 : 0, armR: fallen ? -1.7 : 0, shiver: fallen });
      poseChar(hero, -2.4, -1.8, 0.5, "shocked", gt, 1, { armR: -0.9 });
      poseChar(npcA, 2.4, -2.0, -0.5, "worried", gt, 2, { armL: -0.8 });
      poseChar(npcB, 3.2, -5.0, -0.4, "nervous", gt, 3);
      poseChar(uncle, -3.2, -5.0, 0.4, "worried", gt, 5);
      if (fallen) bobBadge(b0, 0, 5.2, 0.5, gt, lt - dur * 0.35, 1);
      else bobBadge(b1, 0, 6.1, fz, gt, lt, 1);
      bobBadge(heroInf, -2.4, 6.2, -1.8, gt, lt, 0);
      camGlide(cam, lt, dur, [1.0, 4.7, 10.8], [0.4, 4.2, 9.0], [0, 3.1, -3.0], [0, 2.7, -2.0], { shakeAmp: 0.2, shakeWindow: [dur * 0.33, dur * 0.55] });
    } else if (beatIdx === 3) {
      const hx = lerp(-1.2, 0.6, u);
      poseChar(hero, hx, 1.5, 0.15 + Math.sin(gt * 3) * 0.2, "grin", gt, 1, { walk: gt * 7.5, talk: true, waveL: true, waveR: true });
      poseChar(npcA, -2.8, -2.2, 0.4, "nervous", gt, 2, { headYaw: -0.2 + Math.sin(gt * 2) * 0.1 });
      poseChar(npcB, 2.8, -2.5, -0.4, "worried", gt, 3);
      poseChar(friend, -3.2, -5.5, 0.3, "bored", gt, 4);
      poseChar(uncle, 3.1, -4.2, -0.3, "worried", gt, 5);
      bobBadge(heroInf, hx, 6.2, 1.5, gt, lt, 0);
      bobBadge(bubble1, hx + 1.5, 5.2 + Math.sin(gt * 5) * 0.25, 2.0, gt, lt, 2);
      bobBadge(b5, -2.8, 6.1, -2.2, gt, lt, 1);
      camGlide(cam, lt, dur, [-0.6, 5.0, 11.8], [0.6, 4.7, 10.2], [0, 3.6, -4.0], [0.3, 3.6, -3.0]);
    } else if (beatIdx === 4) {
      poseChar(hero, -1.2, 1.2, 0.5, "grin", gt, 1, { talk: true, waveR: true });
      poseChar(npcA, 2.1, -0.4, -0.6, "nervous", gt, 2, { armR: -1.2 - Math.sin(gt * 7) * 0.3, armL: -0.9, shiver: true });
      poseChar(uncle, 3.1, -3.8, -0.4, "worried", gt, 5);
      poseChar(npcB, -3.0, -3.8, 0.4, "worried", gt, 3);
      poseChar(friend, 3.3, -5.8, -0.3, "neutral", gt, 4);
      bobBadge(heroInf, -1.2, 6.2, 1.2, gt, lt, 0);
      bobBadge(b1, 2.1, 6.1, -0.4, gt, lt, 1);
      bobBadge(bubble1, -1.4, 5.1, 1.5, gt, lt, 2);
      camGlide(cam, lt, dur, [0.9, 5.0, 11.2], [0.2, 4.6, 9.8], [0.3, 3.4, -3.0], [0.5, 3.5, -3.0]);
    } else if (beatIdx === 5) {
      poseChar(hero, -1.9, 1.2, 0.65, "shocked", gt, 1, { armL: -0.5 });
      poseChar(uncle, 2.1, -0.4, -0.55, "worried", gt, 5, { armL: -0.9, armR: -0.9, shiver: true });
      poseChar(npcA, -3.0, -3.8, 0.5, "nervous", gt, 2);
      poseChar(npcB, 3.2, -4.0, -0.6, "worried", gt, 3);
      poseChar(friend, 0, -5.8, 0, "shocked", gt, 4);
      uncleSign.visible = true;
      uncleSign.position.set(1.15 + Math.sin(gt * 45) * 0.04, 3.35 + Math.cos(gt * 38) * 0.03, 1.0);
      uncleSign.rotation.y = -0.12;
      bobBadge(b1, 2.1, 6.1, -0.4, gt, lt, 1);
      bobBadge(heroInf, -1.9, 6.2, 1.2, gt, lt, 0);
      camGlide(cam, lt, dur, [0.4, 4.8, 12.2], [0.0, 4.5, 10.8], [0.2, 3.5, -2.0], [0.2, 3.5, -2.0]);
    } else if (beatIdx === 6) {
      const hit = u > 0.4;
      poseChar(hero, -1.8, 1.2, 0.75, "shocked", gt, 1, { talk: !hit, armR: -1.1 });
      poseChar(uncle, 2.1, -0.4, -0.7, "shocked", gt, 5, { kneel: hit, armL: -1.8, armR: -1.8, shiver: hit });
      poseChar(npcA, -3.0, -3.8, 0.5, "shocked", gt, 2);
      poseChar(npcB, 3.2, -4.0, -0.6, "shocked", gt, 3);
      poseChar(friend, 0, -5.8, 0, "shocked", gt, 4);
      if (u > 0.15 && u < 0.75) {
        beam.visible = true;
        const bu = (u - 0.15) / 0.6;
        beam.position.set(lerp(-1.0, 1.8, bu), 5.0, lerp(1.0, -0.2, bu));
        beam.rotation.y = 1.15;
      }
      if (hit) bobBadge(bRed0, 2.1, 5.2, -0.4, gt, lt - dur * 0.4, 1);
      else bobBadge(b1, 2.1, 6.1, -0.4, gt, lt, 1);
      bobBadge(heroInf, -1.8, 6.2, 1.2, gt, lt, 0);
      camGlide(cam, lt, dur, [0.0, 4.9, 11.2], [0.4, 4.6, 9.8], [0.2, 3.4, -2.0], [0.5, 3.3, -2.0], { shakeAmp: 0.22, shakeWindow: [dur * 0.38, dur * 0.62] });
    } else {
      poseChar(hero, 0, 1.2, 0.05, "shocked", gt, 1, { armL: -2.15, armR: -2.15, shiver: true });
      poseChar(uncle, 2.8, -1.8, -0.4, "worried", gt, 5, { kneel: true });
      poseChar(npcA, -2.8, -1.4, 0.4, "shocked", gt, 2, { armL: -1.4, shiver: true });
      poseChar(npcB, 2.6, -5.2, -0.5, "shocked", gt, 3, { shiver: true });
      poseChar(friend, -2.6, -5.5, 0.4, "shocked", gt, 4, { shiver: true });
      bobBadge(heroInf, 0, 6.2, 1.2, gt, lt, 0);
      bobBadge(bRed0, 2.8, 5.3, -1.8, gt, lt, 1);
      bobBadge(bRed1, -2.8, 6.1, -1.4, gt, lt, 2);
      bobBadge(b0, -2.6, 6.1, -5.5, gt, lt, 3);
      camGlide(cam, lt, dur, [0, 5.8, 12.0], [0, 9.8, 16.5], [0, 3.4, -3.0], [0, 3.6, -6.0]);
    }
  };
}

function buildNeverLookUp(scene: THREE.Scene, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight) {
  const g = new THREE.Group();
  scene.add(g);

  const city = buildLivingStreet(g, {
    ground: "#475569",
    road: "#2b3240",
    sidewalk: "#94a3b8",
    line: "#fb923c",
    walls: ["#f59e0b", "#fb7185", "#a78bfa", "#38bdf8"],
    roofs: ["#7c2d12", "#881337", "#4c1d95", "#1e3a8a"],
    awnings: ["#ea580c", "#e11d48", "#7c3aed", "#0284c7"],
    winColor: "#fde68a",
    lampBulb: "#fdba74",
    treeLeaf: "#15803d",
    labelsL: ["ร้านกาแฟ", "ร้านหนังสือ", "ซักรีด", "โฮสเทล"],
    labelsR: ["ร้านของชำ", "ร้านเกม", "ราเมง", "อพาร์ตเมนต์"],
    carColor: "#ef4444",
    skyline: false,
    clouds: false,
  });

  // Towering 6:00 PM Clock Tower dead-center down the avenue
  const tower = box(g, 5.4, 21, 5.4, "#475569", 0, 10.5, -28);
  box(g, 6.2, 1.4, 6.2, "#1e293b", 0, 21.6, -28);
  makeBoardSign(tower, "6:00 PM", "#fef2f2", "#dc2626", 4.2, 2.2, 0, 6.5, 2.85);
  makeBuilding(g, -7.0, -34, 7, 15, 7, "#fb7185", "#881337", 0, { winColor: "#fde68a", floors: 3 });
  makeBuilding(g, 7.0, -34, 7, 16, 7, "#a78bfa", "#4c1d95", 0, { winColor: "#fde68a", floors: 4 });

  const hero = new Char({ skin: "#f5c9a6", shirt: "#ec4899", pants: "#1e293b", hair: "#2b1d14", hat: "#fff", hairStyle: "pony" }, 0);
  const newbie = new Char({ skin: "#edc09c", shirt: "#38bdf8", pants: "#334155", hair: "#475569", hat: "#ef4444", hairStyle: "short" }, 0);
  const npcA = new Char({ skin: "#f2c6a0", shirt: "#64748b", pants: "#1e293b", hair: "#1f2937", hat: "#fff", hairStyle: "short" }, 0);
  const npcB = new Char({ skin: "#eac09a", shirt: "#84cc16", pants: "#334155", hair: "#3f2e1f", hat: "#fff", hairStyle: "short" }, 0);
  [hero, newbie, npcA, npcB].forEach((c) => g.add(c.root));

  const coin = box(g, 0.45, 0.45, 0.12, "#e2e8f0", 1.2, 0.25, 2.2);
  const cap = box(g, 1.3, 0.45, 1.5, "#ef4444", 0, 0.25, 0.5);
  const skyPanel = makeBoardSign(g, "SERVER MONITOR\nMOVED TO VIP SERVER", "#1e3a8a", "#93c5fd", 16, 8, 0, 17, -14, 0);
  const alertPanel = makeBoardSign(g, "ALERT: SELF-AWARE\nNPC DETECTED — PURGING", "#991b1b", "#fef2f2", 15, 7, 0, 16, -11, 0);

  const cursor = new THREE.Group();
  const cMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const cStem = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 0.5), cMat);
  cStem.position.set(0.3, 0.2, 0);
  ink(cStem, 0.9, 2.8, 0.5, 0.04);
  const cHead = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 0.5), cMat);
  cHead.position.set(0, 2.5, 0);
  ink(cHead, 2.6, 3.0, 0.5, 0.04);
  cursor.add(cStem, cHead);
  cursor.rotation.z = 0.32;
  g.add(cursor);

  const deleteBadge = makePillSprite("Delete", "#ef4444", "#ffffff", 3.4, 1.3);
  const vipBadge = makePillSprite("MOVED TO VIP SERVER", "#0284c7", "#ffffff", 6.2, 1.3);
  g.add(deleteBadge, vipBadge);

  return (beatIdx: number, lt: number, dur: number, gt: number, cam: THREE.PerspectiveCamera) => {
    const u = Math.min(1, lt / Math.max(0.2, dur));
    const dusk = beatIdx >= 4;
    setLights(scene, hemi, sun, dusk ? "#2a1848" : "#ff8a4c", dusk ? "#818cf8" : "#fed7aa", "#1e1b4b", dusk ? 0.8 : 0.95, dusk ? "#c084fc" : "#fdba74", 1.4);
    city.tick(gt, { walkerExpr: "nervous", bow: beatIdx === 1 || beatIdx === 2 ? 0.8 : 0 });
    coin.visible = false;
    cap.visible = false;
    skyPanel.visible = false;
    alertPanel.visible = false;
    cursor.visible = false;
    deleteBadge.visible = false;
    vipBadge.visible = false;
    newbie.root.visible = true;

    if (beatIdx === 0) {
      poseChar(hero, 0, lerp(0.8, 2.3, u), 0.05, "worried", gt, 1, { walk: gt * 5, talk: true });
      poseChar(npcA, -2.7, lerp(-3.2, -1.2, u), 0.3, "nervous", gt, 2, { walk: gt * 5.5, bow: 0.4 });
      poseChar(npcB, 2.7, lerp(-1.0, -3.2, u), Math.PI - 0.3, "nervous", gt, 3, { walk: gt * 5.5, bow: 0.4 });
      poseChar(newbie, -1.4, -5.6, 0.1, "neutral", gt, 4);
      camGlide(cam, lt, dur, [-0.5, 5.4, 12.6], [0.4, 5.0, 11.2], [0, 4.2, -8.0], [0, 4.4, -8.0]);
    } else if (beatIdx === 1) {
      const bz = lerp(-1.5, 2.0, u);
      poseChar(hero, 1.5, bz, -0.2, "nervous", gt, 1, { bow: 0.9, walk: gt * 7 });
      poseChar(npcA, -2.3, bz - 0.8, 0.2, "nervous", gt, 2, { bow: 1.0, walk: gt * 7 });
      poseChar(npcB, 2.7, bz - 2.4, -0.2, "nervous", gt, 3, { bow: 1.0, walk: gt * 6 });
      newbie.root.visible = false;
      camGlide(cam, lt, dur, [0.4, 5.6, 12.0], [-0.2, 5.1, 10.6], [0, 2.8, -5.0], [0, 2.8, -3.0]);
    } else if (beatIdx === 2) {
      const vanished = u > 0.45;
      newbie.root.visible = !vanished;
      if (!vanished) {
        const glitch = u > 0.25;
        poseChar(newbie, 0, 0.5, 0.1, "shocked", gt, 4, { headTilt: -0.65, armR: -2.0, shiver: glitch });
        newbie.root.visible = !glitch || Math.floor(gt * 28) % 2 === 0;
      } else {
        cap.visible = true;
        const dropU = Math.min(1, (u - 0.45) / 0.25);
        cap.position.set(0, lerp(4.2, 0.25, dropU) + Math.abs(Math.sin(dropU * Math.PI * 2)) * (1 - dropU) * 0.6, 0.5);
      }
      poseChar(hero, -2.4, -1.2, 0.5, "shocked", gt, 1, { bow: 0.35 });
      poseChar(npcA, 2.5, -1.5, -0.5, "nervous", gt, 2, { bow: 0.5 });
      poseChar(npcB, 3.2, -4.5, -0.4, "worried", gt, 3, { bow: 0.5 });
      camGlide(cam, lt, dur, [0.5, 4.6, 11.0], [-0.2, 4.0, 9.4], [0, 2.6, -2.0], [0, 1.8, -1.0], { shakeAmp: 0.18, shakeWindow: [dur * 0.42, dur * 0.58] });
    } else if (beatIdx === 3) {
      coin.visible = true;
      coin.position.set(lerp(0.2, 1.8, u), 0.3 + Math.abs(Math.sin(u * Math.PI * 2.5)) * 2.2, 1.8);
      coin.rotation.y = gt * 12;
      poseChar(hero, -0.5, 1.5, 0.2, "shocked", gt, 1, { headTilt: lerp(0.2, -0.75, smooth(u)), armR: -1.1 });
      poseChar(npcA, -2.7, -2.5, 0.4, "shocked", gt, 2, { bow: 0.5 });
      poseChar(npcB, 2.7, -3.0, -0.4, "nervous", gt, 3, { bow: 0.5 });
      newbie.root.visible = false;
      camGlide(cam, lt, dur, [0.6, 4.4, 11.0], [0.2, 3.8, 9.6], [0.2, 2.6, -2.0], [0.2, 4.2, -2.0]);
    } else if (beatIdx === 4) {
      skyPanel.visible = true;
      poseChar(hero, 0, 3.0, 0, "awe", gt, 1, { headTilt: -0.78 });
      newbie.root.visible = false;
      camGlide(cam, lt, dur, [0, 3.4, 11.2], [0, 3.0, 9.8], [0, 4.5, -2.0], [0, 15.5, -11.0]);
    } else if (beatIdx === 5) {
      skyPanel.visible = true;
      bobBadge(vipBadge, 0, 8.2, -3.5, gt, lt, 0);
      poseChar(hero, 0, 2.0, Math.sin(gt * 3) * 0.2, "grin", gt, 1, { jump: true, waveL: true, waveR: true, headTilt: -0.5, talk: true });
      newbie.root.visible = false;
      camGlide(cam, lt, dur, [-0.8, 4.6, 11.8], [0.8, 4.2, 10.6], [0, 5.5, -2.0], [0, 6.4, -2.0]);
    } else if (beatIdx === 6) {
      alertPanel.visible = true;
      alertPanel.position.y = lerp(22, 16, smooth(Math.min(1, u * 2.5)));
      poseChar(hero, 0, lerp(1.5, 2.6, u), 0.1, "shocked", gt, 1, { headTilt: -0.4, armL: -1.4, armR: -1.4, shiver: true });
      newbie.root.visible = false;
      camGlide(cam, lt, dur, [0, 4.8, 12.2], [0, 4.4, 10.8], [0, 7.0, -4.0], [0, 8.8, -5.0], { shakeAmp: 0.25, shakeWindow: [0, dur * 0.3] });
    } else {
      alertPanel.visible = true;
      cursor.visible = true;
      cursor.position.set(0.6, lerp(11.6, 6.4, smooth(Math.min(1, u * 1.15))), 2.0);
      bobBadge(deleteBadge, -1.35, 5.5, 2.2, gt, lt, 1);
      poseChar(hero, 0, 2.0, 0, "shocked", gt, 1, { armL: -1.9, armR: -1.9, shiver: u > 0.5 });
      hero.root.visible = u < 0.88 || Math.floor(gt * 30) % 2 === 0;
      newbie.root.visible = false;
      camGlide(cam, lt, dur, [0, 6.2, 13.4], [0, 5.4, 11.6], [0, 5.6, 1.5], [0, 4.8, 1.5], { shakeAmp: 0.22, shakeWindow: [dur * 0.8, dur] });
    }
  };
}

function buildSmileMeter(scene: THREE.Scene, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight) {
  const g = new THREE.Group();
  scene.add(g);

  const city = buildLivingStreet(g, {
    ground: "#f5d0fe",
    road: "#cbd5e1",
    sidewalk: "#fce7f3",
    line: "#f472b6",
    walls: ["#fbcfe8", "#bae6fd", "#ddd6fe", "#bbf7d0"],
    roofs: ["#ec4899", "#0ea5e9", "#8b5cf6", "#10b981"],
    awnings: ["#f472b6", "#38bdf8", "#a78bfa", "#34d399"],
    winColor: "#e0f2fe",
    lampBulb: "#38bdf8",
    treeLeaf: "#4ade80",
    labelsL: ["SMILE CAFE", "HAPPY MART", "JOY GYM", "SMILE!"],
    labelsR: ["BE HAPPY", "CANDY", "CLINIC", "PARK"],
    carColor: "#ec4899",
    skyline: false,
  });

  // Towering UPGRADE ROOM HQ centered at end of plaza
  makeBuilding(g, 0, -24, 11, 14, 7, "#1e293b", "#ef4444", 0, { label: "UPGRADE ROOM", winColor: "#ef4444", floors: 3 });
  makeBuilding(g, -8, -32, 7, 17, 7, "#fbcfe8", "#ec4899", 0, { floors: 4 });
  makeBuilding(g, 8, -32, 7, 16, 7, "#bae6fd", "#0ea5e9", 0, { floors: 4 });

  const hero = new Char({ skin: "#f5c9a6", shirt: "#6366f1", pants: "#1e293b", hair: "#2b1d14", hat: "#fff", hairStyle: "messy" }, 0);
  const friend = new Char({ skin: "#edc09c", shirt: "#f8fafc", pants: "#334155", hair: "#3b2314", hat: "#fff", hairStyle: "short" }, 0);
  const npcA = new Char({ skin: "#f4cba8", shirt: "#f472b6", pants: "#334155", hair: "#1f2937", hat: "#fff", hairStyle: "pony" }, 0);
  const npcB = new Char({ skin: "#eac09a", shirt: "#34d399", pants: "#1e293b", hair: "#4b2e1e", hat: "#fff", hairStyle: "short" }, 0);
  [hero, friend, npcA, npcB].forEach((c) => g.add(c.root));

  const bots = [-4.2, 0, 4.2].map((bx) => {
    const bg = new THREE.Group();
    box(bg, 1.8, 2.2, 1.4, "#475569", 0, 2.6, 0);
    box(bg, 1.4, 1.1, 1.2, "#334155", 0, 4.4, 0);
    box(bg, 0.6, 1.5, 0.7, "#1e293b", -0.5, 0.75, 0);
    box(bg, 0.6, 1.5, 0.7, "#1e293b", 0.5, 0.75, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.14), new THREE.MeshBasicMaterial({ color: "#ef4444" }));
    visor.position.set(0, 4.5, 0.62);
    bg.add(visor);
    bg.position.set(bx, 0, -4);
    g.add(bg);
    return { bg, visor };
  });

  const scanBeamMat = new THREE.MeshBasicMaterial({ color: "#ef4444", transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const scanBeam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 7.5, 16, 1, true), scanBeamMat);
  scanBeam.position.set(0, 3.8, 1.5);
  g.add(scanBeam);

  const badgeOk = makePillSprite("SMILE STATUS: OK", "#22c55e", "#ffffff", 4.0, 1.1);
  const badgeCount = makePillSprite("3... 2... 1!", "#ef4444", "#ffffff", 4.0, 1.35);
  const badgeCreator = makePillSprite("CREATOR VERIFIED", "#10b981", "#ffffff", 5.2, 1.25);
  const notebook = makeBoardSign(g, "BLUEPRINT\n[SIGNED: HERO]", "#fef3c7", INK, 3.0, 2.0, 1.2, 3.2, 2.4, -0.2);
  const photo = makeBoardSign(g, "CHILDHOOD\nSMILE :D", "#ffffff", "#db2777", 1.85, 1.85, 1.45, 2.9, 3.0, -0.2);
  g.add(badgeOk, badgeCount, badgeCreator);

  return (beatIdx: number, lt: number, dur: number, gt: number, cam: THREE.PerspectiveCamera) => {
    const u = Math.min(1, lt / Math.max(0.2, dur));
    const redMode = beatIdx === 3 || beatIdx === 4;
    setLights(scene, hemi, sun, redMode ? "#2c111d" : "#bfe9ff", redMode ? "#fca5a5" : "#fdf2f8", "#475569", 0.9, redMode ? "#ef4444" : "#ffffff", 1.45);
    city.tick(gt, { walkerExpr: "grin" });
    scanBeam.visible = false;
    badgeOk.visible = false;
    badgeCount.visible = false;
    badgeCreator.visible = false;
    notebook.visible = false;
    photo.visible = false;

    bots.forEach((b, i) => {
      b.bg.visible = beatIdx === 1 || beatIdx === 4 || beatIdx === 5;
      (b.visor.material as THREE.MeshBasicMaterial).color.set(beatIdx === 5 ? "#10b981" : "#ef4444");
      b.bg.rotation.x = beatIdx === 5 ? lerp(0, 0.55, smooth(u)) : 0;
      const startZ = beatIdx === 4 ? lerp(-6.5, -1.2, smooth(u)) : -1.2;
      b.bg.position.set(i === 0 ? -3.4 : i === 2 ? 3.4 : 0, Math.abs(Math.sin(gt * 6 + i)) * (beatIdx === 4 ? 0.15 : 0), beatIdx === 1 ? -5.0 : startZ);
      b.bg.rotation.y = beatIdx >= 4 ? (i === 0 ? 0.6 : i === 2 ? -0.6 : 0) : Math.sin(gt * 1.5) * 0.35;
    });

    if (beatIdx === 0) {
      poseChar(hero, 0, lerp(0.8, 2.4, u), 0.08, "grin", gt, 1, { walk: gt * 5.5, talk: true });
      poseChar(npcA, -2.7, lerp(-2.5, -0.8, u), 0.25, "grin", gt, 2, { walk: gt * 5.5 });
      poseChar(npcB, 2.7, lerp(-0.5, -2.5, u), Math.PI - 0.25, "grin", gt, 3, { walk: gt * 5.5 });
      poseChar(friend, -1.2, -4.8, 0.1, "grin", gt, 4);
      bobBadge(badgeOk, -2.1, 6.2, lerp(-2.5, -0.8, u), gt, lt, 1);
      camGlide(cam, lt, dur, [-0.5, 5.5, 12.6], [0.4, 5.1, 11.2], [0, 3.8, -6.0], [0, 3.9, -5.0]);
    } else if (beatIdx === 1) {
      poseChar(hero, -2.1, 1.5, 0.2, "grin", gt, 1, { walk: gt * 4 });
      poseChar(npcA, 2.1, 0.5, -0.2, "grin", gt, 2);
      poseChar(npcB, 3.1, -3.5, -0.3, "grin", gt, 3);
      poseChar(friend, -3.2, -4.0, 0.3, "grin", gt, 4);
      scanBeamMat.color.set("#22c55e");
      scanBeam.visible = true;
      scanBeam.position.set(2.1 + Math.sin(gt * 2.5) * 0.6, 3.8, 0.5);
      bobBadge(badgeOk, 2.1, 6.4, 0.5, gt, lt, 1);
      camGlide(cam, lt, dur, [0.8, 5.5, 12.4], [-0.4, 5.1, 11.0], [0, 3.7, -5.0], [0.3, 3.7, -4.0]);
    } else if (beatIdx === 2) {
      poseChar(friend, 0, lerp(-5.0, 1.4, u), 0.1, "grin", gt, 4, { walk: gt * 4.5, frozen: true });
      poseChar(hero, -2.6, 0.2, 0.5, "shocked", gt, 1, { armR: -0.9 });
      poseChar(npcA, 2.9, -2.5, -0.4, "grin", gt, 2);
      poseChar(npcB, -3.4, -4.5, 0.3, "grin", gt, 3);
      camGlide(cam, lt, dur, [0.4, 5.0, 12.0], [-0.4, 4.7, 10.6], [0, 3.6, -6.0], [0, 3.5, -3.0]);
    } else if (beatIdx === 3) {
      poseChar(hero, 0, 1.6, 0.05, u > 0.2 ? "bored" : "smile", gt, 1, { armL: 0, armR: 0 });
      poseChar(npcA, -2.8, -1.5, 0.4, "nervous", gt, 2, { shiver: u > 0.3 });
      poseChar(npcB, 2.8, -1.8, -0.4, "nervous", gt, 3, { shiver: u > 0.3 });
      poseChar(friend, -3.4, -5.0, 0.2, "grin", gt, 4);
      camGlide(cam, lt, dur, [0, 5.0, 10.8], [0, 4.4, 8.8], [0, 3.6, -2.0], [0, 3.8, -1.0]);
    } else if (beatIdx === 4) {
      poseChar(hero, 0, 2.0, 0, "shocked", gt, 1, { shiver: true });
      poseChar(npcA, lerp(-2.2, -5.2, u), -2.5, -1.2, "grin", gt, 2, { walk: gt * 8 });
      poseChar(npcB, lerp(2.2, 5.2, u), -2.5, 1.2, "grin", gt, 3, { walk: gt * 8 });
      poseChar(friend, 0, -7.0, 0, "grin", gt, 4);
      scanBeamMat.color.set("#ef4444");
      scanBeamMat.opacity = 0.25 + Math.abs(Math.sin(gt * 9)) * 0.25;
      scanBeam.visible = true;
      scanBeam.position.set(0, 3.8, 2.0);
      bobBadge(badgeCount, 0, 6.4, 2.0, gt, lt, 0);
      camGlide(cam, lt, dur, [0, 5.6, 11.4], [0, 6.4, 13.4], [0, 3.6, -3.0], [0, 3.4, -4.0]);
    } else if (beatIdx === 5) {
      poseChar(hero, 0, 2.0, 0, "awe", gt, 1);
      poseChar(npcA, -3.3, -3.5, 0.4, "grin", gt, 2);
      poseChar(npcB, 3.3, -3.5, -0.4, "grin", gt, 3);
      poseChar(friend, 0, -7.5, 0, "grin", gt, 4);
      scanBeamMat.color.set("#10b981");
      scanBeamMat.opacity = 0.3;
      scanBeam.visible = true;
      scanBeam.position.set(0, 3.8, 2.0);
      bobBadge(badgeCreator, 0, 6.4, 2.0, gt, lt, 0);
      camGlide(cam, lt, dur, [0.6, 5.6, 12.6], [-0.4, 5.2, 11.2], [0, 3.5, -3.0], [0, 3.7, -3.0]);
    } else if (beatIdx === 6) {
      poseChar(hero, 0, 1.8, 0.05, "shocked", gt, 1, { armL: -1.1, armR: -1.1, shiver: true });
      poseChar(npcA, -3.2, -3.0, 0.4, "grin", gt, 2);
      poseChar(npcB, 3.2, -3.0, -0.4, "grin", gt, 3);
      poseChar(friend, -1.6, -6.0, 0.2, "grin", gt, 4);
      notebook.visible = true;
      notebook.position.set(1.2, 3.2 + Math.sin(gt * 6) * 0.08, 2.4);
      camGlide(cam, lt, dur, [0.6, 4.6, 10.2], [0.2, 4.3, 8.6], [0.3, 3.5, 1.0], [0.4, 3.5, 1.0]);
    } else {
      const yaw = lerp(0.5, 0, smooth(Math.min(1, u * 1.5)));
      poseChar(hero, 0, 2.2, 0.05, "shocked", gt, 1, { armL: -1.2, armR: -1.2, shiver: true });
      poseChar(npcA, -2.7, -1.0, 0.2 - yaw, "grin", gt, 2, { headYaw: yaw * 0.5 });
      poseChar(npcB, 2.7, -1.0, -0.2 + yaw, "grin", gt, 3, { headYaw: -yaw * 0.5 });
      poseChar(friend, 0, -3.2, 0, "grin", gt, 4);
      photo.visible = true;
      photo.position.set(1.45, 2.9 + Math.sin(gt * 3) * 0.08, 3.0);
      camGlide(cam, lt, dur, [0, 5.4, 11.0], [0, 8.4, 14.8], [0, 3.6, -3.0], [0, 3.6, -6.0]);
    }
  };
}

function buildShadowDelay(scene: THREE.Scene, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight) {
  const g = new THREE.Group();
  scene.add(g);

  const city = buildLivingStreet(g, {
    ground: "#1e2433",
    road: "#2a3142",
    sidewalk: "#475569",
    line: "#eab308",
    walls: ["#334155", "#1e293b", "#3f3f46", "#27272a"],
    roofs: ["#0f172a", "#1e1b4b", "#18181b", "#09090b"],
    awnings: ["#1d4ed8", "#b91c1c", "#334155", "#4338ca"],
    winColor: "#fde047",
    lampBulb: "#fde047",
    treeLeaf: "#166534",
    labelsL: ["CHECKPOINT", "GUARD POST", "SECTOR 1", "APARTMENT"],
    labelsR: ["CONTAINMENT", "SECURITY", "EXIT A", "TOWER"],
    carColor: "#334155",
    clouds: false,
    walkers: false,
  });

  // Overhead Checkpoint Gantry Arch across the road (high enough for clean camera view)
  box(g, 0.8, 7.6, 0.8, "#475569", -4.4, 3.8, -2.5);
  box(g, 0.8, 7.6, 0.8, "#475569", 4.4, 3.8, -2.5);
  box(g, 9.8, 1.2, 1.0, "#334155", 0, 7.6, -2.5);
  makeBoardSign(g, "SECTOR-1 CHECKPOINT", "#1e293b", "#fde047", 5.8, 1.0, 0, 7.6, -1.9, 0);

  // Guard booth + lifting barrier arm + frosted containment room
  box(g, 3.0, 5.2, 3.0, "#475569", -5.8, 2.6, -1.5);
  box(g, 2.2, 1.8, 0.2, "#93c5fd", -5.8, 3.6, 0.05, 0.03);
  const barrierArm = new THREE.Group();
  barrierArm.position.set(-4.3, 2.0, -1.5);
  box(barrierArm, 8.8, 0.35, 0.35, "#ef4444", 4.4, 0, 0);
  g.add(barrierArm);

  box(g, 5.0, 6.0, 5.0, "#64748b", 6.5, 3.0, -4.5);
  box(g, 3.4, 3.8, 0.2, "#cbd5e1", 6.5, 2.4, -1.95, 0.03);

  // Parked Police Cruiser with flashing lightbar
  const copCar = makeCar("#1e3a8a", "#ffffff", true);
  copCar.g.position.set(-2.2, 0, -9.5);
  copCar.g.rotation.y = 0.4;
  g.add(copCar.g);

  const coneMat = new THREE.MeshBasicMaterial({ color: "#fde047", transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const floodCone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 10, 20, 1, true), coneMat);
  floodCone.position.set(0, 5.8, 1.0);
  g.add(floodCone);

  const hero = new Char({ skin: "#f5c9a6", shirt: "#3b82f6", pants: "#1e293b", hair: "#2b1d14", hat: "#fff", hairStyle: "pony" }, 0);
  const cop = new Char({ skin: "#edc09c", shirt: "#1e3a8a", pants: "#0f172a", hair: "#1e293b", hat: "#1e3a8a", hairStyle: "short" }, 0);
  const npc = new Char({ skin: "#f4cba8", shirt: "#eab308", pants: "#334155", hair: "#475569", hat: "#fff", hairStyle: "short" }, 0);
  [hero, cop, npc].forEach((c) => g.add(c.root));
  box(cop.head, 1.4, 0.35, 1.5, "#1e3a8a", 0, 1.38, 0.15);

  const shadowChar = new Char({ skin: "#05060a", shirt: "#05060a", pants: "#05060a", hair: "#05060a", hat: "#05060a", hairStyle: "bald" }, 0);
  shadowChar.faceMat.color.set("#05060a");
  g.add(shadowChar.root);
  const glowingEyes = new THREE.Group();
  const eyeMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), eyeMat);
  eL.position.set(-0.26, 0.72, 0.66);
  const eR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), eyeMat);
  eR.position.set(0.26, 0.72, 0.66);
  const grin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.1), eyeMat);
  grin.position.set(0, 0.32, 0.66);
  glowingEyes.add(eL, eR, grin);
  shadowChar.head.add(glowingEyes);

  const radio = box(cop.prop, 0.35, 0.85, 0.25, "#0f172a", 0, 0.2, 0.2);
  radio.visible = false;

  return (beatIdx: number, lt: number, dur: number, gt: number, cam: THREE.PerspectiveCamera) => {
    const u = Math.min(1, lt / Math.max(0.2, dur));
    setLights(scene, hemi, sun, "#0c1228", "#64748b", "#0f172a", 0.72, "#fde047", 1.7, [10, 22, 12]);
    city.tick(gt, { carEnabled: false });
    if (copCar.barR && copCar.barB) {
      const flash = Math.floor(gt * 6) % 2 === 0;
      (copCar.barR.material as THREE.MeshBasicMaterial).color.set(flash ? "#ef4444" : "#7f1d1d");
      (copCar.barB.material as THREE.MeshBasicMaterial).color.set(flash ? "#1e3a8a" : "#3b82f6");
    }
    floodCone.visible = beatIdx <= 5;
    floodCone.position.x = beatIdx === 0 ? Math.sin(gt * 1.4) * 0.5 : 0;
    glowingEyes.visible = false;
    radio.visible = false;
    npc.root.visible = beatIdx <= 2;
    barrierArm.rotation.z = beatIdx === 5 ? lerp(0, 1.15, smooth(Math.min(1, u * 2))) : beatIdx > 5 ? 1.15 : 0;
    shadowChar.root.rotation.order = "XYZ";
    shadowChar.root.rotation.set(0, 0, 0);
    shadowChar.root.scale.set(1, 1, 1);

    if (beatIdx === 0) {
      poseChar(hero, -1.2, lerp(1.6, 2.5, u), 0.12, "worried", gt, 1, { walk: gt * 4, talk: true });
      poseChar(npc, 1.7, -0.5, -0.2, "nervous", gt, 3, { shiver: true });
      poseChar(cop, -2.7, -1.0, 0.7, "suspicious", gt, 2, { headYaw: Math.sin(gt * 2.5) * 0.25 });
      shadowChar.root.visible = true;
      shadowChar.root.position.set(1.7, 0.04, 0.6);
      shadowChar.root.rotation.x = -Math.PI / 2;
      shadowChar.root.scale.set(1, 1.3, 0.1);
      camGlide(cam, lt, dur, [-0.4, 5.4, 12.2], [0.3, 5.0, 10.8], [0, 3.6, -5.0], [0, 3.6, -4.0]);
    } else if (beatIdx === 1) {
      const wave = -1.2 - Math.abs(Math.sin(gt * 3)) * 1.3;
      const yaw = Math.sin(gt * 2.5) * 0.45;
      poseChar(npc, 0.4, 0.8, 0.2, "smile", gt, 3, { armR: wave, headYaw: yaw });
      poseChar(hero, -2.1, 3.2, 0.15, "nervous", gt, 1);
      poseChar(cop, -2.8, -0.8, 0.8, "neutral", gt, 2);
      shadowChar.root.visible = true;
      shadowChar.root.position.set(0.4, 0.04, 1.8);
      shadowChar.root.rotation.x = -Math.PI / 2;
      shadowChar.root.scale.set(1, 1.3, 0.1);
      shadowChar.armR.rotation.x = wave;
      shadowChar.head.rotation.y = yaw;
      camGlide(cam, lt, dur, [2.0, 4.9, 11.0], [1.1, 4.6, 9.6], [0, 2.8, -2.0], [0.2, 2.8, -1.5]);
    } else if (beatIdx === 2) {
      const alarm = u > 0.3;
      poseChar(npc, alarm ? lerp(2.2, 3.8, (u - 0.3) / 0.7) : 2.2, -1.2, 0.4, "shocked", gt, 3, { headYaw: alarm ? -0.6 : lerp(0, -0.6, u / 0.3), walk: alarm ? gt * 5 : 0 });
      poseChar(cop, alarm ? lerp(0.2, 2.2, (u - 0.3) / 0.7) : 0.2, -1.5, 1.1, "suspicious", gt, 2, { walk: alarm ? gt * 6 : 0 });
      poseChar(hero, -2.1, 2.8, 0.2, "shocked", gt, 1, { shiver: alarm });
      shadowChar.root.visible = true;
      shadowChar.root.position.set(alarm ? lerp(2.2, 3.7, (u - 0.3) / 0.7) : 2.2, 0.04, -0.1);
      shadowChar.root.rotation.x = -Math.PI / 2;
      shadowChar.root.scale.set(1, 1.3, 0.1);
      if (alarm && Math.floor(gt * 8) % 2 === 0) coneMat.color.set("#ef4444");
      else coneMat.color.set("#fde047");
      camGlide(cam, lt, dur, [-0.8, 5.2, 11.4], [0.2, 4.8, 10.0], [0.6, 2.8, -3.0], [1.4, 2.9, -3.0], { shakeAmp: 0.16, shakeWindow: [dur * 0.28, dur * 0.5] });
    } else if (beatIdx === 3) {
      coneMat.color.set("#fde047");
      poseChar(hero, -0.8, 0.6, 0.1, "shocked", gt, 1, { frozen: true });
      poseChar(cop, -2.7, -0.8, 0.9, "shocked", gt, 2, { shiver: true });
      shadowChar.root.visible = true;
      shadowChar.root.position.set(1.0, 0.06, 2.2);
      shadowChar.root.rotation.x = -Math.PI / 2;
      shadowChar.root.scale.set(1, 1.3, 0.12);
      shadowChar.armR.rotation.set(-2.6, 0, -0.35 + Math.sin(gt * 9) * 0.45);
      camGlide(cam, lt, dur, [2.8, 4.4, 9.6], [1.9, 3.8, 8.2], [0.2, 1.8, 1.0], [0.5, 1.3, 1.5]);
    } else if (beatIdx === 4) {
      poseChar(hero, -0.5, -1.6, 0.12, "shocked", gt, 1, { shiver: true });
      poseChar(cop, -2.8, -2.5, 0.9, "shocked", gt, 2, { shiver: true });
      shadowChar.root.visible = true;
      glowingEyes.visible = u > 0.25;
      shadowChar.root.position.set(-0.3, 0.14, -1.0);
      shadowChar.root.rotation.order = "YXZ";
      shadowChar.root.rotation.set(-Math.PI / 2, Math.PI, 0);
      shadowChar.root.scale.set(1, 0.85, 0.28);
      shadowChar.head.rotation.set(0, Math.sin(gt * 3) * 0.18, 0);
      camGlide(cam, lt, dur, [1.8, 7.0, 11.2], [1.2, 6.2, 9.4], [-0.3, 1.8, 0.8], [-0.3, 1.5, 1.2]);
    } else if (beatIdx === 5) {
      poseChar(hero, 0.4, lerp(-0.5, -3.2, u), 0.1, "nervous", gt, 1, { walk: gt * 6 });
      poseChar(cop, -2.5, -0.5, 0.9, "nervous", gt, 2, { bow: lerp(0.1, 0.95, smooth(Math.min(1, u * 2))), shiver: true });
      shadowChar.root.visible = false;
      camGlide(cam, lt, dur, [1.8, 5.0, 10.4], [1.1, 4.6, 8.8], [-0.8, 3.2, -3.0], [0.0, 3.3, -4.5]);
    } else if (beatIdx === 6) {
      poseChar(cop, -1.8, 0.5, 0.35, "shocked", gt, 2, { talk: true, armR: -1.6, shiver: true });
      radio.visible = true;
      poseChar(hero, 1.8, -3.0, u > 0.4 ? -2.2 : -0.5, "shocked", gt, 1);
      shadowChar.root.visible = false;
      camGlide(cam, lt, dur, [-1.4, 4.7, 8.4], [-1.0, 4.4, 7.0], [-1.4, 3.8, -1.0], [-1.6, 4.0, -1.0]);
    } else {
      poseChar(hero, -1.3, 2.6, Math.PI * 0.9, "shocked", gt, 1, { shiver: true });
      shadowChar.root.visible = true;
      glowingEyes.visible = true;
      poseChar(shadowChar, 0.6, lerp(-7.5, -5.5, u), 0, "neutral", gt, 4, { walk: gt * 3.5, armR: -2.2 + Math.sin(gt * 8) * 0.4 });
      poseChar(cop, -3.2, 0.5, 0.6, "nervous", gt, 2);
      camGlide(cam, lt, dur, [1.6, 4.6, 10.0], [1.0, 4.2, 8.6], [-0.4, 2.8, -3.0], [0.2, 3.0, -8.0]);
    }
  };
}

function buildPriceTag(scene: THREE.Scene, hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight) {
  const g = new THREE.Group();
  scene.add(g);

  const city = buildLivingStreet(g, {
    ground: "#cbd5e1",
    road: "#475569",
    sidewalk: "#e2e8f0",
    line: "#facc15",
    walls: ["#fef08a", "#bfdbfe", "#fde68a", "#e9d5ff"],
    roofs: ["#ca8a04", "#2563eb", "#d97706", "#7c3aed"],
    awnings: ["#eab308", "#3b82f6", "#f59e0b", "#8b5cf6"],
    winColor: "#e0f2fe",
    lampBulb: "#fef08a",
    treeLeaf: "#22c55e",
    labelsL: ["LUXURY VIP", "BANK", "GOLD SHOP", "PENTHOUSE"],
    labelsR: ["MARKET", "WAREHOUSE", "PAWNSHOP", "BLOCK 4"],
    carColor: "#eab308",
  });

  // VIP red carpet strip & DEFECTIVE house
  const vipCarpet = box(city.street, 2.8, 0.46, 36, "#dc2626", -2.2, -0.17, -6, false);
  const defectiveHouse = makeBuilding(g, 6.2, -1.5, 6.8, 7.5, 6.4, "#94a3b8", "#334155", -0.5, { label: "DEFECTIVE", awning: "#facc15" });
  const ledger = makeBoardSign(g, "AUCTION LEDGER\nPAID IN FULL", "#fef3c7", INK, 4.2, 2.4, 0, 3.4, -2.0, 0);

  // Enclosed shadowy warehouse corridor (Beat 5)
  const warehouseGroup = new THREE.Group();
  g.add(warehouseGroup);
  box(warehouseGroup, 14, 0.4, 26, "#1e293b", 0, -0.2, -4, false);
  box(warehouseGroup, 1.0, 9.0, 26, "#334155", -4.8, 4.5, -4);
  box(warehouseGroup, 1.0, 9.0, 26, "#334155", 4.8, 4.5, -4);
  box(warehouseGroup, 12, 9.0, 1.0, "#1e293b", 0, 4.5, -16);
  for (const sz of [-1, -6, -11]) {
    box(warehouseGroup, 1.6, 6.0, 3.4, "#475569", -3.4, 3.0, sz);
    box(warehouseGroup, 1.6, 6.0, 3.4, "#475569", 3.4, 3.0, sz);
  }

  // Enclosed bedroom interior (Beats 7-8)
  const roomGroup = new THREE.Group();
  g.add(roomGroup);
  box(roomGroup, 12, 0.4, 14, "#1e1b18", 0, -0.2, 1.5, false); // floor
  box(roomGroup, 1.0, 8.5, 14, "#334155", -4.6, 4.25, 1.5); // left wall
  box(roomGroup, 1.0, 8.5, 14, "#334155", 4.6, 4.25, 1.5); // right wall
  box(roomGroup, 10, 3.2, 0.8, "#1e293b", 0, 1.6, -2.8); // back wall bottom
  box(roomGroup, 10, 2.2, 0.8, "#1e293b", 0, 7.4, -2.8); // back wall top
  box(roomGroup, 3.2, 3.2, 0.8, "#1e293b", -3.2, 4.7, -2.8); // window left pier
  box(roomGroup, 3.2, 3.2, 0.8, "#1e293b", 3.2, 4.7, -2.8); // window right pier
  box(roomGroup, 3.0, 1.4, 4.4, "#1d4ed8", -2.5, 0.7, 0.4); // bed
  box(roomGroup, 1.8, 4.8, 0.4, "#7c2d12", 2.8, 2.4, -2.2); // front door

  const phone = makeBoardSign(g, "BUYER:\nSECTOR-0\nSPARE PARTS", "#0f172a", "#f87171", 3.4, 5.2, 1.8, 3.8, 2.2, -0.25);

  const hero = new Char({ skin: "#f5c9a6", shirt: "#38bdf8", pants: "#1e293b", hair: "#2b1d14", hat: "#fff", hairStyle: "messy" }, 0);
  const vip = new Char({ skin: "#edc09c", shirt: "#facc15", pants: "#1e293b", hair: "#1e293b", hat: "#facc15", sash: "#ef4444", hairStyle: "short" }, 0);
  const lowNpc = new Char({ skin: "#f4cba8", shirt: "#64748b", pants: "#334155", hair: "#475569", hat: "#fff", hairStyle: "short" }, 0);
  const suitNpc = new Char({ skin: "#eac09a", shirt: "#1e293b", pants: "#0f172a", hair: "#0f172a", hat: "#fff", hairStyle: "short" }, 0);
  [hero, vip, lowNpc, suitNpc].forEach((c) => g.add(c.root));

  const tagSold = makePillSprite("SOLD", "#ef4444", "#ffffff", 2.8, 1.2);
  const tagDeliv = makePillSprite("DELIVERING...", "#dc2626", "#ffffff", 4.8, 1.35);
  const tag9m = makePillSprite("9,500,000", "#facc15", INK, 3.2, 1.15);
  const tag450 = makePillSprite("450", "#94a3b8", INK, 2.0, 1.1);
  const tag0 = makePillSprite("0", "#ef4444", "#ffffff", 1.6, 1.1);
  const laserGate = new THREE.Mesh(new THREE.BoxGeometry(8, 0.25, 0.25), new THREE.MeshBasicMaterial({ color: "#ef4444" }));
  laserGate.position.set(2.5, 2.6, -1.5);
  const headlights = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 16, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: "#fef08a", transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
  );
  headlights.rotation.z = Math.PI / 2;
  headlights.position.set(-4, 3.2, 0);
  g.add(tagSold, tagDeliv, tag9m, tag450, tag0, laserGate, headlights);

  return (beatIdx: number, lt: number, dur: number, gt: number, cam: THREE.PerspectiveCamera) => {
    const u = Math.min(1, lt / Math.max(0.2, dur));
    const isEnd = beatIdx >= 6;
    setLights(
      scene,
      hemi,
      sun,
      isEnd ? "#070912" : beatIdx === 4 ? "#141824" : "#7ec8f8",
      isEnd ? "#475569" : "#e0f2fe",
      "#1e293b",
      isEnd ? 0.65 : 0.95,
      isEnd ? "#93c5fd" : "#fffbeb",
      isEnd ? 0.85 : 1.5
    );
    city.street.visible = beatIdx !== 4 && !isEnd;
    city.tick(gt, { carEnabled: city.street.visible });
    vipCarpet.visible = beatIdx <= 3;
    defectiveHouse.visible = beatIdx === 2;
    warehouseGroup.visible = beatIdx === 4;
    roomGroup.visible = isEnd;
    ledger.visible = beatIdx === 5;
    phone.visible = beatIdx === 6;
    laserGate.visible = beatIdx === 1;
    headlights.visible = beatIdx === 7;
    [tagSold, tagDeliv, tag9m, tag450, tag0].forEach((s) => (s.visible = false));
    [hero, vip, lowNpc, suitNpc].forEach((c) => (c.root.visible = true));

    if (beatIdx === 0) {
      const hz = lerp(1.0, 2.4, u);
      poseChar(hero, 0, hz, 0.05, "neutral", gt, 1, { walk: gt * 5, talk: true });
      poseChar(vip, -2.2, lerp(-2.5, -0.6, u), 0.3, "smug", gt, 2, { walk: gt * 5 });
      poseChar(lowNpc, 2.6, lerp(-0.5, -2.4, u), Math.PI - 0.3, "worried", gt, 3, { walk: gt * 4 });
      poseChar(suitNpc, -1.4, -5.0, 0.2, "neutral", gt, 4);
      if (Math.floor(gt * 4) % 4 !== 0) bobBadge(tagSold, 0, 6.2, hz, gt, lt, 0);
      bobBadge(tag9m, -2.2, 6.1, lerp(-2.5, -0.6, u), gt, lt, 1);
      bobBadge(tag450, 2.6, 6.1, lerp(-0.5, -2.4, u), gt, lt, 2);
      camGlide(cam, lt, dur, [-0.5, 5.5, 12.6], [0.4, 5.1, 11.2], [0, 3.8, -6.0], [0, 3.8, -5.0]);
    } else if (beatIdx === 1) {
      const vx = lerp(-3.0, -1.4, u);
      poseChar(vip, vx, 0.5, 0.3, "proud", gt, 2, { walk: gt * 5.5 });
      poseChar(lowNpc, 2.1, 0.8, -0.2, "worried", gt, 3, { shiver: true });
      poseChar(suitNpc, 2.7, -2.0, -0.3, "suspicious", gt, 4, { armL: -1.4 });
      poseChar(hero, -3.2, -4.5, 0.4, "neutral", gt, 1);
      laserGate.position.y = 2.6 + Math.sin(gt * 18) * 0.05;
      bobBadge(tag9m, vx, 6.1, 0.5, gt, lt, 1);
      bobBadge(tag450, 2.1, 6.1, 0.8, gt, lt, 2);
      camGlide(cam, lt, dur, [-0.6, 5.4, 12.4], [0.5, 5.0, 11.0], [0, 3.5, -5.0], [0.3, 3.5, -4.0]);
    } else if (beatIdx === 2) {
      const fell = u > 0.35;
      poseChar(lowNpc, 1.2, 1.2, 0.2, "shocked", gt, 3, { kneel: fell, armL: fell ? -1.6 : 0, armR: fell ? -1.6 : 0, shiver: fell });
      poseChar(hero, -2.4, 1.6, 0.5, "shocked", gt, 1);
      vip.root.visible = false;
      suitNpc.root.visible = false;
      if (fell) bobBadge(tag0, 1.2, 5.2, 1.2, gt, lt - dur * 0.35, 1);
      else bobBadge(tag450, 1.2, 6.1, 1.2, gt, lt, 1);
      bobBadge(tagSold, -2.4, 6.1, 1.6, gt, lt, 0);
      camGlide(cam, lt, dur, [0.4, 5.2, 11.8], [-0.2, 4.8, 10.4], [1.4, 3.4, -2.0], [2.2, 3.4, -2.0], { shakeAmp: 0.16, shakeWindow: [dur * 0.33, dur * 0.5] });
    } else if (beatIdx === 3) {
      poseChar(hero, 0, 2.0, 0.05, "worried", gt, 1, { headYaw: Math.sin(gt * 2) * 0.2 });
      poseChar(vip, lerp(-2.2, -2.9, u), -0.6, 0.6, "suspicious", gt, 2, { walk: gt * 3.5 });
      poseChar(lowNpc, lerp(2.2, 2.9, u), -0.6, -0.6, "shocked", gt, 3, { walk: gt * 3.5 });
      poseChar(suitNpc, 0, -4.2, 0, "nervous", gt, 4);
      if (Math.floor(gt * 5) % 3 !== 0) bobBadge(tagSold, 0, 6.1, 2.0, gt, lt, 0);
      bobBadge(tag9m, lerp(-2.2, -2.9, u), 6.1, -0.6, gt, lt, 1);
      bobBadge(tag450, lerp(2.2, 2.9, u), 6.1, -0.6, gt, lt, 2);
      camGlide(cam, lt, dur, [0, 5.0, 11.8], [0, 4.5, 9.4], [0, 3.6, -3.0], [0, 3.8, -2.0]);
    } else if (beatIdx === 4) {
      const stepZ = lerp(3.4, 1.0, u);
      poseChar(hero, -1.6, stepZ, 0.2, "suspicious", gt, 1, { walk: gt * 4.5, bow: 0.22 });
      poseChar(suitNpc, 1.1, lerp(-2.2, -5.0, u), 0.1, "neutral", gt, 4, { walk: gt * 4.5 });
      vip.root.visible = false;
      lowNpc.root.visible = false;
      bobBadge(tagSold, -1.6, 6.1, stepZ, gt, lt, 0);
      camGlide(cam, lt, dur, [-2.6, 4.8, 9.6], [-2.0, 4.4, 8.0], [-0.4, 3.2, -4.0], [-0.4, 3.2, -6.0]);
    } else if (beatIdx === 5) {
      poseChar(hero, 0, 1.5, 0.1, "grin", gt, 1, { armR: -1.3, jump: u > 0.35, talk: true });
      vip.root.visible = false;
      lowNpc.root.visible = false;
      suitNpc.root.visible = false;
      bobBadge(tagSold, 0, 6.2, 1.5, gt, lt, 0);
      camGlide(cam, lt, dur, [-0.5, 4.8, 10.4], [0.4, 4.4, 8.8], [0, 3.6, -3.0], [0, 3.6, -3.0]);
    } else if (beatIdx === 6) {
      poseChar(hero, -1.5, 1.6, 0.35, "shocked", gt, 1, { shiver: true });
      vip.root.visible = false;
      lowNpc.root.visible = false;
      suitNpc.root.visible = false;
      phone.position.set(1.8, 3.8 + Math.sin(gt * 40) * 0.04, 2.2);
      bobBadge(tagSold, -1.5, 6.1, 1.6, gt, lt, 0);
      camGlide(cam, lt, dur, [0.0, 4.6, 8.2], [0.5, 4.2, 7.0], [0.2, 3.6, 0.5], [0.6, 3.8, 0.5]);
    } else {
      poseChar(hero, 0, 1.8, 0.05, "shocked", gt, 1, { armL: -1.45, armR: -1.45, shiver: true });
      vip.root.visible = false;
      lowNpc.root.visible = false;
      suitNpc.root.visible = false;
      headlights.position.set(lerp(-4.0, -1.5, u), 3.2, Math.sin(gt * 2.5) * 0.4);
      if (Math.floor(gt * 6) % 2 === 0) bobBadge(tagDeliv, 0, 6.2, 1.8, gt, lt, 0);
      camGlide(cam, lt, dur, [0.4, 4.8, 8.2], [0.1, 4.4, 7.2], [0, 3.8, 0.0], [0, 4.0, -1.5], { shakeAmp: 0.28, shakeWindow: [dur * 0.4, dur * 0.85] });
    }
  };
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function createStudioDirector(slug: string, story: StoryData, timing: TimingData, scene: THREE.Scene, camera?: THREE.PerspectiveCamera): StudioDirector {
  if (camera) {
    camera.fov = 58;
    camera.updateProjectionMatrix();
  }
  const hemi = new THREE.HemisphereLight("#ffffff", "#334155", 0.9);
  const sun = new THREE.DirectionalLight("#fff7ed", 1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 90;
  const d = 24;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(hemi, sun);

  const updaters: Record<string, ReturnType<typeof buildCountdownWords>> = {
    "town-countdown-words": buildCountdownWords,
    "town-never-look-up": buildNeverLookUp,
    "town-smile-meter": buildSmileMeter,
    "town-shadow-delay": buildShadowDelay,
    "town-price-tag": buildPriceTag,
  };
  const runWorld = (updaters[slug] || buildCountdownWords)(scene, hemi, sun);

  const lines = timing.lines || [];
  function findBeat(t: number) {
    for (let i = 0; i < lines.length; i++) {
      const next = lines[i + 1];
      if (t < (next ? next.start : timing.duration + 10)) {
        const dur = (next ? next.start : timing.duration) - lines[i].start;
        return { idx: i, line: lines[i], beat: story.beats[i], dur: Math.max(1, dur) };
      }
    }
    const last = Math.max(0, lines.length - 1);
    const l = lines[last];
    return { idx: last, line: l, beat: story.beats[last], dur: l ? Math.max(1, timing.duration - l.start) : 6 };
  }

  return {
    update(t: number, cam: THREE.PerspectiveCamera) {
      if (cam.fov !== 58) {
        cam.fov = 58;
        cam.updateProjectionMatrix();
      }
      const { idx, line, dur } = findBeat(t);
      const lt = line ? Math.max(0, t - line.start) : 0;
      runWorld(idx, lt, dur, t, cam);
    },
    overlay(ctx: CanvasRenderingContext2D, t: number, W: number, H: number) {
      const { idx, line, beat } = findBeat(t);
      if (!beat) return;
      const lt = line ? Math.max(0, t - line.start) : 0;
      const pop = lt < 0.18 ? 0.65 + 0.35 * smooth(lt / 0.18) : 1;

      const stickerText = beat.sticker || `BEAT ${idx + 1}`;
      ctx.save();
      ctx.font = `700 34px "Kanit", "DejaVu Sans", sans-serif`;
      const tw = ctx.measureText(stickerText).width;
      const pw = tw + 48;
      const ph = 56;
      const cx = W / 2;
      const cy = H * 0.075 + ph / 2;
      ctx.translate(cx, cy);
      ctx.scale(pop, pop);
      ctx.translate(-cx, -cy);
      const px = (W - pw) / 2;
      const py = H * 0.075;
      ctx.fillStyle = INK;
      drawRoundedRect(ctx, px + 6, py + 7, pw, ph, 22);
      ctx.fill();
      ctx.fillStyle = "#ffd21f";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      drawRoundedRect(ctx, px, py, pw, ph, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(stickerText, W / 2, py + ph / 2 + 2);
      ctx.restore();

      const words = line?.words || [];
      if (!words.length) return;
      const activeIdx = Math.max(
        0,
        words.findIndex((w, k) => t >= w.start && (k === words.length - 1 || t < words[k + 1].start))
      );
      const winStart = Math.max(0, Math.min(words.length - 3, activeIdx - 1));
      const chunk = words.slice(winStart, winStart + 3);

      ctx.save();
      const fontSize = 58;
      ctx.font = `700 ${fontSize}px "Kanit", "DejaVu Sans", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.lineJoin = "round";

      const maxW = 880;
      const spaceW = 16;
      const rows: { word: string; active: boolean }[][] = [[]];
      let rowW = 0;
      for (const w of chunk) {
        const ww = ctx.measureText(w.word).width;
        const isAct = t >= w.start && t <= w.end + 0.15;
        if (rows[rows.length - 1].length > 0 && rowW + spaceW + ww > maxW) {
          rows.push([{ word: w.word, active: isAct }]);
          rowW = ww;
        } else {
          rows[rows.length - 1].push({ word: w.word, active: isAct });
          rowW += (rows[rows.length - 1].length > 1 ? spaceW : 0) + ww;
        }
      }

      const baseY = H * 0.76 - ((rows.length - 1) * 76) / 2;
      rows.forEach((row, rIdx) => {
        const widths = row.map((it) => ctx.measureText(it.word).width);
        const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, row.length - 1);
        let x = (W - totalW) / 2;
        const y = baseY + rIdx * 78;
        row.forEach((it, cIdx) => {
          ctx.lineWidth = 14;
          ctx.strokeStyle = INK;
          ctx.strokeText(it.word, x, y);
          ctx.fillStyle = it.active ? "#ffe600" : "#ffffff";
          ctx.fillText(it.word, x, y);
          x += widths[cIdx] + spaceW;
        });
      });
      ctx.restore();
    },
  };
}
