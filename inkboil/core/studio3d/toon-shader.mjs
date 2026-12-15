// Three.js Painterly Toon Shader, Watercolor Canvas Textures & Skinned-Safe Dip-Pen Ink Outlines
import * as THREE from 'three'

// Deterministic PRNG for procedural watercolor textures
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 4-band Cuphead / Hollow-Knight cel shading ramp (RGBAFormat avoids WebGL2 RedFormat alignment quirks)
export function createWatercolorGradientMap(bands = [82, 148, 210, 255]) {
  const data = new Uint8Array(bands.length * 4)
  for (let i = 0; i < bands.length; i++) {
    const v = bands[i]
    data[i * 4 + 0] = v
    data[i * 4 + 1] = v
    data[i * 4 + 2] = v
    data[i * 4 + 3] = 255
  }
  const tex = new THREE.DataTexture(data, bands.length, 1, THREE.RGBAFormat)
  tex.minFilter = THREE.NearestFilter
  tex.magFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}

function paintWatercolorBlotches(ctx, w, h, rand, palette, count = 48) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 24 + rand() * (w * 0.22)
    const col = palette[Math.floor(rand() * palette.length)]
    const rg = ctx.createRadialGradient(x, y, r * 0.12, x, y, r)
    rg.addColorStop(0, col)
    rg.addColorStop(0.72, col)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * (0.6 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }
}

function makeCanvasTex(w, h, drawFn, { repeat = [1, 1], srgb = true } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  drawFn(ctx, w, h)
  const tex = new THREE.CanvasTexture(canvas)
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  if (repeat[0] !== 1 || repeat[1] !== 1) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeat[0], repeat[1])
  }
  tex.needsUpdate = true
  return tex
}

// Warm Garfield-orange watercolor fur & tabby stripe texture
export function createTabbyFurTexture() {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    const rand = mulberry32(4109)
    ctx.fillStyle = '#EE8830'
    ctx.fillRect(0, 0, w, h)
    paintWatercolorBlotches(ctx, w, h, rand, [
      'rgba(255, 194, 102, 0.22)',
      'rgba(218, 106, 26, 0.22)',
      'rgba(246, 152, 56, 0.24)',
    ], 56)
    // Soft hand-brushed tabby stripes
    ctx.strokeStyle = 'rgba(116, 46, 12, 0.44)'
    ctx.lineCap = 'round'
    for (let i = 0; i < 18; i++) {
      ctx.lineWidth = 10 + rand() * 14
      const y0 = (i / 18) * h + (rand() - 0.5) * 18
      ctx.beginPath()
      ctx.moveTo(-20, y0)
      ctx.bezierCurveTo(w * 0.3, y0 - 18, w * 0.65, y0 + 20, w + 20, y0 - 6)
      ctx.stroke()
    }
  })
}

export function createWoodPlankTexture(repeat = [3, 3]) {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    const rand = mulberry32(821)
    ctx.fillStyle = '#B97843'
    ctx.fillRect(0, 0, w, h)
    const planks = 6
    const pw = h / planks
    for (let i = 0; i < planks; i++) {
      const shade = ['#C4834C', '#AF6D39', '#BA7944', '#A86734'][i % 4]
      ctx.fillStyle = shade
      ctx.fillRect(0, i * pw, w, pw)
      paintWatercolorBlotches(ctx, w, pw, rand, ['rgba(78, 38, 16, 0.12)', 'rgba(245, 200, 140, 0.14)'], 8)
      // Wood grain streaks
      ctx.strokeStyle = 'rgba(72, 34, 14, 0.24)'
      ctx.lineWidth = 2.5
      for (let g = 0; g < 6; g++) {
        const gy = i * pw + (g + 0.5) * (pw / 6)
        ctx.beginPath()
        ctx.moveTo(0, gy)
        ctx.quadraticCurveTo(w * 0.5, gy + (rand() - 0.5) * 14, w, gy)
        ctx.stroke()
      }
      ctx.fillStyle = '#331A0B'
      ctx.fillRect(0, i * pw, w, 4)
    }
  }, { repeat })
}

