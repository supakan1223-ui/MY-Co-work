// Pure 1930s Fleischer / Studio MDHR Cuphead Hand-Painted Watercolor & Acetate Cel Engine
// Zero geometric primitives, zero cross-hatching grids on cels, true calligraphic tapered ink.

function hash(n) {
  let x = Math.imul(n | 0, 1597334677)
  x = Math.imul(x ^ (x >>> 15), 2246822519)
  return ((x ^ (x >>> 13)) >>> 0) / 4294967295
}

export function sampleCatmullRom(pts, closed = false, stepsPerSeg = 14) {
  if (!pts || pts.length < 2) return pts || []
  const out = []
  const n = pts.length
  const get = (i) => {
    if (closed) return pts[((i % n) + n) % n]
    return pts[Math.max(0, Math.min(n - 1, i))]
  }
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
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      out.push([x, y])
    }
  }
  return out
}

export function traceSmoothPath(ctx, pts, closed = true, stepsPerSeg = 12) {
  const s = sampleCatmullRom(pts, closed, stepsPerSeg)
  if (!s.length) return s
  ctx.beginPath()
  ctx.moveTo(s[0][0], s[0][1])
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0], s[i][1])
  if (closed) ctx.closePath()
  return s
}

// Authentic variable-width dip-pen calligraphic ink ribbon along any curve
export function fillInkRibbon(ctx, pts, widthFn, color = '#1A110D', closed = false, stepsPerSeg = 14) {
  const s = sampleCatmullRom(pts, closed, stepsPerSeg)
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
    const nx = -dy
    const ny = dx
    const u = i / Math.max(1, n - 1)
    const halfW = Math.max(0.4, (typeof widthFn === 'function' ? widthFn(u, i, n) : widthFn) * 0.5)
    left.push([s[i][0] + nx * halfW, s[i][1] + ny * halfW])
    right.push([s[i][0] - nx * halfW, s[i][1] - ny * halfW])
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
    // Round caps for dip-pen endpoints
    const w0 = Math.max(0.5, (typeof widthFn === 'function' ? widthFn(0, 0, n) : widthFn) * 0.5)
    const w1 = Math.max(0.5, (typeof widthFn === 'function' ? widthFn(1, n - 1, n) : widthFn) * 0.5)
    ctx.beginPath()
    ctx.arc(s[0][0], s[0][1], w0, 0, Math.PI * 2)
    ctx.arc(s[n - 1][0], s[n - 1][1], w1, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

// Organic watercolor/gouache brush dab (high pigment opacity for real painted mass, or translucent for glazing)
function paintBrushDab(ctx, cx, cy, rx, ry, rot, color, alpha, seed, wetEdge = false) {
  const pts = []
  const k = 10
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2
    const j = 0.76 + hash(seed * 31 + i * 17) * 0.48
    pts.push([Math.cos(a) * rx * j, Math.sin(a) * ry * j])
  }
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.globalAlpha = alpha
  traceSmoothPath(ctx, pts, true, 6)
  ctx.fillStyle = color
  ctx.fill()
  if (wetEdge) {
    ctx.globalAlpha = alpha * 0.25
    ctx.strokeStyle = color
    ctx.lineWidth = 2.0
    ctx.stroke()
  }
  ctx.restore()
}

// Painterly gouache cluster with directional sunlit tops & deep cool undersides
function paintGouacheCluster(ctx, cx, cy, rx, ry, count, { light, mid, shadow }, seed = 1, baseAlpha = 0.86) {
  // Solid core wash underneath so foliage/clouds never look translucent or ghostly
  paintBrushDab(ctx, cx, cy + ry * 0.08, rx * 0.88, ry * 0.82, 0, shadow, Math.min(1, baseAlpha + 0.08), seed + 5)
  for (let i = 0; i < count; i++) {
    const a = hash(seed + i * 11) * Math.PI * 2
    const d = Math.sqrt(hash(seed + i * 23 + 3)) * 0.92
    const px = cx + Math.cos(a) * rx * d
    const py = cy + Math.sin(a) * ry * d
    const normY = (py - (cy - ry)) / Math.max(1, ry * 2)
    const normX = (px - (cx - rx)) / Math.max(1, rx * 2)
    const shadeScore = normY * 0.68 + normX * 0.32
    const col = shadeScore < 0.38 ? light : shadeScore < 0.72 ? mid : shadow
    const drx = rx * (0.22 + hash(seed + i * 41) * 0.22)
    const dry = ry * (0.20 + hash(seed + i * 47) * 0.22)
    const rot = (hash(seed + i * 59) - 0.5) * 1.4
    paintBrushDab(ctx, px, py, drx, dry, rot, col, baseAlpha * (0.78 + hash(seed + i * 67) * 0.22), seed + i * 97)
  }
}

export function createWatercolorPaper(w = 512, h = 512) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const img = g.createImageData(w, h)
  const d = img.data
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const fine = hash(x * 73856093 ^ y * 19349663)
      const coarse = hash(((x >> 3) * 83492791) ^ ((y >> 3) * 2971215073))
      const tooth = Math.sin(x * 0.14 + coarse * 3) * Math.cos(y * 0.14 - fine * 2) * 10
      const v = Math.max(185, Math.min(255, Math.round(234 + (fine - 0.5) * 26 + (coarse - 0.5) * 24 + tooth)))
      d[i] = v
      d[i + 1] = Math.max(0, v - 7)
      d[i + 2] = Math.max(0, v - 18)
      d[i + 3] = 48
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

function paintPuffyCloud(ctx, cx, cy, scale, seed) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)
  // Soft warm shadow underside puffs (opaque painterly gouache, NO floating wire outlines!)
  const lobes = [
    [-110, 18, 62, 42], [-45, -18, 76, 56], [34, -28, 84, 64], [108, 2, 66, 46], [0, 22, 130, 38],
  ]
  lobes.forEach(([lx, ly, rx, ry], i) => {
    paintBrushDab(ctx, lx + 8, ly + 14, rx, ry, 0.04 * i, '#DDA882', 0.88, seed + i * 31)
  })
  lobes.forEach(([lx, ly, rx, ry], i) => {
    paintBrushDab(ctx, lx, ly, rx * 0.94, ry * 0.92, -0.03 * i, '#F6E8CC', 0.94, seed + 100 + i * 31)
  })
  lobes.slice(0, 4).forEach(([lx, ly, rx, ry], i) => {
    paintBrushDab(ctx, lx - 10, ly - 10, rx * 0.76, ry * 0.74, 0.02 * i, '#FFF9EB', 0.92, seed + 200 + i * 31)
  })
  ctx.restore()
}

