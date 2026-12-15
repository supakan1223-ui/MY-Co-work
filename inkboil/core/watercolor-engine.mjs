// 100% Pure-Code Procedural Watercolor Physics + 1930s Cuphead Dip-Pen Ink Engine
// Zero AI generation, zero external images.
// Uses rotated multi-octave fBm paper/pigment fields (zero grid artifacts),
// capillary wet-edge rings, and proper painter-order wash+ink occlusion.

export const WASH_W = 540
export const WASH_H = 960
export const OUT_W = 1080
export const OUT_H = 1920

export function hash2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) ^ 0x5bd1e995
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

function smoothNoise(x, y, seed = 0) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  // Quintic smoothstep eliminates bilinear grid artifacts!
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10)
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
  const n00 = hash2(xi + seed, yi - seed)
  const n10 = hash2(xi + 1 + seed, yi - seed)
  const n01 = hash2(xi + seed, yi + 1 - seed)
  const n11 = hash2(xi + 1 + seed, yi + 1 - seed)
  return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v
}

// Rotated multi-octave fBm (each octave rotated so no axis-aligned grid ever appears)
function fbm(x, y, octaves = 4, seed = 0) {
  let val = 0
  let amp = 0.5
  let rx = x
  let ry = y
  let norm = 0
  const cosA = 0.8
  const sinA = 0.6
  for (let i = 0; i < octaves; i++) {
    val += smoothNoise(rx, ry, seed + i * 37) * amp
    norm += amp
    amp *= 0.52
    const nx = (rx * cosA - ry * sinA) * 2.03
    const ny = (rx * sinA + ry * cosA) * 2.03
    rx = nx
    ry = ny
  }
  return val / norm
}

function hexRgb(hex) {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t))
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
}

export function createPaperField() {
  const n = WASH_W * WASH_H
  const tooth = new Float32Array(n)
  const cloud = new Float32Array(n)
  const fine = new Float32Array(n)
  for (let y = 0; y < WASH_H; y++) {
    for (let x = 0; x < WASH_W; x++) {
      const i = y * WASH_W + x
      const coarse = fbm(x * 0.08, y * 0.08, 3, 11)
      const grain = fbm(x * 0.38, y * 0.38, 2, 53)
      tooth[i] = Math.max(0, Math.min(1, coarse * 0.45 + grain * 0.45 + hash2(x, y) * 0.1))
      cloud[i] = fbm(x * 0.018, y * 0.018, 4, 79)
      fine[i] = hash2(x * 7, y * 13)
    }
  }
  return { tooth, cloud, fine }
}

export function sampleCatmullRom(pts, closed = false, stepsPerSeg = 14) {
  if (!pts || pts.length < 2) return pts || []
  const out = []
  const n = pts.length
  const get = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))])
  const segs = closed ? n : n - 1
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1)
    const p1 = get(i)
    const p2 = get(i + 1)
    const p3 = get(i + 2)
    const count = i === segs - 1 && !closed ? stepsPerSeg + 1 : stepsPerSeg
    for (let s = 0; s < count; s++) {
      const t = s / stepsPerSeg
      const t2 = t * t
      const t3 = t2 * t
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ])
    }
  }
  return out
}

export function traceCurve(ctx, pts, closed = true, steps = 12) {
  const s = sampleCatmullRom(pts, closed, steps)
  if (!s.length) return
  ctx.beginPath()
  ctx.moveTo(s[0][0], s[0][1])
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0], s[i][1])
  if (closed) ctx.closePath()
}