export function createStorybookWallpaperTexture(repeat = [3, 1.5]) {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    const rand = mulberry32(319)
    ctx.fillStyle = '#F2E5C6'
    ctx.fillRect(0, 0, w, h)
    const stripes = 8
    const sw = w / stripes
    for (let i = 0; i < stripes; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(176, 198, 164, 0.36)'
        ctx.fillRect(i * sw, 0, sw, h)
      }
      ctx.strokeStyle = 'rgba(110, 92, 68, 0.25)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(i * sw, 0)
      ctx.lineTo(i * sw, h)
      ctx.stroke()
    }
    paintWatercolorBlotches(ctx, w, h, rand, ['rgba(255,248,228,0.2)', 'rgba(200,176,128,0.16)'], 36)
  }, { repeat })
}

export function createGothicStoneTexture(repeat = [3, 3]) {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    const rand = mulberry32(9907)
    ctx.fillStyle = '#18223A'
    ctx.fillRect(0, 0, w, h)
    paintWatercolorBlotches(ctx, w, h, rand, [
      'rgba(10, 16, 30, 0.45)',
      'rgba(62, 118, 158, 0.18)',
      'rgba(34, 48, 82, 0.35)',
    ], 50)
    const rows = 4
    const rh = h / rows
    ctx.strokeStyle = '#090D18'
    ctx.lineWidth = 4
    for (let r = 0; r < rows; r++) {
      const y = r * rh
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
      const offset = (r % 2) * (w * 0.25)
      for (let c = 0; c < 3; c++) {
        const x = (c * (w * 0.5) + offset) % w
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x, y + rh)
        ctx.stroke()
      }
    }
  }, { repeat })
}

export function createCheckeredKitchenTexture(repeat = [4, 4]) {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    const rand = mulberry32(552)
    const tiles = 4
    const s = w / tiles
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#F7ECCF' : '#C85B3C'
        ctx.fillRect(x * s, y * s, s, s)
        ctx.strokeStyle = '#382218'
        ctx.lineWidth = 4
        ctx.strokeRect(x * s, y * s, s, s)
      }
    }
    paintWatercolorBlotches(ctx, w, h, rand, ['rgba(255,244,215,0.16)', 'rgba(92,42,24,0.12)'], 28)
  }, { repeat })
}