function paintStorybookDaisy(ctx, cx, cy, size, rot, seed) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  const petalCount = 7
  for (let i = 0; i < petalCount; i++) {
    const a = (i / petalCount) * Math.PI * 2 + (hash(seed + i) - 0.5) * 0.14
    const len = size * (0.9 + hash(seed + i * 7) * 0.22)
    ctx.save()
    ctx.rotate(a)
    const pts = [
      [0, -4],
      [len * 0.45, -size * 0.24],
      [len, -size * 0.08],
      [len * 1.04, size * 0.06],
      [len * 0.45, size * 0.22],
      [0, 5],
    ]
    traceSmoothPath(ctx, pts, true, 8)
    const g = ctx.createLinearGradient(0, 0, len, 0)
    g.addColorStop(0, '#E8CEAA')
    g.addColorStop(0.5, '#FAF3E1')
    g.addColorStop(1, '#FFFDF7')
    ctx.fillStyle = g
    ctx.fill()
    fillInkRibbon(ctx, pts, (u) => 1.8 + Math.sin(u * Math.PI) * 1.4, '#3D271B', true, 6)
    ctx.restore()
  }
  // Golden center
  const centerPts = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const r = size * (0.24 + hash(seed + i * 19) * 0.05)
    centerPts.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  traceSmoothPath(ctx, centerPts, true, 6)
  ctx.fillStyle = '#E8A534'
  ctx.fill()
  fillInkRibbon(ctx, centerPts, 2.2, '#3D271B', true, 5)
  ctx.restore()
}

