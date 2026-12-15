// Full Multi-Shot Fused 3D World + Lit 2D Hand-Inked Character Runtime ("remix3d" Engine)
import * as THREE from 'three'
import { STAGE_W, STAGE_H, getMood, easeInOutCubic, drawTransitionMask } from '../camera-stage.mjs'
import { createPenState, getBoilFrame, shadedFill } from '../ink-pen.mjs'
import { drawComicFx, drawHookBanner, drawCartoonCaption, drawSafeZoneOverlay } from '../comic-fx.mjs'
import { getBrowserQuality } from './quality-spec.mjs'
import { applyLightingPreset, blobMaterial, cardShade, twoTone } from './world-shade.mjs'
import {
  cobbleSlateHD,
  contactBlobTex,
  glowWindowHD,
  nightBrickHD,
  paperToothCanvas,
  planksHD,
  skyBackdropHD,
  wallpaperHD,
} from './paint-textures.mjs'
import { NOINK, RemixComposer } from './world-ink.mjs'
import { createCardCanvas, drawActorCard, drawSmartCat } from './hero-art.mjs'

function makeChalkboardTex() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 680
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#1B3A2C'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.strokeStyle = '#6B3E21'
  ctx.lineWidth = 28
  ctx.strokeRect(14, 14, c.width - 28, c.height - 28)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#FFF9DC'
  ctx.font = '700 62px "Mitr", "Kanit", sans-serif'
  ctx.fillText('IQ 300 MASTERPLAN', 512, 125)
  ctx.font = '700 54px "Mitr", "Itim", sans-serif'
  ctx.fillStyle = '#FFE06B'
  ctx.fillText('ค่าเช่า = 0 ฿', 340, 295)
  ctx.fillStyle = '#9BF6FF'
  ctx.fillText('ลาซานญ่า = ∞', 340, 415)
  ctx.fillStyle = '#FFB4A2'
  ctx.fillText('งาน = ให้จอนทำ!', 360, 535)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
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