export function inkRibbon(ctx, pts, widthFn, color = '#221610', closed = false, steps = 14) {
  const s = sampleCatmullRom(pts, closed, steps)
  if (s.length < 2) return
  const n = s.length
  const left = []
  const right = []
  for (let i = 0; i < n; i++) {
    const prev = s[closed ? (i - 1 + n) % n : Math.max(0, i - 1)]
    const next = s[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]
    let dx = next[0] - prev[0]
    let dy = next[1] - prev[1]
    const len = Math.hypot(dx, dy) || 1
    dx /= len
    dy /= len
    const u = i / Math.max(1, n - 1)
    const halfW = Math.max(0.35, (typeof widthFn === 'function' ? widthFn(u, i, n) : widthFn) * 0.5)
    left.push([s[i][0] - dy * halfW, s[i][1] + dx * halfW])
    right.push([s[i][0] + dy * halfW, s[i][1] - dx * halfW])
  }
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(left[0][0], left[0][1])
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1])
  if (closed) {
    ctx.closePath()
    ctx.moveTo(right[right.length - 1][0], right[right.length - 1][1])
    for (let i = right.length - 2; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1])
    ctx.closePath()
    ctx.fill('evenodd')
  } else {
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1])
    ctx.closePath()
    ctx.fill()
    const w0 = Math.max(0.4, (typeof widthFn === 'function' ? widthFn(0, 0, n) : widthFn) * 0.5)
    const w1 = Math.max(0.4, (typeof widthFn === 'function' ? widthFn(1, n - 1, n) : widthFn) * 0.5)
    ctx.beginPath()
    ctx.arc(s[0][0], s[0][1], w0, 0, Math.PI * 2)
    ctx.arc(s[n - 1][0], s[n - 1][1], w1, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export function createWatercolorPainter(field) {
  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = WASH_W
  maskCanvas.height = WASH_H
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true })

  const blurCanvas = document.createElement('canvas')
  blurCanvas.width = WASH_W
  blurCanvas.height = WASH_H
  const blurCtx = blurCanvas.getContext('2d', { willReadFrequently: true })

  const outCanvas = document.createElement('canvas')
  outCanvas.width = WASH_W
  outCanvas.height = WASH_H
  const outCtx = outCanvas.getContext('2d')

  return function paintWash(targetCtx, drawFn1080, {
    light = '#FAF0D6',
    mid = '#E5BE8A',
    dark = '#B8744B',
    edgeDark = null,
    opacity = 0.94,
    granulation = 0.24,
    edgeStrength = 0.5,
    bloomSeed = 1,
    gradDir = 'vertical',
    gradBounds = [0, 0, OUT_W, OUT_H],
  }) {
    maskCtx.clearRect(0, 0, WASH_W, WASH_H)
    maskCtx.save()
    maskCtx.scale(0.5, 0.5)
    maskCtx.fillStyle = '#FFFFFF'
    drawFn1080(maskCtx)
    maskCtx.restore()

    blurCtx.clearRect(0, 0, WASH_W, WASH_H)
    blurCtx.save()
    try { blurCtx.filter = 'blur(3.2px)' } catch {}
    blurCtx.drawImage(maskCanvas, 0, 0)
    blurCtx.restore()

    const mData = maskCtx.getImageData(0, 0, WASH_W, WASH_H).data
    const bData = blurCtx.getImageData(0, 0, WASH_W, WASH_H).data
    const outImg = outCtx.createImageData(WASH_W, WASH_H)
    const o = outImg.data

    const cL = hexRgb(light)
    const cM = hexRgb(mid)
    const cD = hexRgb(dark)
    const cEdge = hexRgb(edgeDark || dark)

    const gx0 = gradBounds[0] * 0.5
    const gy0 = gradBounds[1] * 0.5
    const gw = Math.max(1, (gradBounds[2] - gradBounds[0]) * 0.5)
    const gh = Math.max(1, (gradBounds[3] - gradBounds[1]) * 0.5)
    const cloudShift = (bloomSeed * 71) % 300

    for (let y = 0; y < WASH_H; y++) {
      for (let x = 0; x < WASH_W; x++) {
        const p = y * WASH_W + x
        const idx = p * 4
        const ma = mData[idx + 3] / 255
        if (ma < 0.015) continue
        const ba = bData[idx + 3] / 255

        const edge = Math.max(0, Math.min(1, (ma - ba * 0.88) * 2.8)) * edgeStrength
        const cloudIdx = ((y + cloudShift) % WASH_H) * WASH_W + ((x + cloudShift * 2) % WASH_W)
        const cNoise = field.cloud[cloudIdx]
        const tooth = field.tooth[p]

        let gT = 0.5
        if (gradDir === 'vertical') gT = (y - gy0) / gh
        else if (gradDir === 'diagonal') gT = ((x - gx0) / gw) * 0.5 + ((y - gy0) / gh) * 0.5
        else {
          const dx = (x - (gx0 + gw * 0.5)) / (gw * 0.5)
          const dy = (y - (gy0 + gh * 0.5)) / (gh * 0.5)
          gT = Math.hypot(dx, dy) * 0.75
        }
        const tone = Math.max(0, Math.min(1, gT * 0.68 + cNoise * 0.44 - 0.14))
        let rgb = tone < 0.5 ? mixRgb(cL, cM, tone * 2) : mixRgb(cM, cD, (tone - 0.5) * 2)

        const granShift = (0.5 - tooth) * granulation
        if (granShift > 0) rgb = mixRgb(rgb, cD, granShift)
        else rgb = mixRgb(rgb, [252, 245, 228], -granShift * 0.6)

        if (edge > 0.02) rgb = mixRgb(rgb, cEdge, edge * 0.82)

        const alpha = Math.max(0, Math.min(1, ma * opacity * (0.88 + (1 - tooth) * 0.15 + edge * 0.22)))
        o[idx] = rgb[0]
        o[idx + 1] = rgb[1]
        o[idx + 2] = rgb[2]
        o[idx + 3] = Math.round(alpha * 255)
      }
    }
    outCtx.putImageData(outImg, 0, 0)
    targetCtx.save()
    targetCtx.drawImage(outCanvas, 0, 0, OUT_W, OUT_H)
    targetCtx.restore()
  }
}

export function buildTubePoly(pts, widths, steps = 16) {
  const s = sampleCatmullRom(pts, false, steps)
  const n = s.length
  const left = []
  const right = []
  for (let i = 0; i < n; i++) {
    const prev = s[Math.max(0, i - 1)]
    const next = s[Math.min(n - 1, i + 1)]
    let dx = next[0] - prev[0]
    let dy = next[1] - prev[1]
    const len = Math.hypot(dx, dy) || 1
    dx /= len
    dy /= len
    const u = i / Math.max(1, n - 1)
    const r = (widths[0] * (1 - u) + widths[1] * u) * 0.5
    left.push([s[i][0] - dy * r, s[i][1] + dx * r])
    right.push([s[i][0] + dy * r, s[i][1] - dx * r])
  }
  return { poly: [...left, ...right.reverse()], left, right }
}

export function drawPaintedPiece(targetCtx, paintWash, pts, washOpts, inkWidthFn = 3.5, inkColor = '#291B14', closed = true) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of pts) {
    if (p[0] < minX) minX = p[0]
    if (p[1] < minY) minY = p[1]
    if (p[0] > maxX) maxX = p[0]
    if (p[1] > maxY) maxY = p[1]
  }
  paintWash(targetCtx, (c) => { traceCurve(c, pts, closed, 14); c.fill() }, {
    opacity: 0.98,
    granulation: 0.18,
    edgeStrength: 0.42,
    gradDir: 'diagonal',
    gradBounds: [minX, minY, maxX, maxY],
    ...washOpts,
  })
  if (inkWidthFn) inkRibbon(targetCtx, pts, inkWidthFn, inkColor, closed, 14)
}

