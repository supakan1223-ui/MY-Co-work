// Expressive Variable-Width Hand-Inked 2D Characters & Depth Props
// Fuses claude-animated-shorts (toon.ts inkRing), claude-animation-skill (pen.mjs grain/hatch),
// animation-styles (brush taper/boil), and cartoon-shorts-skill (anime curvy curves & cel crescent shading)
import * as THREE from 'three'

function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

function signedHash(seed, i, boil) {
  return (hash(seed * 91.7 + boil * 13.37 + i * 7.13) - 0.5) * 2
}

// Trace smooth Catmull-Rom / quadratic-midpoint curve with optional sharp corners ([x, y, 1])
export function curvyPath(ctx, pts, closed = true) {
  if (!pts || pts.length < 2) return
  const n = pts.length
  ctx.beginPath()
  if (!closed) {
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < n - 1; i++) {
      const p = pts[i]
      const nxt = pts[i + 1]
      if (p[2]) ctx.lineTo(p[0], p[1])
      else ctx.quadraticCurveTo(p[0], p[1], (p[0] + nxt[0]) * 0.5, (p[1] + nxt[1]) * 0.5)
    }
    ctx.lineTo(pts[n - 1][0], pts[n - 1][1])
    return
  }
  const m0x = pts[0][2] ? pts[0][0] : (pts[n - 1][0] + pts[0][0]) * 0.5
  const m0y = pts[0][2] ? pts[0][1] : (pts[n - 1][1] + pts[0][1]) * 0.5
  ctx.moveTo(m0x, m0y)
  for (let i = 0; i < n; i++) {
    const cur = pts[i]
    const nxt = pts[(i + 1) % n]
    if (cur[2]) {
      ctx.lineTo(cur[0], cur[1])
      if (!nxt[2]) ctx.lineTo((cur[0] + nxt[0]) * 0.5, (cur[1] + nxt[1]) * 0.5)
    } else {
      const mx = nxt[2] ? nxt[0] : (cur[0] + nxt[0]) * 0.5
      const my = nxt[2] ? nxt[1] : (cur[1] + nxt[1]) * 0.5
      ctx.quadraticCurveTo(cur[0], cur[1], mx, my)
    }
  }
  ctx.closePath()
}

// Sample the EXACT same quadratic-midpoint curve traced by curvyPath() so inkRing() hugs fills 100% flush
function sampleCurvyPath(pts, closed = true, segsPerEdge = 6) {
  if (!pts || pts.length < 2) return []
  const n = pts.length
  const out = []

  const pushQuad = (x0, y0, cx, cy, x1, y1, steps) => {
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const mt = 1 - t
      out.push([
        mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
        mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
      ])
    }
  }
  const pushLine = (x0, y0, x1, y1, steps) => {
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t])
    }
  }

  if (!closed) {
    let px = pts[0][0]
    let py = pts[0][1]
    for (let i = 1; i < n - 1; i++) {
      const cur = pts[i]
      const nxt = pts[i + 1]
      if (cur[2]) {
        pushLine(px, py, cur[0], cur[1], segsPerEdge)
        px = cur[0]
        py = cur[1]
      } else {
        const mx = (cur[0] + nxt[0]) * 0.5
        const my = (cur[1] + nxt[1]) * 0.5
        pushQuad(px, py, cur[0], cur[1], mx, my, segsPerEdge)
        px = mx
        py = my
      }
    }
    pushLine(px, py, pts[n - 1][0], pts[n - 1][1], segsPerEdge)
    out.push([pts[n - 1][0], pts[n - 1][1]])
    return out
  }

  let px = pts[0][2] ? pts[0][0] : (pts[n - 1][0] + pts[0][0]) * 0.5
  let py = pts[0][2] ? pts[0][1] : (pts[n - 1][1] + pts[0][1]) * 0.5
  for (let i = 0; i < n; i++) {
    const cur = pts[i]
    const nxt = pts[(i + 1) % n]
    if (cur[2]) {
      pushLine(px, py, cur[0], cur[1], Math.max(2, Math.floor(segsPerEdge / 2)))
      if (!nxt[2]) {
        const mx = (cur[0] + nxt[0]) * 0.5
        const my = (cur[1] + nxt[1]) * 0.5
        pushLine(cur[0], cur[1], mx, my, Math.max(2, Math.floor(segsPerEdge / 2)))
        px = mx
        py = my
      } else {
        px = cur[0]
        py = cur[1]
      }
    } else {
      const mx = nxt[2] ? nxt[0] : (cur[0] + nxt[0]) * 0.5
      const my = nxt[2] ? nxt[1] : (cur[1] + nxt[1]) * 0.5
      pushQuad(px, py, cur[0], cur[1], mx, my, segsPerEdge)
      px = mx
      py = my
    }
  }
  return out
}