function buildDioramaScene(shot, textures, q) {
  const scene = new THREE.Scene()
  const isHollow = shot.mood === 'hollow-lantern'
  const isStage = shot.set === 'spotlight-stage'
  const isKitchen = shot.set === 'kitchen-chaos'
  const isBoard = shot.set === 'mind-chalkboard'
  const presetId = isHollow ? 'hollow-night' : 'cuphead-day'

  scene.background = new THREE.Color(isHollow ? '#091022' : isStage ? '#260E12' : '#D8C09B')
  scene.fog = new THREE.Fog(isHollow ? '#101A36' : isStage ? '#260E12' : '#E7D1B2', isHollow ? 9 : 12, isHollow ? 40 : 58)

  const sun = new THREE.DirectionalLight(isHollow ? '#A8D8FF' : '#FFF1CE', isHollow ? 1.8 : 2.8)
  sun.castShadow = true
  sun.shadow.mapSize.set(q.shadowSize, q.shadowSize)
  sun.shadow.camera.near = 0.5
  sun.shadow.camera.far = 28
  sun.shadow.camera.left = -5
  sun.shadow.camera.right = 5
  sun.shadow.camera.top = 5
  sun.shadow.camera.bottom = -5
  sun.shadow.bias = -0.0005
  scene.add(sun, sun.target)
  scene.add(new THREE.AmbientLight(isHollow ? '#273E6E' : '#FFEAD0', 0.26))

  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 15),
    new THREE.MeshBasicMaterial({ map: isHollow ? textures.nightSky : textures.daySky, depthWrite: false }),
  )
  sky.position.set(0, 3.5, -13)
  sky.layers.set(NOINK)
  sky.userData.skipDepth = true
  scene.add(sky)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 15),
    twoTone(new THREE.MeshLambertMaterial({ map: isHollow ? textures.cobble : textures.planks })),
  )
  floor.rotation.x = -Math.PI * 0.5
  floor.receiveShadow = true
  scene.add(floor)

  const woodMat = twoTone(new THREE.MeshLambertMaterial({ color: '#6E3A1E' }))
  const animUpdaters = []

  if (isHollow) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.2, 4.2), twoTone(new THREE.MeshLambertMaterial({ map: textures.brick })))
    wall.position.set(-2.3, 2.6, -1.2)
    wall.castShadow = true
    wall.receiveShadow = true
    scene.add(wall)

    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.5),
      new THREE.MeshLambertMaterial({ map: textures.glowWin, emissive: '#FFCC66', emissiveMap: textures.glowWin, emissiveIntensity: 1.25 }),
    )
    win.position.set(-0.98, 1.4, -0.75)
    win.rotation.y = Math.PI * 0.5
    scene.add(win)

    const shopGlow = new THREE.PointLight('#FFAE48', 4.4, 6.2, 1.4)
    shopGlow.position.set(-0.35, 1.55, -0.65)
    scene.add(shopGlow)

    const ironMat = twoTone(new THREE.MeshLambertMaterial({ color: '#1B253E' }))
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 0.1), ironMat)
    rail.position.set(0.8, 1.45, -2.9)
    scene.add(rail)
    for (let x = -0.8; x <= 3.0; x += 0.38) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.55, 8), ironMat)
      p.position.set(x, 0.78, -2.9)
      scene.add(p)
    }
  } else if (isBoard) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 0.3), twoTone(new THREE.MeshLambertMaterial({ map: textures.wallpaper })))
    wall.position.set(0, 2.6, -2.4)
    scene.add(wall)
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 0.12), twoTone(new THREE.MeshLambertMaterial({ map: textures.chalkboard })))
    board.position.set(0, 2.25, -2.18)
    scene.add(board)
  } else if (isStage) {
    const curtainMat = twoTone(new THREE.MeshLambertMaterial({ color: '#8F1B22' }))
    const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5.5, 0.3), twoTone(new THREE.MeshLambertMaterial({ color: '#3B1117' })))
    back.position.set(0, 2.75, -2.6)
    scene.add(back)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 5.4, 12), curtainMat)
        pleat.position.set(side * (1.7 + i * 0.42), 2.7, -2.2 + i * 0.12)
        scene.add(pleat)
      }
    }
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 0.72, 18), woodMat)
    table.position.set(0.95, 0.36, -0.55)
    scene.add(table)
  } else {
    // living-room or kitchen-chaos
    const wallMat = twoTone(new THREE.MeshLambertMaterial({ map: textures.wallpaper }))
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 0.3), wallMat)
    backWall.position.set(0.6, 2.6, -2.5)
    const sofaMat = twoTone(new THREE.MeshLambertMaterial({ color: isKitchen ? '#C95A3A' : '#CC4E37' }))
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.85, 0.88), sofaMat)
    sofa.position.set(-0.65, 0.425, -1.25)
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.54, 0.68, 18), woodMat)
    table.position.set(0.98, 0.34, -0.5)
    scene.add(backWall, sofa, table)
  }

  // Spawn lit 2D hand-inked character cards on NOINK layer + ground contact blobs
  const actorSlots = (shot.actors || []).map((spec) => {
    const posX = spec.pos3d ? spec.pos3d[0] : ((spec.x ?? 540) - 540) / 420
    const posZ = spec.pos3d ? spec.pos3d[2] : 0.15
    const cardW = spec.type === 'nervous-human' ? 1.45 : spec.type === 'lantern-knight' ? 1.12 : 1.34
    const cardH = spec.type === 'nervous-human' ? 2.40 : spec.type === 'lantern-knight' ? 1.92 : 2.24
    const cw = Math.round(768 * q.cardScale)
    const ch = Math.round(1280 * q.cardScale)
    const card = createCardCanvas(cw, ch)
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cardW, cardH),
      cardShade(new THREE.MeshLambertMaterial({ map: card.tex, alphaTest: 0.45, side: THREE.DoubleSide })),
    )
    mesh.position.set(posX, cardH * 0.5, posZ)
    mesh.layers.set(NOINK)
    scene.add(mesh)

    const blob = new THREE.Mesh(new THREE.PlaneGeometry(cardW * 0.72, 0.48), blobMaterial(textures.blob, isHollow ? 0.68 : 0.55))
    blob.rotation.x = -Math.PI * 0.5
    blob.position.set(posX, 0.015, posZ)
    blob.layers.set(NOINK)
    blob.userData.skipDepth = true
    scene.add(blob)

    return { spec, card, mesh, blob, cardW, cardH, baseY: cardH * 0.5 }
  })

  return {
    scene,
    sun,
    presetId,
    isHollow,
    actorSlots,
    update(t, camera, mouthLevel, hasActiveLine) {
      applyLightingPreset(presetId, camera, sun)
      const boilFrame = getBoilFrame(t, 10)
      const blink = (t % 3.1) > 2.95
      actorSlots.forEach((slot, idx) => {
        const isSpeaker = slot.spec.speaks !== undefined ? slot.spec.speaks : idx === 0
        const mouthOpen = isSpeaker && hasActiveLine ? mouthLevel / 3 : 0.08
        drawActorCard(slot.spec.type, slot.card.ctx, {
          boilFrame,
          blink,
          mouthOpen,
          mood: presetId,
          wetEdge: q.wetEdge,
          accessory: slot.spec.accessory || null,
          cloak: Boolean(slot.spec.cloak),
          sleeping: slot.spec.action === 'sleeping-fake',
          shocked: slot.spec.action === 'panic-wave' || slot.spec.action === 'shocked-jump',
          t,
        })
        slot.card.tex.needsUpdate = true
        const breath = Math.sin(t * 3.1 + idx) * 0.022
        slot.mesh.scale.set(1 - breath * 0.4, 1 + breath, 1)
        slot.mesh.position.y = slot.baseY + breath * 0.5
        slot.mesh.lookAt(camera.position.x, slot.mesh.position.y, camera.position.z)
      })
      for (const fn of animUpdaters) fn(t)
    },
  }
}

