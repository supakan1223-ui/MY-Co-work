// Unified Three.js 3D + 2D Comic/Caption Composite Runtime for Inkboil Studio
import * as THREE from 'three'
import { STAGE_W, STAGE_H, getMood, easeInOutCubic, drawAtmosphericParticles, drawVignetteAndLighting, drawTransitionMask } from '../camera-stage.mjs'
import { createPenState, createPaperGrainCanvas, drawFilmOverlay, getBoilFrame, shadedFill } from '../ink-pen.mjs'
import { drawComicFx, drawHookBanner, drawCartoonCaption, drawSafeZoneOverlay } from '../comic-fx.mjs'
import { createWatercolorGradientMap } from './toon-shader.mjs'
import { preloadModels, spawnModel, attachActorAccessories, poseActor3d } from './glb-loader.mjs'
import { buildSet3D } from './sets-3d.mjs'

const ACTOR_MODEL_MAP = {
  'tabby-cat': 'cat-option-b-base',
  'lounging-cat': 'lounging-cat-a35803',
  'floppy-hound': 'dog-base',
  'nervous-human': 'leading-man-d3366a',
  'lantern-knight': 'slim-knight-base',
}

const DEFAULT_ACTOR_HEIGHT = {
  'tabby-cat': 0.96,
  'lounging-cat': 0.56,
  'floppy-hound': 0.92,
  'nervous-human': 1.74,
  'lantern-knight': 1.86,
}

function collectModelIds(spec) {
  const ids = new Set([
    'cat-option-b-base',
    'lounging-cat-a35803',
    'dog-base',
    'leading-man-d3366a',
    'slim-knight-base',
    'lounge-sofa-c34b3e',
    'armchair-980c7c',
    'gilded-throne-chair-95cc12',
    'crown-a4a427',
    'silver-cloche-platter-25dd3e',
    'wool-rug-ab2bd1',
    'alcove-bookcase-83894d',
    'flat-screen-television-97b1f3',
    'cat-food-bowl-584f56',
    'street-oil-lamp-d246ea',
    'scribe-s-writing-table-968322',
  ])
  for (const s of spec.shots || []) {
    for (const a of s.actors || []) {
      const m = a.model || ACTOR_MODEL_MAP[a.type]
      if (m) ids.add(m)
    }
  }
  return [...ids]
}

function resolveShots(showData) {
  const lines = showData.timing?.lines || []
  const shots = showData.spec.shots || []
  const duration = Number(showData.timing?.duration || showData.spec.duration || 30)
  const computed = []
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i]
    let start = typeof s.start === 'number' ? s.start : null
    if (start === null && typeof s.beat === 'number' && lines[s.beat]) {
      start = i === 0 ? 0 : Math.max(0, lines[s.beat].start - 0.08)
    }
    if (start === null) start = (duration / Math.max(1, shots.length)) * i
    computed.push({ ...s, start: i === 0 ? 0 : start })
  }
  for (let i = 0; i < computed.length; i++) {
    const nextStart = i < computed.length - 1 ? computed[i + 1].start : duration
    computed[i].end = Math.max(computed[i].start + 0.4, nextStart)
  }
  return { shots: computed, lines, duration }
}

function applyCamera3D(camera, camSpec = {}, p, t) {
  const preset = camSpec.preset || 'push-in'
  const ease = easeInOutCubic(p)
  const fromPos = camSpec.from || [0, 1.25, 3.6]
  const toPos = camSpec.to || [0, 1.15, 2.85]
  const lookAt = camSpec.lookAt || [0, 0.85, 0]

  let x = fromPos[0] + (toPos[0] - fromPos[0]) * ease
  let y = fromPos[1] + (toPos[1] - fromPos[1]) * ease
  let z = fromPos[2] + (toPos[2] - fromPos[2]) * ease
  let fov = camSpec.fov || 42
  let roll = camSpec.roll || 0

  if (preset === 'push-in' && !camSpec.to) {
    z = fromPos[2] - 0.55 * ease
  } else if (preset === 'pan-right' && !camSpec.to) {
    x = fromPos[0] - 0.32 + 0.64 * ease
  } else if (preset === 'dramatic-zoom') {
    fov = (camSpec.fov || 42) - 7 * ease
  } else if (preset === 'dutch-creepy') {
    roll = -0.055 + 0.04 * Math.sin(p * Math.PI)
  } else if (preset === 'impact-shake' && p < 0.35) {
    const decay = 1 - p / 0.35
    x += Math.sin(t * 52) * 0.07 * decay
    y += Math.cos(t * 46) * 0.06 * decay
  }

  camera.fov = fov
  camera.updateProjectionMatrix()
  camera.position.set(x, y, z)
  camera.lookAt(lookAt[0], lookAt[1], lookAt[2])
  if (roll !== 0) camera.rotateZ(roll)
}

