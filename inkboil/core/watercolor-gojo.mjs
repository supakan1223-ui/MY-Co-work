// 100% Pure-Code 1930s Cuphead Watercolor Gojo Satoru Renderer
// Zero AI generation, zero external images.
import {
  OUT_H,
  OUT_W,
  buildTubePoly,
  createPaperField,
  createWatercolorPainter,
  drawPaintedPiece,
  inkRibbon,
  paintInkwellForegroundAndFinish,
  paintInkwellWatercolorBackdrop,
  traceCurve,
} from './watercolor-engine.mjs'

export function renderPureCodeWatercolorGojo(canvas) {
  canvas.width = OUT_W
  canvas.height = OUT_H
  const ctx = canvas.getContext('2d')
  const field = createPaperField()
  const paintWash = createWatercolorPainter(field)

  const CEL_INK = '#1B141A'
  const piece = (targetCtx, pts, washOpts, inkW = 4.2, inkC = CEL_INK, closed = true) =>
    drawPaintedPiece(targetCtx, paintWash, pts, washOpts, inkW, inkC, closed)

  // Soft twilight-peach & muted lavender Inkwell sky so white hair + Hollow Purple pop!
  paintInkwellWatercolorBackdrop(ctx, paintWash, {
    skyLight: '#F4DEC6',
    skyMid: '#E6B7B5',
    skyDark: '#B38DAE',
    cloudLight: '#FFF8F2',
    cloudMid: '#F0D5D8',
    cloudDark: '#BA98AE',
    shadowCx: 535,
    shadowCy: 1505,
    shadowRx: 175,
  })

  // Dedicated Acetate Cel Canvas for Gojo
  const celCanvas = document.createElement('canvas')
  celCanvas.width = OUT_W
  celCanvas.height = OUT_H
  const cel = celCanvas.getContext('2d')

  const suitWash = { light: '#444F78', mid: '#262D48', dark: '#111526', edgeDark: '#090B15', bloomSeed: 700 }
  const skinWash = { light: '#FFF0DF', mid: '#F4CFAF', dark: '#C89270', edgeDark: '#9B684B', bloomSeed: 710 }
  const hairWash = { light: '#FFFFFF', mid: '#E8F0FA', dark: '#A6BAD6', edgeDark: '#7C93B5', bloomSeed: 720 }
  const gloveWash = { light: '#FFFDF7', mid: '#F2E9D2', dark: '#CEC0A2', edgeDark: '#A89778', bloomSeed: 730 }
  const bootWash = { light: '#4D3B4F', mid: '#2E2131', dark: '#170F1A', edgeDark: '#0D080F', bloomSeed: 740 }
  const spatWash = { light: '#FAF2DF', mid: '#E4D4B4', dark: '#B6A27E', bloomSeed: 750 }
  const blindWash = { light: '#353A4E', mid: '#1D202E', dark: '#0B0D16', edgeDark: '#05060B', bloomSeed: 760 }

  const cx = 535
  const cy = 1430 // Slightly levitating above cobblestone path!
  const sc = 1.24
  const tx = (pts) => pts.map(([x, y]) => [cx + x * sc, cy + y * sc])
  const sw = (fn) => (typeof fn === 'function' ? (u, i, n) => fn(u, i, n) * sc : fn * sc)

  const paintLimb = (pts, widths, washOpts) => {
    const { poly, left, right } = buildTubePoly(pts, widths, 16)
    piece(cel, poly, washOpts, null)
    inkRibbon(cel, left, (u) => 4.4 + Math.sin(u * Math.PI) * 1.6, CEL_INK, false, 4)
    inkRibbon(cel, right, (u) => 4.4 + Math.sin(u * Math.PI) * 1.6, CEL_INK, false, 4)
  }

  // 1) Lanky levitating rubber-hose legs + 1930s spat boots
  // Trailing right leg (viewer's right, floating relaxed)
  paintLimb(tx([[36, -210], [72, -108], [86, -28]]), [36 * sc, 28 * sc], { ...suitWash, bloomSeed: 702 })
  piece(cel, tx([[56, -22], [60, -48], [104, -48], [110, -22]]), spatWash, sw(3.5), CEL_INK)
  piece(cel, tx([[48, -10], [50, -34], [98, -38], [148, -20], [166, 4], [140, 22], [64, 16]]), bootWash, sw((u) => 4.4 + Math.sin(u * Math.PI) * 1.6), CEL_INK)
  inkRibbon(cel, tx([[58, 10], [108, 18], [158, 8]]), sw(6.5), '#110912', false, 6)

  // Forward bent levitating leg (viewer's left, energetic swagger knee-bend!)
  paintLimb(tx([[-36, -205], [-92, -126], [-86, -46]]), [38 * sc, 28 * sc], { ...suitWash, bloomSeed: 704 })
  piece(cel, tx([[-58, -34], [-60, -60], [-108, -60], [-112, -34]]), spatWash, sw(3.5), CEL_INK)
  piece(cel, tx([[-50, -10], [-50, -42], [-94, -52], [-148, -54], [-178, -30], [-156, 2], [-72, 6]]), bootWash, sw((u) => 4.6 + Math.sin(u * Math.PI) * 1.8), CEL_INK)
  inkRibbon(cel, tx([[-56, -2], [-112, 0], [-170, -16]]), sw(7), '#110912', false, 6)

  // 2) Flowing lanky Jujutsu jacket hem & torso (flares outward with anti-gravity swagger!)
  const jacketPts = tx([
    [-52, -412], [-72, -312], [-96, -226], [-82, -182],
    [-16, -196], [24, -198], [94, -176], [104, -224], [74, -314], [54, -412],
  ])
  piece(cel, jacketPts, { ...suitWash, bloomSeed: 706 }, sw((u) => 4.8 + Math.sin(u * Math.PI) * 2.0), CEL_INK)
  // Jacket center placket + fold lines + gold swirl button
  inkRibbon(cel, tx([[2, -400], [6, -280], [2, -202]]), sw(3.2), '#0B0E1A', false, 6)
  inkRibbon(cel, tx([[-42, -252], [-66, -198]]), sw(2.6), '#0B0E1A', false, 4)
  inkRibbon(cel, tx([[46, -250], [72, -196]]), sw(2.6), '#0B0E1A', false, 4)
  piece(cel, tx([[16, -344], [28, -352], [38, -342], [28, -330], [16, -334]]),
    { light: '#FFE787', mid: '#DFAA38', dark: '#9B6816', bloomSeed: 775 }, sw(2.8), CEL_INK)

  // High upturned Jujutsu collar
  const collarPts = tx([[-58, -402], [-62, -456], [-18, -448], [24, -448], [62, -458], [58, -402], [0, -390]])
  piece(cel, collarPts, { ...suitWash, bloomSeed: 708 }, sw(4.4), CEL_INK)

  // 3) Right Arm (viewer's left!) reaching forward holding watercolor Hollow Purple orb!
  paintLimb(tx([[-62, -380], [-164, -334], [-218, -386]]), [32 * sc, 24 * sc], { ...suitWash, bloomSeed: 712 })
  piece(cel, tx([[-58, -392], [-74, -366], [-48, -356], [-42, -384]]), suitWash, null) // shoulder blend
  // White 4-finger cartoon glove cuff & cupped hand under Hollow Purple
  piece(cel, tx([[-236, -378], [-192, -382], [-190, -364], [-238, -360]]), gloveWash, sw(3.6), CEL_INK)
  piece(cel, tx([[-258, -390], [-268, -408], [-228, -418], [-178, -414], [-162, -394], [-182, -378], [-238, -378]]), gloveWash, sw(3.8), CEL_INK)
  piece(cel, tx([[-240, -392], [-264, -412], [-250, -426], [-222, -408]]), gloveWash, sw(3.4), CEL_INK)

  // Watercolor Hollow Purple ("มุราซากิ") glowing energy orb above palm!
  const ox = cx - 224 * sc
  const oy = cy - 494 * sc
  const orbR = 86 * sc
  paintWash(cel, (c) => { c.beginPath(); c.arc(ox, oy, orbR * 1.42, 0, Math.PI * 2); c.fill() }, {
    light: '#E8C2FF', mid: '#A348EE', dark: '#4A188C', opacity: 0.36, granulation: 0.25, edgeStrength: 0.18,
    bloomSeed: 780, gradDir: 'radial', gradBounds: [ox - orbR * 1.4, oy - orbR * 1.4, ox + orbR * 1.4, oy + orbR * 1.4],
  })
  paintWash(cel, (c) => { c.beginPath(); c.arc(ox, oy, orbR * 0.92, 0, Math.PI * 2); c.fill() }, {
    light: '#FFF7FF', mid: '#D47AFF', dark: '#6E22C8', edgeDark: '#3D0F7A', opacity: 0.92, granulation: 0.22, edgeStrength: 0.72,
    bloomSeed: 782, gradDir: 'radial', gradBounds: [ox - orbR, oy - orbR, ox + orbR, oy + orbR],
  })
  paintWash(cel, (c) => { c.beginPath(); c.arc(ox - 8 * sc, oy - 8 * sc, orbR * 0.48, 0, Math.PI * 2); c.fill() }, {
    light: '#FFFFFF', mid: '#C5F6FF', dark: '#9A6EFF', opacity: 0.92, granulation: 0.12, edgeStrength: 0.45,
    bloomSeed: 784, gradDir: 'radial', gradBounds: [ox - orbR * 0.5, oy - orbR * 0.5, ox + orbR * 0.5, oy + orbR * 0.5],
  })
  // Hand-inked 1930s comic lightning bolts & four-point star sparkles around Hollow Purple
  const bolt = (pts) => inkRibbon(cel, pts, (u) => 3.6 * (1 - u * 0.65), '#2C0E54', false, 3)
  bolt([[ox - orbR * 0.85, oy - orbR * 0.35], [ox - orbR * 1.25, oy - orbR * 0.52], [ox - orbR * 1.05, oy - orbR * 0.75], [ox - orbR * 1.45, oy - orbR * 0.95]])
  bolt([[ox + orbR * 0.82, oy - orbR * 0.42], [ox + orbR * 1.22, oy - orbR * 0.58], [ox + orbR * 1.04, oy - orbR * 0.82], [ox + orbR * 1.38, oy - orbR * 1.04]])
  bolt([[ox - orbR * 0.15, oy - orbR * 0.92], [ox + orbR * 0.08, oy - orbR * 1.28], [ox - orbR * 0.12, oy - orbR * 1.38], [ox + orbR * 0.12, oy - orbR * 1.66]])
  const drawSparkle = (sx, sy, sr) => {
    cel.save()
    cel.fillStyle = '#FFFDF8'
    cel.strokeStyle = '#3D146B'
    cel.lineWidth = 2.4
    cel.beginPath()
    cel.moveTo(sx, sy - sr)
    cel.quadraticCurveTo(sx + sr * 0.18, sy - sr * 0.18, sx + sr, sy)
    cel.quadraticCurveTo(sx + sr * 0.18, sy + sr * 0.18, sx, sy + sr)
    cel.quadraticCurveTo(sx - sr * 0.18, sy + sr * 0.18, sx - sr, sy)
    cel.quadraticCurveTo(sx - sr * 0.18, sy - sr * 0.18, sx, sy - sr)
    cel.closePath()
    cel.fill()
    cel.stroke()
    cel.restore()
  }
  drawSparkle(ox - orbR * 1.15, oy + orbR * 0.35, 16 * sc)
  drawSparkle(ox + orbR * 1.05, oy + orbR * 0.28, 14 * sc)
  drawSparkle(ox - orbR * 0.55, oy - orbR * 1.25, 12 * sc)

  // 4) Head Base + Jaw + Confident Toothy 1930s Grin!
  const hy = -515
  // Neck emerging from high collar
  piece(cel, tx([[-28, -425], [-24, -468], [24, -468], [28, -425]]), skinWash, sw(3.6), CEL_INK)

  // Sculpted 1930s cartoon head silhouette (cheeky angular cartoon jaw + ears)
  piece(cel, tx([[-84, hy - 14], [-104, hy - 4], [-102, hy + 28], [-76, hy + 34]]), skinWash, sw(3.8), CEL_INK)
  piece(cel, tx([[84, hy - 14], [104, hy - 4], [102, hy + 28], [76, hy + 34]]), skinWash, sw(3.8), CEL_INK)
  const facePts = tx([
    [-82, hy - 58], [0, hy - 78], [82, hy - 58],
    [88, hy + 6], [68, hy + 56], [12, hy + 80], [-14, hy + 80], [-68, hy + 56], [-88, hy + 6],
  ])
  piece(cel, facePts, skinWash, sw((u) => 4.4 + Math.sin(u * Math.PI) * 1.6), CEL_INK)

  // Nose + wide mischievous 1930s toothy grin!
  inkRibbon(cel, tx([[-8, hy + 18], [8, hy + 24], [-4, hy + 30]]), sw(3.4), CEL_INK, false, 4)
  const grinPts = tx([[-48, hy + 38], [-6, hy + 46], [48, hy + 34], [52, hy + 52], [16, hy + 68], [-26, hy + 68], [-52, hy + 52]])
  piece(cel, grinPts, { light: '#FFFFFF', mid: '#F8F1E2', dark: '#E2D4BC', bloomSeed: 735 }, sw(3.8), CEL_INK)
  inkRibbon(cel, tx([[-22, hy + 44], [-20, hy + 66]]), sw(2.2), CEL_INK, false, 4)
  inkRibbon(cel, tx([[4, hy + 45], [4, hy + 67]]), sw(2.2), CEL_INK, false, 4)
  inkRibbon(cel, tx([[28, hy + 42], [26, hy + 64]]), sw(2.2), CEL_INK, false, 4)

  // 5) Glowing Crystalline Sky-Blue Six-Eyes Pie-Cut Eye (NO outside cheek smudge!)
  const eyePts = []
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    eyePts.push([36 + Math.cos(a) * 26, hy - 12 + Math.sin(a) * 29])
  }
  const tEyePts = tx(eyePts)
  piece(cel, tEyePts, { light: '#FFFFFF', mid: '#E8FCFF', dark: '#ACEEFF', bloomSeed: 792 }, null)

  cel.save()
  traceCurve(cel, tEyePts, true, 10)
  cel.clip()
  // Bright crystalline cyan iris + glowing inner ring + glossy dark-indigo 1930s pie-cut pupil
  const ex = cx + 34 * sc
  const ey = cy + (hy - 10) * sc
  const ig = cel.createRadialGradient(ex, ey, 3 * sc, ex, ey, 24 * sc)
  ig.addColorStop(0, '#B5FAFF')
  ig.addColorStop(0.55, '#42D4FF')
  ig.addColorStop(1, '#1285D4')
  cel.fillStyle = ig
  cel.beginPath()
  cel.arc(ex, ey, 22 * sc, 0, Math.PI * 2)
  cel.fill()
  cel.fillStyle = '#0A2248'
  cel.beginPath()
  cel.moveTo(ex, ey)
  cel.arc(ex, ey, 13 * sc, -0.35, Math.PI * 1.72)
  cel.closePath()
  cel.fill()
  cel.fillStyle = '#FFFFFF'
  cel.beginPath()
  cel.arc(ex - 5 * sc, ey - 6 * sc, 5 * sc, 0, Math.PI * 2)
  cel.fill()
  cel.restore()
  inkRibbon(cel, tEyePts, sw(3.8), CEL_INK, true, 6)
  // Tiny luminous cyan sparkle beside peeking eye
  drawSparkle(cx + 68 * sc, cy + (hy - 32) * sc, 11 * sc)

  // 6) Black Cloth Blindfold lifted dynamically on Gojo's right (viewer's right)!
  const blindPts = tx([
    [-86, hy - 34], [-22, hy - 40], [32, hy - 48], [86, hy - 68],
    [92, hy - 36], [42, hy - 28], [-12, hy + 10], [-86, hy + 14],
  ])
  piece(cel, blindPts, blindWash, sw(4.2), CEL_INK)
  inkRibbon(cel, tx([[-68, hy - 14], [-18, hy - 18], [32, hy - 36]]), sw(2.2), '#464C66', false, 6)

  // 7) Iconic Spiky Snow-White Gojo Hair Crown (sweeping dynamic spikes!)
  const hairPts = tx([
    [-92, hy - 28], [-124, hy - 68], [-94, hy - 88], [-138, hy - 138], [-82, hy - 142],
    [-100, hy - 202], [-44, hy - 170], [-20, hy - 230], [16, hy - 174],
    [58, hy - 222], [70, hy - 160], [134, hy - 176], [100, hy - 116],
    [140, hy - 92], [104, hy - 54], [82, hy - 42],
    [48, hy - 68], [26, hy - 46], [4, hy - 74], [-24, hy - 44], [-54, hy - 70],
  ])
  piece(cel, hairPts, hairWash, sw((u) => 4.2 + Math.sin(u * Math.PI * 3) * 1.4), CEL_INK)
  inkRibbon(cel, tx([[-48, hy - 156], [-32, hy - 102]]), sw(2.4), '#7C93B5', false, 5)
  inkRibbon(cel, tx([[8, hy - 166], [12, hy - 104]]), sw(2.4), '#7C93B5', false, 5)
  inkRibbon(cel, tx([[64, hy - 150], [52, hy - 96]]), sw(2.4), '#7C93B5', false, 5)

  // 8) Fluid S-curve rubber-hose Left Arm sweeping gracefully up to pinch blindfold!
  paintLimb(tx([[58, -380], [162, -372], [176, -455], [134, hy - 42]]), [32 * sc, 24 * sc], { ...suitWash, bloomSeed: 716 })
  piece(cel, tx([[48, -392], [74, -368], [52, -356], [44, -384]]), suitWash, null) // shoulder blend
  // Rolled cuff + white gloved hand pinching blindfold edge at [88, hy - 54]!
  piece(cel, tx([[114, hy - 28], [156, hy - 34], [158, hy - 14], [116, hy - 8]]), gloveWash, sw(3.6), CEL_INK)
  piece(cel, tx([[92, hy - 66], [138, hy - 72], [158, hy - 46], [142, hy - 22], [102, hy - 24], [82, hy - 46]]), gloveWash, sw(3.8), CEL_INK)
  piece(cel, tx([[82, hy - 62], [68, hy - 76], [96, hy - 84], [114, hy - 64]]), gloveWash, sw(3.4), CEL_INK)
  inkRibbon(cel, tx([[112, hy - 54], [134, hy - 52]]), sw(2.4), CEL_INK, false, 4)
  inkRibbon(cel, tx([[114, hy - 40], [136, hy - 38]]), sw(2.4), CEL_INK, false, 4)

  // Composite Gojo Acetate Cel Shadow + Crisp Cel over Painted Backdrop
  ctx.save()
  try { ctx.filter = 'blur(5px)' } catch {}
  ctx.globalAlpha = 0.24
  ctx.drawImage(celCanvas, 8, 10)
  ctx.restore()
  ctx.drawImage(celCanvas, 0, 0)

  paintInkwellForegroundAndFinish(ctx, paintWash, field)
}
