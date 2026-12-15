// Generates stage.html, lightbox.html, and cover.html for a show directory
import fs from 'node:fs'
import path from 'node:path'

function buildFontFaceCss(assetRelPrefix) {
  return `
    @font-face { font-family: 'Itim'; src: url('${assetRelPrefix}/fonts/Itim-Regular.ttf') format('truetype'); font-weight: 400; font-display: block; }
    @font-face { font-family: 'Mitr'; src: url('${assetRelPrefix}/fonts/Mitr-SemiBold.ttf') format('truetype'); font-weight: 600; font-display: block; }
    @font-face { font-family: 'Mitr'; src: url('${assetRelPrefix}/fonts/Mitr-Bold.ttf') format('truetype'); font-weight: 700; font-display: block; }
    @font-face { font-family: 'Kanit'; src: url('${assetRelPrefix}/fonts/Kanit-Black.ttf') format('truetype'); font-weight: 900; font-display: block; }
    @font-face { font-family: 'Charmonman'; src: url('${assetRelPrefix}/fonts/Charmonman-Bold.ttf') format('truetype'); font-weight: 700; font-display: block; }
  `
}

function buildRenderRuntimeJs(coreRelPrefix, showData) {
  const payload = JSON.stringify(showData)
  return `
    import { createPenState, createPaperGrainCanvas, drawFilmOverlay } from '${coreRelPrefix}/ink-pen.mjs';
    import { STAGE_W, STAGE_H, PLANE_DEPTH, getMood, computeCameraState, withDepthPlane, drawMoodBackdrop, drawAtmosphericParticles, drawVignetteAndLighting, drawTransitionMask } from '${coreRelPrefix}/camera-stage.mjs';
    import { getSet } from '${coreRelPrefix}/sets.mjs';
    import { drawActor } from '${coreRelPrefix}/actors.mjs';
    import { drawComicFx, drawHookBanner, drawCartoonCaption, drawSafeZoneOverlay } from '${coreRelPrefix}/comic-fx.mjs';

    const SHOW = ${payload};
    const canvas = document.getElementById('stage');
    const ctx = canvas.getContext('2d');
    const grainCanvas = createPaperGrainCanvas(256);
    const grainPattern = grainCanvas ? ctx.createPattern(grainCanvas, 'repeat') : null;

    function resolveShots() {
      const lines = SHOW.timing?.lines || [];
      const shots = SHOW.spec.shots || [];
      const duration = Number(SHOW.timing?.duration || SHOW.spec.duration || 36);
      const computed = [];
      for (let i = 0; i < shots.length; i++) {
        const s = shots[i];
        let start = typeof s.start === 'number' ? s.start : null;
        if (start === null && typeof s.beat === 'number' && lines[s.beat]) {
          start = i === 0 ? 0 : Math.max(0, lines[s.beat].start - 0.08);
        }
        if (start === null) start = (duration / Math.max(1, shots.length)) * i;
        computed.push({ ...s, start: i === 0 ? 0 : start });
      }
      for (let i = 0; i < computed.length; i++) {
        const nextStart = i < computed.length - 1 ? computed[i + 1].start : duration;
        computed[i].end = Math.max(computed[i].start + 0.4, nextStart);
      }
      return { shots: computed, lines, duration };
    }

    const { shots, lines, duration } = resolveShots();
    const mouthCurve = SHOW.mouthCurve?.frames || [];
    window.__duration = duration;
    window.__shots = shots;
    window.__showSafeZone = false;

    function getMouthLevel(t) {
      if (!mouthCurve.length) return Math.floor(Math.abs(Math.sin(t * 14)) * 2.4);
      const idx = Math.max(0, Math.min(mouthCurve.length - 1, Math.floor(t * 30)));
      return mouthCurve[idx] | 0;
    }

    window.__renderAt = function(t) {
      const clampedT = Math.max(0, Math.min(duration, Number(t) || 0));
      let shotIdx = shots.findIndex((s) => clampedT >= s.start && clampedT < s.end);
      if (shotIdx < 0) shotIdx = Math.max(0, shots.length - 1);
      const shot = shots[shotIdx] || { set: 'living-room', mood: 'cuphead-sun', actors: [], start: 0, end: duration };
      const shotDur = Math.max(0.25, shot.end - shot.start);
      const localT = Math.max(0, clampedT - shot.start);
      const progress = Math.max(0, Math.min(1, localT / shotDur));

      const mood = getMood(shot.mood);
      const pen = createPenState(clampedT, mood.inkColor, 1.35);
      const cam = computeCameraState(shot.camera, progress, clampedT);
      const stageSet = getSet(shot.set);

      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      drawMoodBackdrop(ctx, mood, cam, clampedT);

      // Plane 1: Far architecture / wallpaper
      withDepthPlane(ctx, cam, PLANE_DEPTH.far, () => {
        stageSet.drawFar(ctx, pen, mood, clampedT);
      });

      // Plane 2: Mid set & props
      withDepthPlane(ctx, cam, PLANE_DEPTH.mid, () => {
        stageSet.drawMid(ctx, pen, mood, clampedT);
      });

      // Plane 3: Expressive hand-inked actors + speaking lip-sync
      const mouthLevel = getMouthLevel(clampedT);
      const activeLine = lines.find((l) => clampedT >= l.start - 0.04 && clampedT <= l.end + 0.08);
      withDepthPlane(ctx, cam, PLANE_DEPTH.actors, () => {
        const actors = shot.actors || [];
        actors.forEach((act, idx) => {
          const isSpeaker = act.speaks !== undefined ? act.speaks : idx === 0;
          const m = isSpeaker && activeLine ? mouthLevel : 0;
          drawActor(ctx, act, pen, clampedT, m);
        });
        if (shot.fx) drawComicFx(ctx, shot.fx, pen, clampedT, localT, { darkMood: mood.dark });
      });

      // Plane 4: Foreground 2.5D silhouettes & drifting spores
      withDepthPlane(ctx, cam, PLANE_DEPTH.fore, () => {
        stageSet.drawFore(ctx, pen, mood, clampedT);
      });
      drawAtmosphericParticles(ctx, mood, cam, clampedT);
      drawVignetteAndLighting(ctx, mood);
      drawFilmOverlay(ctx, STAGE_W, STAGE_H, clampedT, { grainPattern, darkMood: mood.dark });

      // Hook banner on opening shot or explicit banner
      if (shot.bannerTitle) {
        drawHookBanner(ctx, shot.bannerTitle, shot.bannerSub, pen, localT);
      }

      // Grapheme-safe Thai comic captions
      drawCartoonCaption(ctx, activeLine, clampedT, pen, { darkMood: mood.dark });

      // Iris / fade shot transitions
      drawTransitionMask(ctx, shot, localT, shotDur);

      if (window.__showSafeZone) drawSafeZoneOverlay(ctx);

      return { t: clampedT, shotIndex: shotIdx, shotId: shot.id || shotIdx };
    };

    window.__grabFrameJpeg = function(quality = 0.92) {
      return canvas.toDataURL('image/jpeg', quality);
    };

    (async () => {
      try {
        await Promise.all([
          document.fonts.load('400 40px Itim'),
          document.fonts.load('700 46px Mitr'),
          document.fonts.load('900 48px Kanit'),
          document.fonts.load('700 44px Charmonman'),
          document.fonts.ready,
        ]);
      } catch {}
      window.__renderAt(0);
      window.__ready = true;
    })();
  `
}