export async function initStage3D({ showData, assetPrefix = '/assets' }) {
  const params = new URLSearchParams(location.search)
  const outW = Math.max(240, Number(params.get('w') || STAGE_W))
  const outH = Math.max(426, Number(params.get('h') || STAGE_H))
  const scaleFactor = outW / STAGE_W

  const outCanvas = document.getElementById('stage')
  outCanvas.width = outW
  outCanvas.height = outH

  const glCanvas = document.createElement('canvas')
  glCanvas.width = outW
  glCanvas.height = outH

  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    preserveDrawingBuffer: true,
    alpha: false,
  })
  renderer.setSize(outW, outH, false)
  renderer.setPixelRatio(1)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08

  const outCtx = outCanvas.getContext('2d')
  const grainCanvas = createPaperGrainCanvas(256)
  const grainPattern = grainCanvas ? outCtx.createPattern(grainCanvas, 'repeat') : null

  try {
    await Promise.all([
      document.fonts.load('400 40px Itim'),
      document.fonts.load('700 46px Mitr'),
      document.fonts.load('900 48px Kanit'),
      document.fonts.load('700 44px Charmonman'),
      document.fonts.ready,
    ])
  } catch {}

  const modelCache = await preloadModels(collectModelIds(showData.spec), `${assetPrefix}/models`)
  const gradientMap = createWatercolorGradientMap()
  const boilUniform = { value: 0 }
  const shadowSize = outW < 720 ? 512 : 1024

  const { shots, lines, duration } = resolveShots(showData)
  const mouthCurve = showData.mouthCurve?.frames || []

  // Pre-build a dedicated scene per shot so switching shots is instant and isolated
  const builtShots = shots.map((shot) => {
    const scene = new THREE.Scene()
    const setObj = buildSet3D({
      setId: shot.set || 'living-room',
      shotSpec: shot,
      modelCache,
      gradientMap,
      boilUniform,
      shadowSize,
    })
    scene.background = new THREE.Color(setObj.bgColor)
    scene.fog = setObj.fog
    scene.add(setObj.group)

    const actors = (shot.actors || []).map((a) => {
      const modelId = a.model || ACTOR_MODEL_MAP[a.type] || 'cat-option-b-base'
      const pos3d = a.pos3d || [((a.x ?? 540) - 540) / 420, 0, 0]
      const targetHeight = a.height3d || DEFAULT_ACTOR_HEIGHT[a.type] || 1.0
      const isTabby = modelId === 'cat-option-b-base' || modelId === 'lounging-cat-a35803'
      const spawned = spawnModel(modelCache, modelId, {
        height: targetHeight,
        position: pos3d,
        rotationY: a.rotY ?? 0,
        gradientMap,
        boilUniform,
        isTabbyCat: isTabby,
        worldInkWidth: 0.008,
      })
      attachActorAccessories(spawned, a, modelCache, { gradientMap, boilUniform })
      scene.add(spawned.group)
      return { spec: a, obj: spawned }
    })

    return { shot, scene, setObj, actors }
  })

  const camera = new THREE.PerspectiveCamera(42, outW / outH, 0.1, 60)

  const getMouthLevel = (t) => {
    if (!mouthCurve.length) return Math.floor(Math.abs(Math.sin(t * 14)) * 2.4)
    const idx = Math.max(0, Math.min(mouthCurve.length - 1, Math.floor(t * 30)))
    return mouthCurve[idx] | 0
  }

  window.__duration = duration
  window.__shots = shots
  window.__showSafeZone = false

  window.__renderAt = function (t) {
    const clampedT = Math.max(0, Math.min(duration, Number(t) || 0))
    let shotIdx = shots.findIndex((s) => clampedT >= s.start && clampedT < s.end)
    if (shotIdx < 0) shotIdx = Math.max(0, shots.length - 1)
    const entry = builtShots[shotIdx]
    const shot = entry.shot
    const shotDur = Math.max(0.25, shot.end - shot.start)
    const localT = Math.max(0, clampedT - shot.start)
    const p = Math.max(0, Math.min(1, localT / shotDur))

    boilUniform.value = getBoilFrame(clampedT, 10)
    entry.setObj.update(clampedT)

    const mouthLevel = getMouthLevel(clampedT)
    const activeLine = lines.find((l) => clampedT >= l.start - 0.04 && clampedT <= l.end + 0.08)

    entry.actors.forEach(({ spec, obj }, idx) => {
      const isSpeaker = spec.speaks !== undefined ? spec.speaks : idx === 0
      const m = isSpeaker && activeLine ? mouthLevel : 0
      poseActor3d(obj, spec, clampedT, m)
    })

    applyCamera3D(camera, shot.camera3d || shot.camera, p, clampedT)
    renderer.render(entry.scene, camera)

    // Composite onto 2D stage canvas + watercolor paper grain + 2D comic overlays
    outCtx.clearRect(0, 0, outW, outH)
    outCtx.drawImage(glCanvas, 0, 0, outW, outH)

    outCtx.save()
    outCtx.scale(scaleFactor, scaleFactor)

    const mood = getMood(shot.mood)
    const pen = createPenState(clampedT, mood.inkColor, 1.35)
    const cam2d = { panX: Math.sin(clampedT * 1.4) * 14, panY: Math.cos(clampedT * 1.1) * 10, zoom: 1, shakeX: 0, shakeY: 0, rot: 0 }

    drawAtmosphericParticles(outCtx, mood, cam2d, clampedT)
    drawVignetteAndLighting(outCtx, mood)
    drawFilmOverlay(outCtx, STAGE_W, STAGE_H, clampedT, { grainPattern, darkMood: mood.dark })

    if (shot.fx) drawComicFx(outCtx, shot.fx, pen, clampedT, localT, { darkMood: mood.dark })
    if (shot.bannerTitle) drawHookBanner(outCtx, shot.bannerTitle, shot.bannerSub, pen, localT)
    drawCartoonCaption(outCtx, activeLine, clampedT, pen, { darkMood: mood.dark })
    drawTransitionMask(outCtx, shot, localT, shotDur)
    if (window.__showSafeZone) drawSafeZoneOverlay(outCtx)

    outCtx.restore()
    return { t: clampedT, shotIndex: shotIdx, shotId: shot.id || shotIdx }
  }

  window.__grabFrameJpeg = function (quality = 0.92) {
    return outCanvas.toDataURL('image/jpeg', quality)
  }

  window.__renderAt(0)
  window.__ready = true
}