export function paintInkwellWatercolorBackdrop(ctx, paintWash, {
  skyLight = '#F7E7C6',
  skyMid = '#F2CFA0',
  skyDark = '#E4AC82',
  cloudLight = '#FFFDF5',
  cloudMid = '#F7EBD2',
  cloudDark = '#E2B896',
  shadowCx = 528,
  shadowCy = 1492,
  shadowRx = 190,
} = {}) {
  const SEPIA = '#291B14'
  const drawPiece = (pts, washOpts, inkW = 3.5, inkC = SEPIA, closed = true) =>
    drawPaintedPiece(ctx, paintWash, pts, washOpts, inkW, inkC, closed)

  // 0. Warm Ivory Cold-Press Paper Base
  ctx.fillStyle = '#F6EBCE'
  ctx.fillRect(0, 0, OUT_W, OUT_H)

  // 1. Wet-on-Wet Sky Wash
  paintWash(ctx, (c) => { c.fillRect(0, 0, OUT_W, 1180) }, {
    light: skyLight,
    mid: skyMid,
    dark: skyDark,
    opacity: 0.95,
    granulation: 0.20,
    edgeStrength: 0.10,
    bloomSeed: 5,
    gradDir: 'vertical',
    gradBounds: [0, 0, OUT_W, 1100],
  })

  // 2. Fluffy Watercolor Cumulus Clouds
  const paintCloud = (cx, cy, sc, seed) => {
    const pts = [
      [cx - 170 * sc, cy + 20 * sc], [cx - 140 * sc, cy - 34 * sc], [cx - 72 * sc, cy - 42 * sc],
      [cx - 12 * sc, cy - 72 * sc], [cx + 68 * sc, cy - 52 * sc], [cx + 148 * sc, cy - 22 * sc],
      [cx + 185 * sc, cy + 24 * sc], [cx + 75 * sc, cy + 38 * sc], [cx - 60 * sc, cy + 36 * sc],
    ]
    paintWash(ctx, (c) => { traceCurve(c, pts, true, 10); c.fill() }, {
      light: cloudLight, mid: cloudMid, dark: cloudDark, edgeDark: '#C89878',
      opacity: 0.90, granulation: 0.16, edgeStrength: 0.42, bloomSeed: seed,
      gradDir: 'vertical', gradBounds: [cx - 185 * sc, cy - 72 * sc, cx + 185 * sc, cy + 38 * sc],
    })
    inkRibbon(ctx, pts.slice(0, 7), (u) => 1.8 * Math.sin(u * Math.PI) + 0.4, 'rgba(130, 82, 54, 0.34)', false, 8)
  }
  paintCloud(235, 225, 1.15, 14)
  paintCloud(765, 315, 0.98, 29)
  paintCloud(460, 445, 0.72, 41)

  // 3. Far Hazy Sage-Blue Hills
  const farHill = [[-60, 895], [220, 775], [530, 835], [840, 750], [1140, 845], [1140, 1280], [-60, 1280]]
  paintWash(ctx, (c) => { traceCurve(c, farHill, true, 14); c.fill() }, {
    light: '#B5C6AD', mid: '#8CA68C', dark: '#678472',
    opacity: 0.88, granulation: 0.24, edgeStrength: 0.35, bloomSeed: 62,
    gradDir: 'vertical', gradBounds: [0, 745, OUT_W, 1140],
  })

  // 4. Midground Sunlit Meadow Hills
  const midHill = [[-80, 1015], [190, 955], [520, 1018], [860, 922], [1160, 985], [1160, 1960], [-80, 1960]]
  paintWash(ctx, (c) => { traceCurve(c, midHill, true, 16); c.fill() }, {
    light: '#98B464', mid: '#6E9149', dark: '#426434', edgeDark: '#35542B',
    opacity: 0.96, granulation: 0.28, edgeStrength: 0.38, bloomSeed: 88,
    gradDir: 'vertical', gradBounds: [0, 920, OUT_W, 1920],
  })
  inkRibbon(ctx, [[-40, 1005], [190, 955], [460, 1006]], 2.2, 'rgba(56, 78, 40, 0.42)', false, 10)
  inkRibbon(ctx, [[620, 995], [860, 922], [1120, 976]], 2.2, 'rgba(56, 78, 40, 0.42)', false, 10)

  // 5. Crooked Timber-Frame Storybook Cottage
  for (let s = 0; s < 3; s++) {
    const sx = 206 + s * 20
    const sy = 590 - s * 54
    const r = 22 + s * 10
    const sp = [[sx - r, sy], [sx - r * 0.4, sy - r * 0.7], [sx + r * 0.8, sy - r * 0.5], [sx + r, sy + r * 0.2], [sx, sy + r * 0.5]]
    paintWash(ctx, (c) => { traceCurve(c, sp, true, 8); c.fill() }, {
      light: '#FFFDF7', mid: '#F4E8CE', dark: '#E2CFB0', opacity: 0.70 - s * 0.14, granulation: 0.18, edgeStrength: 0.35, bloomSeed: 110 + s,
      gradDir: 'radial', gradBounds: [sx - r, sy - r, sx + r, sy + r],
    })
  }
  const chimPts = [[178, 800], [172, 650], [238, 646], [244, 800]]
  drawPiece(chimPts, { light: '#CF7A59', mid: '#AE543C', dark: '#7D3526', bloomSeed: 103 }, 3.2, SEPIA)
  inkRibbon(ctx, [[180, 695], [235, 692]], 2.0, SEPIA, false, 4)
  inkRibbon(ctx, [[182, 740], [238, 738]], 2.0, SEPIA, false, 4)

  const wallPts = [[24, 895], [308, 868], [326, 1112], [18, 1126]]
  drawPiece(wallPts, { light: '#F8ECD0', mid: '#E4C796', dark: '#B98C5E', bloomSeed: 120 }, 3.6, SEPIA)
  drawPiece([[24, 926], [176, 912], [312, 920], [312, 938], [176, 930], [22, 944]],
    { light: '#8E5A38', mid: '#6E4227', dark: '#4B2A18', bloomSeed: 123 }, 2.6, SEPIA)

  const winPts = [[78, 1018], [82, 964], [122, 946], [158, 966], [154, 1020]]
  drawPiece(winPts, { light: '#FFF3B0', mid: '#F6CE65', dark: '#D69934', bloomSeed: 135, gradDir: 'radial' }, 2.8, SEPIA)
  inkRibbon(ctx, [[118, 948], [118, 1018]], 2.2, SEPIA, false, 4)
  inkRibbon(ctx, [[80, 984], [156, 984]], 2.2, SEPIA, false, 4)

  const doorPts = [[198, 1118], [202, 992], [244, 972], [278, 996], [282, 1114]]
  drawPiece(doorPts, { light: '#9B603C', mid: '#794629', dark: '#4D2B19', bloomSeed: 138 }, 3.2, SEPIA)
  inkRibbon(ctx, [[226, 986], [228, 1112]], 1.8, SEPIA, false, 4)
  inkRibbon(ctx, [[254, 986], [256, 1112]], 1.8, SEPIA, false, 4)

  const roofPts = [[-22, 932], [58, 834], [156, 738], [268, 808], [362, 886], [326, 916], [162, 866], [16, 952]]
  drawPiece(roofPts, { light: '#E17A53', mid: '#B64C34', dark: '#75291E', bloomSeed: 130 }, (u) => 3.5 + Math.sin(u * Math.PI * 2) * 1.4, SEPIA)
  inkRibbon(ctx, [[48, 882], [95, 862], [155, 845], [218, 855], [285, 875]], 2.4, SEPIA, false, 8)
  inkRibbon(ctx, [[86, 836], [132, 814], [166, 805], [212, 816], [255, 836]], 2.4, SEPIA, false, 8)
  inkRibbon(ctx, [[122, 790], [158, 774], [198, 790]], 2.2, SEPIA, false, 6)

  for (const ry of [1135, 1168]) {
    const rail = [[8, ry + 6], [130, ry - 12], [260, ry + 14], [260, ry + 26], [130, ry], [8, ry + 18]]
    drawPiece(rail, { light: '#EFE0BE', mid: '#D9C398', dark: '#B0946C', bloomSeed: ry, gradDir: 'vertical' }, 2.2, SEPIA)
  }
  for (let p = 0; p < 6; p++) {
    const px = 28 + p * 44
    const py = 1126 + Math.sin(p * 0.9) * 10
    const lean = (hash2(p, 19) - 0.5) * 8
    const pk = [[px - 9, py + 66], [px - 10 + lean, py - 8], [px + lean, py - 24], [px + 10 + lean, py - 8], [px + 9, py + 66]]
    drawPiece(pk, { light: '#FAF0D6', mid: '#E4D0A8', dark: '#BD9E74', bloomSeed: 150 + p }, 2.4, SEPIA)
  }

  // 6. Winding Hand-Inked Cobblestone Garden Path
  const pathPoly = [[242, 1116], [292, 1112], [510, 1260], [835, 1425], [965, 1890], [120, 1890], [275, 1385], [228, 1215]]
  paintWash(ctx, (c) => { traceCurve(c, pathPoly, true, 14); c.fill() }, {
    light: '#DFCA9E', mid: '#C5A77B', dark: '#9B7D59', opacity: 0.92, granulation: 0.25, edgeStrength: 0.32, bloomSeed: 170,
    gradDir: 'vertical', gradBounds: [120, 1112, 965, 1890],
  })

  for (let row = 0; row < 10; row++) {
    const u = row / 10
    const cy = 1165 + u * 665
    const cols = row < 3 ? 2 : 3
    const pathHalfW = 35 + u * 270
    const pathCenter = 280 + Math.sin(u * 2.1) * 165
    for (let col = 0; col < cols; col++) {
      const cu = (col + 0.5) / cols - 0.5
      const cx = pathCenter + cu * pathHalfW * 1.65 + (hash2(row, col * 17) - 0.5) * (18 + u * 35)
      const sy = cy + (hash2(row * 7, col) - 0.5) * (12 + u * 18)
      const rx = (22 + u * 44) * (0.82 + hash2(row, col * 13) * 0.25)
      const ry = (9 + u * 16) * (0.85 + hash2(row * 3, col) * 0.25)
      const rot = (hash2(row, col * 41) - 0.5) * 0.35
      const stone = []
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2
        const j = 0.84 + hash2(row * 19 + k, col) * 0.28
        const lx = Math.cos(a) * rx * j
        const ly = Math.sin(a) * ry * j
        stone.push([cx + lx * Math.cos(rot) - ly * Math.sin(rot), sy + lx * Math.sin(rot) + ly * Math.cos(rot)])
      }
      drawPiece(stone, {
        light: (row + col) % 3 === 0 ? '#EDE0C2' : '#DFC9A4',
        mid: (row + col) % 2 === 0 ? '#C7AE86' : '#B7A284',
        dark: '#8C7458',
        opacity: 0.88,
        granulation: 0.25,
        edgeStrength: 0.55,
        bloomSeed: 180 + row * 5 + col,
      }, 1.6 + u * 1.3, 'rgba(62, 42, 28, 0.52)')
    }
  }

  // 7. Gnarled Storybook Oak Tree
  const trunkPts = [[838, 1168], [866, 1025], [842, 850], [745, 725], [798, 712], [888, 815], [968, 705], [1005, 728], [935, 875], [962, 1048], [1040, 1178], [925, 1196]]
  drawPiece(trunkPts, { light: '#A8744B', mid: '#7D4E30', dark: '#4A2B1B', bloomSeed: 220, granulation: 0.30 }, (u) => 3.5 + Math.sin(u * Math.PI) * 2.0, SEPIA)
  inkRibbon(ctx, [[890, 1140], [902, 985], [888, 835]], (u) => 3.2 * (1 - u * 0.55), SEPIA, false, 8)
  inkRibbon(ctx, [[932, 1148], [928, 995], [920, 875]], (u) => 2.6 * (1 - u * 0.5), SEPIA, false, 8)

  const canopyOuter = [
    [615, 715], [608, 625], [678, 565], [702, 470], [805, 412], [935, 415],
    [1045, 465], [1120, 560], [1125, 705], [1065, 805], [935, 832], [795, 825], [665, 792],
  ]
  drawPiece(canopyOuter, {
    light: '#C6D97A', mid: '#658D45', dark: '#2D4930', edgeDark: '#233A26', granulation: 0.34, edgeStrength: 0.65, bloomSeed: 255,
  }, (u) => 2.8 + Math.sin(u * Math.PI * 3) * 1.1, '#26331D')

  const paintLeafAccent = (cx, cy, rx, ry, light, mid, dark, seed) => {
    const pts = []
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const r = i % 2 === 0 ? 1.05 : 0.86
      pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r])
    }
    paintWash(ctx, (c) => { traceCurve(c, pts, true, 6); c.fill() }, {
      light, mid, dark, opacity: 0.62, granulation: 0.3, edgeStrength: 0.45, bloomSeed: seed,
      gradDir: 'diagonal', gradBounds: [cx - rx, cy - ry, cx + rx, cy + ry],
    })
  }
  paintLeafAccent(835, 510, 145, 95, '#DDE892', '#A8C464', '#6E9348', 268)
  paintLeafAccent(995, 585, 130, 105, '#B8D06F', '#789E4C', '#446838', 274)
  paintLeafAccent(720, 695, 115, 85, '#99B75E', '#5B8040', '#335232', 281)

  // Soft cast ground shadow under character
  paintWash(ctx, (c) => {
    c.beginPath()
    c.ellipse(shadowCx, shadowCy, shadowRx, 38, 0.03, 0, Math.PI * 2)
    c.fill()
  }, {
    light: '#765A40', mid: '#523B29', dark: '#3B271B', opacity: 0.48, granulation: 0.14, edgeStrength: 0.18, bloomSeed: 310,
    gradDir: 'radial', gradBounds: [shadowCx - shadowRx, shadowCy - 40, shadowCx + shadowRx, shadowCy + 40],
  })
}

