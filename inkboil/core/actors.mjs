// Parametric Hand-Inked Rubber-Hose & Hollow-Ink Cartoon Puppets (7 Archetypes)
// Features: 2-beat Cuphead idle knee-bounce, rubber-hose limbs with 3-line gloves,
// squash & stretch, directional pupil tracking, blinking, 4-stage audio lip-sync,
// secondary tail/cloak/ear physics, accessories & held props.
import { crossHatch, inkBezier, inkEllipse, inkLine, inkPolyline, inkRect, shadedFill } from './ink-pen.mjs'

function drawCartoonGlove(ctx, x, y, angle, scale, pen, seed = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scale, scale)
  shadedFill(ctx, () => {
    ctx.beginPath()
    ctx.ellipse(0, 0, 24, 20, 0, 0, Math.PI * 2)
  }, { x: -24, y: -20, w: 48, h: 40 }, pen, {
    base: '#FFF9EC',
    shadow: '#D5CBB6',
    inkWidth: 4,
    hatch: false,
    seed,
  })
  // Classic 3-line American cartoon glove back marks
  inkLine(ctx, -8, -9, -5, 4, pen, { width: 2.5, seed: seed + 1 })
  inkLine(ctx, 0, -10, 1, 5, pen, { width: 2.5, seed: seed + 2 })
  inkLine(ctx, 8, -9, 7, 4, pen, { width: 2.5, seed: seed + 3 })
  ctx.restore()
}

function drawRubberLimb(ctx, x0, y0, cx, cy, x1, y1, thickness, color, pen, seed = 1) {
  inkBezier(ctx, x0, y0, cx, cy, (cx + x1) * 0.5, (cy + y1) * 0.5, x1, y1, pen, {
    width: thickness + 7,
    color: pen.inkColor,
    seed,
  })
  inkBezier(ctx, x0, y0, cx, cy, (cx + x1) * 0.5, (cy + y1) * 0.5, x1, y1, pen, {
    width: thickness,
    color,
    seed: seed + 1,
  })
}

function drawShoe(ctx, x, y, dir, color, pen, seed = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(dir, 1)
  shadedFill(ctx, () => {
    ctx.beginPath()
    ctx.ellipse(10, 0, 32, 18, -0.08, 0, Math.PI * 2)
  }, { x: -22, y: -18, w: 64, h: 36 }, pen, {
    base: color,
    shadow: '#2C221E',
    inkWidth: 4.5,
    hatch: false,
    seed,
  })
  ctx.restore()
}

function getLookOffset(lookAt, t) {
  if (lookAt === 'left') return { dx: -7, dy: 0 }
  if (lookAt === 'right') return { dx: 7, dy: 0 }
  if (lookAt === 'up') return { dx: 0, dy: -7 }
  if (lookAt === 'down') return { dx: 0, dy: 6 }
  if (lookAt === 'shifty') return { dx: Math.sin(t * 3.5) * 7, dy: -1 }
  return { dx: 0, dy: 1 }
}