export function compileShowPages({ showDir, showSpec, timing, mouthCurve, studioRoot }) {
  const relToRoot = path.relative(showDir, studioRoot).split(path.sep).join('/') || '.'
  const corePrefix = `${relToRoot}/core`
  const assetPrefix = `${relToRoot}/assets`
  const showData = { spec: showSpec, timing, mouthCurve }
  const engine = showSpec.engine || '2d'
  const isRemix3d = engine === 'remix3d'
  const isThree3d = engine === 'three3d'
  const usesWebgl = isRemix3d || isThree3d

  const importMapTag = usesWebgl
    ? `<script type="importmap">
  {
    "imports": {
      "three": "${relToRoot}/node_modules/three/build/three.module.js",
      "three/addons/": "${relToRoot}/node_modules/three/examples/jsm/"
    }
  }
  </script>`
    : ''

  const stageRuntimeJs = isRemix3d
    ? `import { initRemixStage3D } from '${corePrefix}/remix/stage-remix.mjs';
    await initRemixStage3D({ showData: ${JSON.stringify(showData)}, assetPrefix: '${assetPrefix}' });`
    : isThree3d
      ? `import { initStage3D } from '${corePrefix}/studio3d/stage-3d.mjs';
    await initStage3D({ showData: ${JSON.stringify(showData)}, assetPrefix: '${assetPrefix}' });`
      : buildRenderRuntimeJs(corePrefix, showData)

  const stageHtml = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>${showSpec.title || 'Inkboil Stage'}</title>
  <style>
    ${buildFontFaceCss(assetPrefix)}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { overflow: hidden; background: #070608; }
    canvas { display: block; }
  </style>
  ${importMapTag}
</head>
<body>
  <canvas id="stage" width="1080" height="1920"></canvas>
  <script type="module">
    ${stageRuntimeJs}
  </script>
</body>
</html>`

  const lightboxHtml = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>Inkboil Lightbox — ${showSpec.title || 'Preview'}</title>
  <style>
    ${buildFontFaceCss(assetPrefix)}
    * { box-sizing: border-box; }
    body {
      margin: 0; background: #141218; color: #F5EFE2;
      font-family: 'Mitr', system-ui, sans-serif;
      display: flex; flex-direction: column; align-items: center; min-height: 100vh; padding: 16px; gap: 14px;
    }
    .header { width: 100%; max-width: 960px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
    .badge { background: #FFE06B; color: #191311; padding: 4px 12px; border-radius: 999px; font-weight: 700; font-size: 13px; }
    .viewport { position: relative; width: 390px; aspect-ratio: 9 / 16; border: 4px solid #352E3D; border-radius: 18px; overflow: hidden; box-shadow: 0 22px 50px rgba(0,0,0,0.65); background: #000; }
    canvas { width: 100%; height: 100%; display: block; }
    .controls { width: 100%; max-width: 960px; background: #1E1B24; border: 1px solid #352F42; border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 12px; }
    .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    button { background: #2D2736; color: #FFF8E8; border: 1px solid #4A4158; border-radius: 8px; padding: 7px 14px; cursor: pointer; font-family: inherit; font-weight: 600; }
    button.primary { background: #FFE06B; color: #181210; border-color: #FFE06B; }
    input[type=range] { flex: 1; accent-color: #FFE06B; }
    .chips { display: flex; gap: 6px; flex-wrap: wrap; }
    .chip { font-size: 12px; padding: 5px 10px; border-radius: 999px; background: #292332; border: 1px solid #443B52; cursor: pointer; }
  </style>
</head>
<body>
  <div class="header">
    <div><strong>Inkboil Animator's Lightbox</strong> — ${showSpec.title || ''}</div>
    <span class="badge">9:16 • ${isRemix3d ? 'Fused 3D + 2D Hand-Inked' : isThree3d ? '3D Toon & Watercolor' : '2.5D Hand-Drawn Cel'}</span>
  </div>
  <div class="viewport">
    <canvas id="stage" width="1080" height="1920"></canvas>
  </div>
  <div class="controls">
    <div class="row">
      <button id="playBtn" class="primary">Play / Pause</button>
      <button id="prevF">-1f</button>
      <button id="nextF">+1f</button>
      <button id="safeBtn">Safe Zone</button>
      <input id="scrubber" type="range" min="0" max="1000" value="0" />
      <span id="timeReadout">0.00s</span>
    </div>
    <div class="chips" id="shotChips"></div>
    <audio id="audio" src="audio/mix.wav" preload="auto"></audio>
  </div>
  ${importMapTag}
  <script type="module">
    ${stageRuntimeJs}
    const audio = document.getElementById('audio');
    const playBtn = document.getElementById('playBtn');
    const prevF = document.getElementById('prevF');
    const nextF = document.getElementById('nextF');
    const safeBtn = document.getElementById('safeBtn');
    const scrubber = document.getElementById('scrubber');
    const timeReadout = document.getElementById('timeReadout');
    const chipsEl = document.getElementById('shotChips');

    let playing = false;
    let curT = 0;

    function sync(t) {
      curT = Math.max(0, Math.min(window.__duration || 10, t));
      window.__renderAt?.(curT);
      scrubber.value = Math.round((curT / (window.__duration || 10)) * 1000);
      timeReadout.textContent = curT.toFixed(2) + 's / ' + (window.__duration || 0).toFixed(2) + 's';
    }

    const waitReady = setInterval(() => {
      if (!window.__ready) return;
      clearInterval(waitReady);
      (window.__shots || []).forEach((s, i) => {
        const b = document.createElement('button');
        b.className = 'chip';
        b.textContent = '#' + (i + 1) + ' ' + (s.set || '') + ' (' + s.mood + ')';
        b.onclick = () => { if (!audio.paused) audio.pause(); playing = false; audio.currentTime = s.start + 0.35; sync(s.start + 0.35); };
        chipsEl.appendChild(b);
      });
      sync(0);
    }, 50);

    playBtn.onclick = async () => {
      if (playing) { playing = false; audio.pause(); return; }
      playing = true;
      try { audio.currentTime = curT; await audio.play(); } catch {}
      let last = performance.now();
      const tick = (now) => {
        if (!playing) return;
        const dt = (now - last) / 1000;
        last = now;
        const nextT = audio.paused ? curT + dt : audio.currentTime;
        if (nextT >= (window.__duration || 0)) { playing = false; audio.pause(); sync(0); return; }
        sync(nextT);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    prevF.onclick = () => { playing = false; audio.pause(); sync(curT - 1 / 24); };
    nextF.onclick = () => { playing = false; audio.pause(); sync(curT + 1 / 24); };
    safeBtn.onclick = () => { window.__showSafeZone = !window.__showSafeZone; sync(curT); };
    scrubber.oninput = () => { playing = false; audio.pause(); sync((Number(scrubber.value) / 1000) * (window.__duration || 10)); };
  </script>
</body>
</html>`

  const coverRuntimeJs = isRemix3d
    ? `import { initRemixCover3D } from '${corePrefix}/remix/stage-remix.mjs';
    await initRemixCover3D({ spec: ${JSON.stringify(showSpec)}, assetPrefix: '${assetPrefix}' });`
    : isThree3d
      ? `import { initCover3D } from '${corePrefix}/studio3d/stage-3d.mjs';
    await initCover3D({ spec: ${JSON.stringify(showSpec)}, assetPrefix: '${assetPrefix}' });`
      : `import { createPenState, createPaperGrainCanvas, drawFilmOverlay, shadedFill } from '${corePrefix}/ink-pen.mjs';
    import { STAGE_W, STAGE_H, getMood, computeCameraState, withDepthPlane, drawMoodBackdrop, drawAtmosphericParticles, drawVignetteAndLighting } from '${corePrefix}/camera-stage.mjs';
    import { getSet } from '${corePrefix}/sets.mjs';
    import { drawActor } from '${corePrefix}/actors.mjs';
    import { drawComicFx } from '${corePrefix}/comic-fx.mjs';

    const SPEC = ${JSON.stringify(showSpec)};
    const variant = new URLSearchParams(location.search).get('v') || 'v1';
    const canvas = document.getElementById('cover');
    const ctx = canvas.getContext('2d');
    const grainCanvas = createPaperGrainCanvas(256);
    const grainPattern = grainCanvas ? ctx.createPattern(grainCanvas, 'repeat') : null;

    async function drawCover() {
      try {
        await Promise.all([
          document.fonts.load('700 54px Mitr'),
          document.fonts.load('900 72px Kanit'),
          document.fonts.ready,
        ]);
      } catch {}

      const isHollow = variant === 'v2';
      const mood = getMood(isHollow ? 'hollow-lantern' : 'cuphead-stage');
      const pen = createPenState(1.2, mood.inkColor, 1.4);
      const cam = computeCameraState({ preset: 'push-in', intensity: 1.0 }, 0.7, 1.2);
      const set = getSet(isHollow ? 'hollow-vault' : 'spotlight-stage');

      drawMoodBackdrop(ctx, mood, cam, 1.2);
      withDepthPlane(ctx, cam, 0.28, () => set.drawFar(ctx, pen, mood, 1.2));
      withDepthPlane(ctx, cam, 0.65, () => set.drawMid(ctx, pen, mood, 1.2));
      withDepthPlane(ctx, cam, 1.0, () => {
        const hero = SPEC.coverActor || { type: 'tabby-cat', x: 540, y: 1360, scale: 1.65 };
        drawActor(ctx, {
          ...hero,
          x: 540,
          y: 1370,
          scale: 1.65,
          action: isHollow ? 'scheming-rub' : 'smug-lean',
          face: isHollow ? 'genius' : 'smug',
          accessory: isHollow ? 'crown' : 'monocle',
          cloak: isHollow,
          glowEyes: isHollow,
          prop: isHollow ? 'none' : 'lasagna',
        }, pen, 1.2, 1);
        drawComicFx(ctx, [
          { type: 'speed-lines', x: 540, y: 780 },
          { type: 'comic-burst', x: 840, y: 690, text: isHollow ? 'IQ 300' : '?!', rot: 9 },
        ], pen, 1.2, 0.6, { darkMood: mood.dark });
      });
      withDepthPlane(ctx, cam, 1.38, () => set.drawFore(ctx, pen, mood, 1.2));
      drawAtmosphericParticles(ctx, mood, cam, 1.2);
      drawVignetteAndLighting(ctx, mood);
      drawFilmOverlay(ctx, STAGE_W, STAGE_H, 1.2, { grainPattern, darkMood: mood.dark });

      const title = SPEC.coverTitle || SPEC.title || 'ถ้าสมมุติว่า...';
      const sub = SPEC.coverSub || 'ฉลาดกว่าที่คิด?!';
      ctx.save();
      shadedFill(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(75, 190, 930, 260, 32);
      }, { x: 75, y: 190, w: 930, h: 260 }, pen, {
        base: isHollow ? '#16213E' : '#FFE05C',
        shadow: isHollow ? '#0B1124' : '#DA9C22',
        inkColor: isHollow ? '#8DE2FF' : '#171210',
        inkWidth: 7,
        hatch: false,
        seed: 995,
      });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 58px "Kanit", "Mitr", sans-serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#0D0A0B';
      ctx.strokeText(title, 540, 275);
      ctx.fillStyle = isHollow ? '#8DE2FF' : '#FFFDF5';
      ctx.fillText(title, 540, 275);

      ctx.font = '700 50px "Mitr", "Kanit", sans-serif';
      ctx.strokeText(sub, 540, 368);
      ctx.fillStyle = isHollow ? '#FFE06B' : '#D92B22';
      ctx.fillText(sub, 540, 368);
      ctx.restore();
      window.__ready = true;
    }
    drawCover();`

  const coverHtml = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>Inkboil Cover</title>
  <style>
    ${buildFontFaceCss(assetPrefix)}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 1080px; height: 1920px; overflow: hidden; background: #070608; }
    canvas { display: block; width: 1080px; height: 1920px; }
  </style>
  ${importMapTag}
</head>
<body>
  <canvas id="cover" width="1080" height="1920"></canvas>
  <script type="module">
    ${coverRuntimeJs}
  </script>
</body>
</html>`

  fs.writeFileSync(path.join(showDir, 'stage.html'), stageHtml)
  fs.writeFileSync(path.join(showDir, 'lightbox.html'), lightboxHtml)
  fs.writeFileSync(path.join(showDir, 'cover.html'), coverHtml)
}