function applyShotCamera(camera, camSpec = {}, p, t, { fovBoost = 0 } = {}) {
  const preset = camSpec.preset || 'push-in'
  const ease = easeInOutCubic(p)
  let x = 0.14 - 0.22 * ease
  let y = 1.44 - 0.10 * ease
  let z = 4.15 - 0.58 * ease
  let fov = 44 + fovBoost

  if (preset === 'pan-right') {
    x = -0.35 + 0.70 * ease
    z = 4.05 - 0.25 * ease
  } else if (preset === 'dramatic-zoom') {
    fov = 44 + fovBoost - 6.5 * ease
    z = 3.95 - 0.75 * ease
  } else if (preset === 'impact-shake' && p < 0.35) {
    const d = 1 - p / 0.35
    x += Math.sin(t * 48) * 0.08 * d
    y += Math.cos(t * 42) * 0.06 * d
  }

  camera.fov = fov
  camera.updateProjectionMatrix()
  camera.position.set(x, y, z)
  camera.lookAt(0, 0.90, -0.15)
}

export async function initRemixStage3D({ showData }) {
  const params = new URLSearchParams(location.search)
  const q = getBrowserQuality(params.get('profile') || 'mobile')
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
    antialias: Boolean(q.antialias),
    preserveDrawingBuffer: true,
    alpha: false,
  })
  renderer.setSize(outW, outH, false)
  renderer.setPixelRatio(1)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.04

  const outCtx = outCanvas.getContext('2d')
  const paperPattern = outCtx.createPattern(paperToothCanvas(q.paperSize), 'repeat')

  try {
    await Promise.all([
      document.fonts.load('400 40px Itim'),
      document.fonts.load('700 46px Mitr'),
      document.fonts.load('900 48px Kanit'),
      document.fonts.ready,
    ])
  } catch {}

  const textures = {
    planks: planksHD([2.4, 2.4], q.texSize),
    wallpaper: wallpaperHD([2.0, 1.0], q.texSize),
    cobble: cobbleSlateHD([3.0, 3.0], q.texSize),
    brick: nightBrickHD([1.6, 2.0], q.texSize),
    glowWin: glowWindowHD(Math.min(1024, q.texSize)),
    daySky: skyBackdropHD('cuphead-day', q.texSize),
    nightSky: skyBackdropHD('hollow-night', q.texSize),
    blob: contactBlobTex(),
    chalkboard: makeChalkboardTex(),
  }

  const { shots, lines, duration } = resolveShots(showData)
  const mouthCurve = showData.mouthCurve?.frames || []
  const builtShots = shots.map((s) => ({ shot: s, world: buildDioramaScene(s, textures, q) }))
  const composer = new RemixComposer(renderer, outW, outH, 50, q)
  const camera = new THREE.PerspectiveCamera(44, outW / outH, 0.1, 60)

  const getMouthLevel = (t) => {
    if (!mouthCurve.length) return Math.floor(Math.abs(Math.sin(t * 14)) * 2.4)
    const idx = Math.max(0, Math.min(mouthCurve.length - 1, Math.floor(t * 30)))
    return mouthCurve[idx] | 0
  }

  window.__duration = duration
  window.__shots = shots
  window.__showSafeZone = false
  let cloudBgOnly = false

  window.__setCloudBgOnly = (flag) => {
    cloudBgOnly = Boolean(flag)
  }

  window.__renderAt = function (t) {
    const clampedT = Math.max(0, Math.min(duration, Number(t) || 0))
    let shotIdx = shots.findIndex((s) => clampedT >= s.start && clampedT < s.end)
    if (shotIdx < 0) shotIdx = Math.max(0, shots.length - 1)
    const entry = builtShots[shotIdx]
    const shot = entry.shot
    const shotDur = Math.max(0.25, shot.end - shot.start)
    const localT = Math.max(0, clampedT - shot.start)
    const p = Math.max(0, Math.min(1, localT / shotDur))

    applyShotCamera(camera, shot.camera3d || shot.camera, p, clampedT, { fovBoost: cloudBgOnly ? 6 : 0 })
    const activeLine = lines.find((l) => clampedT >= l.start - 0.04 && clampedT <= l.end + 0.08)
    const mouthLevel = getMouthLevel(clampedT)

    if (cloudBgOnly) {
      entry.world.actorSlots.forEach((slot) => {
        slot.mesh.visible = false
        slot.blob.visible = false
      })
      applyLightingPreset(entry.world.presetId, camera, entry.world.sun)
    } else {
      entry.world.actorSlots.forEach((slot) => {
        slot.mesh.visible = true
        slot.blob.visible = true
      })
      entry.world.update(clampedT, camera, mouthLevel, Boolean(activeLine))
    }

    const heroPos = entry.world.actorSlots[0]?.mesh.position || new THREE.Vector3(0, 1, 0)
    composer.render(entry.world.scene, camera, {
      boil: getBoilFrame(clampedT, 10),
      focusDist: camera.position.distanceTo(heroPos),
      dofStrength: 4.8,
      bloomStrength: entry.world.isHollow ? 0.46 : 0.25,
      inkColor: entry.world.isHollow ? '#0A0D18' : '#1B110E',
      fogColor: entry.world.isHollow ? '#101A36' : '#E7D1B2',
      darkMood: entry.world.isHollow,
    })

    outCtx.clearRect(0, 0, outW, outH)
    outCtx.drawImage(glCanvas, 0, 0, outW, outH)

    if (paperPattern) {
      outCtx.save()
      outCtx.globalCompositeOperation = 'multiply'
      outCtx.globalAlpha = 0.09
      outCtx.fillStyle = paperPattern
      outCtx.fillRect(0, 0, outW, outH)
      outCtx.restore()
    }

    if (!cloudBgOnly) {
      outCtx.save()
      outCtx.scale(scaleFactor, scaleFactor)
      const mood = getMood(shot.mood)
      const pen = createPenState(clampedT, mood.inkColor, 1.35)
      if (shot.fx) drawComicFx(outCtx, shot.fx, pen, clampedT, localT, { darkMood: mood.dark })
      if (shot.bannerTitle) drawHookBanner(outCtx, shot.bannerTitle, shot.bannerSub, pen, localT)
      drawCartoonCaption(outCtx, activeLine, clampedT, pen, { darkMood: mood.dark })
      drawTransitionMask(outCtx, shot, localT, shotDur)
      if (window.__showSafeZone) drawSafeZoneOverlay(outCtx)
      outCtx.restore()
    }

    return { t: clampedT, shotIndex: shotIdx, shotId: shot.id || shotIdx }
  }

  window.__getShotActorsLayout = (shotIdx, t) => {
    const entry = builtShots[shotIdx]
    if (!entry) return []
    const shot = entry.shot
    const shotDur = Math.max(0.25, shot.end - shot.start)
    const localT = Math.max(0, t - shot.start)
    const p = Math.max(0, Math.min(1, localT / shotDur))
    applyShotCamera(camera, shot.camera3d || shot.camera, p, t, { fovBoost: 0 })
    camera.updateMatrixWorld()

    const proj = (vec) => {
      const v = vec.clone().project(camera)
      return {
        x: (v.x * 0.5 + 0.5) * STAGE_W,
        y: (-v.y * 0.5 + 0.5) * STAGE_H,
      }
    }

    return entry.world.actorSlots.map((slot, actorIdx) => {
      const px = slot.mesh.position.x
      const pz = slot.mesh.position.z
      const bot = proj(new THREE.Vector3(px, 0, pz))
      const top = proj(new THREE.Vector3(px, slot.cardH, pz))
      const left = proj(new THREE.Vector3(px - slot.cardW * 0.5, slot.cardH * 0.5, pz))
      const right = proj(new THREE.Vector3(px + slot.cardW * 0.5, slot.cardH * 0.5, pz))
      const height = Math.max(120, Math.abs(bot.y - top.y))
      const width = Math.max(90, Math.abs(right.x - left.x))
      return {
        actorIdx,
        type: slot.spec.type,
        cx: Math.round(bot.x),
        bottomY: Math.round(bot.y),
        width: Math.round(width),
        height: Math.round(height),
        speaks: slot.spec.speaks !== undefined ? Boolean(slot.spec.speaks) : actorIdx === 0,
        mood: entry.world.presetId,
        accessory: slot.spec.accessory || null,
        cloak: Boolean(slot.spec.cloak),
        action: slot.spec.action || null,
      }
    })
  }

  window.__exportActorSpritePng = (shotIdx, actorIdx, opts = {}) => {
    const entry = builtShots[shotIdx]
    const slot = entry?.world?.actorSlots?.[actorIdx]
    if (!slot) return null
    const tmpCanvas = document.createElement('canvas')
    tmpCanvas.width = 512
    tmpCanvas.height = 854
    const tmpCtx = tmpCanvas.getContext('2d')
    drawActorCard(slot.spec.type, tmpCtx, {
      boilFrame: opts.boilFrame ?? 0,
      blink: Boolean(opts.blink),
      mouthOpen: opts.mouthOpen ?? 0.08,
      mood: entry.world.presetId,
      wetEdge: q.wetEdge,
      accessory: slot.spec.accessory || null,
      cloak: Boolean(slot.spec.cloak),
      sleeping: slot.spec.action === 'sleeping-fake',
      shocked: slot.spec.action === 'panic-wave' || slot.spec.action === 'shocked-jump',
      t: opts.t ?? 0,
    })
    tmpCtx.save()
    tmpCtx.globalCompositeOperation = 'source-atop'
    tmpCtx.fillStyle = entry.world.presetId === 'hollow-night' ? 'rgba(120,185,255,0.16)' : 'rgba(255,232,190,0.08)'
    tmpCtx.fillRect(0, 0, tmpCanvas.width, tmpCanvas.height)
    tmpCtx.restore()
    return tmpCanvas.toDataURL('image/png')
  }

  window.__exportOverlayPng = (kind, payload = {}) => {
    if (kind === 'caption') {
      const c = document.createElement('canvas')
      c.width = STAGE_W
      c.height = 540
      const ctx = c.getContext('2d')
      ctx.save()
      ctx.translate(0, -1180)
      const pen = createPenState(payload.sampleT || 0, payload.darkMood ? '#090D16' : '#171210', 1.35)
      drawCartoonCaption(ctx, payload.line, payload.sampleT || 0, pen, { darkMood: Boolean(payload.darkMood) })
      ctx.restore()
      return { dataUrl: c.toDataURL('image/png'), x: 0, y: 1180, w: STAGE_W, h: 540 }
    }
    if (kind === 'banner') {
      const c = document.createElement('canvas')
      c.width = STAGE_W
      c.height = 360
      const ctx = c.getContext('2d')
      ctx.save()
      ctx.translate(0, -60)
      const pen = createPenState(0, '#171210', 1.35)
      drawHookBanner(ctx, payload.title, payload.sub, pen, 1.0)
      ctx.restore()
      return { dataUrl: c.toDataURL('image/png'), x: 0, y: 60, w: STAGE_W, h: 360 }
    }
    if (kind === 'fx') {
      const items = (payload.fx || []).filter((item) => {
        const typ = typeof item === 'string' ? item : item?.type
        return typ && typ !== 'letterbox' && typ !== 'speed-lines'
      })
      if (!items.length) return null
      const c = document.createElement('canvas')
      c.width = STAGE_W
      c.height = STAGE_H
      const ctx = c.getContext('2d')
      const pen = createPenState(0.6, payload.darkMood ? '#090D16' : '#171210', 1.35)
      drawComicFx(ctx, items, pen, 0.6, 0.6, { darkMood: Boolean(payload.darkMood) })
      return { dataUrl: c.toDataURL('image/png'), x: 0, y: 0, w: STAGE_W, h: STAGE_H }
    }
    return null
  }

  window.__grabFrameJpeg = (quality = 0.92) => outCanvas.toDataURL('image/jpeg', quality)
  window.__renderAt(0)
  window.__ready = true
}