// Rich 1930s Inkwell Isle Hand-Painted Watercolor Background
export function paintInkwellBackground(ctx, w, h) {
  // 1. Multi-stop warm peach-cream vintage sky wash
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72)
  sky.addColorStop(0, '#EBD3AE')
  sky.addColorStop(0.35, '#F5E5C7')
  sky.addColorStop(0.72, '#F7D7A8')
  sky.addColorStop(1, '#E8AD7E')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // Soft watercolor sky horizontal wash strokes
  for (let i = 0; i < 16; i++) {
    const bx = hash(i * 17) * w
    const by = 80 + hash(i * 31) * 760
    paintBrushDab(ctx, bx, by, 220 + hash(i * 7) * 180, 42 + hash(i * 11) * 35, (hash(i) - 0.5) * 0.14, i % 2 === 0 ? '#FFF6DF' : '#E7BA8D', 0.22, i + 10)
  }

  // Sunlit atmospheric halo behind hills
  const sunGlow = ctx.createRadialGradient(w * 0.58, h * 0.45, 30, w * 0.58, h * 0.45, 620)
  sunGlow.addColorStop(0, 'rgba(255, 248, 214, 0.65)')
  sunGlow.addColorStop(0.6, 'rgba(255, 226, 165, 0.22)')
  sunGlow.addColorStop(1, 'rgba(255, 200, 140, 0)')
  ctx.fillStyle = sunGlow
  ctx.fillRect(0, 0, w, h)

  // 2. Sculpted 1930s painted cumulus clouds
  paintPuffyCloud(ctx, 250, 230, 1.18, 101)
  paintPuffyCloud(ctx, 810, 320, 1.02, 202)
  paintPuffyCloud(ctx, 490, 445, 0.78, 303)

  // 3. Far hazy blue-sage rolling hills (aerial perspective)
  const farHill = [[-60, 880], [210, 770], [490, 825], [820, 745], [1140, 835], [1140, 1300], [-60, 1300]]
  traceSmoothPath(ctx, farHill, true, 14)
  const farG = ctx.createLinearGradient(0, 740, 0, 1180)
  farG.addColorStop(0, '#A5B7A3')
  farG.addColorStop(1, '#79937E')
  ctx.fillStyle = farG
  ctx.fill()
  paintGouacheCluster(ctx, 320, 860, 340, 95, 24, { light: '#BAC9B3', mid: '#97AD96', shadow: '#718A77' }, 410)

  // Distant whimsical painted pine/oak treeline silhouette
  for (let i = 0; i < 14; i++) {
    const tx = 40 + i * 82 + (hash(i * 19) - 0.5) * 30
    const ty = 805 + Math.sin(i * 0.8) * 32
    paintGouacheCluster(ctx, tx, ty, 38, 48, 7, { light: '#8BA485', mid: '#6F8B70', shadow: '#526D5B' }, 500 + i * 13)
  }

  // 4. Midground lush Inkwell meadow hill
  const midHill = [[-80, 1020], [180, 960], [520, 1015], [860, 930], [1160, 985], [1160, 1960], [-80, 1960]]
  traceSmoothPath(ctx, midHill, true, 16)
  const midG = ctx.createLinearGradient(0, 930, 0, 1920)
  midG.addColorStop(0, '#8BA95E')
  midG.addColorStop(0.32, '#6B8B48')
  midG.addColorStop(0.7, '#4B6B36')
  midG.addColorStop(1, '#2D4424')
  ctx.fillStyle = midG
  ctx.fill()

  // Hundreds of dappled meadow gouache brush strokes
  paintGouacheCluster(ctx, 540, 1260, 580, 290, 65, { light: '#A6C06C', mid: '#6E8F49', shadow: '#446231' }, 600)

  // 5. Authentic Whimsical 1930s Inkwell Storybook Cottage on left-midground
  ctx.save()
  // Crooked stone chimney behind roof with sculpted smoke puffs
  const chimPts = [[205, 815], [198, 685], [254, 680], [262, 815]]
  traceSmoothPath(ctx, chimPts, true, 8)
  ctx.fillStyle = '#B85A3F'
  ctx.fill()
  fillInkRibbon(ctx, chimPts, 3.0, '#2B1B15', true, 6)
  paintBrushDab(ctx, 226, 680, 34, 11, -0.05, '#8F3C28', 0.95, 701)
  for (let s = 0; s < 4; s++) {
    paintBrushDab(ctx, 232 + s * 22, 642 - s * 46, 20 + s * 10, 15 + s * 7, s * 0.4, '#FAF0DA', 0.72 - s * 0.12, 705 + s)
  }

  // Warm stucco cottage body with timber framing & slanted eaves
  const wallPts = [[42, 895], [298, 875], [312, 1108], [32, 1120]]
  traceSmoothPath(ctx, wallPts, true, 10)
  const wallG = ctx.createLinearGradient(40, 875, 310, 1110)
  wallG.addColorStop(0, '#F6E7C7')
  wallG.addColorStop(0.55, '#E4C48F')
  wallG.addColorStop(1, '#B8895C')
  ctx.fillStyle = wallG
  ctx.fill()
  fillInkRibbon(ctx, wallPts, (u) => 3.2 + Math.sin(u * Math.PI) * 1.4, '#2D1B14', true, 8)
  // Crooked dark timber beam across cottage front
  fillInkRibbon(ctx, [[38, 922], [178, 910], [304, 916]], 9, '#5C3723', false, 6)

  // Sweeping bell-curved storybook cottage roof (classic Inkwell Isle!)
  const roofPts = [[-14, 922], [65, 835], [162, 748], [265, 818], [352, 888], [318, 914], [168, 868], [24, 942]]
  traceSmoothPath(ctx, roofPts, true, 12)
  const roofG = ctx.createLinearGradient(0, 748, 340, 940)
  roofG.addColorStop(0, '#D96D47')
  roofG.addColorStop(0.55, '#AE422C')
  roofG.addColorStop(1, '#6F241B')
  ctx.fillStyle = roofG
  ctx.fill()
  fillInkRibbon(ctx, roofPts, (u) => 3.6 + Math.sin(u * Math.PI * 2) * 1.4, '#24140F', true, 10)
  // Painted roof shingle arcs
  fillInkRibbon(ctx, [[75, 848], [160, 818], [250, 845]], 3.2, '#6A2319', false, 6)
  fillInkRibbon(ctx, [[105, 808], [162, 785], [220, 806]], 3.0, '#6A2319', false, 6)

  // Arched glowing window with mullions + wooden cottage door
  const winPts = [[88, 1002], [92, 952], [128, 936], [162, 954], [158, 1004]]
  traceSmoothPath(ctx, winPts, true, 8)
  ctx.fillStyle = '#FFE48E'
  ctx.fill()
  fillInkRibbon(ctx, winPts, 2.8, '#2C1A12', true, 6)
  fillInkRibbon(ctx, [[125, 938], [125, 1002]], 2.2, '#5A3420', false, 4)
  fillInkRibbon(ctx, [[90, 972], [160, 972]], 2.2, '#5A3420', false, 4)

  const doorPts = [[206, 1110], [210, 988], [246, 970], [278, 992], [280, 1108]]
  traceSmoothPath(ctx, doorPts, true, 8)
  ctx.fillStyle = '#7E482C'
  ctx.fill()
  fillInkRibbon(ctx, doorPts, 3.0, '#281710', true, 6)
  ctx.restore()

  // 6. Winding cobblestone garden path leading forward toward viewer (soft grassy edge integration)
  const pathPoly = [[248, 1112], [295, 1106], [520, 1260], [820, 1420], [935, 1745], [150, 1745], [290, 1380], [235, 1210]]
  traceSmoothPath(ctx, pathPoly, true, 14)
  const pathG = ctx.createLinearGradient(250, 1105, 620, 1740)
  pathG.addColorStop(0, '#C7A97C')
  pathG.addColorStop(0.5, '#D7BE94')
  pathG.addColorStop(1, '#A78762')
  ctx.fillStyle = pathG
  ctx.fill()

  // Painted organic cobblestones on the path
  for (let i = 0; i < 34; i++) {
    const t = i / 34
    const cy = 1150 + t * 545
    const cx = 310 + Math.sin(t * 2.2) * 140 + (hash(i * 41) - 0.5) * (80 + t * 240)
    const rx = 18 + t * 34 + hash(i * 17) * 14
    const ry = 8 + t * 14
    paintBrushDab(ctx, cx, cy, rx, ry, (hash(i * 9) - 0.5) * 0.4, i % 3 === 0 ? '#E4D0A8' : '#B4946D', 0.72, 800 + i)
  }
  // Irregular hand-painted grass clumps along path edges (varied spacing & spiky organic blades)
  for (let g = 0; g < 12; g++) {
    const gt = (g + hash(g * 19) * 0.65) / 12
    const gy = 1150 + gt * 510
    const lx = 248 + Math.sin(gt * 2.2) * 70 - gt * 58 + (hash(g * 31) - 0.5) * 28
    const rx = 345 + Math.sin(gt * 2.2) * 195 + gt * 265 + (hash(g * 43) - 0.5) * 28
    const s = 0.75 + gt * 0.75
    const drawClump = (gx, dir, sd) => {
      const pts = [[gx - 18 * s, gy + 8 * s], [gx - 12 * s, gy - 16 * s], [gx, gy - 4 * s], [gx + 10 * s, gy - 22 * s], [gx + 22 * s, gy + 8 * s]]
      traceSmoothPath(ctx, pts, true, 5)
      ctx.fillStyle = sd % 2 === 0 ? '#4B6F36' : '#5E8441'
      ctx.fill()
    }
    drawClump(lx, -1, g)
    drawClump(rx, 1, g + 1)
  }

  // Crooked whitewashed picket fence curving along left hillside (two rails + flat-bottomed pickets)
  fillInkRibbon(ctx, [[12, 1136], [140, 1118], [268, 1142]], 11, '#E2D2B5', false, 8)
  fillInkRibbon(ctx, [[12, 1166], [140, 1148], [268, 1172]], 10, '#D7C4A3', false, 8)
  for (let p = 0; p < 6; p++) {
    const px = 26 + p * 45
    const py = 1126 + Math.sin(p * 0.9) * 12
    const lean = (hash(p * 29) - 0.5) * 9
    const picket = [[px - 9, py + 62], [px - 10 + lean, py - 8], [px + lean, py - 24], [px + 10 + lean, py - 8], [px + 9, py + 62]]
    traceSmoothPath(ctx, picket, true, 4)
    ctx.fillStyle = '#F2E5CB'
    ctx.fill()
    fillInkRibbon(ctx, picket, 2.6, '#322017', true, 4)
  }

  // 7. Gnarled Storybook Oak Tree on right-midground
  const trunkPts = [[845, 1165], [872, 1040], [848, 860], [770, 740], [825, 735], [890, 825], [965, 725], [995, 745], [935, 880], [958, 1055], [1025, 1175], [930, 1190]]
  traceSmoothPath(ctx, trunkPts, true, 12)
  const trG = ctx.createLinearGradient(830, 740, 990, 1180)
  trG.addColorStop(0, '#9B6B45')
  trG.addColorStop(0.55, '#72492D')
  trG.addColorStop(1, '#472B1C')
  ctx.fillStyle = trG
  ctx.fill()
  fillInkRibbon(ctx, trunkPts, (u) => 3.5 + Math.sin(u * Math.PI) * 2.2, '#24140D', true, 10)
  // Bark grain flow lines
  fillInkRibbon(ctx, [[892, 1140], [902, 990], [888, 845]], (u) => 3.5 * (1 - u * 0.6), '#3B2216', false, 8)
  fillInkRibbon(ctx, [[928, 1150], [930, 1010], [945, 895]], (u) => 2.8 * (1 - u * 0.5), '#3B2216', false, 8)

  // Lush dense gouache tree canopy puffs (rich opaque foliage mass + sunlit highlights)
  paintGouacheCluster(ctx, 895, 650, 265, 190, 48, { light: '#A9C466', mid: '#5D8341', shadow: '#2C4930' }, 910, 0.92)
  paintGouacheCluster(ctx, 735, 700, 140, 108, 22, { light: '#BDD478', mid: '#6F9448', shadow: '#395A36' }, 960, 0.92)
  paintGouacheCluster(ctx, 1005, 725, 145, 115, 22, { light: '#98B75D', mid: '#53773E', shadow: '#263E2D' }, 990, 0.92)
  // Soft dappled sunlit top leaf tufts
  paintGouacheCluster(ctx, 845, 515, 165, 72, 16, { light: '#CFE088', mid: '#9CBD62', shadow: '#6E9246' }, 995, 0.88)
}

