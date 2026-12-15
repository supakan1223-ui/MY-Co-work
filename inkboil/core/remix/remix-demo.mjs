// Fused 2-Mood 3D Diorama Proof-of-Look Stage
// Combines lit 2D hand-inked cards (NOINK + cardShade), two-tone 3D worlds, InkPass + LensBlur + Bloom,
// fibrous paper tooth finish, and Thai cartoon captions.
import * as THREE from 'three'
import { STAGE_W, STAGE_H, easeInOutCubic } from '../camera-stage.mjs'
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
import { createCardCanvas, drawForegroundProp, drawLanternKnight, drawSmartCat } from './hero-art.mjs'

function makePortraitTex() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 320
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#E5BE78'
  ctx.fillRect(0, 0, 256, 320)
  ctx.fillStyle = '#334E58'
  ctx.fillRect(26, 26, 204, 268)
  // Tiny painterly cat silhouette in frame
  ctx.fillStyle = '#F29A3E'
  ctx.beginPath()
  ctx.arc(128, 165, 52, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(86, 130)
  ctx.lineTo(74, 80)
  ctx.lineTo(116, 114)
  ctx.moveTo(170, 130)
  ctx.lineTo(182, 80)
  ctx.lineTo(140, 114)
  ctx.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function buildCupheadParlor(textures, q) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#D8C09B')
  scene.fog = new THREE.Fog('#E7D1B2', 12, 58)

  const sun = new THREE.DirectionalLight('#FFF1CE', 2.8)
  sun.castShadow = true
  sun.shadow.mapSize.set(q.shadowSize, q.shadowSize)
  sun.shadow.camera.near = 0.5
  sun.shadow.camera.far = 30
  sun.shadow.camera.left = -5
  sun.shadow.camera.right = 5
  sun.shadow.camera.top = 5
  sun.shadow.camera.bottom = -5
  sun.shadow.bias = -0.0005
  scene.add(sun, sun.target)
  scene.add(new THREE.AmbientLight('#FFEAD0', 0.25))

  // Sky backdrop behind arched window (NOINK)
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 14),
    new THREE.MeshBasicMaterial({ map: textures.daySky, depthWrite: false }),
  )
  sky.position.set(0, 3.2, -12)
  sky.layers.set(NOINK)
  sky.userData.skipDepth = true
  scene.add(sky)

  // Hand-painted oak plank floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    twoTone(new THREE.MeshLambertMaterial({ map: textures.planks })),
  )
  floor.rotation.x = -Math.PI * 0.5
  floor.receiveShadow = true
  scene.add(floor)

  // Left & Right Wall around an open window alcove on back-left
  const wallMat = twoTone(new THREE.MeshLambertMaterial({ map: textures.wallpaper }))
  const backRight = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.2, 0.3), wallMat)
  backRight.position.set(2.3, 2.6, -2.5)
  backRight.receiveShadow = true
  const backLeftTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.4, 0.3), wallMat)
  backLeftTop.position.set(-2.5, 4.5, -2.5)
  const backLeftBot = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.5, 0.3), wallMat)
  backLeftBot.position.set(-2.5, 0.75, -2.5)
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 9.0), wallMat)
  sideWallL.position.set(-2.6, 2.6, 0.5)
  sideWallL.receiveShadow = true
  scene.add(backRight, backLeftTop, backLeftBot, sideWallL)

  // Dark wood window frame mullions
  const woodMat = twoTone(new THREE.MeshLambertMaterial({ color: '#6E3A1E' }))
  for (const [w, h, d, x, y, z] of [
    [2.6, 0.16, 0.38, -1.5, 3.82, -2.5],
    [2.6, 0.18, 0.42, -1.5, 1.52, -2.5],
    [0.14, 2.35, 0.38, -1.5, 2.67, -2.5],
    [0.14, 2.35, 0.38, -2.5, 2.67, -2.5],
    [0.14, 2.35, 0.38, -0.5, 2.67, -2.5],
    [2.5, 0.1, 0.36, -1.5, 2.68, -2.5],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    scene.add(m)
  }

  // Cozy 1930s terracotta velvet armchair on back-left
  const sofaGroup = new THREE.Group()
  sofaGroup.position.set(-0.92, 0, -1.15)
  sofaGroup.rotation.y = 0.28
  const velvetMat = twoTone(new THREE.MeshLambertMaterial({ color: '#CC4E37' }))
  const cushionMat = twoTone(new THREE.MeshLambertMaterial({ color: '#DF6548' }))
  const baseSeat = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 0.92), velvetMat)
  baseSeat.position.y = 0.34
  const backRest = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.78, 0.24), velvetMat)
  backRest.position.set(0, 0.78, -0.34)
  const seatCush = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 0.72), cushionMat)
  seatCush.position.set(0, 0.58, 0.04)
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.58, 0.94), velvetMat)
  armL.position.set(-0.68, 0.55, 0)
  const armR = armL.clone()
  armR.position.x = 0.68
  for (const m of [baseSeat, backRest, seatCush, armL, armR]) {
    m.castShadow = true
    m.receiveShadow = true
    sofaGroup.add(m)
  }
  scene.add(sofaGroup)

  // Framed cat portrait hanging cleanly on right wall
  const portrait = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.18, 0.08),
    twoTone(new THREE.MeshLambertMaterial({ map: textures.portrait })),
  )
  portrait.position.set(0.85, 2.45, -2.32)
  portrait.castShadow = true
  scene.add(portrait)

  // Round wooden parlor side-table on right + 3D steaming golden lasagna dish
  const tableGroup = new THREE.Group()
  tableGroup.position.set(0.95, 0, -0.38)
  const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.54, 0.09, 20), woodMat)
  topDisc.position.y = 0.72
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.68, 14), woodMat)
  stem.position.y = 0.36
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.09, 16), woodMat)
  foot.position.y = 0.045
  const pan = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.10, 0.34), twoTone(new THREE.MeshLambertMaterial({ color: '#EAE2D2' })))
  pan.position.y = 0.81
  const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.28), twoTone(new THREE.MeshLambertMaterial({ color: '#FFCF42' })))
  cheese.position.y = 0.88
  for (const m of [topDisc, stem, foot, pan, cheese]) {
    m.castShadow = true
    m.receiveShadow = true
    tableGroup.add(m)
  }
  scene.add(tableGroup)

  // Soft gradient volumetric morning sunbeam shaft (fades smoothly instead of hard cone edge)
  const beamCanvas = document.createElement('canvas')
  beamCanvas.width = 64
  beamCanvas.height = 256
  const bCtx = beamCanvas.getContext('2d')
  const bg = bCtx.createLinearGradient(0, 0, 0, 256)
  bg.addColorStop(0, 'rgba(255, 238, 175, 0.34)')
  bg.addColorStop(0.7, 'rgba(255, 232, 165, 0.14)')
  bg.addColorStop(1, 'rgba(255, 228, 155, 0.0)')
  bCtx.fillStyle = bg
  bCtx.fillRect(0, 0, 64, 256)
  const beamTex = new THREE.CanvasTexture(beamCanvas)
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(2.1, 6.2, 24, 1, true),
    new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  )
  beam.position.set(-0.65, 2.3, -1.05)
  beam.rotation.set(0.28, 0, -0.46)
  beam.layers.set(NOINK)
  beam.userData.skipDepth = true
  scene.add(beam)

  // Lit 2D Hand-Inked Hero Card (SmartCat) + Ground Contact Blob Shadow (NOINK)
  const catCard = createCardCanvas(Math.round(768 * q.cardScale), Math.round(1280 * q.cardScale))
  const catMat = cardShade(new THREE.MeshLambertMaterial({
    map: catCard.tex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
  }))
  const catMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 2.30), catMat)
  catMesh.position.set(0.08, 1.15, 0.22)
  catMesh.layers.set(NOINK)
  scene.add(catMesh)

  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.52), blobMaterial(textures.blob, 0.65))
  blob.rotation.x = -Math.PI * 0.5
  blob.position.set(0.08, 0.015, 0.20)
  blob.layers.set(NOINK)
  blob.userData.skipDepth = true
  scene.add(blob)

  // Out-of-focus foreground teacup prop tucked in bottom-left for LensBlur depth framing (NOINK)
  const fgCard = createCardCanvas(384, 420)
  drawForegroundProp(fgCard.ctx, 'cup')
  fgCard.tex.needsUpdate = true
  const fgMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.60),
    cardShade(new THREE.MeshLambertMaterial({ map: fgCard.tex, alphaTest: 0.45, side: THREE.DoubleSide })),
  )
  fgMesh.position.set(-0.48, 0.72, 2.38)
  fgMesh.layers.set(NOINK)
  scene.add(fgMesh)

  return {
    scene,
    sun,
    catCard,
    catMesh,
    blob,
    update(t, camera) {
      applyLightingPreset('cuphead-day', camera, sun)
      const boilFrame = Math.floor(t * 10) % 4
      const blink = (t % 3.1) > 2.95
      const mouthOpen = Math.abs(Math.sin(t * 5.5)) * 0.55
      drawSmartCat(catCard.ctx, { boilFrame, blink, mouthOpen, mood: 'cuphead-day', wetEdge: q.wetEdge, t })
      catCard.tex.needsUpdate = true

      const breath = Math.sin(t * 3.1) * 0.025
      catMesh.scale.set(1 - breath * 0.45, 1 + breath, 1)
      catMesh.position.y = 1.15 + breath * 0.55
      catMesh.lookAt(camera.position.x, catMesh.position.y, camera.position.z)
    },
  }
}

