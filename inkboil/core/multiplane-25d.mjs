// 100% Pure-Code 2.5D Multiplane Cuphead Compositor & Cel VFX Engine
// Combines painted watercolor depth layers with 5-plane parallax camera,
// pre-baked 10fps On-Twos cel micro-boil, levitation kinematics, animated Hollow Purple VFX,
// volumetric sunbeams, and 1930s optical film finish.

export const STAGE_W = 1080
export const STAGE_H = 1920

function hash(n) {
  let x = Math.imul(n | 0, 1597334677)
  x = Math.imul(x ^ (x >>> 15), 2246822519)
  return ((x ^ (x >>> 13)) >>> 0) / 4294967295
}

function easeInOut(t) {
  const x = Math.max(0, Math.min(1, t))
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3)
}

// Pre-bake 3 subtle On-Twos cel line-boil canvases from sprite once at startup (instant runtime drawImage!)
function bakeCelBoilFrames(img) {
  const w = img.naturalWidth || STAGE_W
  const h = img.naturalHeight || STAGE_H
  const baseC = document.createElement('canvas')
  baseC.width = w
  baseC.height = h
  const bCtx = baseC.getContext('2d', { willReadFrequently: true })
  bCtx.drawImage(img, 0, 0, w, h)
  const src = bCtx.getImageData(0, 0, w, h).data

  const frames = []
  for (let f = 0; f < 3; f++) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    if (f === 0) {
      g.drawImage(baseC, 0, 0)
      frames.push(c)
      continue
    }
    const outImg = g.createImageData(w, h)
    const dst = outImg.data
    const phase = f * 2.1
    for (let y = 0; y < h; y++) {
      const dx = Math.round(Math.sin(y * 0.045 + phase) * 1.1)
      for (let x = 0; x < w; x++) {
        const dy = Math.round(Math.cos(x * 0.04 + phase * 1.3) * 0.9)
        const sx = Math.max(0, Math.min(w - 1, x + dx))
        const sy = Math.max(0, Math.min(h - 1, y + dy))
        const si = (sy * w + sx) * 4
        const di = (y * w + x) * 4
        dst[di] = src[si]
        dst[di + 1] = src[si + 1]
        dst[di + 2] = src[si + 2]
        dst[di + 3] = src[si + 3]
      }
    }
    g.putImageData(outImg, 0, 0)
    frames.push(c)
  }
  return frames
}

function createFilmGrainCanvas(size = 256) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')
  const img = g.createImageData(size, size)
  const d = img.data
  for (let i = 0; i < size * size; i++) {
    const n = hash(i * 19 + 7)
    const v = Math.max(195, Math.min(255, Math.round(234 + (n - 0.5) * 34)))
    const o = i * 4
    d[o] = v
    d[o + 1] = v - 4
    d[o + 2] = v - 12
    d[o + 3] = 36
  }
  g.putImageData(img, 0, 0)
  return c
}

function drawSparkle(ctx, x, y, r, rot = 0, fill = '#FFFDF8', stroke = '#48188A') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = fill
  ctx.strokeStyle = stroke
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0)
  ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r)
  ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0)
  ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