// Foreground out-of-focus 2.5D botanical framing (daisies & broad curving leaves)
export function paintForegroundFraming(ctx, w, h) {
  ctx.save()
  try { ctx.filter = 'blur(1.8px)' } catch {}

  // Left curving lush leaves
  const leavesL = [
    [[-30, 1890], [70, 1690], [185, 1605], [155, 1745], [55, 1930]],
    [[-20, 1930], [135, 1775], [275, 1740], [210, 1860], [95, 1955]],
  ]
  leavesL.forEach((pts, i) => {
    traceSmoothPath(ctx, pts, true, 10)
    ctx.fillStyle = i === 0 ? '#36582D' : '#4C7338'
    ctx.fill()
    fillInkRibbon(ctx, pts, 3.8, '#1B2A16', true, 8)
  })

  // Right curving lush leaves
  const leavesR = [
    [[1110, 1890], [1005, 1675], [885, 1615], [925, 1765], [1040, 1940]],
    [[1120, 1940], [950, 1790], [820, 1755], [885, 1880], [995, 1960]],
  ]
  leavesR.forEach((pts, i) => {
    traceSmoothPath(ctx, pts, true, 10)
    ctx.fillStyle = i === 0 ? '#2D4B28' : '#456B34'
    ctx.fill()
    fillInkRibbon(ctx, pts, 3.8, '#172514', true, 8)
  })

  // Cheerful vintage storybook daisies
  paintStorybookDaisy(ctx, 130, 1750, 66, -0.2, 1201)
  paintStorybookDaisy(ctx, 245, 1845, 48, 0.35, 1202)
  paintStorybookDaisy(ctx, 945, 1760, 72, 0.18, 1203)
  paintStorybookDaisy(ctx, 835, 1860, 50, -0.32, 1204)
  ctx.restore()
}