// Variable-width hand-inked calligraphy outline weighted by light direction (thin sunlit, thick shadow underside)
export function inkRing(ctx, rawPts, {
  closed = true,
  baseW = 3.2,
  thickW = 9.8,
  lightAngle = -Math.PI * 0.72, // upper-left key light
  boilFrame = 0,
  seed = 17,
  color = '#1B110E',
  wobbleAmp = 0.75,
} = {}) {
  const pts = sampleCurvyPath(rawPts, closed, 6)
  const n = pts.length
  if (n < 3) return
  const lx = Math.cos(lightAngle)
  const ly = Math.sin(lightAngle)

  const outer = []
  const inner = []

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n]
    const cur = pts[i]
    const next = pts[(i + 1) % n]
    const dx = (!closed && i === 0) ? next[0] - cur[0] : (!closed && i === n - 1) ? cur[0] - prev[0] : next[0] - prev[0]
    const dy = (!closed && i === 0) ? next[1] - cur[1] : (!closed && i === n - 1) ? cur[1] - prev[1] : next[1] - prev[1]
    const len = Math.hypot(dx, dy) || 1
    // Outward normal (for CW canvas coordinates)
    const nx = dy / len
    const ny = -dx / len

    // Weight thicker on underside / shadow-facing contour
    const away = Math.max(0, -(nx * lx + ny * ly) * 0.5 + 0.5)
    const downBias = Math.max(0, ny * 0.4)
    const taper = closed ? 1.0 : Math.pow(Math.sin((i / (n - 1)) * Math.PI), 0.45) * 0.85 + 0.15
    const wob = signedHash(seed, i, boilFrame) * wobbleAmp
    const halfW = (baseW + (thickW - baseW) * Math.min(1, away * 0.78 + downBias)) * 0.5 * taper

    outer.push([cur[0] + nx * (halfW + wob), cur[1] + ny * (halfW + wob)])
    inner.push([cur[0] - nx * (halfW - wob * 0.5), cur[1] - ny * (halfW - wob * 0.5)])
  }

  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(outer[0][0], outer[0][1])
  for (let i = 1; i < n; i++) ctx.lineTo(outer[i][0], outer[i][1])
  if (closed) {
    ctx.closePath()
    ctx.moveTo(inner[0][0], inner[0][1])
    for (let i = n - 1; i >= 1; i--) ctx.lineTo(inner[i][0], inner[i][1])
    ctx.closePath()
    ctx.fill('evenodd')
  } else {
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1])
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

// Three-Layer Surface Rule: base gradient -> clipped two-tone crescent shadow + rim highlight + pen hatch -> variable inkRing
export function celPaint(ctx, pts, {
  base,
  lit,
  shadow,
  rim = null,
  hatch = false,
  wetEdge = false,
  inkColor = '#1B110E',
  baseW = 3.2,
  thickW = 9.5,
  lightAngle = -Math.PI * 0.72,
  boilFrame = 0,
  seed = 10,
  shadowShift = [-18, -16],
} = {}) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of pts) {
    if (p[0] < minX) minX = p[0]
    if (p[1] < minY) minY = p[1]
    if (p[0] > maxX) maxX = p[0]
    if (p[1] > maxY) maxY = p[1]
  }
  const cx = (minX + maxX) * 0.5
  const cy = (minY + maxY) * 0.5
  const rad = Math.max(40, Math.hypot(maxX - minX, maxY - minY) * 0.6)

  ctx.save()
  curvyPath(ctx, pts, true)
  // Soft radial gouache base
  const rg = ctx.createRadialGradient(
    cx + Math.cos(lightAngle) * rad * 0.35,
    cy + Math.sin(lightAngle) * rad * 0.35,
    rad * 0.08,
    cx,
    cy,
    rad,
  )
  rg.addColorStop(0, lit || base)
  rg.addColorStop(0.65, base)
  rg.addColorStop(1, shadow)
  ctx.fillStyle = rg
  ctx.fill()

  // Clipped interior cel shadow crescent + optional diagonal ink hatching + rim highlight
  ctx.save()
  ctx.clip()
  ctx.fillStyle = shadow
  ctx.globalAlpha = 0.42
  const offPts = pts.map((p) => [p[0] + shadowShift[0], p[1] + shadowShift[1], p[2]])
  ctx.beginPath()
  ctx.rect(minX - 30, minY - 30, (maxX - minX) + 60, (maxY - minY) + 60)
  const sub = sampleCurvyPath(offPts, true, 4)
  ctx.moveTo(sub[0][0], sub[0][1])
  for (let i = sub.length - 1; i >= 1; i--) ctx.lineTo(sub[i][0], sub[i][1])
  ctx.closePath()
  ctx.fill('evenodd')

  if (hatch) {
    ctx.globalAlpha = 0.22
    ctx.strokeStyle = inkColor
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    for (let x = maxX - (maxX - minX) * 0.42; x < maxX + 60; x += 11) {
      ctx.beginPath()
      ctx.moveTo(x, minY + 10)
      ctx.lineTo(x - 42, maxY + 10)
      ctx.stroke()
    }
  }

  if (wetEdge) {
    // Painterly watercolor perimeter pigment pool (PC / PC-Ultra quality boost)
    ctx.globalAlpha = 0.28
    ctx.strokeStyle = shadow
    ctx.lineWidth = 14
    ctx.lineJoin = 'round'
    curvyPath(ctx, pts, true)
    ctx.stroke()
  }

  if (rim) {
    ctx.globalAlpha = 0.65
    ctx.strokeStyle = rim
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    ctx.save()
    ctx.translate(Math.cos(lightAngle) * -3, Math.sin(lightAngle) * -3)
    curvyPath(ctx, pts, true)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
  ctx.restore()

  inkRing(ctx, pts, { baseW, thickW, lightAngle, boilFrame, seed, color: inkColor })
}