function buildHollowStreet(textures, q) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#091022')
  scene.fog = new THREE.Fog('#101A36', 9, 40)

  const sun = new THREE.DirectionalLight('#A8D8FF', 1.8)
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
  scene.add(new THREE.AmbientLight('#273E6E', 0.28))

  // Night moonlit starry sky backdrop (NOINK)
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 16),
    new THREE.MeshBasicMaterial({ map: textures.nightSky, depthWrite: false }),
  )
  sky.position.set(0, 4.0, -14)
  sky.layers.set(NOINK)
  sky.userData.skipDepth = true
  scene.add(sky)

  // Damp midnight cobblestone street
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    twoTone(new THREE.MeshLambertMaterial({ map: textures.cobble })),
  )
  floor.rotation.x = -Math.PI * 0.5
  floor.receiveShadow = true
  scene.add(floor)

  // Left Masonry Bakery Building + Striped Burgundy Awning + Glowing Shopfront Window!
  const brickMat = twoTone(new THREE.MeshLambertMaterial({ map: textures.brick }))
  const shopWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.2, 4.2), brickMat)
  shopWall.position.set(-2.3, 2.6, -1.2)
  shopWall.castShadow = true
  shopWall.receiveShadow = true
  scene.add(shopWall)

  // Emissive Glowing Shopfront Window (triggers warm Bloom!)
  const winMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.55),
    new THREE.MeshLambertMaterial({
      map: textures.glowWin,
      emissive: '#FFCC66',
      emissiveMap: textures.glowWin,
      emissiveIntensity: 1.25,
    }),
  )
  winMesh.position.set(-0.98, 1.38, -0.75)
  winMesh.rotation.y = Math.PI * 0.5
  scene.add(winMesh)

  const shopGlow = new THREE.PointLight('#FFAE48', 4.6, 6.2, 1.4)
  shopGlow.position.set(-0.35, 1.55, -0.65)
  scene.add(shopGlow)

  // Striped Awning overhang above shop window
  const awningMat = twoTone(new THREE.MeshLambertMaterial({ color: '#9E2930' }))
  const awning = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 2.2), awningMat)
  awning.position.set(-0.72, 2.35, -0.75)
  awning.rotation.z = -0.26
  awning.castShadow = true
  scene.add(awning)

  // Wrought-iron street fence & archway across background
  const ironMat = twoTone(new THREE.MeshLambertMaterial({ color: '#1B253E' }))
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(8, 0.10, 0.10), ironMat)
  railTop.position.set(0.8, 1.45, -2.9)
  scene.add(railTop)
  for (let x = -0.8; x <= 3.0; x += 0.36) {
    const picket = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.55, 8), ironMat)
    picket.position.set(x, 0.78, -2.9)
    picket.castShadow = true
    scene.add(picket)
  }

  // Tall Wrought-Iron Street Lamp on right emitting warm amber pool
  const lampGroup = new THREE.Group()
  lampGroup.position.set(1.22, 0, -1.35)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.0, 10), ironMat)
  pole.position.y = 1.5
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 6), ironMat)
  cap.position.y = 3.22
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.14, 0.34, 6),
    new THREE.MeshBasicMaterial({ color: '#FFF09E' }),
  )
  glass.position.y = 2.98
  lampGroup.add(pole, cap, glass)
  scene.add(lampGroup)

  const lampLight = new THREE.PointLight('#FFD06B', 4.0, 7.5, 1.35)
  lampLight.position.set(1.18, 2.85, -1.25)
  scene.add(lampLight)

  // Falling rain streaks on NOINK layer
  const rainDrops = []
  const rainMat = new THREE.MeshBasicMaterial({ color: '#BCE8FF', transparent: true, opacity: 0.38 })
  const rainGeo = new THREE.PlaneGeometry(0.014, 0.34)
  for (let i = 0; i < 36; i++) {
    const d = new THREE.Mesh(rainGeo, rainMat)
    d.rotation.z = -0.14
    d.layers.set(NOINK)
    d.userData = {
      skipDepth: true,
      x: ((i * 73) % 360) / 100 - 1.8,
      y0: ((i * 137) % 450) / 100,
      z: -1.8 + (i % 5) * 0.85,
      speed: 5.5 + (i % 4) * 1.1,
    }
    scene.add(d)
    rainDrops.push(d)
  }

  // Hero 1: Cloaked SmartCat card (NOINK + cardShade + blob shadow)
  const catCard = createCardCanvas(Math.round(768 * q.cardScale), Math.round(1280 * q.cardScale))
  const catMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 2.10),
    cardShade(new THREE.MeshLambertMaterial({ map: catCard.tex, alphaTest: 0.45, side: THREE.DoubleSide })),
  )
  catMesh.position.set(0.36, 1.05, 0.28)
  catMesh.layers.set(NOINK)
  scene.add(catMesh)

  const catBlob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.48), blobMaterial(textures.blob, 0.72))
  catBlob.rotation.x = -Math.PI * 0.5
  catBlob.position.set(0.36, 0.015, 0.26)
  catBlob.layers.set(NOINK)
  catBlob.userData.skipDepth = true
  scene.add(catBlob)

  // Hero 2: Hollow-Knight-inspired LanternKnight companion (shifted slightly forward & left so lantern gleams cleanly!)
  const knightCard = createCardCanvas(Math.round(640 * q.cardScale), Math.round(1100 * q.cardScale))
  const knightMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 1.82),
    cardShade(new THREE.MeshLambertMaterial({ map: knightCard.tex, alphaTest: 0.45, side: THREE.DoubleSide })),
  )
  knightMesh.position.set(-0.56, 0.91, -0.22)
  knightMesh.layers.set(NOINK)
  scene.add(knightMesh)

  const knightBlob = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.38), blobMaterial(textures.blob, 0.65))
  knightBlob.rotation.x = -Math.PI * 0.5
  knightBlob.position.set(-0.56, 0.015, -0.22)
  knightBlob.layers.set(NOINK)
  knightBlob.userData.skipDepth = true
  scene.add(knightBlob)

  // Out-of-focus foreground wrought-iron finial (LensBlur depth framing)
  const fgCard = createCardCanvas(360, 480)
  drawForegroundProp(fgCard.ctx, 'rail')
  fgCard.tex.needsUpdate = true
  const fgMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.62),
    cardShade(new THREE.MeshLambertMaterial({ map: fgCard.tex, alphaTest: 0.45, side: THREE.DoubleSide })),
  )
  fgMesh.position.set(0.56, 0.66, 2.38)
  fgMesh.layers.set(NOINK)
  scene.add(fgMesh)

  return {
    scene,
    sun,
    update(t, camera) {
      applyLightingPreset('hollow-night', camera, sun)
      const boilFrame = Math.floor(t * 10) % 4
      const blink = (t % 2.8) > 2.66
      const mouthOpen = Math.abs(Math.sin(t * 6.2)) * 0.52
      drawSmartCat(catCard.ctx, { boilFrame, blink, mouthOpen, mood: 'hollow-night', wetEdge: q.wetEdge, t })
      catCard.tex.needsUpdate = true
      drawLanternKnight(knightCard.ctx, { boilFrame, wetEdge: q.wetEdge, t })
      knightCard.tex.needsUpdate = true

      catMesh.lookAt(camera.position.x, catMesh.position.y, camera.position.z)
      knightMesh.lookAt(camera.position.x, knightMesh.position.y, camera.position.z)

      for (const d of rainDrops) {
        const y = 4.6 - ((d.userData.y0 + t * d.userData.speed) % 4.8)
        const x = d.userData.x - (4.6 - y) * 0.14
        d.position.set(x, y, d.userData.z)
      }
    },
  }
}