export async function initCover3D({ spec, assetPrefix = '/assets' }) {
  const variant = new URLSearchParams(location.search).get('v') || 'v1'
  const isHollow = variant === 'v2'
  const outCanvas = document.getElementById('cover')
  outCanvas.width = STAGE_W
  outCanvas.height = STAGE_H

  const glCanvas = document.createElement('canvas')
  glCanvas.width = STAGE_W
  glCanvas.height = STAGE_H

  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    preserveDrawingBuffer: true,
    alpha: false,
  })
  renderer.setSize(STAGE_W, STAGE_H, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.1

  try {
    await Promise.all([
      document.fonts.load('700 54px Mitr'),
      document.fonts.load('900 72px Kanit'),
      document.fonts.ready,
    ])
  } catch {}

  const modelCache = await preloadModels(
    ['cat-option-b-base', 'gilded-throne-chair-95cc12', 'crown-a4a427', 'street-oil-lamp-d246ea', 'scribe-s-writing-table-968322'],
    `${assetPrefix}/models`,
  )
  const gradientMap = createWatercolorGradientMap()
  const boilUniform = { value: 1 }

  const scene = new THREE.Scene()
  const setObj = buildSet3D({
    setId: isHollow ? 'hollow-vault' : 'spotlight-stage',
    shotSpec: { id: 'cover' },
    modelCache,
    gradientMap,
    boilUniform,
    shadowSize: 1024,
  })
  scene.background = new THREE.Color(setObj.bgColor)
  scene.fog = setObj.fog
  scene.add(setObj.group)
  setObj.update(1.2)

  const catSpec = {
    action: isHollow ? 'scheming-rub' : 'smug-lean',
    face: isHollow ? 'genius' : 'smug',
    accessory: isHollow ? 'crown' : 'monocle',
    cloak: isHollow,
    glowEyes: false,
    speaks: true,
  }
  const cat = spawnModel(modelCache, 'cat-option-b-base', {
    height: 1.18,
    position: [0, 0, 0.25],
    rotationY: 0.14,
    gradientMap,
    boilUniform,
    isTabbyCat: true,
    worldInkWidth: 0.009,
  })
  attachActorAccessories(cat, catSpec, modelCache, { gradientMap, boilUniform })
  poseActor3d(cat, catSpec, 1.2, 2)
  scene.add(cat.group)

  const camera = new THREE.PerspectiveCamera(42, STAGE_W / STAGE_H, 0.1, 50)
  camera.position.set(0.16, 1.32, 3.15)
  camera.lookAt(0, 0.72, 0.1)
  renderer.render(scene, camera)

  const ctx = outCanvas.getContext('2d')
  ctx.drawImage(glCanvas, 0, 0, STAGE_W, STAGE_H)

  const mood = getMood(isHollow ? 'hollow-lantern' : 'cuphead-stage')
  const pen = createPenState(1.2, mood.inkColor, 1.4)
  const grainCanvas = createPaperGrainCanvas(256)
  const grainPattern = grainCanvas ? ctx.createPattern(grainCanvas, 'repeat') : null

  drawAtmosphericParticles(ctx, mood, { panX: 0, panY: 0 }, 1.2)
  drawVignetteAndLighting(ctx, mood)
  drawFilmOverlay(ctx, STAGE_W, STAGE_H, 1.2, { grainPattern, darkMood: mood.dark })
  drawComicFx(ctx, [
    { type: 'speed-lines', x: 540, y: 820 },
    { type: 'comic-burst', x: 845, y: 690, text: isHollow ? 'IQ 300' : '?!', rot: 9 },
  ], pen, 1.2, 0.6, { darkMood: mood.dark })

  const title = spec.coverTitle || spec.title || 'ถ้าสมมุติว่า...'
  const sub = spec.coverSub || 'ฉลาดกว่าที่คิด?!'
  ctx.save()
  shadedFill(ctx, () => {
    ctx.beginPath()
    ctx.roundRect(75, 190, 930, 260, 32)
  }, { x: 75, y: 190, w: 930, h: 260 }, pen, {
    base: isHollow ? '#16213E' : '#FFE05C',
    shadow: isHollow ? '#0B1124' : '#DA9C22',
    inkColor: isHollow ? '#8DE2FF' : '#171210',
    inkWidth: 7,
    hatch: false,
    seed: 995,
  })
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '900 58px "Kanit", "Mitr", sans-serif'
  ctx.lineWidth = 10
  ctx.strokeStyle = '#0D0A0B'
  ctx.strokeText(title, 540, 275)
  ctx.fillStyle = isHollow ? '#8DE2FF' : '#FFFDF5'
  ctx.fillText(title, 540, 275)

  ctx.font = '700 50px "Mitr", "Kanit", sans-serif'
  ctx.strokeText(sub, 540, 368)
  ctx.fillStyle = isHollow ? '#FFE06B' : '#D92B22'
  ctx.fillText(sub, 540, 368)
  ctx.restore()

  window.__ready = true
}