// Create a skinned-safe inverted-hull dip-pen ink outline mesh synced to global boil state
export function attachInkOutline(mesh, {
  color = 0x161110,
  localWidth = 0.006,
  boilUniform = { value: 0 },
} = {}) {
  if (!mesh || !mesh.geometry) return null
  if (!mesh.geometry.attributes.normal) {
    mesh.geometry.computeVertexNormals()
  }

  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
    depthWrite: true,
  })
  outlineMat.customProgramCacheKey = () => 'inkboil-outline-v1'
  outlineMat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineWidth = { value: localWidth }
    shader.uniforms.uBoil = boilUniform
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `uniform float uOutlineWidth;\nuniform float uBoil;\nvoid main() {`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float wob = sin(position.y * 18.0 + uBoil * 2.1) * 0.12 + cos(position.x * 15.0 + uBoil * 3.7) * 0.08;
        transformed += normalize(normal) * uOutlineWidth * (1.0 + wob);`,
      )
  }

  let outlineMesh
  if (mesh.isSkinnedMesh && mesh.skeleton) {
    outlineMesh = new THREE.SkinnedMesh(mesh.geometry, outlineMat)
    outlineMesh.bind(mesh.skeleton, mesh.bindMatrix)
  } else {
    outlineMesh = new THREE.Mesh(mesh.geometry, outlineMat)
  }
  outlineMesh.name = `${mesh.name || 'mesh'}__inkOutline`
  outlineMesh.castShadow = false
  outlineMesh.receiveShadow = false
  outlineMesh.frustumCulled = false
  outlineMesh.position.copy(mesh.position)
  outlineMesh.rotation.copy(mesh.rotation)
  outlineMesh.scale.copy(mesh.scale)
  if (mesh.parent) {
    mesh.parent.add(outlineMesh)
  }
  return outlineMesh
}

// Shift white/neutral fur vertex colors to warm Garfield orange + subtle tabby stripes while keeping dark eyes & pink nose
export function applyTabbyVertexColors(mesh) {
  const geo = mesh?.geometry
  if (!geo?.attributes?.color || !geo?.attributes?.position) return
  // Clone geometry so cached GLB attributes aren't mutated across non-tabby spawns
  const cloned = geo.clone()
  mesh.geometry = cloned
  const col = cloned.attributes.color
  const pos = cloned.attributes.position
  const c = new THREE.Color()
  for (let i = 0; i < col.count; i++) {
    c.fromBufferAttribute(col, i)
    const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114
    const maxC = Math.max(c.r, c.g, c.b)
    const minC = Math.min(c.r, c.g, c.b)
    const sat = maxC > 0.001 ? (maxC - minC) / maxC : 0
    // Keep very dark (eyes/pupils/whiskers) and saturated pink/red (ears/nose) intact
    if (lum < 0.18 || (sat > 0.28 && c.r > c.b && c.g < 0.65)) continue
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const stripeWave = Math.sin(z * 42 + y * 14)
    const isStripe = stripeWave > 0.52 && y > 0.08
    if (isStripe) {
      c.setRGB(0.48, 0.18, 0.04)
    } else if (y < 0.12 && z > 0.04) {
      // Creamy muzzle / chest
      c.setRGB(0.98, 0.78, 0.44)
    } else {
      // Vibrant Garfield orange
      c.setRGB(0.95 * (0.72 + lum * 0.28), 0.48 * (0.72 + lum * 0.28), 0.10 * (0.72 + lum * 0.28))
    }
    col.setXYZ(i, c.r, c.g, c.b)
  }
  col.needsUpdate = true
}

function toToonMaterial(srcMat, {
  gradientMap,
  overrideMap = null,
  tintColor = null,
  emissive = null,
  emissiveIntensity = 0.2,
  hasVertexColors = false,
} = {}) {
  const mat = new THREE.MeshToonMaterial({
    gradientMap,
    color: tintColor !== null ? new THREE.Color(tintColor) : (srcMat?.color ? srcMat.color.clone() : new THREE.Color(0xffffff)),
    map: overrideMap || srcMat?.map || null,
    vertexColors: Boolean(hasVertexColors),
    transparent: Boolean(srcMat?.transparent),
    opacity: srcMat?.opacity ?? 1,
    side: srcMat?.side ?? THREE.FrontSide,
  })
  if (emissive !== null) {
    mat.emissive = new THREE.Color(emissive)
    mat.emissiveIntensity = emissiveIntensity
  } else if (srcMat?.emissive) {
    mat.emissive = srcMat.emissive.clone()
    mat.emissiveIntensity = srcMat.emissiveIntensity ?? 1
  }
  return mat
}

// Convert every Mesh / SkinnedMesh in a loaded GLTF scene to toon cel shading + ink outline
export function stylizeGlbToToon(root, {
  gradientMap,
  boilUniform,
  inkColor = 0x161110,
  worldInkWidth = 0.007,
  rootScale = 1,
  overrideMap = null,
  tintColor = null,
  emissive = null,
  outline = true,
  isTabbyCat = false,
} = {}) {
  const meshes = []
  root.traverse((obj) => {
    if ((obj.isMesh || obj.isSkinnedMesh) && !String(obj.name || '').endsWith('__inkOutline')) {
      meshes.push(obj)
    }
  })

  const localWidth = Math.min(0.06, Math.max(0.0012, worldInkWidth / Math.max(0.04, rootScale)))

  for (const mesh of meshes) {
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (isTabbyCat) applyTabbyVertexColors(mesh)
    const hasVC = Boolean(mesh.geometry?.attributes?.color)
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) =>
        toToonMaterial(m, { gradientMap, overrideMap, tintColor, emissive, hasVertexColors: hasVC }),
      )
    } else {
      mesh.material = toToonMaterial(mesh.material, {
        gradientMap,
        overrideMap,
        tintColor,
        emissive,
        hasVertexColors: hasVC,
      })
    }
    if (outline) {
      attachInkOutline(mesh, { color: inkColor, localWidth, boilUniform })
    }
  }
  return root
}
