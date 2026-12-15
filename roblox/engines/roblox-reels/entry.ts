import * as THREE from "three";
import { World, SKY_HOR } from "./hat/world";
import { Director, FLASH_AT } from "./hat/story";
import { createStudioDirector, StoryData, TimingData } from "./scenes/studio";

const qs = new URLSearchParams(window.location.search);
const W = 1080;
const H = 1920;
const GL_SCALE = Math.max(0.25, Math.min(1, Number(qs.get("glScale") ?? "1.0")));
const AA = qs.get("aa") !== "0";
const SHADOW_SIZE = Math.max(256, Math.min(4096, Number(qs.get("shadow") ?? "2048")));
const FPS = Math.max(1, Number(qs.get("fps") ?? "20"));
const STORY_SLUG = qs.get("story");

const GW = Math.round(W * GL_SCALE);
const GH = Math.round(H * GL_SCALE);

const glCanvas = document.createElement("canvas");
glCanvas.width = GW;
glCanvas.height = GH;

const renderer = new THREE.WebGLRenderer({
  canvas: glCanvas,
  antialias: AA,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setSize(GW, GH, false);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY_HOR);
scene.fog = new THREE.Fog(SKY_HOR, 70, 320);

const camera = new THREE.PerspectiveCamera(50, W / H, 0.2, 1500);

const outCanvas = document.createElement("canvas");
outCanvas.width = W;
outCanvas.height = H;
const outCtx = outCanvas.getContext("2d")!;

async function init() {
  await document.fonts.ready;
  await Promise.allSettled([
    document.fonts.load('700 58px "Kanit"'),
    document.fonts.load('500 40px "Kanit"'),
  ]);

  if (STORY_SLUG) {
    const [storyRes, timingRes] = await Promise.all([
      fetch(`/stories/${STORY_SLUG}/story.json`, { cache: "no-store" }),
      fetch(`/stories/${STORY_SLUG}/voice/timing.json`, { cache: "no-store" }),
    ]);
    if (!storyRes.ok) throw new Error(`Failed to load story.json for ${STORY_SLUG}`);
    const story = (await storyRes.json()) as StoryData;
    const timing = (timingRes.ok ? await timingRes.json() : { duration: 60, lines: [] }) as TimingData;
    const studio = createStudioDirector(STORY_SLUG, story, timing, scene);

    scene.traverse((o) => {
      if ((o as THREE.DirectionalLight).isDirectionalLight) {
        const dl = o as THREE.DirectionalLight;
        if (dl.shadow?.mapSize) dl.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
      }
    });

    (window as any).renderFrame = (f: number) => {
      const t = f / FPS;
      studio.update(t, camera);
      renderer.render(scene, camera);
      outCtx.clearRect(0, 0, W, H);
      outCtx.drawImage(glCanvas, 0, 0, W, H);
      studio.overlay(outCtx, t, W, H);
      return outCanvas.toDataURL("image/jpeg", 0.92).split(",")[1];
    };
  } else {
    const world = new World();
    const dir = new Director(world);
    scene.add(dir.w.root);

    scene.traverse((o) => {
      if ((o as THREE.DirectionalLight).isDirectionalLight) {
        const dl = o as THREE.DirectionalLight;
        if (dl.shadow?.mapSize) dl.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
      }
    });

    (window as any).renderFrame = (f: number) => {
      dir.update(f, camera);
      renderer.render(scene, camera);
      outCtx.clearRect(0, 0, W, H);
      outCtx.drawImage(glCanvas, 0, 0, W, H);
      const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [0.9, 0.65, 0.4, 0.15][f - FLASH_AT] : 0;
      if (flash > 0) {
        outCtx.fillStyle = `rgba(255,255,255,${flash})`;
        outCtx.fillRect(0, 0, W, H);
      }
      return outCanvas.toDataURL("image/jpeg", 0.92).split(",")[1];
    };
  }

  (window as any).REELS_READY = true;
}

init().catch((err) => {
  console.error("[init error]", err);
  (window as any).REELS_ERROR = String(err);
});