function drawPieCutEyes(ctx, lx, rx, ey, eyeW, eyeH, face, lookAt, t, pen, { glow = false, lidColor = '#F08C35' } = {}) {
  const blink = (t % 3.4) > 3.24
  const { dx, dy } = getLookOffset(lookAt, t)

  const drawOne = (ex, side) => {
    ctx.save()
    // Eye white
    const isSquint = face === 'sleepy' || face === 'smug' || face === 'scheming'
    const isWide = face === 'shocked' || face === 'laughing'
    const h = blink ? 3 : isWide ? eyeH * 1.18 : eyeH

    if (glow) {
      const rg = ctx.createRadialGradient(ex, ey, 4, ex, ey, eyeW * 2.2)
      rg.addColorStop(0, 'rgba(255, 248, 175, 0.72)')
      rg.addColorStop(1, 'rgba(255, 220, 95, 0)')
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.arc(ex, ey, eyeW * 2.2, 0, Math.PI * 2)
      ctx.fill()
    }

    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.ellipse(ex, ey, eyeW, Math.max(3, h), 0, 0, Math.PI * 2)
    }, { x: ex - eyeW, y: ey - h, w: eyeW * 2, h: h * 2 }, pen, {
      base: glow ? '#FFF8CE' : '#FFFDF7',
      shadow: glow ? '#FFE483' : '#DCD4C2',
      inkWidth: 4,
      hatch: false,
      seed: 500 + side,
    })

    if (!blink) {
      // Classic 1930s pie-cut pupil!
      const px = ex + dx
      const py = ey + dy
      const pr = isWide ? eyeW * 0.34 : eyeW * 0.44
      ctx.fillStyle = glow ? '#FFAA22' : '#151110'
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.arc(px, py, pr, -0.35, Math.PI * 1.75)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#FFFFFF'
      ctx.beginPath()
      ctx.arc(px - pr * 0.25, py - pr * 0.28, pr * 0.22, 0, Math.PI * 2)
      ctx.fill()
    }

    // Heavy droopy eyelids for smug / sleepy Garfield vibes!
    if (isSquint && !blink) {
      const lidDrop = face === 'sleepy' ? 0.56 : face === 'smug' ? 0.44 : 0.36
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(ex, ey, eyeW + 2, h + 2, 0, 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = lidColor
      ctx.fillRect(ex - eyeW - 4, ey - h - 4, eyeW * 2 + 8, h * 2 * lidDrop)
      ctx.restore()
      const tilt = face === 'scheming' ? side * 8 : 0
      inkLine(ctx, ex - eyeW, ey - h + h * 2 * lidDrop - tilt, ex + eyeW, ey - h + h * 2 * lidDrop + tilt, pen, {
        width: 4.5,
        seed: 510 + side,
      })
    }

    // Genius glasses glare!
    if (face === 'genius') {
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(ex, ey, eyeW, h, 0, 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.beginPath()
      ctx.moveTo(ex - eyeW, ey + h)
      ctx.lineTo(ex + eyeW * 0.2, ey - h)
      ctx.lineTo(ex + eyeW * 0.75, ey - h)
      ctx.lineTo(ex - eyeW * 0.35, ey + h)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  drawOne(lx, -1)
  drawOne(rx, 1)

  // Eyebrows
  if (face === 'shocked') {
    inkBezier(ctx, lx - 22, ey - eyeH - 18, lx, ey - eyeH - 36, lx + 12, ey - eyeH - 32, lx + 22, ey - eyeH - 16, pen, { width: 5, seed: 520 })
    inkBezier(ctx, rx - 22, ey - eyeH - 16, rx - 12, ey - eyeH - 32, rx, ey - eyeH - 36, rx + 22, ey - eyeH - 18, pen, { width: 5, seed: 521 })
  } else if (face === 'scheming' || face === 'genius') {
    inkLine(ctx, lx - 24, ey - eyeH - 14, lx + 22, ey - eyeH + 2, pen, { width: 5, seed: 522 })
    inkLine(ctx, rx - 22, ey - eyeH + 2, rx + 24, ey - eyeH - 14, pen, { width: 5, seed: 523 })
  }
}

function drawMouth(ctx, mx, my, face, mouthLevel, pen) {
  const open = [0, 8, 17, 26][Math.max(0, Math.min(3, mouthLevel | 0))]
  ctx.save()
  if (open === 0) {
    if (face === 'smug' || face === 'scheming' || face === 'genius') {
      inkBezier(ctx, mx - 24, my + 2, mx - 4, my + 12, mx + 14, my + 10, mx + 28, my - 8, pen, { width: 4.5, seed: 530 })
    } else if (face === 'shocked') {
      inkEllipse(ctx, mx, my + 4, 12, 16, pen, { width: 4, fill: '#54191D', seed: 531 })
    } else if (face === 'laughing') {
      inkPolyline(ctx, [[mx - 24, my - 2], [mx + 24, my - 2], [mx + 14, my + 18], [mx - 14, my + 18]], pen, {
        closed: true, width: 4, fill: '#6E1B20', seed: 532,
      })
    } else {
      inkBezier(ctx, mx - 18, my, mx - 4, my + 7, mx + 8, my + 7, mx + 18, my, pen, { width: 4, seed: 533 })
    }
  } else {
    inkEllipse(ctx, mx, my + open * 0.25, 18 + open * 0.25, open, pen, {
      width: 4.5,
      fill: '#5D151B',
      seed: 534,
    })
    // Little pink cartoon tongue
    inkEllipse(ctx, mx, my + open * 0.68, 11, Math.max(4, open * 0.36), pen, {
      width: 0,
      fill: '#F17982',
    })
  }
  ctx.restore()
}

function drawHeldProp(ctx, prop, x, y, pen, t) {
  if (!prop || prop === 'none') return
  ctx.save()
  ctx.translate(x, y)
  switch (prop) {
    case 'lasagna': {
      // Steaming golden cheese lasagna tray
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(-48, -14, 96, 36, 8)
      }, { x: -48, y: -14, w: 96, h: 36 }, pen, { base: '#C8CFD8', shadow: '#8C97A4', inkWidth: 4, seed: 600 })
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(-42, -32, 84, 24, 6)
      }, { x: -42, y: -32, w: 84, h: 24 }, pen, { base: '#F5BA42', shadow: '#D3522B', inkWidth: 4, seed: 601 })
      for (let s = 0; s < 2; s++) {
        const sy = -44 - ((t * 32 + s * 18) % 34)
        inkLine(ctx, -15 + s * 30, sy, -10 + s * 30, sy - 16, pen, { width: 3, color: 'rgba(255,255,255,0.75)', seed: 602 + s })
      }
      break
    }
    case 'pointer-stick': {
      inkLine(ctx, 0, 12, 95, -95, pen, { width: 6, color: '#6E4526', seed: 610 })
      inkEllipse(ctx, 97, -97, 8, 8, pen, { width: 3, fill: '#F04E3E', seed: 611 })
      break
    }
    case 'chess-king': {
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.moveTo(-18, 22)
        ctx.lineTo(-10, -24)
        ctx.lineTo(10, -24)
        ctx.lineTo(18, 22)
        ctx.closePath()
      }, { x: -18, y: -24, w: 36, h: 46 }, pen, { base: '#FFF2C8', shadow: '#C2AD7D', inkWidth: 4, seed: 615 })
      inkEllipse(ctx, 0, -32, 13, 12, pen, { width: 4, fill: '#FFF2C8', seed: 616 })
      inkLine(ctx, 0, -52, 0, -38, pen, { width: 4, seed: 617 })
      inkLine(ctx, -7, -45, 7, -45, pen, { width: 4, seed: 618 })
      break
    }
    case 'bill-stack': {
      for (let i = 0; i < 3; i++) {
        inkRect(ctx, -34 + i * 3, -18 - i * 8, 68, 28, pen, { width: 3.5, fill: '#FAF0D9', seed: 620 + i })
      }
      inkLine(ctx, -18, -22, 18, -22, pen, { width: 3, color: '#D43D32', seed: 624 })
      break
    }
    case 'magnifying-glass': {
      inkLine(ctx, 0, 0, -26, 36, pen, { width: 8, color: '#5A351D', seed: 630 })
      inkEllipse(ctx, 16, -20, 26, 26, pen, { width: 6, color: '#24201E', fill: 'rgba(185, 240, 255, 0.45)', seed: 631 })
      break
    }
    case 'lantern': {
      const rg = ctx.createRadialGradient(0, 28, 4, 0, 28, 95)
      rg.addColorStop(0, 'rgba(255, 220, 125, 0.78)')
      rg.addColorStop(1, 'rgba(255, 160, 50, 0)')
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.arc(0, 28, 95, 0, Math.PI * 2)
      ctx.fill()
      inkRect(ctx, -16, 8, 32, 38, pen, { width: 4, fill: '#FFD870', seed: 635 })
      break
    }
    case 'mug': {
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(-18, -20, 36, 40, 8)
      }, { x: -18, y: -20, w: 36, h: 40 }, pen, { base: '#F5EEE0', shadow: '#C9BFA9', inkWidth: 4, seed: 640 })
      break
    }
  }
  ctx.restore()
}

