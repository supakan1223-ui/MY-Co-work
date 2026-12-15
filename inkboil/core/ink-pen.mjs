// Procedural Hand-Inked Brush, Cross-Hatching & Paper Texture Engine
// Designed for 10fps On-Twos cel line boil over smooth 30fps 2.5D camera motion.

export function getBoilFrame(t, boilFps = 10) {
  return Math.floor(Math.max(0, t) * boilFps) % 3
}

export function hash2D(x, y = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) ^ 0x5bd1e995
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

export function signedNoise(seed, idx, boil = 0) {
  return (hash2D(seed * 97 + idx * 13, boil * 53 + idx) - 0.5) * 2
}

export function createPenState(t = 0, inkColor = '#171210', boilAmp = 1.35) {
  return {
    t,
    boil: getBoilFrame(t, 10),
    inkColor,
    boilAmp,
  }
}

// Trace a polygon/polyline path onto ctx with subtle organic wobble
export function traceWobblyPoly(ctx, pts, { closed = false, seed = 1, boil = 0, amp = 1.2, stepLen = 18 } = {}) {
  if (!pts || pts.length < 2) return
  const out = []
  const count = closed ? pts.length : pts.length - 1
  for (let i = 0; i < count; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len = Math.hypot(dx, dy)
    const segs = Math.max(1, Math.min(20, Math.round(len / stepLen)))
    const nx = len > 0.001 ? -dy / len : 0
    const ny = len > 0.001 ? dx / len : 0
    for (let s = 0; s < segs; s++) {
      const u = s / segs
      const j = (s === 0 ? 0.35 : 1) * signedNoise(seed + i * 7, s, boil) * amp
      out.push([a[0] + dx * u + nx * j, a[1] + dy * u + ny * j])
    }
  }
  if (!closed) out.push(pts[pts.length - 1])

  ctx.beginPath()
  ctx.moveTo(out[0][0], out[0][1])
  for (let i = 1; i < out.length; i++) {
    const prev = out[i - 1]
    const cur = out[i]
    const mx = (prev[0] + cur[0]) * 0.5
    const my = (prev[1] + cur[1]) * 0.5
    ctx.quadraticCurveTo(prev[0], prev[1], mx, my)
  }
  if (closed) ctx.closePath()
  else {
    const last = out[out.length - 1]
    ctx.lineTo(last[0], last[1])
  }
}

export function traceOrganicEllipse(ctx, cx, cy, rx, ry, { rot = 0, seed = 1, boil = 0, amp = 1.2, steps = 20 } = {}) {
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  const pts = []
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const wob = 1 + signedNoise(seed, i, boil) * (amp / Math.max(18, (rx + ry) * 0.5)) * 0.65
    const lx = Math.cos(a) * rx * wob
    const ly = Math.sin(a) * ry * wob
    pts.push([cx + lx * cos - ly * sin, cy + lx * sin + ly * cos])
  }
  ctx.beginPath()
  const firstMidX = (pts[pts.length - 1][0] + pts[0][0]) * 0.5
  const firstMidY = (pts[pts.length - 1][1] + pts[0][1]) * 0.5
  ctx.moveTo(firstMidX, firstMidY)
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i]
    const nxt = pts[(i + 1) % pts.length]
    ctx.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) * 0.5, (cur[1] + nxt[1]) * 0.5)
  }
  ctx.closePath()
}

export function inkLine(ctx, x1, y1, x2, y2, pen, { width = 4, color = pen?.inkColor || '#171210', seed = 11, amp = pen?.boilAmp ?? 1.2, underSketch = false } = {}) {
  const boil = pen?.boil ?? 0
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (underSketch) {
    traceWobblyPoly(ctx, [[x1 - 1, y1 + 1], [x2 + 1, y2 - 1]], { seed: seed + 99, boil, amp: amp * 1.3 })
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.22
    ctx.lineWidth = Math.max(1.2, width * 0.55)
    ctx.stroke()
  }
  traceWobblyPoly(ctx, [[x1, y1], [x2, y2]], { seed, boil, amp })
  ctx.globalAlpha = 1
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
  ctx.restore()
}

export function inkPolyline(ctx, pts, pen, { closed = false, width = 4, color = pen?.inkColor || '#171210', seed = 21, amp = pen?.boilAmp ?? 1.2, fill = null } = {}) {
  const boil = pen?.boil ?? 0
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  traceWobblyPoly(ctx, pts, { closed, seed, boil, amp })
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (width > 0) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.restore()
}

