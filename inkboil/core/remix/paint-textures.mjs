// Hand-Painted Procedural 2D World Textures, Sky Backdrops & Paper Tooth (Profile-Scaled 512/1024/2048px)
// Adapted from claude-animated-shorts/paint.ts & claude-animation-skill/textures.mjs
import * as THREE from 'three'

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

function makeScaledCanvas(size, refSize = 1024) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const k = size / refSize
  if (k !== 1) ctx.scale(k, k)
  return [c, ctx]
}

function blotch(ctx, rand, x, y, r, rgba) {
  const rg = ctx.createRadialGradient(x, y, r * 0.08, x, y, r)
  rg.addColorStop(0, rgba)
  rg.addColorStop(0.65, rgba)
  rg.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = rg
  ctx.beginPath()
  ctx.ellipse(x, y, r, r * (0.65 + rand() * 0.55), rand() * Math.PI, 0, Math.PI * 2)
  ctx.fill()
}

function toTexture(canvas, { repeat = [1, 1], srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas)
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat[0], repeat[1])
  tex.needsUpdate = true
  return tex
}

export function planksHD(repeat = [2.5, 2.5], size = 1024) {
  const [c, ctx] = makeScaledCanvas(size, 1024)
  const rand = mulberry32(1930)
  const rows = 8
  const rh = 1024 / rows

  ctx.fillStyle = '#9C5C32'
  ctx.fillRect(0, 0, 1024, 1024)

  for (let r = 0; r < rows; r++) {
    const y0 = r * rh
    const offset = (r % 2) * 260
    const cols = 3
    const cw = 1024 / cols
    for (let k = -1; k <= cols; k++) {
      const x0 = k * cw + offset
      const h = 24 + (rand() - 0.5) * 8
      const s = 44 + (rand() - 0.5) * 14
      const l = 42 + (rand() - 0.5) * 12
      ctx.fillStyle = `hsl(${h}, ${s}%, ${l}%)`
      ctx.fillRect(x0, y0, cw, rh)

      ctx.fillStyle = 'rgba(255, 224, 175, 0.16)'
      ctx.fillRect(x0, y0 + 5, cw, 6)
      ctx.fillStyle = 'rgba(32, 16, 8, 0.18)'
      ctx.fillRect(x0, y0 + rh - 10, cw, 10)

      for (let b = 0; b < 3; b++) {
        blotch(ctx, rand, x0 + rand() * cw, y0 + rand() * rh, 36 + rand() * 44, 'rgba(68, 32, 14, 0.14)')
      }

      ctx.strokeStyle = 'rgba(54, 24, 10, 0.24)'
      ctx.lineWidth = 2.6
      for (let g = 0; g < 6; g++) {
        const gy = y0 + 16 + (g / 6) * (rh - 26)
        ctx.beginPath()
        ctx.moveTo(x0, gy)
        ctx.bezierCurveTo(
          x0 + cw * 0.33, gy + (rand() - 0.5) * 24,
          x0 + cw * 0.66, gy + (rand() - 0.5) * 24,
          x0 + cw, gy,
        )
        ctx.stroke()
      }

      ctx.fillStyle = '#24120B'
      ctx.fillRect(x0 - 3, y0, 6, rh)
    }
    ctx.fillStyle = '#24120B'
    ctx.fillRect(0, y0 - 3, 1024, 6)
  }

  return toTexture(c, { repeat })
}