export function paintInkwellForegroundAndFinish(ctx, paintWash, field) {
  const fgCanvas = document.createElement('canvas')
  fgCanvas.width = OUT_W
  fgCanvas.height = OUT_H
  const fgCtx = fgCanvas.getContext('2d')

  const leafPts = [
    [[-30, 1900], [65, 1690], [190, 1615], [160, 1755], [50, 1940]],
    [[-20, 1945], [140, 1780], [285, 1750], [215, 1875], [90, 1965]],
    [[1110, 1900], [1005, 1685], [880, 1620], [925, 1775], [1045, 1945]],
    [[1120, 1945], [950, 1795], [815, 1765], [885, 1885], [995, 1965]],
  ]
  leafPts.forEach((pts, i) => {
    drawPaintedPiece(fgCtx, paintWash, pts, {
      light: '#648B44', mid: '#3F6331', dark: '#213B22', bloomSeed: 500 + i,
    }, 3.0, '#1A2616')
  })

  const drawDaisy = (dx, dy, sz, rot, sd) => {
    for (let i = 0; i < 8; i++) {
      const a = rot + (i / 8) * Math.PI * 2 + (hash2(sd, i) - 0.5) * 0.14
      const len = sz * (0.9 + hash2(sd + 9, i) * 0.2)
      const cos = Math.cos(a), sin = Math.sin(a)
      const pt = (lx, ly) => [dx + lx * cos - ly * sin, dy + lx * sin + ly * cos]
      const petal = [pt(0, -4), pt(len * 0.48, -sz * 0.22), pt(len, -sz * 0.06), pt(len * 1.04, sz * 0.06), pt(len * 0.48, sz * 0.22), pt(0, 4)]
      drawPaintedPiece(fgCtx, paintWash, petal, {
        light: '#FFFDF7', mid: '#F5EBD4', dark: '#DCC9A7', bloomSeed: sd + i, gradDir: 'radial',
      }, 2.0, '#3D271B')
    }
    const center = []
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      center.push([dx + Math.cos(a) * sz * 0.24, dy + Math.sin(a) * sz * 0.24])
    }
    drawPaintedPiece(fgCtx, paintWash, center, {
      light: '#F7C95C', mid: '#DF942B', dark: '#A65B17', bloomSeed: sd + 30, gradDir: 'radial',
    }, 2.2, '#3D271B')
  }
  drawDaisy(130, 1755, 64, -0.2, 601)
  drawDaisy(250, 1850, 46, 0.35, 602)
  drawDaisy(945, 1765, 68, 0.18, 603)
  drawDaisy(835, 1865, 48, -0.32, 604)

  ctx.save()
  try { ctx.filter = 'blur(1.8px)' } catch {}
  ctx.drawImage(fgCanvas, 0, 0)
  ctx.restore()

  const paperCanvas = document.createElement('canvas')
  paperCanvas.width = WASH_W
  paperCanvas.height = WASH_H
  const pCtx = paperCanvas.getContext('2d')
  const pImg = pCtx.createImageData(WASH_W, WASH_H)
  for (let i = 0; i < WASH_W * WASH_H; i++) {
    const v = Math.max(198, Math.min(255, Math.round(236 + (field.tooth[i] - 0.5) * 30 + (field.fine[i] - 0.5) * 16)))
    const o = i * 4
    pImg.data[o] = v
    pImg.data[o + 1] = v - 5
    pImg.data[o + 2] = v - 14
    pImg.data[o + 3] = 48
  }
  pCtx.putImageData(pImg, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(paperCanvas, 0, 0, OUT_W, OUT_H)
  ctx.restore()

  const vg = ctx.createRadialGradient(OUT_W * 0.5, OUT_H * 0.48, OUT_W * 0.35, OUT_W * 0.5, OUT_H * 0.5, OUT_H * 0.68)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(0.76, 'rgba(46, 26, 14, 0.10)')
  vg.addColorStop(1, 'rgba(26, 14, 8, 0.48)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, OUT_W, OUT_H)
}

// Render complete 1080x1920 100% Pure-Code Cuphead Watercolor Illustration
export function renderPureCodeWatercolorCuphead(canvas) {
  canvas.width = OUT_W
  canvas.height = OUT_H
  const ctx = canvas.getContext('2d')
  const field = createPaperField()
  const paintWash = createWatercolorPainter(field)

  const CEL_INK = '#1E130E'
  const drawPaintedPieceLocal = (targetCtx, pts, washOpts, inkWidthFn = 3.5, inkColor = CEL_INK, closed = true) =>
    drawPaintedPiece(targetCtx, paintWash, pts, washOpts, inkWidthFn, inkColor, closed)

  paintInkwellWatercolorBackdrop(ctx, paintWash)

  // =====================================================================
  // 8. DYNAMIC STRIDING 1930s CUPHEAD TABBY CAT (Proper Painter's Order!)
  // =====================================================================
  const celCanvas = document.createElement('canvas')
  celCanvas.width = OUT_W
  celCanvas.height = OUT_H
  const cel = celCanvas.getContext('2d')

  const furWash = { light: '#F29D4B', mid: '#DE7B33', dark: '#A84819', edgeDark: '#8C3812', bloomSeed: 400 }
  const gloveWash = { light: '#FFFDF5', mid: '#F4EAD0', dark: '#D5C29F', edgeDark: '#B8A27D', bloomSeed: 420 }
  const bootWash = { light: '#BC5C45', mid: '#963F2E', dark: '#5E2018', edgeDark: '#42140F', bloomSeed: 440 }
  const spatWash = { light: '#FAF0D6', mid: '#E8D6B2', dark: '#BDA67E', bloomSeed: 450 }

  const cx = 525
  const cy = 1485
  const sc = 1.28
  const tx = (pts) => pts.map(([x, y]) => [cx + x * sc, cy + y * sc])
  const sw = (fn) => (typeof fn === 'function' ? (u, i, n) => fn(u, i, n) * sc : fn * sc)

  const paintCelLimb = (pts, widths, washOpts) => {
    const { poly, left, right } = buildTubePoly(pts, widths, 16)
    drawPaintedPieceLocal(cel, poly, washOpts, null)
    inkRibbon(cel, left, (u) => 4.8 + Math.sin(u * Math.PI) * 1.8, CEL_INK, false, 4)
    inkRibbon(cel, right, (u) => 4.8 + Math.sin(u * Math.PI) * 1.8, CEL_INK, false, 4)
  }

  // 1) Tail behind body
  const tail = tx([[72, -165], [168, -172], [248, -245], [272, -330], [238, -356], [212, -308], [156, -225], [64, -212]])
  drawPaintedPieceLocal(cel, tail, { ...furWash, bloomSeed: 401 }, sw((u) => 4.4 + Math.sin(u * Math.PI * 2) * 1.8), CEL_INK)
  inkRibbon(cel, tx([[166, -218], [192, -196]]), sw(8), '#6A270B', false, 5)
  inkRibbon(cel, tx([[218, -268], [248, -256]]), sw(8), '#6A270B', false, 5)
  inkRibbon(cel, tx([[242, -318], [268, -314]]), sw(7), '#6A270B', false, 5)

  // 2) Lively asymmetrical stride legs + 1930s spat boots
  paintCelLimb(tx([[46, -155], [96, -86], [122, -28]]), [40 * sc, 30 * sc], { ...furWash, bloomSeed: 403 })
  drawPaintedPieceLocal(cel, tx([[88, -22], [92, -46], [138, -46], [146, -22]]), spatWash, sw(3.6), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[80, -10], [82, -32], [132, -38], [180, -20], [198, 2], [174, 20], [96, 14]]), bootWash, sw((u) => 4.6 + Math.sin(u * Math.PI) * 1.8), CEL_INK)
  inkRibbon(cel, tx([[90, 8], [142, 16], [192, 6]]), sw(7), '#361A14', false, 6)

  paintCelLimb(tx([[-40, -152], [-96, -88], [-110, -24]]), [42 * sc, 32 * sc], { ...furWash, bloomSeed: 405 })
  drawPaintedPieceLocal(cel, tx([[-74, -14], [-78, -42], [-126, -42], [-132, -16]]), spatWash, sw(3.6), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[-66, 12], [-64, -20], [-108, -34], [-164, -38], [-194, -16], [-172, 16], [-88, 22]]), bootWash, sw((u) => 4.8 + Math.sin(u * Math.PI) * 2.0), CEL_INK)
  inkRibbon(cel, tx([[-70, 18], [-128, 18], [-186, -2]]), sw(7.5), '#361A14', false, 6)

  // 3) Waiter arm sweeping behind/outward on left + upturned palm + lasagna dish
  paintCelLimb(tx([[-58, -310], [-180, -278], [-228, -356]]), [34 * sc, 26 * sc], { ...furWash, bloomSeed: 408 })
  drawPaintedPieceLocal(cel, tx([[-248, -352], [-200, -354], [-196, -334], [-250, -332]]), gloveWash, sw(3.8), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[-272, -362], [-284, -380], [-242, -392], [-186, -392], [-164, -372], [-184, -354], [-250, -352]]), gloveWash, sw(4.0), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[-254, -366], [-280, -386], [-264, -402], [-234, -382]]), gloveWash, sw(3.8), CEL_INK)

  drawPaintedPieceLocal(cel, tx([[-294, -392], [-160, -392], [-176, -360], [-278, -360]]), { light: '#F8F0DC', mid: '#DFCFAF', dark: '#B09C78', bloomSeed: 460 }, sw(4.0), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[-288, -392], [-264, -412], [-212, -414], [-168, -404], [-164, -390], [-225, -382]]), { light: '#F8C346', mid: '#E37A2C', dark: '#B63B22', bloomSeed: 465 }, sw(3.8), CEL_INK)
  inkRibbon(cel, tx([[-246, -424], [-262, -456], [-238, -488], [-252, -522]]), sw((u) => 4.2 * (1 - u * 0.7)), 'rgba(255, 250, 234, 0.88)', false, 8)
  inkRibbon(cel, tx([[-204, -422], [-192, -458], [-216, -494], [-202, -528]]), sw((u) => 4.2 * (1 - u * 0.7)), 'rgba(255, 250, 234, 0.88)', false, 8)

  // 4) Plump pear-sack torso
  const torsoPts = tx([
    [-56, -352], [-86, -278], [-108, -196], [-88, -124],
    [-24, -104], [48, -108], [102, -142], [108, -222], [78, -304], [48, -356],
  ])
  drawPaintedPieceLocal(cel, torsoPts, { ...furWash, bloomSeed: 410 }, sw((u) => 4.8 + Math.sin(u * Math.PI) * 2.4), CEL_INK)
  const bellyPts = tx([[-58, -314], [-86, -226], [-72, -138], [12, -116], [68, -152], [62, -252], [22, -322]])
  drawPaintedPieceLocal(cel, bellyPts, { light: '#FCF1D5', mid: '#F2DAB0', dark: '#CEAA72', bloomSeed: 412 }, sw((u) => 2.6 + Math.sin(u * Math.PI) * 1.2), '#8B4218')
  inkRibbon(cel, tx([[68, -255], [102, -264]]), sw((u) => 9 * (1 - u * 0.45)), '#6E290B', false, 5)
  inkRibbon(cel, tx([[72, -210], [106, -216]]), sw((u) => 10 * (1 - u * 0.45)), '#6E290B', false, 5)

  // 5) Back cocky arm resting hand on hip
  paintCelLimb(tx([[58, -314], [154, -272], [124, -196]]), [32 * sc, 26 * sc], { ...furWash, bloomSeed: 414 })
  paintWash(cel, (c) => { c.beginPath(); c.ellipse(cx + 56 * sc, cy - 306 * sc, 20 * sc, 22 * sc, 0.3, 0, Math.PI * 2); c.fill() }, { ...furWash, edgeStrength: 0 })
  drawPaintedPieceLocal(cel, tx([[102, -212], [148, -204], [144, -184], [96, -190]]), gloveWash, sw(3.8), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[136, -190], [148, -158], [122, -136], [86, -140], [72, -166], [88, -192]]), gloveWash, sw(4.0), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[124, -186], [150, -200], [138, -216], [110, -196]]), gloveWash, sw(3.6), CEL_INK)
  inkRibbon(cel, tx([[92, -166], [114, -160]]), sw(2.8), CEL_INK, false, 4)
  inkRibbon(cel, tx([[94, -150], [114, -146]]), sw(2.8), CEL_INK, false, 4)

  // 6) Ears -> Head
  const hy = -458
  drawPaintedPieceLocal(cel, tx([[-104, hy - 58], [-128, hy - 166], [-92, hy - 144], [-54, hy - 96]]), { ...furWash, bloomSeed: 416 }, sw(4.6), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[-94, hy - 66], [-110, hy - 134], [-68, hy - 86]]), { light: '#F3B4A4', mid: '#DF8B7B', dark: '#B66052', bloomSeed: 417 }, sw(2.6), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[36, hy - 92], [78, hy - 178], [114, hy - 156], [104, hy - 54]]), { ...furWash, bloomSeed: 418 }, sw(4.8), CEL_INK)
  drawPaintedPieceLocal(cel, tx([[52, hy - 84], [82, hy - 146], [94, hy - 68]]), { light: '#F3B4A4', mid: '#DF8B7B', dark: '#B66052', bloomSeed: 419 }, sw(2.6), CEL_INK)

  const headPts = tx([
    [-108, hy - 56], [-52, hy - 104], [-10, hy - 110], [8, hy - 134], [24, hy - 108], [76, hy - 96], [108, hy - 48],
    [138, hy - 14], [116, hy + 2], [142, hy + 24], [106, hy + 46],
    [82, hy + 88], [12, hy + 104], [-62, hy + 98], [-110, hy + 66],
    [-146, hy + 36], [-120, hy + 14], [-148, hy - 14],
  ])
  drawPaintedPieceLocal(cel, headPts, { ...furWash, bloomSeed: 422 }, sw((u) => 4.8 + Math.sin(u * Math.PI * 2) * 2.0), CEL_INK)

  inkRibbon(cel, tx([[-22, hy - 102], [-18, hy - 66]]), sw(8), '#6E290B', false, 5)
  inkRibbon(cel, tx([[2, hy - 106], [4, hy - 64]]), sw(9), '#6E290B', false, 5)
  inkRibbon(cel, tx([[26, hy - 98], [22, hy - 66]]), sw(8), '#6E290B', false, 5)

  const drawPieEye = (ex, ey, rx, ry, lookDx, lookDy, tilt) => {
    const pts = []
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const lx = Math.cos(a) * rx
      const ly = Math.sin(a) * ry
      pts.push([ex + lx * Math.cos(tilt) - ly * Math.sin(tilt), ey + lx * Math.sin(tilt) + ly * Math.cos(tilt)])
    }
    const tPts = tx(pts)
    drawPaintedPieceLocal(cel, tPts, { light: '#FFFDF6', mid: '#F8EFE0', dark: '#E4D6BE', bloomSeed: 430 }, null)

    cel.save()
    traceCurve(cel, tPts, true, 10)
    cel.clip()
    const px = cx + (ex + lookDx) * sc
    const py = cy + (ey + lookDy) * sc
    const pr = 17 * sc
    cel.fillStyle = '#18100C'
    cel.beginPath()
    cel.moveTo(px, py)
    cel.arc(px, py, pr, -0.32, Math.PI * 1.72)
    cel.closePath()
    cel.fill()
    cel.fillStyle = '#FFFDF5'
    cel.beginPath()
    cel.arc(px - 5 * sc, py - 5 * sc, 4 * sc, 0, Math.PI * 2)
    cel.fill()

    cel.fillStyle = '#E5853B'
    cel.fillRect(cx + (ex - rx - 10) * sc, cy + (ey - ry - 10) * sc, (rx * 2 + 20) * sc, (ry - 2) * sc)
    cel.restore()

    inkRibbon(cel, tx([[ex - rx - 4, ey - 4], [ex, ey - 10], [ex + rx + 4, ey - 4]]), sw(4.8), CEL_INK, false, 6)
    inkRibbon(cel, tPts, sw((u) => 3.8 + Math.sin(u * Math.PI) * 1.4), CEL_INK, true, 6)
  }

  drawPieEye(-34, hy - 26, 30, 44, -6, 12, -0.05)
  drawPieEye(24, hy - 26, 30, 44, -6, 12, 0.05)

  inkRibbon(cel, tx([[-74, hy - 74], [-34, hy - 84], [-6, hy - 72]]), sw((u) => 5.5 * Math.sin(u * Math.PI) + 1.8), CEL_INK, false, 6)
  inkRibbon(cel, tx([[8, hy - 70], [38, hy - 86], [74, hy - 76]]), sw((u) => 5.5 * Math.sin(u * Math.PI) + 1.8), CEL_INK, false, 6)

  drawPaintedPieceLocal(cel, tx([[-68, hy + 24], [-22, hy + 4], [24, hy + 4], [66, hy + 24], [72, hy + 68], [18, hy + 88], [-32, hy + 86], [-72, hy + 64]]),
    { light: '#FDF3D7', mid: '#F3DEB6', dark: '#D6B279', bloomSeed: 435 }, sw(3.4), '#592910')

  const grinPts = tx([[-52, hy + 38], [-12, hy + 48], [44, hy + 38], [52, hy + 54], [20, hy + 74], [-28, hy + 72], [-56, hy + 52]])
  drawPaintedPieceLocal(cel, grinPts, { light: '#FFFDF7', mid: '#F6EEDF', dark: '#DFD2B9', bloomSeed: 437 }, sw(4.0), CEL_INK)
  inkRibbon(cel, tx([[-26, hy + 46], [-24, hy + 70]]), sw(2.4), CEL_INK, false, 4)
  inkRibbon(cel, tx([[2, hy + 48], [2, hy + 72]]), sw(2.4), CEL_INK, false, 4)
  inkRibbon(cel, tx([[28, hy + 45], [26, hy + 69]]), sw(2.4), CEL_INK, false, 4)

  drawPaintedPieceLocal(cel, tx([[-18, hy + 14], [-2, hy + 4], [14, hy + 14], [8, hy + 26], [-10, hy + 26]]),
    { light: '#F69CA4', mid: '#E06875', dark: '#A63A48', bloomSeed: 439 }, sw(3.5), CEL_INK)

  inkRibbon(cel, tx([[-62, hy + 30], [-116, hy + 14], [-164, hy + 18]]), sw((u) => 3.8 * (1 - u * 0.8)), CEL_INK, false, 6)
  inkRibbon(cel, tx([[-62, hy + 46], [-118, hy + 48], [-158, hy + 62]]), sw((u) => 3.6 * (1 - u * 0.8)), CEL_INK, false, 6)
  inkRibbon(cel, tx([[56, hy + 28], [108, hy + 10], [156, hy + 14]]), sw((u) => 3.8 * (1 - u * 0.8)), CEL_INK, false, 6)
  inkRibbon(cel, tx([[56, hy + 44], [110, hy + 46], [152, hy + 60]]), sw((u) => 3.6 * (1 - u * 0.8)), CEL_INK, false, 6)

  ctx.save()
  try { ctx.filter = 'blur(5px)' } catch {}
  ctx.globalAlpha = 0.24
  ctx.drawImage(celCanvas, 8, 10)
  ctx.restore()
  ctx.drawImage(celCanvas, 0, 0)

  paintInkwellForegroundAndFinish(ctx, paintWash, field)
}