export function inkBezier(ctx, x0, y0, cx1, cy1, cx2, cy2, x1, y1, pen, { width = 4, color = pen?.inkColor || '#171210', seed = 31, amp = pen?.boilAmp ?? 1.0 } = {}) {
  const boil = pen?.boil ?? 0
  const steps = 10
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const inv = 1 - u
    const px = inv * inv * inv * x0 + 3 * inv * inv * u * cx1 + 3 * inv * u * u * cx2 + u * u * u * x1
    const py = inv * inv * inv * y0 + 3 * inv * inv * u * cy1 + 3 * inv * u * u * cy2 + u * u * u * y1
    pts.push([px, py])
  }
  inkPolyline(ctx, pts, pen, { closed: false, width, color, seed, amp })
}

export function inkRect(ctx, x, y, w, h, pen, opts = {}) {
  inkPolyline(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], pen, { closed: true, ...opts })
}

export function inkEllipse(ctx, cx, cy, rx, ry, pen, { rot = 0, width = 4, color = pen?.inkColor || '#171210', seed = 41, amp = pen?.boilAmp ?? 1.2, fill = null } = {}) {
  const boil = pen?.boil ?? 0
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  traceOrganicEllipse(ctx, cx, cy, rx, ry, { rot, seed, boil, amp })
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (width > 0) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.restore()
}

// Clipped Hollow Knight / vintage comic cross-hatching inside a bounding region
export function crossHatch(ctx, x, y, w, h, { angle = -0.65, spacing = 11, color = '#120F18', alpha = 0.28, lineWidth = 1.6, cross = false, seed = 77, boil = 0 } = {}) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.globalAlpha = alpha
  ctx.lineWidth = lineWidth
  ctx.lineCap = 'round'
  const cx = x + w * 0.5
  const cy = y + h * 0.5
  const diag = Math.hypot(w, h) * 0.62
  const drawPass = (ang, passSeed) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(ang)
    let idx = 0
    for (let pos = -diag; pos <= diag; pos += spacing) {
      const jit = signedNoise(passSeed, idx++, boil) * 1.4
      ctx.beginPath()
      ctx.moveTo(-diag, pos + jit)
      ctx.quadraticCurveTo(0, pos - jit * 0.7, diag, pos + jit * 0.5)
      ctx.stroke()
    }
    ctx.restore()
  }
  drawPass(angle, seed)
  if (cross) drawPass(angle + Math.PI * 0.45, seed + 404)
  ctx.restore()
}