export function wallpaperHD(repeat = [2, 1], size = 1024) {
  const [c, ctx] = makeScaledCanvas(size, 1024)
  const rand = mulberry32(4412)

  ctx.fillStyle = '#F3E3BF'
  ctx.fillRect(0, 0, 1024, 720)

  const stripes = 12
  const sw = 1024 / stripes
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(155, 184, 152, 0.34)'
      ctx.fillRect(i * sw, 0, sw, 720)
    }
    ctx.strokeStyle = 'rgba(130, 104, 72, 0.26)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(i * sw, 0)
    ctx.lineTo(i * sw, 720)
    ctx.stroke()
  }

  for (let i = 0; i < 42; i++) {
    blotch(ctx, rand, rand() * 1024, rand() * 700, 40 + rand() * 90,
      i % 2 === 0 ? 'rgba(255, 249, 232, 0.22)' : 'rgba(196, 165, 114, 0.14)')
  }

  ctx.fillStyle = '#874D2A'
  ctx.fillRect(0, 720, 1024, 304)
  ctx.fillStyle = '#24120B'
  ctx.fillRect(0, 714, 1024, 10)
  ctx.fillStyle = '#B87444'
  ctx.fillRect(0, 724, 1024, 16)
  for (let p = 0; p < 6; p++) {
    const px = p * (1024 / 6) + 20
    const pw = (1024 / 6) - 40
    ctx.fillStyle = '#6E3C1F'
    ctx.fillRect(px, 760, pw, 220)
    ctx.strokeStyle = '#24120B'
    ctx.lineWidth = 5
    ctx.strokeRect(px, 760, pw, 220)
    ctx.strokeStyle = '#B87444'
    ctx.lineWidth = 3
    ctx.strokeRect(px + 8, 768, pw - 16, 204)
  }

  return toTexture(c, { repeat })
}

export function cobbleSlateHD(repeat = [3, 3], size = 1024) {
  const [c, ctx] = makeScaledCanvas(size, 1024)
  const rand = mulberry32(9902)

  ctx.fillStyle = '#141B2D'
  ctx.fillRect(0, 0, 1024, 1024)

  const rows = 9
  const rh = 1024 / rows
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh
    const offset = (r % 2) * 85
    const cols = 6
    const cw = 1024 / cols
    for (let k = -1; k <= cols; k++) {
      const x0 = k * cw + offset
      const jitter = (rand() - 0.5) * 8
      const h = 222 + (rand() - 0.5) * 14
      const s = 26 + rand() * 14
      const l = 17 + rand() * 10
      ctx.fillStyle = `hsl(${h}, ${s}%, ${l}%)`
      ctx.beginPath()
      ctx.roundRect(x0 + 6, y0 + 6, cw - 12 + jitter, rh - 12, 16)
      ctx.fill()

      ctx.strokeStyle = 'rgba(130, 202, 245, 0.22)'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(x0 + 18, y0 + 12)
      ctx.lineTo(x0 + cw - 22, y0 + 12)
      ctx.stroke()

      blotch(ctx, rand, x0 + cw * 0.5, y0 + rh * 0.5, 42, 'rgba(65, 118, 175, 0.14)')
    }
  }

  for (let p = 0; p < 7; p++) {
    blotch(ctx, rand, rand() * 1024, rand() * 1024, 70 + rand() * 90, 'rgba(110, 185, 235, 0.14)')
  }

  return toTexture(c, { repeat })
}

export function nightBrickHD(repeat = [2, 2], size = 1024) {
  const [c, ctx] = makeScaledCanvas(size, 1024)
  const rand = mulberry32(7104)

  ctx.fillStyle = '#182138'
  ctx.fillRect(0, 0, 1024, 1024)

  const rows = 12
  const rh = 1024 / rows
  const cols = 6
  const cw = 1024 / cols
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh
    const off = (r % 2) * (cw * 0.5)
    for (let k = -1; k <= cols; k++) {
      const x0 = k * cw + off
      ctx.fillStyle = `hsl(${222 + (rand() - 0.5) * 10}, ${24 + rand() * 12}%, ${18 + rand() * 9}%)`
      ctx.fillRect(x0 + 4, y0 + 4, cw - 8, rh - 8)
      blotch(ctx, rand, x0 + cw * 0.5, y0 + rh * 0.5, 34, 'rgba(8, 12, 24, 0.28)')
    }
  }
  return toTexture(c, { repeat })
}

