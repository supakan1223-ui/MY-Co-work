// 5 Stylized 3D Sets (Cuphead + Hollow Knight + American Cartoon) for Inkboil Studio
import * as THREE from 'three'
import {
  attachInkOutline,
  createCheckeredKitchenTexture,
  createGothicStoneTexture,
  createStorybookWallpaperTexture,
  createWatercolorGradientMap,
  createWoodPlankTexture,
} from './toon-shader.mjs'
import { spawnModel } from './glb-loader.mjs'

function makeToonBox(w, h, d, color, gradientMap, boilUniform, { map = null, emissive = null, outlineWidth = 0.008 } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d)
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap,
    map,
    ...(emissive ? { emissive, emissiveIntensity: 0.45 } : {}),
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  if (outlineWidth > 0) {
    attachInkOutline(mesh, { color: 0x15100f, localWidth: outlineWidth, boilUniform })
  }
  return mesh
}

// Custom 3D layered lasagna tray with melted cheese & steam puffs
function createLasagnaDish3D(gradientMap, boilUniform) {
  const g = new THREE.Group()
  const pan = makeToonBox(0.56, 0.11, 0.40, 0xded9cf, gradientMap, boilUniform, { outlineWidth: 0.006 })
  pan.position.y = 0.055
  const body = makeToonBox(0.49, 0.12, 0.34, 0xd94826, gradientMap, boilUniform, { outlineWidth: 0.005 })
  body.position.y = 0.13
  const cheese = makeToonBox(0.50, 0.045, 0.35, 0xffd54a, gradientMap, boilUniform, { outlineWidth: 0.004 })
  cheese.position.y = 0.195
  g.add(pan, body, cheese)

  const puffs = []
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6, transparent: true, opacity: 0.42 })
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), steamMat)
    puff.userData.phase = i * 1.4
    puff.position.set((i - 1.5) * 0.09, 0.28 + i * 0.07, 0)
    g.add(puff)
    puffs.push(puff)
  }
  g.userData.puffs = puffs
  return g
}

function createChalkboardTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 680
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#1B3A2C'
  ctx.fillRect(0, 0, c.width, c.height)

  // Chalk dust vignette
  const rg = ctx.createRadialGradient(512, 340, 80, 512, 340, 560)
  rg.addColorStop(0, 'rgba(255,255,255,0.06)')
  rg.addColorStop(1, 'rgba(0,0,0,0.32)')
  ctx.fillStyle = rg
  ctx.fillRect(0, 0, c.width, c.height)

  // Wooden chalk border
  ctx.strokeStyle = '#6B3E21'
  ctx.lineWidth = 28
  ctx.strokeRect(14, 14, c.width - 28, c.height - 28)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#FFF9DC'
  ctx.font = '700 66px "Mitr", "Kanit", sans-serif'
  ctx.fillText('IQ 300 MASTERPLAN', 512, 125)

  ctx.strokeStyle = 'rgba(255, 224, 107, 0.7)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(140, 185)
  ctx.lineTo(884, 185)
  ctx.stroke()

  ctx.font = '700 58px "Mitr", "Itim", sans-serif'
  ctx.fillStyle = '#FFE06B'
  ctx.fillText('ค่าเช่า = 0 ฿', 340, 295)
  ctx.fillStyle = '#9BF6FF'
  ctx.fillText('ลาซานญ่า = ∞', 340, 415)
  ctx.fillStyle = '#FFB4A2'
  ctx.fillText('งาน = ให้จอนทำ!', 360, 535)

  // Chalk cartoon lasagna sketch on right
  ctx.strokeStyle = '#FFF7D6'
  ctx.lineWidth = 6
  ctx.strokeRect(630, 310, 250, 145)
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath()
    ctx.moveTo(630, 310 + i * 36)
    ctx.bezierCurveTo(690, 296 + i * 36, 790, 326 + i * 36, 880, 310 + i * 36)
    ctx.stroke()
  }
  ctx.font = '700 32px "Mitr", sans-serif'
  ctx.fillStyle = '#FFE06B'
  ctx.fillText('เป้าหมายหลัก!', 755, 268)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createBillSheetMesh(gradientMap) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 170
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#FFF8E4'
  ctx.fillRect(0, 0, 128, 170)
  ctx.strokeStyle = '#181210'
  ctx.lineWidth = 8
  ctx.strokeRect(4, 4, 120, 162)
  ctx.fillStyle = '#D93829'
  ctx.font = '900 26px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('BILL!', 64, 52)
  ctx.fillStyle = '#2B221D'
  ctx.fillRect(22, 76, 84, 8)
  ctx.fillRect(22, 100, 68, 8)
  ctx.fillRect(22, 124, 84, 8)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.MeshToonMaterial({ map: tex, gradientMap, side: THREE.DoubleSide })
  return new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.34), mat)
}