function drawAccessory(ctx, acc, headY, pen) {
  if (!acc || acc === 'none') return
  ctx.save()
  if (acc === 'monocle') {
    inkEllipse(ctx, 36, headY - 6, 32, 32, pen, { width: 4.5, color: '#F2B830', fill: 'rgba(215, 245, 255, 0.25)', seed: 650 })
    inkBezier(ctx, 68, headY - 4, 88, headY + 45, 72, headY + 95, 45, headY + 135, pen, { width: 2.5, color: '#D49A22', seed: 651 })
  } else if (acc === 'glasses') {
    inkEllipse(ctx, -36, headY - 6, 32, 26, pen, { width: 5, color: '#1A1614', fill: 'rgba(255,255,255,0.22)', seed: 652 })
    inkEllipse(ctx, 36, headY - 6, 32, 26, pen, { width: 5, color: '#1A1614', fill: 'rgba(255,255,255,0.22)', seed: 653 })
    inkLine(ctx, -4, headY - 6, 4, headY - 6, pen, { width: 5, seed: 654 })
  } else if (acc === 'crown') {
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.moveTo(-42, headY - 76)
      ctx.lineTo(-48, headY - 128)
      ctx.lineTo(-18, headY - 102)
      ctx.lineTo(0, headY - 140)
      ctx.lineTo(18, headY - 102)
      ctx.lineTo(48, headY - 128)
      ctx.lineTo(42, headY - 76)
      ctx.closePath()
    }, { x: -48, y: headY - 140, w: 96, h: 64 }, pen, { base: '#FFD148', shadow: '#C88919', inkWidth: 4.5, seed: 656 })
  } else if (acc === 'bowtie') {
    inkPolyline(ctx, [[0, headY + 78], [-32, headY + 62], [-32, headY + 94]], pen, { closed: true, width: 4, fill: '#D93B32', seed: 658 })
    inkPolyline(ctx, [[0, headY + 78], [32, headY + 62], [32, headY + 94]], pen, { closed: true, width: 4, fill: '#D93B32', seed: 659 })
    inkEllipse(ctx, 0, headY + 78, 10, 10, pen, { width: 4, fill: '#F04E42', seed: 660 })
  }
  ctx.restore()
}