function drawCaptionPill(ctx, text, accentWord, darkMood) {
  ctx.save()
  ctx.font = '700 44px "Mitr", "Kanit", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const w = Math.min(920, ctx.measureText(text).width + 90)
  const h = 92
  const cx = STAGE_W * 0.5
  const cy = 1565

  ctx.fillStyle = darkMood ? 'rgba(9, 13, 28, 0.86)' : 'rgba(26, 17, 13, 0.84)'
  ctx.strokeStyle = darkMood ? '#82E8FF' : '#FFE06B'
  ctx.lineWidth = 4.5
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 24)
  ctx.fill()
  ctx.stroke()

  ctx.lineWidth = 7
  ctx.strokeStyle = '#0D0A09'
  ctx.strokeText(text, cx, cy + 2)
  ctx.fillStyle = darkMood ? '#EFF9FF' : '#FFFDF5'
  ctx.fillText(text, cx, cy + 2)
  ctx.restore()
}

export async function initRemixShowcase() {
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

  try {
    await Promise.all([
      document.fonts.load('700 44px Mitr'),
      document.fonts.load('900 48px Kanit'),
      document.fonts.ready,
    ])
  } catch {}

  const outCtx = outCanvas.getContext('2d')
  const paperCanvas = paperToothCanvas(q.paperSize)
  const paperPattern = outCtx.createPattern(paperCanvas, 'repeat')

  const textures = {
    planks: planksHD([2.4, 2.4], q.texSize),
    wallpaper: wallpaperHD([2.0, 1.0], q.texSize),
    cobble: cobbleSlateHD([3.0, 3.0], q.texSize),
    brick: nightBrickHD([1.6, 2.0], q.texSize),
    glowWin: glowWindowHD(Math.min(1024, q.texSize)),
    daySky: skyBackdropHD('cuphead-day', q.texSize),
    nightSky: skyBackdropHD('hollow-night', q.texSize),
    blob: contactBlobTex(),
    portrait: makePortraitTex(),
  }

  const dayWorld = buildCupheadParlor(textures, q)
  const nightWorld = buildHollowStreet(textures, q)
  const composer = new RemixComposer(renderer, outW, outH, 50, q)
  const camera = new THREE.PerspectiveCamera(44, outW / outH, 0.1, 60)

  // Deterministic render: t in [0..1.75) = cuphead-day push-in, t in [1.75..3.5] = hollow-night orbit-push
  window.__renderAt = function (t, forceMode = null) {
    const clamped = Math.max(0, Number(t) || 0)
    const isNight = forceMode === 'night' ? true : forceMode === 'day' ? false : clamped >= 1.75
    const localT = forceMode ? clamped : (isNight ? clamped - 1.75 : clamped)
    const p = Math.min(1, Math.max(0, localT / 1.75))
    const ease = easeInOutCubic(p)

    if (!isNight) {
      camera.fov = 44 - 3.5 * ease
      camera.updateProjectionMatrix()
      camera.position.set(0.18 - 0.18 * ease, 1.44 - 0.12 * ease, 4.15 - 0.58 * ease)
      camera.lookAt(0.02, 0.88, -0.15)
      dayWorld.update(clamped, camera)
      const focusDist = camera.position.distanceTo(dayWorld.catMesh.position)
      composer.render(dayWorld.scene, camera, {
        boil: Math.floor(clamped * 10) % 4,
        focusDist,
        dofStrength: 4.8,
        bloomStrength: 0.24,
        inkColor: '#1B110E',
        fogColor: '#E7D1B2',
        darkMood: false,
      })
    } else {
      camera.fov = 45 - 3.0 * ease
      camera.updateProjectionMatrix()
      camera.position.set(-0.18 + 0.34 * ease, 1.40 - 0.08 * ease, 4.25 - 0.62 * ease)
      camera.lookAt(-0.04, 0.86, -0.25)
      nightWorld.update(clamped, camera)
      const focusDist = camera.position.distanceTo(new THREE.Vector3(0.1, 1.0, 0.1))
      composer.render(nightWorld.scene, camera, {
        boil: Math.floor(clamped * 10) % 4,
        focusDist,
        dofStrength: 5.2,
        bloomStrength: 0.48,
        inkColor: '#0A0D18',
        fogColor: '#101A36',
        darkMood: true,
      })
    }

    // 2D Finishing Pass: Paper tooth multiply + Shorts-safe Thai Caption
    outCtx.clearRect(0, 0, outW, outH)
    outCtx.drawImage(glCanvas, 0, 0, outW, outH)

    outCtx.save()
    if (paperPattern) {
      outCtx.globalCompositeOperation = 'multiply'
      outCtx.globalAlpha = 0.09
      outCtx.fillStyle = paperPattern
      outCtx.fillRect(0, 0, outW, outH)
    }
    outCtx.restore()

    outCtx.save()
    outCtx.scale(scaleFactor, scaleFactor)
    drawCaptionPill(
      outCtx,
      isNight ? 'ความจริงก็คือ... มันวางแผนไว้หมดแล้ว!' : 'ถ้าสมมุติว่า... การ์ฟิวไม่ได้ขี้เกียจล่ะ?!',
      null,
      isNight,
    )
    // Cut-the-curve white flash transition right at seam t=1.75
    if (!forceMode && Math.abs(clamped - 1.75) < 0.09) {
      const fk = 1 - Math.abs(clamped - 1.75) / 0.09
      outCtx.fillStyle = `rgba(255, 250, 240, ${(fk * 0.65).toFixed(3)})`
      outCtx.fillRect(0, 0, STAGE_W, STAGE_H)
    }
    outCtx.restore()
  }

  window.__grabFrameJpeg = function (quality = 0.92) {
    return outCanvas.toDataURL('image/jpeg', quality)
  }

  window.__renderAt(0.85, 'day')
  window.__ready = true
}