// Helper: paint vintage cel body part with clean directional cel shadow (light from top-left!) + rim sheen + tapered ink
function paintCelPart(ctx, pts, { base, shadow, rim, inkWidthFn, inkColor = '#19110D', lightDx = -14, lightDy = -14 }, closed = true) {
  ctx.save()
  traceSmoothPath(ctx, pts, closed, 14)
  ctx.fillStyle = base
  ctx.fill()

  ctx.save()
  traceSmoothPath(ctx, pts, closed, 14)
  ctx.clip()

  if (shadow) {
    // True directional cel shadow: fill full shape with shadow, then carve sunlit top-left shifted copy with base!
    ctx.fillStyle = shadow
    ctx.fillRect(-1200, -1200, 2400, 2400)
    ctx.save()
    ctx.translate(lightDx, lightDy)
    traceSmoothPath(ctx, pts, closed, 14)
    ctx.fillStyle = base
    ctx.fill()
    ctx.restore()
  }

  if (rim) {
    ctx.save()
    ctx.translate(lightDx * 0.45, lightDy * 0.45)
    traceSmoothPath(ctx, pts, closed, 14)
    ctx.strokeStyle = rim
    ctx.lineWidth = 9
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  if (inkWidthFn) fillInkRibbon(ctx, pts, inkWidthFn, inkColor, closed, 14)
  ctx.restore()
}

// Build polygon points for a smoothly tapering rubber-hose tube
function buildTubePoly(pts, widths, steps = 16) {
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
    dx /= len; dy /= len
    const u = i / Math.max(1, n - 1)
    const r = (widths[0] * (1 - u) + widths[1] * u) * 0.5
    left.push([s[i][0] - dy * r, s[i][1] + dx * r])
    right.push([s[i][0] + dy * r, s[i][1] - dx * r])
  }
  return { poly: [...left, ...right.reverse()], left, right }
}

// Seamless rubber-hose limb (only inks the two long tube sides, NO ugly black seam across shoulders/ankles!)
function drawSeamlessRubberLimb(ctx, pts, widths, fill, shadow, ink = '#19110D') {
  const { poly, left, right } = buildTubePoly(pts, widths, 16)
  paintCelPart(ctx, poly, {
    base: fill,
    shadow,
    inkWidthFn: null,
    lightDx: -8,
    lightDy: -8,
  })
  fillInkRibbon(ctx, left, (u) => 4.8 + Math.sin(u * Math.PI) * 1.8, ink, false, 4)
  fillInkRibbon(ctx, right, (u) => 4.8 + Math.sin(u * Math.PI) * 1.8, ink, false, 4)
}

// Sculpted 1930s 4-finger cartoon glove with rolled cuff + palm + thumb + 3 curved fingers
function drawCupheadGloveHand(ctx, x, y, rot, scaleX, pose = 'hip') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scaleX, 1)

  const gloveFill = '#F8F0DC'
  const gloveShadow = '#DFCDAE'
  const ink = '#19110D'

  if (pose === 'waiter') {
    // Upturned open palm supporting lasagna dish cleanly!
    const palm = [[-48, 10], [-60, -6], [-24, -18], [28, -18], [62, -2], [46, 18], [8, 22], [-34, 18]]
    paintCelPart(ctx, palm, { base: gloveFill, shadow: gloveShadow, inkWidthFn: (u) => 4.2 + Math.sin(u * Math.PI) * 2.0, inkColor: ink, lightDx: -8, lightDy: -10 })
    const thumb = [[-38, 4], [-62, -12], [-50, -30], [-22, -14]]
    paintCelPart(ctx, thumb, { base: gloveFill, shadow: gloveShadow, inkWidthFn: 4.2, inkColor: ink, lightDx: -6, lightDy: -6 })
    const cuff = [[-22, 16], [22, 16], [26, 36], [-26, 36]]
    paintCelPart(ctx, cuff, { base: gloveFill, shadow: gloveShadow, inkWidthFn: 4.4, inkColor: ink, lightDx: -6, lightDy: -6 })
  } else {
    // Cocky hand-on-hip sculpted cartoon glove
    const hand = [[-36, -20], [14, -26], [44, -10], [46, 18], [24, 36], [-12, 32], [-38, 12]]
    paintCelPart(ctx, hand, { base: gloveFill, shadow: gloveShadow, inkWidthFn: (u) => 4.5 + Math.sin(u * Math.PI) * 2.2, inkColor: ink, lightDx: -10, lightDy: -10 })
    const thumb = [[-28, -16], [-48, -32], [-34, -46], [-8, -22]]
    paintCelPart(ctx, thumb, { base: gloveFill, shadow: gloveShadow, inkWidthFn: 4.2, inkColor: ink, lightDx: -6, lightDy: -6 })
    fillInkRibbon(ctx, [[12, -8], [34, -2]], (u) => 3.2 * (1 - u * 0.4), ink, false, 6)
    fillInkRibbon(ctx, [[14, 10], [34, 15]], (u) => 3.2 * (1 - u * 0.4), ink, false, 6)
    const cuff = [[-30, -28], [16, -34], [20, -14], [-34, -10]]
    paintCelPart(ctx, cuff, { base: gloveFill, shadow: gloveShadow, inkWidthFn: 4.4, inkColor: ink, lightDx: -6, lightDy: -6 })
  }
  ctx.restore()
}