function createChessPiece3D(gradientMap, boilUniform) {
  const g = new THREE.Group()
  const mat = new THREE.MeshToonMaterial({ color: 0x151e34, gradientMap })
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.08, 12), mat)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.34, 12), mat)
  body.position.y = 0.21
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), mat)
  head.position.y = 0.42
  for (const m of [base, body, head]) {
    attachInkOutline(m, { color: 0x62d4ff, localWidth: 0.008, boilUniform })
    g.add(m)
  }
  return g
}

export function buildSet3D({
  setId,
  shotSpec,
  modelCache,
  gradientMap = createWatercolorGradientMap(),
  boilUniform = { value: 0 },
  shadowSize = 1024,
}) {
  const group = new THREE.Group()
  const updaters = []
  let bgColor = 0xf4deb3
  let fog = null

  const spawn = (id, opts) => {
    const obj = spawnModel(modelCache, id, { gradientMap, boilUniform, ...opts })
    group.add(obj.group)
    return obj
  }

  const addFloor = (tex, size = 14) => {
    const geo = new THREE.PlaneGeometry(size, size)
    const mat = new THREE.MeshToonMaterial({ map: tex, gradientMap })
    const floor = new THREE.Mesh(geo, mat)
    floor.rotation.x = -Math.PI * 0.5
    floor.receiveShadow = true
    group.add(floor)
    return floor
  }

  if (setId === 'spotlight-stage') {
    bgColor = 0x240b0e
    fog = new THREE.FogExp2(0x240b0e, 0.08)
    addFloor(createWoodPlankTexture([5, 5]))

    // Back velvet wall + draped red stage curtains
    const backWall = makeToonBox(12, 7, 0.3, 0x3b1217, gradientMap, boilUniform, { outlineWidth: 0 })
    backWall.position.set(0, 3.5, -2.9)
    group.add(backWall)

    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const pleat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.42, 6.2, 12),
          new THREE.MeshToonMaterial({ color: 0x991b22, gradientMap }),
        )
        pleat.position.set(side * (2.0 + i * 0.44), 3.1, -2.3 + i * 0.14)
        pleat.castShadow = true
        attachInkOutline(pleat, { color: 0x120608, localWidth: 0.01, boilUniform })
        group.add(pleat)
      }
    }

    if (modelCache.has('gilded-throne-chair-95cc12')) {
      spawn('gilded-throne-chair-95cc12', { height: 1.55, position: [-0.85, 0, -1.05], rotationY: 0.25 })
    }
    if (modelCache.has('scribe-s-writing-table-968322')) {
      spawn('scribe-s-writing-table-968322', { height: 0.58, position: [0.85, 0, -0.45], rotationY: -0.22 })
    }
    const lasagna = createLasagnaDish3D(gradientMap, boilUniform)
    lasagna.position.set(0.85, 0.58, -0.42)
    group.add(lasagna)
    updaters.push((t) => {
      for (const p of lasagna.userData.puffs) {
        p.position.y = 0.26 + ((t * 0.35 + p.userData.phase) % 0.45)
        p.scale.setScalar(0.8 + Math.sin(t * 4 + p.userData.phase) * 0.25)
      }
    })

    // Volumetric stage spotlight cone
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 2.2, 5.4, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe49b,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    cone.position.set(0, 2.7, -0.1)
    group.add(cone)

    // Lighting
    group.add(new THREE.HemisphereLight(0xffdfb0, 0x3b1818, 0.72))
    const spot = new THREE.SpotLight(0xffe7aa, 2.6, 16, Math.PI * 0.28, 0.45, 1.0)
    spot.position.set(0.4, 4.8, 1.5)
    spot.target.position.set(0, 0.5, -0.2)
    spot.castShadow = true
    spot.shadow.mapSize.set(shadowSize, shadowSize)
    group.add(spot, spot.target)
  } else if (setId === 'hollow-vault') {
    bgColor = 0x080d1b
    fog = new THREE.FogExp2(0x080d1b, 0.095)
    addFloor(createGothicStoneTexture([5, 5]))

    // Sanctuary back wall & Gothic pointed-arch ribs
    const backWall = makeToonBox(14, 8, 0.4, 0x11192e, gradientMap, boilUniform, {
      map: createGothicStoneTexture([4, 3]),
      outlineWidth: 0,
    })
    backWall.position.set(0, 4, -3.5)
    group.add(backWall)

    for (let z = -2.6; z <= 0.2; z += 1.4) {
      for (const side of [-1, 1]) {
        const pillar = makeToonBox(0.42, 4.4, 0.42, 0x1a2642, gradientMap, boilUniform, { outlineWidth: 0.01 })
        pillar.position.set(side * 1.95, 2.2, z)
        group.add(pillar)
        const beam = makeToonBox(0.32, 1.6, 0.32, 0x1a2642, gradientMap, boilUniform, { outlineWidth: 0.008 })
        beam.position.set(side * 1.15, 4.1, z)
        beam.rotation.z = side * 0.62
        group.add(beam)
      }
    }

    if (modelCache.has('street-oil-lamp-d246ea')) {
      for (const side of [-1, 1]) {
        spawn('street-oil-lamp-d246ea', { height: 2.35, position: [side * 1.38, 0, -1.1], rotationY: side * -0.4 })
        const lanternLight = new THREE.PointLight(0xffb84d, 2.2, 5.5, 1.4)
        lanternLight.position.set(side * 1.18, 2.05, -0.95)
        group.add(lanternLight)
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe49e }))
        orb.position.copy(lanternLight.position)
        group.add(orb)
      }
    }

    // Floating obsidian chess silhouettes & glowing cyan lumafly spores
    const chessNodes = []
    for (let i = 0; i < 3; i++) {
      const ch = createChessPiece3D(gradientMap, boilUniform)
      const basePos = [[-1.1, 1.55, -1.9], [1.12, 1.75, -2.0], [0.15, 2.1, -2.4]][i]
      ch.position.set(...basePos)
      ch.userData.baseY = basePos[1]
      ch.userData.phase = i * 1.9
      group.add(ch)
      chessNodes.push(ch)
    }

    const sporeGeo = new THREE.SphereGeometry(0.028, 6, 6)
    const sporeMat = new THREE.MeshBasicMaterial({ color: 0xa4ecff })
    const spores = []
    for (let i = 0; i < 24; i++) {
      const sp = new THREE.Mesh(sporeGeo, sporeMat)
      sp.userData = {
        x: Math.sin(i * 7.3) * 1.85,
        y0: (i * 0.37) % 3.2,
        z: -2.2 + (i % 5) * 0.65,
        speed: 0.25 + (i % 4) * 0.1,
        phase: i * 1.3,
      }
      group.add(sp)
      spores.push(sp)
    }

    updaters.push((t) => {
      chessNodes.forEach((ch) => {
        ch.position.y = ch.userData.baseY + Math.sin(t * 1.8 + ch.userData.phase) * 0.11
        ch.rotation.y = Math.sin(t * 0.9 + ch.userData.phase) * 0.35
      })
      spores.forEach((sp) => {
        sp.position.set(
          sp.userData.x + Math.sin(t * 1.7 + sp.userData.phase) * 0.12,
          ((sp.userData.y0 + t * sp.userData.speed) % 3.4) + 0.15,
          sp.userData.z,
        )
      })
    })

    group.add(new THREE.HemisphereLight(0x6ecbff, 0x0b1021, 0.72))
    const rim = new THREE.DirectionalLight(0x8de2ff, 1.6)
    rim.position.set(-1.6, 3.6, 2.2)
    rim.castShadow = true
    rim.shadow.mapSize.set(shadowSize, shadowSize)
    group.add(rim)
  } else if (setId === 'kitchen-chaos') {
    bgColor = 0xf4dbb0
    fog = new THREE.FogExp2(0xf4dbb0, 0.04)
    addFloor(createCheckeredKitchenTexture([6, 6]))

    const backWall = makeToonBox(12, 7, 0.3, 0xf8e7c2, gradientMap, boilUniform, { outlineWidth: 0 })
    backWall.position.set(0, 3.5, -2.6)
    group.add(backWall)

    const trim = makeToonBox(12, 0.14, 0.36, 0xb85235, gradientMap, boilUniform, { outlineWidth: 0.006 })
    trim.position.set(0, 1.15, -2.55)
    group.add(trim)

    if (modelCache.has('scribe-s-writing-table-968322')) {
      spawn('scribe-s-writing-table-968322', { height: 0.74, position: [0.1, 0, -0.35], rotationY: 0.04 })
    }
    const lasagna = createLasagnaDish3D(gradientMap, boilUniform)
    lasagna.position.set(0.05, 0.74, -0.35)
    group.add(lasagna)

    // Swirling airborne bill sheets for comedy energy
    const bills = []
    for (let i = 0; i < 8; i++) {
      const b = createBillSheetMesh(gradientMap)
      b.userData = {
        bx: -0.95 + Math.sin(i * 2.1) * 0.65,
        by: 1.05 + (i % 4) * 0.38,
        bz: -0.4 + Math.cos(i * 1.7) * 0.45,
        phase: i * 0.9,
      }
      group.add(b)
      bills.push(b)
    }
    updaters.push((t) => {
      bills.forEach((b) => {
        b.position.set(
          b.userData.bx + Math.sin(t * 2.6 + b.userData.phase) * 0.14,
          b.userData.by + Math.cos(t * 2.1 + b.userData.phase) * 0.12,
          b.userData.bz,
        )
        // Keep bills facing front toward camera so "BILL!" never mirrors backwards
        b.rotation.set(
          Math.sin(t * 2.4 + b.userData.phase) * 0.18,
          Math.sin(t * 1.7 + b.userData.phase) * 0.35,
          Math.cos(t * 2.5 + b.userData.phase) * 0.25,
        )
      })
      for (const p of lasagna.userData.puffs) {
        p.position.y = 0.26 + ((t * 0.4 + p.userData.phase) % 0.48)
      }
    })

    group.add(new THREE.HemisphereLight(0xfff5db, 0xc47e4e, 0.95))
    const sun = new THREE.DirectionalLight(0xffeec9, 1.55)
    sun.position.set(2.4, 5.2, 3.2)
    sun.castShadow = true
    sun.shadow.mapSize.set(shadowSize, shadowSize)
    group.add(sun)
  } else if (setId === 'mind-chalkboard') {
    bgColor = 0xe9dec4
    fog = new THREE.FogExp2(0xe9dec4, 0.04)
    addFloor(createWoodPlankTexture([4, 4]))

    const wall = makeToonBox(12, 7, 0.3, 0xefe3c6, gradientMap, boilUniform, { outlineWidth: 0 })
    wall.position.set(0, 3.5, -2.5)
    group.add(wall)

    // Chalkboard on back wall framed cleanly in the top half
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 1.55),
      new THREE.MeshBasicMaterial({ map: createChalkboardTexture() }),
    )
    board.position.set(0.05, 1.98, -2.28)
    group.add(board)

    if (modelCache.has('alcove-bookcase-83894d')) {
      spawn('alcove-bookcase-83894d', { height: 2.25, position: [-1.7, 0, -1.65], rotationY: 0.28 })
    }
    if (modelCache.has('scribe-s-writing-table-968322')) {
      spawn('scribe-s-writing-table-968322', { height: 0.58, position: [-0.15, 0, -0.05], rotationY: 0.1 })
    }

    // Glowing golden idea lightbulb hanging overhead
    const bulbGroup = new THREE.Group()
    bulbGroup.position.set(0.75, 2.55, -0.55)
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 6), new THREE.MeshBasicMaterial({ color: 0x181311 }))
    cord.position.y = 0.65
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 12),
      new THREE.MeshToonMaterial({ color: 0xfff07a, emissive: 0xffc83b, emissiveIntensity: 0.85, gradientMap }),
    )
    attachInkOutline(glass, { color: 0x181311, localWidth: 0.008, boilUniform })
    bulbGroup.add(cord, glass)
    group.add(bulbGroup)
    updaters.push((t) => {
      bulbGroup.rotation.z = Math.sin(t * 2.5) * 0.08
    })

    group.add(new THREE.HemisphereLight(0xfff7e2, 0x8f6b48, 0.92))
    const key = new THREE.DirectionalLight(0xfff0c4, 1.45)
    key.position.set(2.0, 4.8, 3.0)
    key.castShadow = true
    key.shadow.mapSize.set(shadowSize, shadowSize)
    group.add(key)
  } else {
    // living-room (cuphead-sun default)
    bgColor = 0xf4dca8
    fog = new THREE.FogExp2(0xf4dca8, 0.04)
    addFloor(createWoodPlankTexture([4, 4]))

    const backWall = makeToonBox(12, 7, 0.3, 0xf2e5c6, gradientMap, boilUniform, {
      map: createStorybookWallpaperTexture([3, 1.5]),
      outlineWidth: 0,
    })
    backWall.position.set(0, 3.5, -2.5)
    group.add(backWall)

    if (modelCache.has('wool-rug-ab2bd1')) {
      spawn('wool-rug-ab2bd1', { height: 0.04, position: [0, 0.005, -0.2], rotationY: 0 })
    }

    if (shotSpec?.id === 'climax-boss' && modelCache.has('gilded-throne-chair-95cc12')) {
      // Garfield holds court on a golden throne in the parlor!
      spawn('gilded-throne-chair-95cc12', { height: 1.58, position: [-0.52, 0, -0.9], rotationY: 0.25 })
      if (modelCache.has('alcove-bookcase-83894d')) {
        spawn('alcove-bookcase-83894d', { height: 2.2, position: [1.55, 0, -1.75], rotationY: -0.25 })
      }
    } else {
      if (modelCache.has('lounge-sofa-c34b3e')) {
        spawn('lounge-sofa-c34b3e', { height: 0.96, position: [-0.25, 0, -0.95], rotationY: 0.06 })
      }
      if (modelCache.has('alcove-bookcase-83894d')) {
        spawn('alcove-bookcase-83894d', { height: 2.2, position: [1.65, 0, -1.75], rotationY: -0.3 })
      }
      if (modelCache.has('flat-screen-television-97b1f3')) {
        spawn('flat-screen-television-97b1f3', { height: 0.95, position: [1.55, 0, 0.35], rotationY: -1.15 })
      }
      if (modelCache.has('cat-food-bowl-584f56')) {
        spawn('cat-food-bowl-584f56', { height: 0.14, position: [-0.95, 0, 0.65], rotationY: 0.2 })
      }
    }

    group.add(new THREE.HemisphereLight(0xfff3d4, 0xb87f4b, 0.96))
    const sun = new THREE.DirectionalLight(0xffebc2, 1.5)
    sun.position.set(2.5, 5.0, 3.2)
    sun.castShadow = true
    sun.shadow.mapSize.set(shadowSize, shadowSize)
    group.add(sun)
  }

  return {
    group,
    bgColor,
    fog,
    update: (t) => {
      for (const fn of updaters) fn(t)
    },
  }
}