// Smooth tapered rubber-hose noodle limb with round joints & thick-ink shadow outline
function noodleLimb(ctx, p0, p1, p2, w, fill, inkColor = '#1B110E') {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = inkColor
  ctx.lineWidth = w + 10
  ctx.beginPath()
  ctx.moveTo(p0[0], p0[1])
  ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1])
  ctx.stroke()

  ctx.strokeStyle = fill
  ctx.lineWidth = w
  ctx.beginPath()
  ctx.moveTo(p0[0], p0[1])
  ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1])
  ctx.stroke()
  ctx.restore()
}

// Draw appealing Cuphead + Classic American Cartoon Smart Tabby Cat (768x1280 card)
export function drawSmartCat(ctx, {
  boilFrame = 0,
  blink = false,
  mouthOpen = 0.35, // 0..1
  mood = 'cuphead-day',
  wetEdge = false,
  accessory = null,
  cloak = false,
  sleeping = false,
  t = 0,
} = {}) {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  ctx.clearRect(0, 0, w, h)

  const isNight = mood === 'hollow-night' || cloak
  const ink = isNight ? '#110D16' : '#1E120E'
  const furBase = '#EE862A'
  const furLit = '#FFB652'
  const furShadow = '#BA4E16'
  const creamLit = '#FFF2D6'
  const creamBase = '#F5CF8E'
  const lightAngle = isNight ? -Math.PI * 0.25 : -Math.PI * 0.72
  const swish = Math.sin(t * 2.8) * 24

  ctx.save()
  // Scale coordinates cleanly whether card canvas is 512x854 (mobile) or 1024x1706 (pc-ultra)
  const k = w / 768
  ctx.scale(k, k)
  // Place feet solidly at bottom edge (~94% of 1280 reference height) so ground contact lines up cleanly with 3D floor
  ctx.translate(768 * 0.5, 1280 * 0.94)

  // 1. Expressive S-curve Striped Cat Tail behind body
  const tailPts = [
    [-65, -240],
    [-195, -275 + swish * 0.4],
    [-255, -420 + swish],
    [-215, -525 + swish * 1.15],
    [-175, -495 + swish],
    [-195, -395 + swish * 0.7],
    [-140, -295 + swish * 0.3],
    [-55, -275],
  ]
  celPaint(ctx, tailPts, {
    base: furBase, lit: furLit, shadow: furShadow, wetEdge,
    inkColor: ink, baseW: 3, thickW: 8.5, lightAngle, boilFrame, seed: 31,
  })
  // Tail stripes
  ctx.save()
  curvyPath(ctx, tailPts, true)
  ctx.clip()
  ctx.fillStyle = '#52220B'
  for (const sy of [-315, -385, -455]) {
    ctx.beginPath()
    ctx.ellipse(-205, sy + swish * 0.75, 58, 13, 0.35, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  // 2. Plump Cartoon Feet & Legs grounded at y=0
  const footPtsL = [[-95, -45], [-115, -8, 1], [-22, -4, 1], [-18, -42], [-56, -54]]
  const footPtsR = [[22, -42], [25, -4, 1], [122, -8, 1], [104, -48], [60, -56]]
  noodleLimb(ctx, [-58, -165], [-74, -95], [-66, -34], 26, furBase, ink)
  noodleLimb(ctx, [56, -165], [70, -95], [64, -34], 26, furBase, ink)
  celPaint(ctx, footPtsL, { base: '#FFF6E6', lit: '#FFFFFF', shadow: '#D8C4A6', inkColor: ink, baseW: 3, thickW: 8, lightAngle, boilFrame, seed: 41 })
  celPaint(ctx, footPtsR, { base: '#FFF6E6', lit: '#FFFFFF', shadow: '#D8C4A6', inkColor: ink, baseW: 3, thickW: 8, lightAngle, boilFrame, seed: 42 })

  // 3. Far Left Rubber-Hose Arm tucked smugly on hip
  noodleLimb(ctx, [-108, -370], [-192, -310], [-132, -245], 24, furShadow, ink)
  celPaint(ctx, [[-145, -268], [-168, -242], [-142, -214], [-108, -226], [-112, -258]], {
    base: '#FFF9ED', lit: '#FFFFFF', shadow: '#D8C5AB', inkColor: ink, baseW: 2.8, thickW: 7, lightAngle, boilFrame, seed: 45,
  })

  // 4. Pear-Shaped Chubby Body Silhouette
  const bodyPts = [
    [-95, -408],
    [95, -408],
    [138, -275],
    [118, -150],
    [0, -128],
    [-118, -150],
    [-138, -275],
  ]
  celPaint(ctx, bodyPts, {
    base: furBase, lit: furLit, shadow: furShadow,
    rim: isNight ? '#75DBFF' : '#FFE4A3',
    hatch: isNight,
    inkColor: ink, baseW: 3.5, thickW: 10.5, lightAngle, boilFrame, seed: 52,
    shadowShift: isNight ? [20, -14] : [-20, -16],
  })

  // Creamy Belly Oval & Collar/Cloak
  const bellyPts = [[0, -372], [68, -295], [62, -172], [0, -152], [-62, -172], [-68, -295]]
  celPaint(ctx, bellyPts, {
    base: creamBase, lit: creamLit, shadow: '#CE9956',
    inkColor: ink, baseW: 2.5, thickW: 6, lightAngle, boilFrame, seed: 55,
  })

  if (isNight) {
    // Hollow Knight-inspired layered dark-slate traveler cloak with glowing cyan crest clasp!
    const cloakPts = [
      [-115, -412, 1],
      [-192, -260],
      [-148, -135, 1],
      [-55, -182, 1],
      [0, -238],
      [55, -182, 1],
      [148, -135, 1],
      [192, -260],
      [115, -412, 1],
      [0, -372],
    ]
    celPaint(ctx, cloakPts, {
      base: '#202B48', lit: '#2D3C63', shadow: '#0E1426',
      rim: '#7EE8FF', hatch: true,
      inkColor: ink, baseW: 3.4, thickW: 10, lightAngle, boilFrame, seed: 61,
    })
    // Bright cyan enamel clasp pin
    ctx.save()
    ctx.fillStyle = '#90F0FF'
    ctx.strokeStyle = ink
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, -376, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // 5. Pointed Tabby Cat Ears (Behind head outline)
  const earLPts = [[-132, -622], [-182, -792, 1], [-46, -692]]
  const earRPts = [[46, -692], [182, -792, 1], [132, -622]]
  celPaint(ctx, earLPts, { base: furBase, lit: furLit, shadow: furShadow, inkColor: ink, baseW: 3.2, thickW: 9, lightAngle, boilFrame, seed: 71 })
  celPaint(ctx, earRPts, { base: furBase, lit: furLit, shadow: furShadow, inkColor: ink, baseW: 3.2, thickW: 9, lightAngle, boilFrame, seed: 72 })
  // Pink inner ear triangles
  for (const [dir, s] of [[-1, 73], [1, 74]]) {
    const inner = [[dir * 124, -636], [dir * 155, -748, 1], [dir * 66, -680]]
    curvyPath(ctx, inner, true)
    ctx.fillStyle = '#F29A9E'
    ctx.fill()
    ctx.strokeStyle = ink
    ctx.lineWidth = 4
    ctx.stroke()
  }

  // 6. Wide Expressive Cartoon Cat Head
  const headPts = [
    [0, -708],
    [138, -688],
    [194, -552],
    [176, -445],
    [82, -398],
    [0, -390],
    [-82, -398],
    [-176, -445],
    [-194, -552],
    [-138, -688],
  ]
  celPaint(ctx, headPts, {
    base: furBase, lit: furLit, shadow: furShadow,
    rim: isNight ? '#82ECFF' : '#FFE8AD',
    hatch: isNight,
    inkColor: ink, baseW: 3.6, thickW: 10.8, lightAngle, boilFrame, seed: 81,
    shadowShift: isNight ? [24, -14] : [-24, -18],
  })

  // Tabby Forehead & Cheek Stripes (clipped inside head!)
  ctx.save()
  curvyPath(ctx, headPts, true)
  ctx.clip()
  ctx.fillStyle = '#5A240B'
  for (const [sx, rot, hLen] of [[0, 0, 52], [-42, -0.22, 42], [42, 0.22, 42]]) {
    ctx.save()
    ctx.translate(sx, -672)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.ellipse(0, 0, 12, hLen, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(side * 162, -525, 34, 9, side * 0.2, 0, Math.PI * 2)
    ctx.ellipse(side * 154, -490, 30, 8, side * 0.1, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

    // 7. Big Expressive Half-Lidded Cuphead Pie-Cut Eyes
  for (const side of [-1, 1]) {
    const ex = side * 60
    const ey = -562
    ctx.save()
    ctx.translate(ex, ey)
    if (blink || sleeping) {
      ctx.strokeStyle = ink
      ctx.lineWidth = 8
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-40, 6)
      ctx.quadraticCurveTo(0, 22, 40, 6)
      ctx.stroke()
    } else {
      // Creamy-white sclera oval
      ctx.fillStyle = '#FFFDF5'
      ctx.beginPath()
      ctx.ellipse(0, 0, 44, 54, 0, 0, Math.PI * 2)
      ctx.fill()

      // Cuphead pie-cut black pupil looking knowingly slightly right/camera
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(0, 0, 42, 52, 0, 0, Math.PI * 2)
      ctx.clip()

      ctx.fillStyle = '#140C0E'
      ctx.beginPath()
      ctx.moveTo(8, 8)
      ctx.arc(8, 8, 22, 0.28, Math.PI * 2 - 0.52)
      ctx.closePath()
      ctx.fill()

      // Crisp specular highlight dot
      ctx.fillStyle = '#FFFFFF'
      ctx.beginPath()
      ctx.arc(-2, -3, 5.5, 0, Math.PI * 2)
      ctx.fill()

      // Heavy smug upper eyelid
      ctx.fillStyle = furLit
      ctx.fillRect(-52, -62, 104, 48)
      ctx.strokeStyle = ink
      ctx.lineWidth = 6.5
      ctx.beginPath()
      ctx.moveTo(-50, -14)
      ctx.quadraticCurveTo(0, -18 + side * 6, 50, -14)
      ctx.stroke()
      ctx.restore()

      // Crisp tapered eye outline
      ctx.strokeStyle = ink
      ctx.lineWidth = 6.5
      ctx.beginPath()
      ctx.ellipse(0, 0, 44, 54, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 8. Chubby Cream Cat Muzzle, Pink Triangle Nose & Talking Smirk Mouth
  const muzzPts = [
    [-86, -495],
    [0, -514],
    [86, -495],
    [104, -445],
    [52, -412],
    [0, -424, 1],
    [-52, -412],
    [-104, -445],
  ]
  celPaint(ctx, muzzPts, {
    base: creamBase, lit: creamLit, shadow: '#D3A363',
    inkColor: ink, baseW: 2.8, thickW: 7, lightAngle, boilFrame, seed: 88,
  })

  // Talking / Smug Smirk Mouth below muzzle
  ctx.save()
  if (mouthOpen > 0.25) {
    const mh = 12 + mouthOpen * 26
    ctx.fillStyle = '#5E161E'
    ctx.strokeStyle = ink
    ctx.lineWidth = 5.5
    ctx.beginPath()
    ctx.moveTo(-48, -424)
    ctx.quadraticCurveTo(6, -440, 58, -426)
    ctx.quadraticCurveTo(46, -412 + mh * 1.4, 4, -408 + mh * 1.45)
    ctx.quadraticCurveTo(-38, -412 + mh * 1.3, -48, -424)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Cute tongue & grin tooth corner
    ctx.save()
    ctx.clip()
    ctx.fillStyle = '#FFFDF5'
    ctx.fillRect(-34, -438, 68, 16)
    ctx.fillStyle = '#F26B7A'
    ctx.beginPath()
    ctx.ellipse(6, -404 + mh, 24, mh * 0.45, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  } else {
    ctx.strokeStyle = ink
    ctx.lineWidth = 6.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-52, -430)
    ctx.quadraticCurveTo(10, -400, 68, -438)
    ctx.stroke()
    // Smug grin dimple curve
    ctx.lineWidth = 4.5
    ctx.beginPath()
    ctx.arc(69, -440, 10, -0.4, 1.4)
    ctx.stroke()
  }
  // Cute pink nose
  curvyPath(ctx, [[-22, -504, 1], [22, -504, 1], [0, -478, 1]], true)
  ctx.fillStyle = '#F28B82'
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.lineWidth = 5
  ctx.stroke()
  // Crisp curved cat whiskers
  ctx.strokeStyle = ink
  ctx.lineWidth = 4.2
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    for (const [dy, rot] of [[-12, -0.14], [10, 0.08]]) {
      ctx.beginPath()
      ctx.moveTo(side * 66, -468 + dy)
      ctx.quadraticCurveTo(side * 125, -475 + dy + rot * 40, side * 176, -460 + dy + rot * 90)
      ctx.stroke()
    }
  }
  ctx.restore()

  // 9. Accessories: Golden Monocle, Geek Glasses, or Gold Crown
  if (accessory === 'monocle' || (!accessory && !isNight)) {
    ctx.save()
    ctx.fillStyle = 'rgba(182, 240, 255, 0.25)'
    ctx.strokeStyle = '#E5AF28'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(60, -562, 54, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = ink
    ctx.lineWidth = 2.6
    ctx.stroke()
    ctx.strokeStyle = '#E5AF28'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(114, -555)
    ctx.quadraticCurveTo(126, -460, 74, -372)
    ctx.stroke()
    ctx.restore()
  } else if (accessory === 'glasses') {
    ctx.save()
    ctx.strokeStyle = ink
    ctx.lineWidth = 7
    ctx.fillStyle = 'rgba(190, 242, 255, 0.22)'
    for (const sx of [-60, 60]) {
      ctx.beginPath()
      ctx.arc(sx, -562, 52, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(-8, -562)
    ctx.lineTo(8, -562)
    ctx.stroke()
    ctx.restore()
  } else if (accessory === 'crown') {
    const crPts = [[-76, -700, 1], [-94, -812, 1], [-36, -756, 1], [0, -836, 1], [36, -756, 1], [94, -812, 1], [76, -700, 1]]
    celPaint(ctx, crPts, {
      base: '#FFD54A', lit: '#FFF394', shadow: '#C88416',
      wetEdge, inkColor: ink, baseW: 3, thickW: 8, lightAngle, boilFrame, seed: 99,
    })
  }

  // 10. Foreground Rubber-Hose Arm holding Steaming Golden Lasagna Pan (Cuphead Day) or Gesturing (Hollow Night)
  noodleLimb(ctx, [98, -365], [178, -310], [186, -245], 24, furBase, ink)
  celPaint(ctx, [[156, -268], [210, -262], [220, -222], [166, -214]], {
    base: '#FFF9ED', lit: '#FFFFFF', shadow: '#D8C5AB', inkColor: ink, baseW: 2.8, thickW: 7, lightAngle, boilFrame, seed: 94,
  })
  if (!isNight) {
    // Mini steaming golden lasagna held triumphantly in right paw!
    ctx.save()
    ctx.translate(215, -278)
    ctx.fillStyle = '#DDD7CA'
    ctx.strokeStyle = ink
    ctx.lineWidth = 5.5
    ctx.beginPath()
    ctx.roundRect(-62, -16, 124, 34, 10)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#E84A27'
    ctx.fillRect(-52, -32, 104, 22)
    ctx.fillStyle = '#FFD94D'
    ctx.beginPath()
    ctx.roundRect(-54, -40, 108, 16, 8)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}

// Draw Hollow Knight-inspired Horned Pale Mask Lantern Companion (640x1100 reference space)
export function drawLanternKnight(ctx, { boilFrame = 0, wetEdge = false, t = 0 } = {}) {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  ctx.clearRect(0, 0, w, h)

  const ink = '#0B0E18'
  const lightAngle = -Math.PI * 0.25
  const bob = Math.sin(t * 2.4) * 6

  ctx.save()
  ctx.scale(w / 640, h / 1100)
  ctx.translate(640 * 0.5, 1100 * 0.94 + bob)

  // Slender dark-ink legs
  noodleLimb(ctx, [-28, -140], [-36, -65], [-34, -8], 16, '#141926', ink)
  noodleLimb(ctx, [28, -140], [36, -65], [34, -8], 16, '#141926', ink)

  // Tattered Slate Cloak with diagonal pen cross-hatching & cyan moonlight rim
  const cloakPts = [
    [-68, -320, 1],
    [68, -320, 1],
    [138, -135, 1],
    [82, -110, 1],
    [34, -145, 1],
    [0, -104, 1],
    [-42, -142, 1],
    [-125, -118, 1],
  ]
  celPaint(ctx, cloakPts, {
    base: '#283656', lit: '#394E78', shadow: '#131B2E',
    rim: '#82E8FF', hatch: true,
    inkColor: ink, baseW: 3, thickW: 9, lightAngle, boilFrame, seed: 121,
  })

  // Iconic Pale Ivory Horned Vessel Mask
  const maskPts = [
    [-82, -555],
    [-112, -685, 1],
    [-46, -595],
    [46, -595],
    [112, -685, 1],
    [82, -555],
    [98, -425],
    [52, -335],
    [0, -320],
    [-52, -335],
    [-98, -425],
  ]
  celPaint(ctx, maskPts, {
    base: '#F0ECE0', lit: '#FFFDF8', shadow: '#B5C2DC',
    rim: '#A2F0FF', hatch: false,
    inkColor: ink, baseW: 3.4, thickW: 10, lightAngle, boilFrame, seed: 125,
    shadowShift: [-22, -14],
  })

  // Deep Dark Hollow Eyes + faint cyan soul glow
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(side * 42, -438)
    ctx.rotate(side * -0.14)
    ctx.fillStyle = '#090C14'
    ctx.beginPath()
    ctx.ellipse(0, 0, 22, 32, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(130, 232, 255, 0.72)'
    ctx.beginPath()
    ctx.arc(side * -3, -8, 4.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Extended arm holding warm glowing golden street/hand lantern cleanly to left/front!
  noodleLimb(ctx, [62, -295], [148, -328], [186, -395], 16, '#141926', ink)
  ctx.save()
  ctx.translate(188, -392)
  const rg = ctx.createRadialGradient(0, 56, 8, 0, 56, 110)
  rg.addColorStop(0, 'rgba(255, 230, 120, 0.85)')
  rg.addColorStop(0.5, 'rgba(255, 175, 55, 0.28)')
  rg.addColorStop(1, 'rgba(255, 150, 40, 0)')
  ctx.fillStyle = rg
  ctx.beginPath()
  ctx.arc(0, 56, 110, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = ink
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, 26)
  ctx.stroke()

  ctx.fillStyle = '#FFE885'
  ctx.strokeStyle = ink
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(-24, 26, 48, 62, 12)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#1E2538'
  ctx.fillRect(-30, 20, 60, 10)
  ctx.fillRect(-26, 84, 52, 10)
  ctx.restore()

  ctx.restore()
}

// Blurred foreground silhouette prop cards for near-field thin-lens DoF depth
export function drawForegroundProp(ctx, variant = 'cup') {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  ctx.clearRect(0, 0, w, h)

  ctx.save()
  ctx.scale(w / 384, h / 420)
  if (variant === 'cup') {
    // Cozy warm teacup saucer corner in foreground
    const cupPts = [[70, 180], [280, 180], [255, 360], [95, 360]]
    celPaint(ctx, cupPts, {
      base: '#E86C4A', lit: '#FF9B73', shadow: '#9E3822',
      inkColor: '#1B110E', baseW: 4, thickW: 11, boilFrame: 0, seed: 201,
    })
    ctx.strokeStyle = '#1B110E'
    ctx.lineWidth = 10
    ctx.fillStyle = '#E86C4A'
    ctx.beginPath()
    ctx.arc(285, 255, 42, -Math.PI * 0.5, Math.PI * 0.5)
    ctx.stroke()
  } else {
    // Rainy wet wrought-iron balustrade spike in night foreground
    const railPts = [[120, 120], [175, 40, 1], [230, 120], [210, 500], [140, 500]]
    celPaint(ctx, railPts, {
      base: '#161F36', lit: '#334C78', shadow: '#0A0E18',
      rim: '#75DAFF', inkColor: '#070A12', baseW: 4, thickW: 10, boilFrame: 0, seed: 202,
    })
  }
  ctx.restore()
}

// Draw 1930s Nervous Human Owner (Jon archetype)
export function drawNervousHuman(ctx, {
  boilFrame = 0,
  mouthOpen = 0.25,
  wetEdge = false,
  shocked = true,
  t = 0,
} = {}) {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  ctx.clearRect(0, 0, w, h)
  const ink = '#1B110E'
  const lightAngle = -Math.PI * 0.72
  const jitterY = shocked ? Math.sin(t * 14) * 8 : Math.sin(t * 3) * 4

  ctx.save()
  ctx.scale(w / 768, h / 1280)
  ctx.translate(384, 1200 + jitterY)

  // Legs + shoes
  noodleLimb(ctx, [-48, -280], [-58, -140], [-54, -22], 28, '#2C3D5E', ink)
  noodleLimb(ctx, [48, -280], [58, -140], [54, -22], 28, '#2C3D5E', ink)
  celPaint(ctx, [[-98, -32], [-18, -36], [-14, 0, 1], [-104, 0, 1]], { base: '#241816', lit: '#4A342E', shadow: '#120B0A', inkColor: ink, baseW: 3, thickW: 8, boilFrame, seed: 301 })
  celPaint(ctx, [[18, -36], [98, -32], [104, 0, 1], [14, 0, 1]], { base: '#241816', lit: '#4A342E', shadow: '#120B0A', inkColor: ink, baseW: 3, thickW: 8, boilFrame, seed: 302 })

  // Flailing arms
  const wave = Math.sin(t * 11) * 55
  noodleLimb(ctx, [-96, -540], [-200, -610 + wave], [-225, -720 - wave * 0.5], 24, '#4CA2DF', ink)
  noodleLimb(ctx, [96, -540], [200, -610 - wave], [225, -720 + wave * 0.5], 24, '#4CA2DF', ink)
  for (const [hx, hy] of [[-225, -725 - wave * 0.5], [225, -725 + wave * 0.5]]) {
    ctx.fillStyle = '#FFE0C4'
    ctx.strokeStyle = ink
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(hx, hy, 28, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  // Sky-blue polo sweater torso
  celPaint(ctx, [[-88, -600], [88, -600], [108, -290], [-108, -290]], {
    base: '#4CA2DF', lit: '#7AC4F5', shadow: '#2D6D9E',
    wetEdge, inkColor: ink, baseW: 3.4, thickW: 10, lightAngle, boilFrame, seed: 305,
  })

  // Head + curly brown hair + big expressive shocked cartoon eyes
  celPaint(ctx, [[-110, -820], [110, -820], [116, -630], [0, -595], [-116, -630]], {
    base: '#FFD9BA', lit: '#FFF0DF', shadow: '#D8A27A',
    wetEdge, inkColor: ink, baseW: 3.5, thickW: 10, lightAngle, boilFrame, seed: 310,
  })
  celPaint(ctx, [[-120, -810], [-85, -915], [0, -900], [92, -918], [122, -805], [70, -845], [0, -838], [-72, -848]], {
    base: '#4B2816', lit: '#6E3F24', shadow: '#261308',
    inkColor: ink, baseW: 3, thickW: 8.5, lightAngle, boilFrame, seed: 312,
  })

  // Shocked eyes + wavy panic mouth
  for (const sx of [-42, 42]) {
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = ink
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(sx, -736, 30, 38, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#160E0C'
    ctx.beginPath()
    ctx.arc(sx, -732, 9, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#6A1620'
  ctx.strokeStyle = ink
  ctx.lineWidth = 5.5
  ctx.beginPath()
  ctx.ellipse(0, -648, 30, 18 + mouthOpen * 22, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

// Draw Goofy Cartoon Floppy Hound (Odie archetype)
export function drawFloppyHound(ctx, { boilFrame = 0, mouthOpen = 0.2, wetEdge = false, t = 0 } = {}) {
  const w = ctx.canvas.width
  const h = ctx.canvas.height
  ctx.clearRect(0, 0, w, h)
  const ink = '#1B110E'
  const lightAngle = -Math.PI * 0.72
  const bounce = Math.abs(Math.sin(t * 5.2)) * 12

  ctx.save()
  ctx.scale(w / 640, h / 1100)
  ctx.translate(320, 1020 - bounce)

  // Tail + legs
  noodleLimb(ctx, [72, -165], [148, -220], [162, -285 + Math.sin(t * 14) * 24], 18, '#F2C14E', ink)
  noodleLimb(ctx, [-45, -135], [-52, -75], [-50, -18], 22, '#F2C14E', ink)
  noodleLimb(ctx, [45, -135], [52, -75], [50, -18], 22, '#F2C14E', ink)

  celPaint(ctx, [[-76, -320], [76, -320], [92, -135], [-92, -135]], {
    base: '#F4C147', lit: '#FFE278', shadow: '#C28A20',
    wetEdge, inkColor: ink, baseW: 3.2, thickW: 9, lightAngle, boilFrame, seed: 401,
  })
  // Red dog collar
  ctx.fillStyle = '#D93829'
  ctx.strokeStyle = ink
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(-72, -338, 144, 30, 14)
  ctx.fill()
  ctx.stroke()

  // Dark brown floppy ears
  const earWig = Math.sin(t * 5.2) * 14
  celPaint(ctx, [[-98, -495], [-162, -330 + earWig], [-110, -295 + earWig], [-76, -445]], {
    base: '#542D18', lit: '#784426', shadow: '#2E160A', inkColor: ink, baseW: 3, thickW: 8, boilFrame, seed: 405,
  })
  celPaint(ctx, [[76, -445], [110, -295 - earWig], [162, -330 - earWig], [98, -495]], {
    base: '#542D18', lit: '#784426', shadow: '#2E160A', inkColor: ink, baseW: 3, thickW: 8, boilFrame, seed: 406,
  })

  // Rounded cheerful yellow dog head + big black nose + floppy pink tongue
  celPaint(ctx, [[-96, -545], [96, -545], [112, -385], [0, -352], [-112, -385]], {
    base: '#F4C147', lit: '#FFE278', shadow: '#C28A20',
    wetEdge, inkColor: ink, baseW: 3.4, thickW: 9.5, lightAngle, boilFrame, seed: 410,
  })
  for (const sx of [-38, 38]) {
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = ink
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(sx, -482, 28, 38, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.arc(sx, -478, 10, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#181110'
  ctx.beginPath()
  ctx.ellipse(0, -424, 30, 20, 0, 0, Math.PI * 2)
  ctx.fill()
  // Long happy tongue!
  ctx.fillStyle = '#F26B7A'
  ctx.strokeStyle = ink
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.ellipse(18, -364, 24, 34 + mouthOpen * 12, 0.15, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function drawActorCard(type, ctx, opts = {}) {
  if (type === 'lantern-knight') return drawLanternKnight(ctx, opts)
  if (type === 'nervous-human') return drawNervousHuman(ctx, opts)
  if (type === 'floppy-hound') return drawFloppyHound(ctx, opts)
  return drawSmartCat(ctx, opts)
}

export function createCardCanvas(w = 768, h = 1280) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  return { canvas: c, ctx, tex }
}