export async function initRemixCover3D({ spec }) {
  const params = new URLSearchParams(location.search)
  const variant = params.get('v') || 'v1'
  const isHollow = variant === 'v2'
  const q = getBrowserQuality(params.get('profile') || 'pc')
  const outW = Math.max(480, Number(params.get('w') || STAGE_W))
  const outH = Math.max(854, Number(params.get('h') || STAGE_H))
  const scaleFactor = outW / STAGE_W

  const outCanvas = document.getElementById('cover')
  outCanvas.width = outW
  outCanvas.height = outH

  const glCanvas = document.createElement('canvas')
  glCanvas.width = outW
  glCanvas.height = outH

  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: Boolean(q.antialias), preserveDrawingBuffer: true, alpha: false })
  renderer.setSize(outW, outH, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NeutralToneMapping

  try {
    await Promise.all([document.fonts.load('700 54px Mitr'), document.fonts.load('900 72px Kanit'), document.fonts.ready])
  } catch {}

  const textures = {
    planks: planksHD([2.4, 2.4], q.texSize),
    wallpaper: wallpaperHD([2.0, 1.0], q.texSize),
    cobble: cobbleSlateHD([3.0, 3.0], q.texSize),
    brick: nightBrickHD([1.6, 2.0], q.texSize),
    glowWin: glowWindowHD(Math.min(1024, q.texSize)),
    daySky: skyBackdropHD('cuphead-day', q.texSize),
    nightSky: skyBackdropHD('hollow-night', q.texSize),
    blob: contactBlobTex(),
    chalkboard: makeChalkboardTex(),
  }

  const fakeShot = {
    id: 'cover',
    set: isHollow ? 'hollow-vault' : 'living-room',
    mood: isHollow ? 'hollow-lantern' : 'cuphead-sun',
    actors: [{
      type: 'tabby-cat',
      pos3d: [0, 0, 0.25],
      accessory: isHollow ? 'crown' : 'monocle',
      cloak: isHollow,
      speaks: true,
    }],
  }
  const world = buildDioramaScene(fakeShot, textures, q)
  const camera = new THREE.PerspectiveCamera(42, outW / outH, 0.1, 60)
  camera.position.set(0.12, 1.38, 3.65)
  camera.lookAt(0, 0.95, 0)
  world.update(1.2, camera, 2, true)

  const composer = new RemixComposer(renderer, outW, outH, 50, q)
  composer.render(world.scene, camera, {
    boil: 1,
    focusDist: camera.position.distanceTo(world.actorSlots[0].mesh.position),
    dofStrength: 4.5,
    bloomStrength: isHollow ? 0.45 : 0.25,
    darkMood: isHollow,
  })

  const ctx = outCanvas.getContext('2d')
  ctx.drawImage(glCanvas, 0, 0, outW, outH)
  ctx.save()
  ctx.scale(scaleFactor, scaleFactor)

  const mood = getMood(fakeShot.mood)
  const pen = createPenState(1.2, mood.inkColor, 1.4)
  drawComicFx(ctx, [{ type: 'comic-burst', x: 840, y: 690, text: isHollow ? 'IQ 300' : '?!', rot: 9 }], pen, 1.2, 0.6, { darkMood: isHollow })

  const title = spec.coverTitle || spec.title || 'ถ้าสมมุติว่า...'
  const sub = spec.coverSub || 'ฉลาดกว่าที่คิด?!'
  shadedFill(ctx, () => { ctx.beginPath(); ctx.roundRect(75, 190, 930, 260, 32) }, { x: 75, y: 190, w: 930, h: 260 }, pen, {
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