export function glowWindowHD(size = 512) {
  const [c, ctx] = makeScaledCanvas(size, 512)
  const grad = ctx.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, '#FFF5C4')
  grad.addColorStop(0.55, '#FFD06B')
  grad.addColorStop(1, '#E6862C')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 512)

  ctx.fillStyle = 'rgba(130, 54, 18, 0.35)'
  ctx.fillRect(36, 170, 440, 22)
  ctx.fillRect(36, 330, 440, 24)
  ctx.fillStyle = 'rgba(110, 42, 14, 0.45)'
  ctx.beginPath()
  ctx.roundRect(80, 120, 110, 50, 14)
  ctx.roundRect(280, 108, 140, 62, 16)
  ctx.roundRect(140, 265, 220, 65, 16)
  ctx.fill()

  for (const lx of [160, 352]) {
    ctx.strokeStyle = '#3B1E10'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(lx, 0)
    ctx.lineTo(lx, 75)
    ctx.stroke()
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.arc(lx, 88, 22, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.strokeStyle = '#1A1112'
  ctx.lineWidth = 24
  ctx.strokeRect(12, 12, 488, 488)
  ctx.lineWidth = 14
  ctx.beginPath()
  ctx.moveTo(256, 12)
  ctx.lineTo(256, 500)
  ctx.moveTo(12, 230)
  ctx.lineTo(500, 230)
  ctx.stroke()

  return toTexture(c, { repeat: [1, 1] })
}

export function skyBackdropHD(mood = 'cuphead-day', size = 1024) {
  const [c, ctx] = makeScaledCanvas(size, 1024)
  const rand = mulberry32(mood === 'hollow-night' ? 8801 : 3307)
  const isNight = mood === 'hollow-night'

  const grad = ctx.createLinearGradient(0, 0, 0, 1024)
  if (isNight) {
    grad.addColorStop(0, '#070B18')
    grad.addColorStop(0.55, '#121E3D')
    grad.addColorStop(1, '#263B6B')
  } else {
    grad.addColorStop(0, '#6AA6E2')
    grad.addColorStop(0.55, '#BBD7F0')
    grad.addColorStop(1, '#F9DEB3')
  }
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 1024, 1024)

  if (isNight) {
    blotch(ctx, rand, 720, 260, 240, 'rgba(135, 200, 255, 0.24)')
    ctx.fillStyle = '#EAF7FF'
    ctx.beginPath()
    ctx.arc(720, 260, 44, 0, Math.PI * 2)
    ctx.fill()
    for (let s = 0; s < 75; s++) {
      const r = 1 + rand() * 2.8
      ctx.fillStyle = `rgba(220, 245, 255, ${(0.3 + rand() * 0.6).toFixed(2)})`
      ctx.beginPath()
      ctx.arc(rand() * 1024, rand() * 720, r, 0, Math.PI * 2)
      ctx.fill()
    }
    for (let cl = 0; cl < 9; cl++) {
      blotch(ctx, rand, rand() * 1024, 240 + rand() * 480, 130 + rand() * 90, 'rgba(18, 28, 58, 0.52)')
    }
  } else {
    for (let cl = 0; cl < 12; cl++) {
      blotch(ctx, rand, rand() * 1024, 180 + rand() * 520, 120 + rand() * 95, 'rgba(255, 250, 236, 0.55)')
    }
  }

  return toTexture(c, { repeat: [1, 1] })
}

export function contactBlobTex() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  const rg = ctx.createRadialGradient(64, 64, 8, 64, 64, 62)
  rg.addColorStop(0, 'rgba(14, 9, 16, 0.85)')
  rg.addColorStop(0.55, 'rgba(18, 12, 22, 0.45)')
  rg.addColorStop(1, 'rgba(18, 12, 22, 0.0)')
  ctx.fillStyle = rg
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

export function paperToothCanvas(size = 512) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const rand = mulberry32(2026)

  ctx.fillStyle = '#F7F1E3'
  ctx.fillRect(0, 0, size, size)

  const img = ctx.getImageData(0, 0, size, size)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const g = (rand() - 0.5) * 18
    d[i] = Math.min(255, Math.max(0, d[i] + g))
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + g - 2))
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + g - 5))
  }
  ctx.putImageData(img, 0, 0)

  const fibers = Math.round(900 * (size / 512))
  ctx.lineWidth = 0.85 * (size / 512)
  for (let i = 0; i < fibers; i++) {
    const x = rand() * size
    const y = rand() * size
    const len = (6 + rand() * 14) * (size / 512)
    const ang = rand() * Math.PI * 2
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(95, 70, 42, 0.08)' : 'rgba(255, 253, 245, 0.14)'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(
      x + Math.cos(ang + 0.5) * len * 0.5,
      y + Math.sin(ang + 0.5) * len * 0.5,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len,
    )
    ctx.stroke()
  }
  return c
}