export function drawActor(ctx, spec, pen, t, mouthLevel = 0) {
  const {
    type = 'tabby-cat',
    x = 540,
    y = 1230,
    scale = 1,
    flip = 1,
    action = 'idle-bounce',
    face = 'smug',
    lookAt = 'camera',
    prop = 'none',
    accessory = 'none',
    cloak = false,
    glowEyes = false,
    palette = {},
  } = spec

  // Cuphead 2-beat bounce & squash-and-stretch kinematics
  const beat = Math.sin(t * 7.2)
  let bounceY = Math.abs(beat) * -9
  let sx = 1 + Math.abs(beat) * 0.025
  let sy = 1 - Math.abs(beat) * 0.025
  let lean = 0
  let jumpY = 0

  if (action === 'smug-lean') {
    lean = -0.09
    bounceY = Math.sin(t * 3.8) * 4
  } else if (action === 'scheming-rub') {
    lean = 0.08
    bounceY = Math.sin(t * 9) * 3
  } else if (action === 'sleeping-fake') {
    lean = -0.05
    bounceY = Math.sin(t * 2.2) * 5
    sx = 1.06
    sy = 0.94
  } else if (action === 'shocked-jump') {
    const hop = Math.abs(Math.sin(t * 8.5))
    jumpY = -58 * hop
    sy = 1.12 - hop * 0.08
    sx = 0.9 + hop * 0.08
  } else if (action === 'strut-walk') {
    bounceY = Math.abs(Math.sin(t * 10)) * -18
    lean = Math.sin(t * 10) * 0.08
  } else if (action === 'panic-wave') {
    bounceY = Math.abs(Math.sin(t * 14)) * -14
    lean = Math.sin(t * 14) * 0.11
  }

  // Ground cast shadow
  ctx.save()
  ctx.translate(x, y + 6)
  ctx.scale(scale, scale)
  ctx.fillStyle = 'rgba(10, 7, 12, 0.34)'
  const shScale = Math.max(0.55, 1 + jumpY / 220)
  ctx.beginPath()
  ctx.ellipse(0, 0, 96 * shScale, 24 * shScale, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(x, y + bounceY + jumpY)
  ctx.scale(scale * flip, scale)
  ctx.rotate(lean)
  ctx.scale(sx, sy)

  // Optional Hollow Knight dramatic dark cloak overlay behind actor
  if (cloak || type === 'lantern-knight') {
    const wave = Math.sin(t * 4.5) * 14
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.moveTo(-78, -195)
      ctx.quadraticCurveTo(-118 + wave, -75, -96 + wave, -8)
      ctx.lineTo(-42, -26)
      ctx.lineTo(0, -10)
      ctx.lineTo(48, -26)
      ctx.lineTo(96 - wave * 0.5, -8)
      ctx.quadraticCurveTo(116, -75, 78, -195)
      ctx.closePath()
    }, { x: -118, y: -195, w: 236, h: 195 }, pen, {
      base: '#283358',
      shadow: '#111830',
      rim: 'rgba(155, 222, 255, 0.35)',
      inkColor: '#060810',
      inkWidth: 5,
      hatchCross: true,
      seed: 700,
    })
  }

  if (type === 'tabby-cat') {
    const fur = palette.fur || '#F08C35'
    const furShadow = palette.furShadow || '#B85619'
    const belly = palette.belly || '#FCE5B4'
    const stripe = palette.stripe || '#7A320C'

    // Expressive swishing tabby tail
    const tailWag = Math.sin(t * 4.8) * 28
    drawRubberLimb(ctx, -68, -68, -145, -95 + tailWag, -135, -185 + tailWag, 24, fur, pen, 710)

    // Chunky cartoon legs + shoes/paws
    drawRubberLimb(ctx, -38, -42, -46, -18, -42, -6, 22, fur, pen, 712)
    drawRubberLimb(ctx, 38, -42, 46, -18, 42, -6, 22, fur, pen, 714)
    drawShoe(ctx, -44, -2, -1, '#F6C97E', pen, 716)
    drawShoe(ctx, 44, -2, 1, '#F6C97E', pen, 717)

    // Plump Garfield-style round torso
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.ellipse(0, -118, 92, 98, 0, 0, Math.PI * 2)
    }, { x: -92, y: -216, w: 184, h: 196 }, pen, {
      base: fur,
      shadow: furShadow,
      inkWidth: 5.5,
      seed: 720,
    })
    // Belly patch
    inkEllipse(ctx, 4, -104, 56, 66, pen, { width: 3.5, color: furShadow, fill: belly, seed: 721 })
    // Side tabby stripes
    inkLine(ctx, -82, -136, -54, -132, pen, { width: 7, color: stripe, seed: 722 })
    inkLine(ctx, -86, -108, -56, -108, pen, { width: 7, color: stripe, seed: 723 })
    inkLine(ctx, 56, -132, 82, -136, pen, { width: 7, color: stripe, seed: 724 })

    // Pointy ears
    const earBaseY = -275
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.moveTo(-66, earBaseY)
      ctx.lineTo(-82, earBaseY - 62)
      ctx.lineTo(-28, earBaseY - 26)
      ctx.closePath()
    }, { x: -82, y: earBaseY - 62, w: 54, h: 62 }, pen, { base: fur, shadow: furShadow, inkWidth: 5, seed: 726 })
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.moveTo(66, earBaseY)
      ctx.lineTo(82, earBaseY - 62)
      ctx.lineTo(28, earBaseY - 26)
      ctx.closePath()
    }, { x: 28, y: earBaseY - 62, w: 54, h: 62 }, pen, { base: fur, shadow: furShadow, inkWidth: 5, seed: 727 })

    // Big expressive cat head
    const headY = -245
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.ellipse(0, headY, 96, 78, 0, 0, Math.PI * 2)
    }, { x: -96, y: headY - 78, w: 192, h: 156 }, pen, {
      base: fur,
      shadow: furShadow,
      inkWidth: 5.5,
      seed: 730,
    })

    // Forehead tabby tuft stripes
    inkLine(ctx, -16, headY - 72, -10, headY - 50, pen, { width: 6, color: stripe, seed: 731 })
    inkLine(ctx, 0, headY - 75, 0, headY - 48, pen, { width: 6, color: stripe, seed: 732 })
    inkLine(ctx, 16, headY - 72, 10, headY - 50, pen, { width: 6, color: stripe, seed: 733 })

    // Puffy muzzle cheeks
    inkEllipse(ctx, -20, headY + 26, 26, 18, pen, { width: 3.5, fill: '#FFE2AE', seed: 734 })
    inkEllipse(ctx, 20, headY + 26, 26, 18, pen, { width: 3.5, fill: '#FFE2AE', seed: 735 })
    // Whiskers
    inkLine(ctx, -64, headY + 18, -112, headY + 10, pen, { width: 3, seed: 736 })
    inkLine(ctx, -64, headY + 30, -110, headY + 34, pen, { width: 3, seed: 737 })
    inkLine(ctx, 64, headY + 18, 112, headY + 10, pen, { width: 3, seed: 738 })
    inkLine(ctx, 64, headY + 30, 110, headY + 34, pen, { width: 3, seed: 739 })

    // Big eyes + pink button nose + mouth
    drawPieCutEyes(ctx, -28, 28, headY - 12, 26, 28, face, lookAt, t, pen, { glow: glowEyes, lidColor: fur })
    inkEllipse(ctx, 0, headY + 12, 14, 10, pen, { width: 3.5, fill: '#F38291', seed: 740 })
    drawMouth(ctx, 0, headY + 38, face, mouthLevel, pen)

    // Rubber-hose arms + cartoon gloves + held prop
    let lx = -112, ly = -96, rx = 112, ry = -96
    if (action === 'scheming-rub') {
      const rub = Math.sin(t * 16) * 10
      lx = -18 + rub; ly = -124 + rub * 0.5
      rx = 18 - rub; ry = -124 - rub * 0.5
    } else if (action === 'pointing-reveal') {
      lx = -110; ly = -92
      rx = 128; ry = -205 + Math.sin(t * 6) * 8
    } else if (action === 'smug-lean') {
      lx = -92; ly = -110
      rx = 115; ry = -135
    }
    drawRubberLimb(ctx, -78, -155, -125, -135, lx, ly, 20, fur, pen, 742)
    drawRubberLimb(ctx, 78, -155, 125, -135, rx, ry, 20, fur, pen, 744)
    drawCartoonGlove(ctx, lx, ly, -0.3, 0.95, pen, 746)
    drawCartoonGlove(ctx, rx, ry, 0.3, 0.95, pen, 747)
    drawHeldProp(ctx, prop, rx + 8, ry - 14, pen, t)
    drawAccessory(ctx, accessory, headY, pen)
  } else if (type === 'nervous-human') {
    const skin = palette.skin || '#FAD2AF'
    const shirt = palette.shirt || '#75B4CE'
    const pants = palette.pants || '#3D4C66'

    // Long lanky legs
    drawRubberLimb(ctx, -26, -110, -34, -55, -34, -8, 18, pants, pen, 760)
    drawRubberLimb(ctx, 26, -110, 34, -55, 34, -8, 18, pants, pen, 761)
    drawShoe(ctx, -36, -4, -1, '#3A261B', pen, 762)
    drawShoe(ctx, 36, -4, 1, '#3A261B', pen, 763)

    // Lanky torso
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.roundRect(-48, -245, 96, 145, 24)
    }, { x: -48, y: -245, w: 96, h: 145 }, pen, { base: shirt, shadow: '#4B7D94', inkWidth: 5, seed: 765 })

    // Elongated American cartoon head
    const headY = -318
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.ellipse(0, headY, 54, 72, 0, 0, Math.PI * 2)
    }, { x: -54, y: headY - 72, w: 108, h: 144 }, pen, { base: skin, shadow: '#D9A179', inkWidth: 5, seed: 766 })

    // Swooping retro brown hair tuft
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.moveTo(-52, headY - 30)
      ctx.quadraticCurveTo(-56, headY - 98, 12, headY - 90)
      ctx.quadraticCurveTo(64, headY - 84, 52, headY - 28)
      ctx.quadraticCurveTo(12, headY - 58, -52, headY - 30)
      ctx.closePath()
    }, { x: -56, y: headY - 98, w: 120, h: 70 }, pen, { base: '#5C3A22', shadow: '#351F10', inkWidth: 4.5, seed: 767 })

    drawPieCutEyes(ctx, -20, 20, headY - 12, 18, 22, face, lookAt, t, pen)
    // Big goofy cartoon nose
    inkEllipse(ctx, 6, headY + 12, 14, 16, pen, { width: 4, fill: '#F0AE84', seed: 768 })
    drawMouth(ctx, 0, headY + 42, face, mouthLevel, pen)

    // Flailing noodle arms
    const wave = action === 'panic-wave' ? Math.sin(t * 16) * 42 : Math.sin(t * 5) * 14
    const lx = -105, ly = -255 + wave
    const rx = 105, ry = -255 - wave
    drawRubberLimb(ctx, -45, -222, -85, -210, lx, ly, 14, shirt, pen, 770)
    drawRubberLimb(ctx, 45, -222, 85, -210, rx, ry, 14, shirt, pen, 771)
    drawCartoonGlove(ctx, lx, ly, -0.4, 0.85, pen, 772)
    drawCartoonGlove(ctx, rx, ry, 0.4, 0.85, pen, 773)
    drawHeldProp(ctx, prop, rx, ry - 12, pen, t)
    drawAccessory(ctx, accessory, headY, pen)
  } else if (type === 'floppy-hound') {
    const coat = palette.fur || '#F5C444'
    const ear = palette.ear || '#3E2A1E'
    // Wagging tail
    drawRubberLimb(ctx, -56, -64, -104, -95 + Math.sin(t * 12) * 24, -108, -135 + Math.sin(t * 12) * 24, 14, coat, pen, 780)
    drawRubberLimb(ctx, -28, -36, -30, -14, -30, -4, 16, coat, pen, 781)
    drawRubberLimb(ctx, 28, -36, 30, -14, 30, -4, 16, coat, pen, 782)
    drawShoe(ctx, -32, -2, -1, coat, pen, 783)
    drawShoe(ctx, 32, -2, 1, coat, pen, 784)
    shadedFill(ctx, () => { ctx.beginPath(); ctx.ellipse(0, -96, 56, 72, 0, 0, Math.PI * 2) }, { x: -56, y: -168, w: 112, h: 144 }, pen, { base: coat, shadow: '#C8921F', inkWidth: 5, seed: 785 })
    const headY = -200
    // Floppy dark ears
    inkEllipse(ctx, -64, headY + 12, 22, 54, pen, { rot: 0.22 + Math.sin(t * 5) * 0.08, width: 4.5, fill: ear, seed: 786 })
    inkEllipse(ctx, 64, headY + 12, 22, 54, pen, { rot: -0.22 - Math.sin(t * 5) * 0.08, width: 4.5, fill: ear, seed: 787 })
    shadedFill(ctx, () => { ctx.beginPath(); ctx.ellipse(0, headY, 64, 58, 0, 0, Math.PI * 2) }, { x: -64, y: headY - 58, w: 128, h: 116 }, pen, { base: coat, shadow: '#C8921F', inkWidth: 5, seed: 788 })
    drawPieCutEyes(ctx, -22, 22, headY - 12, 20, 24, face, lookAt, t, pen)
    inkEllipse(ctx, 0, headY + 12, 18, 12, pen, { width: 4, fill: '#191412', seed: 789 })
    // Happy pink lolling tongue
    inkEllipse(ctx, 10, headY + 42, 11, 20, pen, { rot: -0.15, width: 3.5, fill: '#F17A8C', seed: 790 })
    drawMouth(ctx, 0, headY + 30, face, mouthLevel, pen)
  } else if (type === 'lantern-knight') {
    // Hollow Knight-inspired horned ivory mask + glowing eyes + tattered cloak
    const headY = -215
    shadedFill(ctx, () => {
      ctx.beginPath()
      ctx.moveTo(-64, headY + 34)
      ctx.quadraticCurveTo(-78, headY - 40, -56, headY - 115)
      ctx.quadraticCurveTo(-24, headY - 68, 0, headY - 64)
      ctx.quadraticCurveTo(24, headY - 68, 56, headY - 115)
      ctx.quadraticCurveTo(78, headY - 40, 64, headY + 34)
      ctx.quadraticCurveTo(0, headY + 56, -64, headY + 34)
      ctx.closePath()
    }, { x: -78, y: headY - 115, w: 156, h: 171 }, pen, {
      base: '#EFECE6',
      shadow: '#B2B7C6',
      inkColor: '#070A12',
      inkWidth: 5.5,
      hatchCross: true,
      hatchAlpha: 0.2,
      seed: 800,
    })
    // Deep ink eye voids with soft glowing soul pinpoints
    inkEllipse(ctx, -26, headY + 4, 17, 22, pen, { width: 0, fill: '#070910' })
    inkEllipse(ctx, 26, headY + 4, 17, 22, pen, { width: 0, fill: '#070910' })
    if (glowEyes) {
      inkEllipse(ctx, -26, headY + 4, 7, 7, pen, { width: 0, fill: '#BDEFFF' })
      inkEllipse(ctx, 26, headY + 4, 7, 7, pen, { width: 0, fill: '#BDEFFF' })
    }
    // Held lantern or nail
    drawHeldProp(ctx, prop === 'none' ? 'lantern' : prop, 94, -120, pen, t)
  } else {
    // Generic fallback rubber-hose vintage toon (vintage-cup / gadget-cat / bouncy-sponge)
    const bodyCol = type === 'gadget-cat' ? '#4FA7E8' : type === 'bouncy-sponge' ? '#F6DB4B' : '#1E1A1C'
    const headCol = type === 'gadget-cat' ? '#4FA7E8' : type === 'bouncy-sponge' ? '#F6DB4B' : '#FAF4E6'
    drawRubberLimb(ctx, -28, -42, -32, -16, -32, -4, 18, '#1A1614', pen, 820)
    drawRubberLimb(ctx, 28, -42, 32, -16, 32, -4, 18, '#1A1614', pen, 821)
    drawShoe(ctx, -34, -2, -1, '#C9893B', pen, 822)
    drawShoe(ctx, 34, -2, 1, '#C9893B', pen, 823)
    shadedFill(ctx, () => { ctx.beginPath(); ctx.roundRect(-58, -172, 116, 130, type === 'bouncy-sponge' ? 14 : 48) }, { x: -58, y: -172, w: 116, h: 130 }, pen, { base: bodyCol, shadow: '#2D5D88', inkWidth: 5, seed: 824 })
    const headY = -238
    shadedFill(ctx, () => { ctx.beginPath(); ctx.ellipse(0, headY, 76, 66, 0, 0, Math.PI * 2) }, { x: -76, y: headY - 66, w: 152, h: 132 }, pen, { base: headCol, shadow: '#C8BFA8', inkWidth: 5, seed: 825 })
    if (type === 'vintage-cup') {
      // Striped bent straw
      inkPolyline(ctx, [[12, headY - 60], [28, headY - 115], [64, headY - 126]], pen, { width: 12, color: '#D93B32', seed: 826 })
    }
    drawPieCutEyes(ctx, -26, 26, headY - 6, 24, 28, face, lookAt, t, pen)
    drawMouth(ctx, 0, headY + 34, face, mouthLevel, pen)
    drawRubberLimb(ctx, -56, -135, -96, -120, -104, -84, 16, '#1A1614', pen, 828)
    drawRubberLimb(ctx, 56, -135, 96, -120, 104, -84, 16, '#1A1614', pen, 829)
    drawCartoonGlove(ctx, -104, -84, -0.3, 0.9, pen, 830)
    drawCartoonGlove(ctx, 104, -84, 0.3, 0.9, pen, 831)
    drawHeldProp(ctx, prop, 110, -94, pen, t)
    drawAccessory(ctx, accessory, headY, pen)
  }

  ctx.restore()
}