// 1930s Cuphead bulbous spat boot
function drawVintageSpatBoot(ctx, x, y, dir, scale = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(dir * scale, scale)
  const ink = '#19110D'
  const boot = [[-46, 18], [-48, -14], [-18, -32], [28, -24], [78, -12], [94, 12], [68, 28], [-20, 28]]
  paintCelPart(ctx, boot, {
    base: '#A24837',
    shadow: '#65261D',
    rim: 'rgba(255, 224, 184, 0.4)',
    inkWidthFn: (u) => 5.0 + Math.sin(u * Math.PI) * 2.2,
    inkColor: ink,
    lightDx: -12,
    lightDy: -12,
  })
  const spat = [[-42, -8], [-38, -36], [14, -36], [24, -10], [-10, -4]]
  paintCelPart(ctx, spat, {
    base: '#EFE2C5',
    shadow: '#C8B48E',
    inkWidthFn: 4.2,
    inkColor: ink,
    lightDx: -8,
    lightDy: -8,
  })
  fillInkRibbon(ctx, [[-44, 22], [18, 28], [86, 18]], (u) => 8.0 + Math.sin(u * Math.PI) * 2, '#341D18', false, 8)
  ctx.restore()
}

// Authentic 1930s Cuphead-style cheeky orange tabby cat on dedicated cel canvas
export function drawCupheadCatCel(ctx, cx = 540, cy = 1465, scale = 1.0) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)

  const ink = '#1A110C'
  const fur = '#E4843B'
  const furShadow = '#B2501B'
  const furRim = 'rgba(255, 230, 180, 0.52)'
  const belly = '#F6E0B4'
  const bellyShadow = '#D6B174'
  const stripeCol = '#6E290B'

  // 1. Lush curving S-wave fluffy tabby tail behind body
  const tailPoly = [
    [-70, -148], [-162, -172], [-228, -262], [-242, -372], [-198, -422],
    [-172, -392], [-186, -318], [-136, -234], [-62, -198],
  ]
  paintCelPart(ctx, tailPoly, {
    base: fur,
    shadow: furShadow,
    rim: furRim,
    inkWidthFn: (u) => 5.0 + Math.sin(u * Math.PI * 2) * 2.0,
    inkColor: ink,
    lightDx: -12,
    lightDy: -12,
  })
  fillInkRibbon(ctx, [[-172, -236], [-146, -212]], 8, stripeCol, false, 5)
  fillInkRibbon(ctx, [[-222, -304], [-186, -284]], 9, stripeCol, false, 5)
  fillInkRibbon(ctx, [[-232, -372], [-190, -364]], 8, stripeCol, false, 5)

  // 2. Playfully curved rubber-hose legs & chunky 1930s spat boots
  drawSeamlessRubberLimb(ctx, [[-48, -165], [-78, -82], [-66, -18]], [46, 36], fur, furShadow, ink)
  drawSeamlessRubberLimb(ctx, [[52, -160], [82, -76], [76, -16]], [46, 36], fur, furShadow, ink)
  drawVintageSpatBoot(ctx, -74, -6, -1, 1.02)
  drawVintageSpatBoot(ctx, 88, 4, 1, 1.05)

  // 2b. Right rubber-hose waiter arm behind torso edge so shoulder emerges naturally!
  drawSeamlessRubberLimb(ctx, [[48, -322], [176, -304], [242, -388]], [36, 28], fur, furShadow, ink)
  drawCupheadGloveHand(ctx, 244, -408, -0.06, 1, 'waiter')

  // Steaming vintage ceramic lasagna dish cleanly beside his head (zero overlap!)
  ctx.save()
  ctx.translate(254, -452)
  ctx.rotate(-0.05)
  const panPts = [[-70, -6], [70, -6], [58, 26], [-58, 26]]
  paintCelPart(ctx, panPts, { base: '#E9DFC9', shadow: '#B7A78B', inkWidthFn: 4.5, inkColor: ink, lightDx: -10, lightDy: -8 })
  const cheesePts = [[-64, -6], [-44, -24], [8, -26], [52, -20], [64, -6], [22, 6], [-24, 4]]
  paintCelPart(ctx, cheesePts, { base: '#F0AE3C', shadow: '#C84C24', inkWidthFn: 4.2, inkColor: ink, lightDx: -10, lightDy: -8 })
  fillInkRibbon(ctx, [[-24, -36], [-36, -66], [-16, -96], [-28, -126]], (u) => 5.5 * (1 - u * 0.65), 'rgba(255, 250, 232, 0.88)', false, 8)
  fillInkRibbon(ctx, [[18, -34], [30, -68], [10, -100], [22, -134]], (u) => 5.5 * (1 - u * 0.65), 'rgba(255, 250, 232, 0.88)', false, 8)
  ctx.restore()

  // 3. Squishy Pear-Shaped 1930s Flour-Sack Torso (tapers narrower at shoulders, plump low belly!)
  const torsoPts = [
    [-58, -365], [-88, -295], [-116, -210], [-102, -135],
    [-46, -104], [24, -102], [96, -128], [116, -208], [84, -302], [52, -368],
  ]
  paintCelPart(ctx, torsoPts, {
    base: fur,
    shadow: furShadow,
    rim: furRim,
    inkWidthFn: (u) => 5.4 + Math.sin(u * Math.PI) * 2.6,
    inkColor: ink,
    lightDx: -22,
    lightDy: -20,
  })

  // Creamy buttermilk pear belly following 3/4 torso tilt
  const bellyPts = [[-40, -325], [-72, -235], [-64, -145], [22, -118], [84, -158], [80, -256], [38, -330]]
  paintCelPart(ctx, bellyPts, {
    base: belly,
    shadow: bellyShadow,
    inkWidthFn: (u) => 2.8 + Math.sin(u * Math.PI) * 1.4,
    inkColor: '#8B4218',
    lightDx: -14,
    lightDy: -14,
  })

  // Organic curved tiger stripes wrapping around the left flank
  fillInkRibbon(ctx, [[-108, -235], [-72, -222]], (u) => 10 * (1 - u * 0.5), stripeCol, false, 5)
  fillInkRibbon(ctx, [[-108, -188], [-66, -180]], (u) => 11 * (1 - u * 0.5), stripeCol, false, 5)
  fillInkRibbon(ctx, [[82, -235], [112, -242]], (u) => 9 * (1 - u * 0.4), stripeCol, false, 5)

  // 4. Left rubber-hose arm cocked onto hip + seamless shoulder blend patch
  drawSeamlessRubberLimb(ctx, [[-64, -332], [-164, -274], [-126, -196]], [34, 28], fur, furShadow, ink)
  ctx.save()
  ctx.fillStyle = fur
  ctx.beginPath()
  ctx.ellipse(-68, -322, 20, 22, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  drawCupheadGloveHand(ctx, -118, -192, 0.24, 1, 'hip')

  // 6. Continuous sculpted 3/4 cat head (clean pointed cat ears + flared cheek fur tufts + muzzle!)
  const headCenterY = -470
  const rEar = [[50, -552], [86, -646], [108, -648], [104, -562], [92, -514]]
  paintCelPart(ctx, rEar, { base: fur, shadow: furShadow, inkWidthFn: (u) => 5.0 + Math.sin(u * Math.PI) * 2, inkColor: ink, lightDx: -10, lightDy: -10 })
  const rEarIn = [[68, -550], [92, -622], [94, -540]]
  paintCelPart(ctx, rEarIn, { base: '#E59A89', shadow: '#BE6B5C', inkWidthFn: 3.0, inkColor: ink, lightDx: -6, lightDy: -6 })

  const lEar = [[-112, -528], [-140, -636], [-118, -634], [-72, -592], [-42, -558]]
  paintCelPart(ctx, lEar, { base: fur, shadow: furShadow, inkWidthFn: (u) => 5.2 + Math.sin(u * Math.PI) * 2.2, inkColor: ink, lightDx: -10, lightDy: -10 })
  const lEarIn = [[-102, -534], [-118, -604], [-66, -550]]
  paintCelPart(ctx, lEarIn, { base: '#E59A89', shadow: '#BE6B5C', inkWidthFn: 3.0, inkColor: ink, lightDx: -6, lightDy: -6 })

  const headPts = [
    [-110, -520], [-54, -574], [-12, -582], [4, -604], [22, -580], [76, -564], [110, -514],
    [136, -478], [116, -464], [140, -440], [106, -420],
    [90, -378], [22, -360], [-52, -364], [-104, -398],
    [-144, -428], [-120, -452], [-148, -478],
  ]
  paintCelPart(ctx, headPts, {
    base: fur,
    shadow: furShadow,
    rim: furRim,
    inkWidthFn: (u) => 5.4 + Math.sin(u * Math.PI * 2) * 2.2,
    inkColor: ink,
    lightDx: -20,
    lightDy: -18,
  })

  // Forehead curved tabby stripes
  fillInkRibbon(ctx, [[-24, -578], [-18, -538]], (u) => 9 * (1 - u * 0.4), stripeCol, false, 5)
  fillInkRibbon(ctx, [[0, -582], [4, -534]], (u) => 10 * (1 - u * 0.4), stripeCol, false, 5)
  fillInkRibbon(ctx, [[26, -574], [24, -536]], (u) => 9 * (1 - u * 0.4), stripeCol, false, 5)

  // 7. Iconic Conjoined Cuphead Eyes (vintage off-white ovals + heavy smug fur eyelids + pie-cut pupils)
  const drawEye = (ex, ey, rx, ry, tilt, seedOff) => {
    ctx.save()
    ctx.translate(ex, ey)
    ctx.rotate(tilt)
    const eyePts = []
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      eyePts.push([Math.cos(a) * rx, Math.sin(a) * ry])
    }
    traceSmoothPath(ctx, eyePts, true, 8)
    ctx.fillStyle = '#FCF5E2'
    ctx.fill()

    // Heavy curved smug half-closed eyelid in matching apricot-orange fur
    ctx.save()
    traceSmoothPath(ctx, eyePts, true, 8)
    ctx.clip()
    const lidPts = [[-rx - 10, -ry - 10], [rx + 10, -ry - 10], [rx + 10, -4 + seedOff * 4], [0, -10], [-rx - 10, -2 - seedOff * 4]]
    traceSmoothPath(ctx, lidPts, true, 6)
    ctx.fillStyle = fur
    ctx.fill()
    fillInkRibbon(ctx, [[-rx - 6, -2 - seedOff * 4], [0, -10], [rx + 6, -4 + seedOff * 4]], 5.5, ink, false, 6)

    // Classic 1930s large pie-cut pupil looking slyly at viewer!
    const px = 8 + seedOff * 2
    const py = 14
    const pr = 19
    ctx.fillStyle = '#140E0B'
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.arc(px, py, pr, -0.35, Math.PI * 1.72)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#FFFDF5'
    ctx.beginPath()
    ctx.arc(px - 6, py - 6, 4.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    fillInkRibbon(ctx, eyePts, (u) => 4.2 + Math.sin(u * Math.PI) * 1.8, ink, true, 6)
    ctx.restore()
  }

  drawEye(-26, headCenterY - 22, 34, 48, -0.06, -1)
  drawEye(34, headCenterY - 24, 34, 48, 0.06, 1)

  // Curved expressive eyebrows floating smoothly above eyes
  fillInkRibbon(ctx, [[-68, headCenterY - 76], [-24, headCenterY - 84], [4, headCenterY - 72]], (u) => 6.5 * Math.sin(u * Math.PI) + 2, ink, false, 6)
  fillInkRibbon(ctx, [[18, headCenterY - 68], [48, headCenterY - 86], [84, headCenterY - 78]], (u) => 6.5 * Math.sin(u * Math.PI) + 2, ink, false, 6)

  // 8. Plump creamy muzzle cheeks + wide roguish 1930s smirk + pink button nose + sweeping whiskers
  const muzzlePts = [
    [-58, headCenterY + 26], [-20, headCenterY + 6], [24, headCenterY + 6], [68, headCenterY + 24],
    [76, headCenterY + 58], [28, headCenterY + 78], [-28, headCenterY + 76], [-64, headCenterY + 56],
  ]
  paintCelPart(ctx, muzzlePts, {
    base: '#FCE7BB',
    shadow: '#E2BA7B',
    inkWidthFn: (u) => 3.5 + Math.sin(u * Math.PI) * 1.5,
    inkColor: '#4D220D',
  })

  // Roguish asymmetrical Cuphead smirk curling up into dimple
  fillInkRibbon(ctx, [[-44, headCenterY + 46], [-6, headCenterY + 62], [38, headCenterY + 56], [64, headCenterY + 34]], (u) => 4.8 + Math.sin(u * Math.PI) * 2.0, ink, false, 8)
  fillInkRibbon(ctx, [[56, headCenterY + 26], [70, headCenterY + 36]], 3.8, ink, false, 4)

  // Cute pink cartoon button nose
  const nosePts = [[-14, headCenterY + 14], [4, headCenterY + 4], [22, headCenterY + 14], [14, headCenterY + 28], [-6, headCenterY + 28]]
  paintCelPart(ctx, nosePts, { base: '#EE7D88', shadow: '#BC4B5A', rim: 'rgba(255,245,245,0.6)', inkWidthFn: 3.8, inkColor: ink })

  // Sweeping tapered curved cartoon whiskers
  fillInkRibbon(ctx, [[-56, headCenterY + 30], [-108, headCenterY + 14], [-162, headCenterY + 18]], (u) => 4.2 * (1 - u * 0.8), ink, false, 6)
  fillInkRibbon(ctx, [[-56, headCenterY + 46], [-112, headCenterY + 48], [-156, headCenterY + 62]], (u) => 4.0 * (1 - u * 0.8), ink, false, 6)
  fillInkRibbon(ctx, [[64, headCenterY + 28], [116, headCenterY + 10], [168, headCenterY + 14]], (u) => 4.2 * (1 - u * 0.8), ink, false, 6)
  fillInkRibbon(ctx, [[64, headCenterY + 44], [118, headCenterY + 46], [162, headCenterY + 60]], (u) => 4.0 * (1 - u * 0.8), ink, false, 6)

  ctx.restore()
}