// Illustrated 2-tone cel fill + directional shadow wedge + cross-hatch + rim light + hand-inked outline
export function shadedFill(ctx, drawPathFn, bounds, pen, {
  base = '#E88B38',
  shadow = '#B4561D',
  rim = 'rgba(255, 245, 214, 0.42)',
  inkColor = pen?.inkColor || '#171210',
  inkWidth = 4.5,
  hatch = true,
  hatchCross = false,
  hatchAlpha = 0.24,
  lightDir = -1, // -1 = light from top-left, +1 = light from top-right
  underSketch = true,
  seed = 55,
} = {}) {
  const { x, y, w, h } = bounds
  const boil = pen?.boil ?? 0

  ctx.save()
  drawPathFn()
  ctx.fillStyle = base
  ctx.fill()

  // Clip interior for shadow + cross-hatch + rim light
  ctx.save()
  drawPathFn()
  ctx.clip()

  // Shadow crescent on opposite side of light
  if (shadow) {
    ctx.fillStyle = shadow
    ctx.beginPath()
    const sx = lightDir < 0 ? x + w * 0.68 : x + w * 0.32
    ctx.ellipse(sx, y + h * 0.66, w * 0.62, h * 0.58, lightDir * -0.25, 0, Math.PI * 2)
    ctx.globalAlpha = 0.52
    ctx.fill()
    ctx.globalAlpha = 1
  }

  // Hollow Knight / Comic ink cross-hatching on shadow side
  if (hatch) {
    const hx = lightDir < 0 ? x + w * 0.38 : x
    crossHatch(ctx, hx, y + h * 0.2, w * 0.65, h * 0.85, {
      angle: lightDir < 0 ? -0.68 : 0.68,
      spacing: Math.max(7, Math.min(13, Math.round(w / 14))),
      color: inkColor,
      alpha: hatchAlpha,
      lineWidth: 1.4,
      cross: hatchCross,
      seed,
      boil,
    })
  }

  // Soft directional rim highlight
  if (rim) {
    ctx.strokeStyle = rim
    ctx.lineWidth = Math.max(3, inkWidth * 1.25)
    ctx.lineCap = 'round'
    ctx.beginPath()
    const rx = lightDir < 0 ? x + w * 0.24 : x + w * 0.76
    ctx.arc(rx, y + h * 0.34, Math.min(w, h) * 0.36, lightDir < 0 ? Math.PI * 0.95 : -Math.PI * 0.45, lightDir < 0 ? Math.PI * 1.55 : Math.PI * 0.05)
    ctx.stroke()
  }

  ctx.restore() // release clip

  // Subtle under-sketch pencil/ink pass
  if (underSketch && inkWidth > 0) {
    ctx.save()
    ctx.translate(signedNoise(seed + 3, 1, boil) * 1.4, signedNoise(seed + 7, 2, boil) * 1.4)
    drawPathFn()
    ctx.strokeStyle = inkColor
    ctx.globalAlpha = 0.22
    ctx.lineWidth = Math.max(1.2, inkWidth * 0.48)
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()
  }

  // Main hand-inked outline
  if (inkWidth > 0) {
    drawPathFn()
    ctx.strokeStyle = inkColor
    ctx.lineWidth = inkWidth
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  ctx.restore()
}

// Pre-bake tileable watercolor paper texture once for fast Termux compositing
export function createPaperGrainCanvas(size = 256) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')
  const img = g.createImageData(size, size)
  const d = img.data
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const n1 = hash2D(x, y)
      const n2 = hash2D(x >> 2, y >> 2)
      const fiber = Math.sin((x + y * 0.5) * 0.25) * 8
      const v = Math.max(0, Math.min(255, Math.round(232 + (n1 - 0.5) * 30 + (n2 - 0.5) * 18 + fiber)))
      d[i] = v
      d[i + 1] = Math.max(0, v - 5)
      d[i + 2] = Math.max(0, v - 14)
      d[i + 3] = 36
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

// 1930s film grain + subtle vertical projector scratches
export function drawFilmOverlay(ctx, w, h, t, { grainPattern = null, darkMood = false, gateWeave = true } = {}) {
  const boil = getBoilFrame(t, 12)
  ctx.save()
  if (grainPattern) {
    ctx.globalCompositeOperation = darkMood ? 'screen' : 'multiply'
    ctx.globalAlpha = darkMood ? 0.14 : 0.34
    const ox = (boil * 47) % 128
    const oy = (boil * 73) % 128
    ctx.translate(-ox, -oy)
    ctx.fillStyle = grainPattern
    ctx.fillRect(0, 0, w + 256, h + 256)
  }
  ctx.restore()

  // Occasional subtle 1930s cel dust/scratches
  ctx.save()
  const f = Math.floor(t * 24)
  ctx.strokeStyle = darkMood ? 'rgba(220, 232, 255, 0.10)' : 'rgba(40, 28, 18, 0.08)'
  ctx.lineWidth = 1.4
  for (let i = 0; i < 3; i++) {
    if (hash2D(f, i * 19) > 0.58) {
      const sx = hash2D(f + 7, i * 31) * w
      const sy = hash2D(f + 13, i * 41) * h * 0.7
      const len = 50 + hash2D(f, i * 97) * 160
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + (hash2D(f, i) - 0.5) * 4, sy + len)
      ctx.stroke()
    }
  }
  // Tiny dust specks
  ctx.fillStyle = darkMood ? 'rgba(255, 240, 200, 0.14)' : 'rgba(30, 20, 12, 0.12)'
  for (let i = 0; i < 6; i++) {
    if (hash2D(f * 3, i * 29) > 0.65) {
      const dx = hash2D(f, i * 53) * w
      const dy = hash2D(f + 11, i * 67) * h
      ctx.beginPath()
      ctx.arc(dx, dy, 1.5 + hash2D(f, i) * 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (gateWeave) {
    // Soft outer rounded projector frame edges (subtle Cuphead / vintage theater touch)
    ctx.strokeStyle = 'rgba(10, 8, 8, 0.45)'
    ctx.lineWidth = 16
    ctx.strokeRect(0, 0, w, h)
  }
  ctx.restore()
}