// Animated 1930s Cuphead + JJK Hollow Purple ("มุราซากิ") Energy Vortex
function drawHollowPurpleVortex(ctx, ox, oy, t) {
  const pulse = 1 + Math.sin(t * 7.5) * 0.08
  const boil = Math.floor(t * 12)
  const baseR = 76 * pulse

  ctx.save()
  ctx.translate(ox, oy)

  // Outer additive mystic violet glow
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  const outerG = ctx.createRadialGradient(0, 0, 8, 0, 0, baseR * 2.35)
  outerG.addColorStop(0, 'rgba(235, 195, 255, 0.85)')
  outerG.addColorStop(0.32, 'rgba(178, 72, 245, 0.55)')
  outerG.addColorStop(0.65, 'rgba(110, 32, 196, 0.22)')
  outerG.addColorStop(1, 'rgba(70, 12, 130, 0)')
  ctx.fillStyle = outerG
  ctx.beginPath()
  ctx.arc(0, 0, baseR * 2.35, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Hand-inked swirling 1930s vortex rings (2 counter-rotating rings)
  for (let ring = 0; ring < 2; ring++) {
    ctx.save()
    ctx.rotate(t * (ring === 0 ? 1.8 : -2.5) + ring * 1.1)
    ctx.strokeStyle = ring === 0 ? 'rgba(255, 232, 255, 0.72)' : 'rgba(130, 235, 255, 0.65)'
    ctx.lineWidth = ring === 0 ? 4.2 : 3.2
    ctx.lineCap = 'round'
    for (let arc = 0; arc < 3; arc++) {
      const a0 = (arc / 3) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(0, 0, baseR * (0.98 + ring * 0.24), a0, a0 + 1.35)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Vibrant core sphere (watercolor plasma gradient + crisp 1930s white center)
  const coreG = ctx.createRadialGradient(-8, -8, 4, 0, 0, baseR * 0.88)
  coreG.addColorStop(0, '#FFFFFF')
  coreG.addColorStop(0.28, '#D7F9FF')
  coreG.addColorStop(0.58, '#CF62FF')
  coreG.addColorStop(0.88, '#6B1BC9')
  coreG.addColorStop(1, 'rgba(78, 16, 150, 0.15)')
  ctx.fillStyle = coreG
  ctx.beginPath()
  ctx.arc(0, 0, baseR * 0.88, 0, Math.PI * 2)
  ctx.fill()

  // Crackling 12fps hand-inked 1930s lightning bolts around orb
  ctx.strokeStyle = '#330F63'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + (hash(boil * 17 + b) - 0.5) * 0.8 + t * 1.2
    const r0 = baseR * 0.78
    const r1 = baseR * (1.28 + hash(boil * 31 + b) * 0.36)
    const midA = a + (hash(boil * 7 + b) - 0.5) * 0.35
    const rMid = (r0 + r1) * 0.5
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0)
    ctx.lineTo(Math.cos(midA) * rMid, Math.sin(midA) * rMid)
    ctx.lineTo(Math.cos(a + 0.12) * r1, Math.sin(a + 0.12) * r1)
    ctx.stroke()
    // Inner bright cyan-white electric core
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.85)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.strokeStyle = '#330F63'
    ctx.lineWidth = 3.2
  }

  // Orbiting glowing energy motes + 4-point sparkles
  for (let m = 0; m < 6; m++) {
    const ma = t * 2.4 + (m / 6) * Math.PI * 2
    const mr = baseR * (1.05 + (m % 2) * 0.32)
    const mx = Math.cos(ma) * mr
    const my = Math.sin(ma) * mr * 0.85
    if (m % 2 === 0) {
      drawSparkle(ctx, mx, my, 10 + (m % 3) * 3, t * 2 + m)
    } else {
      ctx.fillStyle = '#F6DCFF'
      ctx.beginPath()
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.restore()
}

export async function create25DScene({ bgUrl, charUrl, fgUrl }) {
  const loadImg = (url) => new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${url}`))
    img.src = url
  })

  const [bgImg, charImg, fgImg] = await Promise.all([loadImg(bgUrl), loadImg(charUrl), loadImg(fgUrl)])
  const charBoilFrames = bakeCelBoilFrames(charImg)
  const grainCanvas = createFilmGrainCanvas(256)

  // Pre-blur foreground botanicals once for authentic shallow depth-of-field & fast 24fps rendering
  const fgBlurred = document.createElement('canvas')
  fgBlurred.width = STAGE_W
  fgBlurred.height = STAGE_H
  const fgCtx = fgBlurred.getContext('2d')
  fgCtx.save()
  try { fgCtx.filter = 'blur(2.4px)' } catch {}
  fgCtx.drawImage(fgImg, 0, 0, STAGE_W, STAGE_H)
  fgCtx.restore()

  // Reusable scratch canvas for Gojo + Hollow Purple unified cel shadow & halation bloom
  const celLayer = document.createElement('canvas')
  celLayer.width = STAGE_W
  celLayer.height = STAGE_H
  const celCtx = celLayer.getContext('2d')

  const bloomSmall = document.createElement('canvas')
  bloomSmall.width = 270
  bloomSmall.height = 480
  const bloomCtx = bloomSmall.getContext('2d')

  return function render25DFrame(canvas, t, duration = 4.0) {
    if (canvas.width !== STAGE_W) canvas.width = STAGE_W
    if (canvas.height !== STAGE_H) canvas.height = STAGE_H
    const ctx = canvas.getContext('2d')
    const grainPat = ctx.createPattern(grainCanvas, 'repeat')

    const p = Math.max(0, Math.min(1, t / Math.max(0.1, duration)))
    const e = easeInOut(p)

    // 2.5D Multiplane Camera Curve: dramatic push-in + gentle upward drift toward Gojo
    const baseZoom = 1.0 + 0.20 * e
    const basePanX = (-24 + 42 * e) + Math.sin(t * 1.4) * 5
    const basePanY = (24 - 46 * e) + Math.cos(t * 1.1) * 4

    const applyPlane = (depth, drawFn) => {
      const planeZoom = 1 + (baseZoom - 1) * (0.28 + depth * 0.72)
      ctx.save()
      ctx.translate(STAGE_W * 0.5 + basePanX * depth, STAGE_H * 0.48 + basePanY * depth)
      ctx.scale(planeZoom, planeZoom)
      ctx.translate(-STAGE_W * 0.5, -STAGE_H * 0.48)
      drawFn()
      ctx.restore()
    }

    ctx.clearRect(0, 0, STAGE_W, STAGE_H)

    // PLANE 0: Painted Watercolor Background (0.45x depth) + Drifting Golden Sunbeams
    applyPlane(0.45, () => {
      ctx.drawImage(bgImg, -54, -96, STAGE_W + 108, STAGE_H + 192)
      ctx.save()
      const beamShift = Math.sin(t * 0.8) * 35
      const bgGrad = ctx.createLinearGradient(120 + beamShift, 0, 760 + beamShift, 1380)
      bgGrad.addColorStop(0, 'rgba(255, 244, 198, 0.24)')
      bgGrad.addColorStop(0.55, 'rgba(255, 224, 158, 0.10)')
      bgGrad.addColorStop(1, 'rgba(255, 200, 120, 0)')
      ctx.fillStyle = bgGrad
      ctx.beginPath()
      ctx.moveTo(60 + beamShift, -60)
      ctx.lineTo(390 + beamShift, -60)
      ctx.lineTo(940 + beamShift, 1460)
      ctx.lineTo(290 + beamShift, 1460)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    })

    // Gojo levitation kinematics (smooth bob + elastic Cuphead breath + slight swagger tilt)
    const floatY = Math.sin(t * 2.8) * 16 - 38
    const squash = Math.sin(t * 5.6) * 0.015
    const tilt = Math.sin(t * 1.9) * 0.022
    const charScale = 0.90

    // PLANE 1: Dynamic Ground Shadow on Cobblestone Path (reacts to levitation height!)
    applyPlane(0.85, () => {
      const heightFactor = Math.max(0.65, 1 + floatY / 180)
      ctx.save()
      ctx.fillStyle = `rgba(38, 22, 16, ${(0.34 * heightFactor).toFixed(3)})`
      ctx.beginPath()
      ctx.ellipse(518, 1592, 165 * heightFactor, 32 * heightFactor, 0.02, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    })

    // PLANE 2: Hand-Inked Cuphead Gojo Sprite (10fps Cel Boil) + Hollow Purple Vortex (1.0x depth)
    const boilIdx = Math.floor(t * 10) % 3
    celCtx.clearRect(0, 0, STAGE_W, STAGE_H)
    celCtx.save()
    celCtx.translate(540, 960 + floatY)
    celCtx.rotate(tilt)
    celCtx.scale(charScale * (1 + squash), charScale * (1 - squash))
    celCtx.translate(-540, -960)
    celCtx.drawImage(charBoilFrames[boilIdx], 0, 0, STAGE_W, STAGE_H)
    // Anchor Hollow Purple directly above Gojo's upturned white-gloved palm (182, 505 in sprite coords!)
    drawHollowPurpleVortex(celCtx, 182, 505, t)
    celCtx.restore()

    applyPlane(1.0, () => {
      // Glass-plate acetate cel shadow
      ctx.save()
      try { ctx.filter = 'blur(5px)' } catch {}
      ctx.globalAlpha = 0.24
      ctx.drawImage(celLayer, 8, 10)
      ctx.restore()
      ctx.drawImage(celLayer, 0, 0)

      // Ambient drifting sunlit / mystic motes around character plane
      ctx.save()
      for (let i = 0; i < 16; i++) {
        const mx = ((i * 197 + t * (i % 2 === 0 ? 18 : -14)) % (STAGE_W + 80)) - 40
        const my = STAGE_H - ((i * 251 + t * (28 + (i % 5) * 11)) % (STAGE_H + 80))
        const a = 0.25 + 0.45 * Math.sin(t * 2.5 + i)
        ctx.fillStyle = i % 3 === 0 ? `rgba(218, 168, 255, ${a.toFixed(2)})` : `rgba(255, 242, 195, ${a.toFixed(2)})`
        ctx.beginPath()
        ctx.arc(mx, my, 2.2 + (i % 3) * 1.3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    })

    // PLANE 3: Softly Defocused Foreground Daisies & Leaves (1.48x Parallax Depth!)
    applyPlane(1.48, () => {
      ctx.drawImage(fgBlurred, -32, -20, STAGE_W + 64, STAGE_H + 64)
    })

    // PLANE 4: 1930s Optical Lens Halation, Cellulose Film Grain & Sepia Vignette
    bloomCtx.drawImage(canvas, 0, 0, 270, 480)
    ctx.save()
    try { ctx.filter = 'blur(10px)' } catch {}
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = 0.13
    ctx.drawImage(bloomSmall, 0, 0, STAGE_W, STAGE_H)
    ctx.restore()

    if (grainPat) {
      ctx.save()
      ctx.globalCompositeOperation = 'multiply'
      ctx.globalAlpha = 0.34
      const gx = (boilIdx * 53) % 128
      const gy = (boilIdx * 79) % 128
      ctx.translate(-gx, -gy)
      ctx.fillStyle = grainPat
      ctx.fillRect(0, 0, STAGE_W + 256, STAGE_H + 256)
      ctx.restore()
    }

    // Subtle vintage film dust & warm corner vignette
    const vg = ctx.createRadialGradient(STAGE_W * 0.5, STAGE_H * 0.46, STAGE_W * 0.34, STAGE_W * 0.5, STAGE_H * 0.48, STAGE_H * 0.68)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(0.76, 'rgba(38, 20, 14, 0.10)')
    vg.addColorStop(1, 'rgba(18, 9, 7, 0.50)')
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)

    // Classic 1930s Iris-In Opening (0..0.42s)
    if (t < 0.42) {
      const k = easeOutCubic(t / 0.42)
      const maxR = Math.hypot(STAGE_W, STAGE_H) * 0.62
      const r = Math.max(8, 24 + (maxR - 24) * k)
      ctx.save()
      ctx.fillStyle = '#070608'
      ctx.beginPath()
      ctx.rect(0, 0, STAGE_W, STAGE_H)
      ctx.arc(540, 820, r, 0, Math.PI * 2, true)
      ctx.fill('evenodd')
      ctx.strokeStyle = '#F6ECD4'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(540, 820, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }
}