// Render complete 1080x1920 authentic 1930s Cuphead still frame
export function renderPureCupheadFrame(canvas) {
  const w = 1080
  const h = 1920
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  // Layer 1: Painted Watercolor Background Canvas
  const bgCanvas = document.createElement('canvas')
  bgCanvas.width = w
  bgCanvas.height = h
  const bgCtx = bgCanvas.getContext('2d')
  paintInkwellBackground(bgCtx, w, h)
  ctx.drawImage(bgCanvas, 0, 0)

  // Soft cast ground shadow under character boots on cobblestone path
  ctx.save()
  ctx.fillStyle = 'rgba(42, 24, 14, 0.36)'
  ctx.beginPath()
  ctx.ellipse(548, 1474, 158, 34, 0.03, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Layer 2: Dedicated Acetate Cel Layer for Character
  const celCanvas = document.createElement('canvas')
  celCanvas.width = w
  celCanvas.height = h
  const celCtx = celCanvas.getContext('2d')
  drawCupheadCatCel(celCtx, 515, 1465, 1.38)

  // Drop acetate glass-plate cel shadow onto painted background
  ctx.save()
  try { ctx.filter = 'blur(5px)' } catch {}
  ctx.globalAlpha = 0.28
  ctx.drawImage(celCanvas, 8, 10)
  ctx.restore()

  // Draw crisp inked & shaded acetate cel
  ctx.drawImage(celCanvas, 0, 0)

  // Layer 3: Foreground softly out-of-focus 2.5D botanical framing
  paintForegroundFraming(ctx, w, h)

  // Layer 4: 1930s Optical Halation Bloom & 2-Strip Chromatic Fringe
  const bloomCanvas = document.createElement('canvas')
  bloomCanvas.width = 270
  bloomCanvas.height = 480
  const bCtx = bloomCanvas.getContext('2d')
  bCtx.drawImage(canvas, 0, 0, 270, 480)

  ctx.save()
  try { ctx.filter = 'blur(12px)' } catch {}
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = 0.14
  ctx.drawImage(bloomCanvas, 0, 0, w, h)
  ctx.restore()

  // Subtle 2-strip vintage chromatic edge shift
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = 0.045
  ctx.drawImage(celCanvas, 2.5, 0)
  ctx.drawImage(celCanvas, -2.5, 0)
  ctx.restore()

  // Layer 5: Cold-press watercolor paper tooth + warm vintage film vignette + subtle dust
  const paper = createWatercolorPaper(512, 512)
  const pat = ctx.createPattern(paper, 'repeat')
  if (pat) {
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.globalAlpha = 0.42
    ctx.fillStyle = pat
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  // Warm sepia 1930s theater lens vignette
  const vg = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.34, w * 0.5, h * 0.5, h * 0.68)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(0.75, 'rgba(42, 22, 12, 0.14)')
  vg.addColorStop(1, 'rgba(24, 12, 7, 0.56)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, w, h)

  // Tiny vintage film dust & gate frame
  ctx.save()
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.16)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(190, 240)
  ctx.quadraticCurveTo(198, 280, 186, 330)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(18, 10, 6, 0.65)'
  ctx.lineWidth = 18
  ctx.strokeRect(0, 0, w, h)
  ctx.restore()
}
