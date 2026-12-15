// 2.5D Multi-Layer Hand-Drawn Cartoon Stage Sets
// Each set exports drawFar(ctx, pen, mood, t), drawMid(ctx, pen, mood, t), drawFore(ctx, pen, mood, t)
import { crossHatch, inkBezier, inkEllipse, inkLine, inkPolyline, inkRect, shadedFill } from './ink-pen.mjs'

function drawSwayingLantern(ctx, x, y, len, pen, t, seed = 1) {
  const sway = Math.sin(t * 2.1 + seed) * 0.08
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(sway)

  inkLine(ctx, 0, 0, 0, len, pen, { width: 4, color: '#0A0D16', seed: seed + 1 })

  const ly = len
  // Lantern halo
  const pulse = 0.85 + 0.15 * Math.sin(t * 4.3 + seed * 2)
  const rg = ctx.createRadialGradient(0, ly + 28, 6, 0, ly + 28, 175 * pulse)
  rg.addColorStop(0, 'rgba(255, 224, 130, 0.72)')
  rg.addColorStop(0.42, 'rgba(255, 168, 68, 0.25)')
  rg.addColorStop(1, 'rgba(255, 140, 40, 0)')
  ctx.fillStyle = rg
  ctx.beginPath()
  ctx.arc(0, ly + 28, 175 * pulse, 0, Math.PI * 2)
  ctx.fill()

  // Iron lantern cage
  inkPolyline(ctx, [[-22, ly + 8], [22, ly + 8], [28, ly + 48], [-28, ly + 48]], pen, {
    closed: true,
    width: 4.5,
    color: '#090C14',
    fill: '#FFD773',
    seed: seed + 5,
  })
  inkPolyline(ctx, [[-32, ly + 8], [0, ly - 14], [32, ly + 8]], pen, {
    closed: true,
    width: 4,
    color: '#090C14',
    fill: '#1B243B',
    seed: seed + 9,
  })
  inkLine(ctx, 0, ly + 8, 0, ly + 48, pen, { width: 3, color: '#1B243B', seed: seed + 12 })
  inkEllipse(ctx, 0, ly + 28, 9, 13, pen, { width: 0, fill: '#FFF7D6' })
  ctx.restore()
}

function drawPerspectivePlanks(ctx, floorY, h, pen, { base = '#C68A4C', dark = '#9A6331', lineCol = '#2A1A10' } = {}) {
  const grad = ctx.createLinearGradient(0, floorY, 0, h)
  grad.addColorStop(0, base)
  grad.addColorStop(1, dark)
  ctx.fillStyle = grad
  ctx.fillRect(-160, floorY, 1400, h - floorY + 120)

  // Horizon floor edge
  inkLine(ctx, -160, floorY, 1240, floorY, pen, { width: 6, color: lineCol, seed: 301 })

  // Perspective plank lines radiating from vanishing point above
  const vx = 540
  const vy = floorY - 380
  for (let i = -8; i <= 8; i++) {
    const bx = 540 + i * 135
    const dx = bx - vx
    const dy = floorY - vy
    const endX = vx + dx * 2.35
    const endY = vy + dy * 2.35
    inkLine(ctx, bx, floorY, endX, endY, pen, { width: 2.6, color: lineCol, seed: 320 + i })
  }
  // Cross floor boards
  for (let r = 1; r <= 5; r++) {
    const ry = floorY + r * r * 24
    if (ry < h + 40) {
      inkLine(ctx, -120, ry, 1200, ry, pen, { width: 2.2, color: 'rgba(38,22,12,0.38)', seed: 360 + r })
    }
  }
}

const SETS = {
  'living-room': {
    drawFar(ctx, pen) {
      // Vintage striped American cartoon wallpaper + molding
      ctx.save()
      ctx.fillStyle = 'rgba(244, 219, 174, 0.45)'
      ctx.fillRect(-160, -100, 1400, 1320)
      ctx.fillStyle = 'rgba(224, 175, 112, 0.24)'
      for (let x = -120; x < 1240; x += 90) {
        ctx.fillRect(x, -100, 36, 1320)
      }
      ctx.restore()

      // Window on left with soft sky & diagonal sunbeams
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.rect(85, 290, 250, 340)
      }, { x: 85, y: 290, w: 250, h: 340 }, pen, {
        base: '#AEE1F4',
        shadow: '#78BEDB',
        inkWidth: 6,
        hatch: false,
        seed: 10,
      })
      inkLine(ctx, 210, 290, 210, 630, pen, { width: 5, seed: 11 })
      inkLine(ctx, 85, 455, 335, 455, pen, { width: 5, seed: 12 })

      // Sunbeam polygon
      ctx.save()
      ctx.fillStyle = 'rgba(255, 248, 210, 0.22)'
      ctx.beginPath()
      ctx.moveTo(85, 290)
      ctx.lineTo(335, 290)
      ctx.lineTo(860, 1320)
      ctx.lineTo(310, 1320)
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // Framed cat-crown portrait on right wall
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.rect(725, 335, 210, 250)
      }, { x: 725, y: 335, w: 210, h: 250 }, pen, {
        base: '#D49A48',
        shadow: '#9F6924',
        inkWidth: 5,
        seed: 20,
      })
      inkRect(ctx, 752, 362, 156, 196, pen, { width: 3.5, fill: '#F7EBD2', seed: 21 })
      // Little crown doodle inside portrait
      inkPolyline(ctx, [[795, 470], [795, 425], [815, 445], [830, 415], [845, 445], [865, 425], [865, 470]], pen, {
        closed: true,
        width: 3.5,
        fill: '#F5C443',
        seed: 22,
      })
    },
    drawMid(ctx, pen) {
      drawPerspectivePlanks(ctx, 1180, 1920, pen)

      // Oval vintage cartoon rug
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.ellipse(540, 1285, 430, 108, 0, 0, Math.PI * 2)
      }, { x: 110, y: 1177, w: 860, h: 216 }, pen, {
        base: '#C94D3B',
        shadow: '#8D2D22',
        inkWidth: 5,
        hatchAlpha: 0.18,
        seed: 40,
      })
      inkEllipse(ctx, 540, 1285, 355, 76, pen, { width: 3.5, color: '#F5D692', seed: 41 })

      // Plush lumpy vintage cartoon sofa
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(185, 920, 710, 290, 48)
      }, { x: 185, y: 920, w: 710, h: 290 }, pen, {
        base: '#4C7C78',
        shadow: '#2D524F',
        inkWidth: 6,
        seed: 50,
      })
      // Sofa seat cushion
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(225, 1070, 630, 125, 32)
      }, { x: 225, y: 1070, w: 630, h: 125 }, pen, {
        base: '#5C938E',
        shadow: '#386460',
        inkWidth: 5,
        seed: 52,
      })
      // Armrests
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(145, 1000, 115, 215, 36)
      }, { x: 145, y: 1000, w: 115, h: 215 }, pen, { base: '#4C7C78', shadow: '#2D524F', inkWidth: 5, seed: 53 })
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(820, 1000, 115, 215, 36)
      }, { x: 820, y: 1000, w: 115, h: 215 }, pen, { base: '#4C7C78', shadow: '#2D524F', inkWidth: 5, seed: 54 })

      // Tilted floor lamp on right
      inkLine(ctx, 945, 725, 965, 1210, pen, { width: 8, seed: 60 })
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.moveTo(860, 740)
        ctx.lineTo(1030, 740)
        ctx.lineTo(990, 615)
        ctx.lineTo(900, 615)
        ctx.closePath()
      }, { x: 860, y: 615, w: 170, h: 125 }, pen, {
        base: '#F5CB6C',
        shadow: '#C9953B',
        inkWidth: 5,
        seed: 61,
      })
    },
    drawFore(ctx, pen) {
      // Extreme foreground silhouette leaves on left & table corner on right for 2.5D depth
      ctx.save()
      ctx.fillStyle = 'rgba(26, 17, 14, 0.85)'
      for (let i = 0; i < 4; i++) {
        ctx.save()
        ctx.translate(-20 + i * 38, 1740 - i * 45)
        ctx.rotate(-0.45 + i * 0.22)
        inkEllipse(ctx, 0, 0, 42, 130, pen, { width: 4, fill: '#2B4436', color: '#141110', seed: 70 + i })
        ctx.restore()
      }
      // Foreground coffee mug & shadow edge bottom-right
      inkEllipse(ctx, 995, 1775, 195, 125, pen, { width: 5, fill: '#3A2318', color: '#14100E', seed: 78 })
      ctx.restore()
    },
  },

  'kitchen-chaos': {
    drawFar(ctx, pen) {
      ctx.fillStyle = '#F5E4C3'
      ctx.fillRect(-160, -100, 1400, 1320)
      // Retro tile backsplash
      for (let y = 780; y < 1180; y += 80) {
        for (let x = -80; x < 1160; x += 80) {
          if (((x + y) / 80) % 2 === 0) {
            ctx.fillStyle = 'rgba(104, 166, 162, 0.28)'
            ctx.fillRect(x, y, 80, 80)
          }
          inkRect(ctx, x, y, 80, 80, pen, { width: 1.5, color: 'rgba(36, 26, 20, 0.25)', seed: 100 + x + y })
        }
      }
      // Hanging pan & ladle silhouette
      inkLine(ctx, 210, 310, 870, 310, pen, { width: 6, seed: 110 })
      inkLine(ctx, 290, 310, 290, 430, pen, { width: 4, seed: 111 })
      inkEllipse(ctx, 290, 475, 58, 58, pen, { width: 5, fill: '#4E5763', seed: 112 })
      inkLine(ctx, 790, 310, 790, 445, pen, { width: 4, seed: 113 })
      inkEllipse(ctx, 790, 470, 32, 24, pen, { width: 4, fill: '#9DA7B3', seed: 114 })
    },
    drawMid(ctx, pen, mood, t) {
      // Checkered perspective kitchen floor
      drawPerspectivePlanks(ctx, 1180, 1920, pen, { base: '#E9D9B8', dark: '#CBB389', lineCol: '#241812' })

      // Cartoon stove & oven on left
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(75, 815, 310, 385, 18)
      }, { x: 75, y: 815, w: 310, h: 385 }, pen, {
        base: '#E76846',
        shadow: '#B23E24',
        inkWidth: 6,
        seed: 130,
      })
      // Glowing oven window
      inkRect(ctx, 125, 925, 210, 175, pen, { width: 5, fill: '#FFBE55', seed: 131 })
      // Steaming pot on stove
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(145, 735, 155, 85, 14)
      }, { x: 145, y: 735, w: 155, h: 85 }, pen, { base: '#8B98A6', shadow: '#54606D', inkWidth: 5, seed: 132 })
      // Rising cartoon steam
      for (let s = 0; s < 3; s++) {
        const sy = 690 - ((t * 55 + s * 45) % 130)
        const sx = 190 + s * 32 + Math.sin(t * 4 + s) * 14
        inkEllipse(ctx, sx, sy, 18, 12, pen, { width: 2.5, color: 'rgba(255,255,255,0.65)', fill: 'rgba(255,255,255,0.45)', seed: 135 + s })
      }

      // Kitchen counter + giant dish stack on right
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(660, 865, 380, 335, 16)
      }, { x: 660, y: 865, w: 380, h: 335 }, pen, {
        base: '#71ABA3',
        shadow: '#43756E',
        inkWidth: 6,
        seed: 140,
      })
      for (let p = 0; p < 5; p++) {
        inkEllipse(ctx, 845 + Math.sin(p * 1.4) * 8, 845 - p * 18, 72, 14, pen, { width: 4, fill: '#FFF8E8', seed: 145 + p })
      }
    },
    drawFore(ctx, pen) {
      // Foreground table rim & giant stacked plates silhouette
      inkRect(ctx, -60, 1690, 1200, 300, pen, { width: 6, fill: '#3B2318', color: '#140D0B', seed: 160 })
    },
  },

  'spotlight-stage': {
    drawFar(ctx, pen) {
      // Rich dark backstage + golden theater arch
      ctx.fillStyle = '#200B0E'
      ctx.fillRect(-160, -100, 1400, 1340)
      for (let i = 0; i < 6; i++) {
        const cx = 110 + i * 195
        shadedFill(ctx, () => {
          ctx.beginPath()
          ctx.ellipse(cx, 540, 120, 680, 0, 0, Math.PI * 2)
        }, { x: cx - 120, y: -140, w: 240, h: 1360 }, pen, {
          base: i % 2 === 0 ? '#7D1D24' : '#5E1319',
          shadow: '#390A0E',
          inkWidth: 4,
          hatch: true,
          seed: 200 + i,
        })
      }
    },
    drawMid(ctx, pen, mood, t) {
      drawPerspectivePlanks(ctx, 1190, 1920, pen, { base: '#B57238', dark: '#6E3C16', lineCol: '#190C06' })
      // Volumetric golden Cuphead spotlight cone
      ctx.save()
      const sway = Math.sin(t * 1.4) * 35
      const lg = ctx.createLinearGradient(540, 80, 540 + sway, 1360)
      lg.addColorStop(0, 'rgba(255, 240, 175, 0.48)')
      lg.addColorStop(0.65, 'rgba(255, 215, 118, 0.22)')
      lg.addColorStop(1, 'rgba(255, 195, 80, 0.04)')
      ctx.fillStyle = lg
      ctx.beginPath()
      ctx.moveTo(430, -80)
      ctx.lineTo(650, -80)
      ctx.lineTo(940 + sway, 1350)
      ctx.lineTo(140 + sway, 1350)
      ctx.closePath()
      ctx.fill()

      // Floor spotlight oval
      ctx.fillStyle = 'rgba(255, 232, 148, 0.35)'
      ctx.beginPath()
      ctx.ellipse(540 + sway * 0.7, 1295, 320, 74, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    },
    drawFore(ctx, pen) {
      // Heavy foreground pleated theater curtains framing left & right
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.moveTo(-120, -100)
        ctx.lineTo(195, -100)
        ctx.quadraticCurveTo(105, 620, 175, 1400)
        ctx.lineTo(100, 1980)
        ctx.lineTo(-120, 1980)
        ctx.closePath()
      }, { x: -120, y: -100, w: 320, h: 2080 }, pen, {
        base: '#9D1F28',
        shadow: '#4F0B11',
        inkWidth: 6,
        hatchCross: true,
        seed: 220,
      })
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.moveTo(1200, -100)
        ctx.lineTo(885, -100)
        ctx.quadraticCurveTo(975, 620, 905, 1400)
        ctx.lineTo(980, 1980)
        ctx.lineTo(1200, 1980)
        ctx.closePath()
      }, { x: 885, y: -100, w: 320, h: 2080 }, pen, {
        base: '#9D1F28',
        shadow: '#4F0B11',
        inkWidth: 6,
        hatchCross: true,
        seed: 221,
      })
    },
  },

  'hollow-vault': {
    drawFar(ctx, pen) {
      // Distant gothic cathedral stone arches in deep indigo mist
      const arches = [140, 540, 940]
      arches.forEach((ax, idx) => {
        shadedFill(ctx, () => {
          ctx.beginPath()
          ctx.moveTo(ax - 135, 1280)
          ctx.lineTo(ax - 115, 320)
          ctx.quadraticCurveTo(ax, 140, ax + 115, 320)
          ctx.lineTo(ax + 135, 1280)
          ctx.closePath()
        }, { x: ax - 135, y: 140, w: 270, h: 1140 }, pen, {
          base: '#16203D',
          shadow: '#0A0F20',
          rim: 'rgba(130, 195, 240, 0.16)',
          inkColor: '#05070E',
          inkWidth: 4,
          hatchCross: true,
          hatchAlpha: 0.35,
          seed: 310 + idx,
        })
      })
      // Soft mist band across lower far plane
      const mg = ctx.createLinearGradient(0, 860, 0, 1280)
      mg.addColorStop(0, 'rgba(110, 165, 225, 0)')
      mg.addColorStop(1, 'rgba(135, 190, 240, 0.18)')
      ctx.fillStyle = mg
      ctx.fillRect(-160, 860, 1400, 420)
    },
    drawMid(ctx, pen, mood, t) {
      // Cracked stone platform floor
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.rect(-180, 1185, 1440, 820)
      }, { x: -180, y: 1185, w: 1440, h: 820 }, pen, {
        base: '#1F2B47',
        shadow: '#0C1222',
        rim: 'rgba(155, 215, 255, 0.25)',
        inkColor: '#05070D',
        inkWidth: 6,
        hatchCross: true,
        hatchAlpha: 0.36,
        seed: 330,
      })
      // Stone slab cracks
      for (let i = 0; i < 6; i++) {
        const sx = 90 + i * 185
        inkLine(ctx, sx, 1185, sx - 28, 1340, pen, { width: 3.5, color: '#070A12', seed: 335 + i })
      }

      // Ancient stacked stone tablets / books on left & right
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(70, 960, 160, 230, 12)
      }, { x: 70, y: 960, w: 160, h: 230 }, pen, {
        base: '#283657',
        shadow: '#121A2E',
        inkColor: '#05070E',
        inkWidth: 5,
        hatchCross: true,
        seed: 340,
      })
      // Glowing rune carved into stone
      inkPolyline(ctx, [[120, 1020], [150, 995], [180, 1020], [150, 1085], [120, 1020]], pen, {
        width: 3.5,
        color: '#8DE2FF',
        seed: 341,
      })

      // Two swaying Hollow Knight glowing iron lanterns
      drawSwayingLantern(ctx, 215, -40, 420, pen, t, 1)
      drawSwayingLantern(ctx, 885, -40, 355, pen, t, 4)
    },
    drawFore(ctx, pen, mood, t) {
      // Dark thorny vines & jagged pillars in extreme 2.5D foreground
      ctx.save()
      inkBezier(ctx, -40, -60, 110, 320, -20, 740, 110, 1460, pen, { width: 22, color: '#05070D', seed: 350 })
      inkBezier(ctx, 1120, -60, 980, 380, 1090, 820, 975, 1520, pen, { width: 24, color: '#05070D', seed: 351 })
      // Foreground jagged rock silhouette at bottom
      inkPolyline(ctx, [[-120, 1980], [-120, 1680], [95, 1640], [240, 1785], [820, 1780], [960, 1630], [1200, 1690], [1200, 1980]], pen, {
        closed: true,
        width: 5,
        color: '#05070D',
        fill: '#070A13',
        seed: 355,
      })
      ctx.restore()
    },
  },

  'mind-chalkboard': {
    drawFar(ctx, pen) {
      // Blueprint / conspiracy grid lines on cream sketchbook paper
      ctx.save()
      ctx.strokeStyle = 'rgba(72, 105, 128, 0.16)'
      ctx.lineWidth = 1.6
      for (let x = -80; x < 1180; x += 64) {
        ctx.beginPath()
        ctx.moveTo(x, -80)
        ctx.lineTo(x, 1980)
        ctx.stroke()
      }
      for (let y = -80; y < 1980; y += 64) {
        ctx.beginPath()
        ctx.moveTo(-80, y)
        ctx.lineTo(1180, y)
        ctx.stroke()
      }
      ctx.restore()
    },
    drawMid(ctx, pen) {
      // Giant hand-drawn chalkboard / mastermind corkboard behind actor
      shadedFill(ctx, () => {
        ctx.beginPath()
        ctx.roundRect(75, 290, 930, 620, 22)
      }, { x: 75, y: 290, w: 930, h: 620 }, pen, {
        base: '#233D35',
        shadow: '#142620',
        inkWidth: 7,
        hatch: true,
        hatchAlpha: 0.16,
        seed: 400,
      })
      // Wooden chalkboard frame trim
      inkRect(ctx, 75, 290, 930, 620, pen, { width: 12, color: '#7A4C2A', seed: 401 })
      inkRect(ctx, 75, 290, 930, 620, pen, { width: 4.5, color: '#171210', seed: 402 })

      // Hand-drawn chess crown & red conspiracy arrows on board
      inkPolyline(ctx, [[165, 510], [165, 435], [205, 470], [235, 420], [265, 470], [305, 435], [305, 510]], pen, {
        closed: true,
        width: 4,
        color: '#F7DF84',
        seed: 410,
      })
      // Profit / laziness chart going up!
      inkPolyline(ctx, [[620, 560], [620, 410], [620, 560], [890, 560]], pen, { width: 3.5, color: '#E8F3EB', seed: 411 })
      inkPolyline(ctx, [[635, 540], [710, 505], [770, 465], [875, 380]], pen, { width: 5, color: '#FF6B57', seed: 412 })
      // Red conspiracy connecting line
      inkBezier(ctx, 310, 465, 450, 390, 520, 520, 630, 460, pen, { width: 4, color: '#FF5B4D', seed: 415 })

      // Ground desk shadow plane
      drawPerspectivePlanks(ctx, 1200, 1920, pen, { base: '#D2BC96', dark: '#AD9168', lineCol: '#241B14' })
    },
    drawFore(ctx, pen) {
      // Foreground red pencil & magnifying glass rim at bottom
      inkLine(ctx, -30, 1840, 210, 1715, pen, { width: 18, color: '#C7382C', seed: 425 })
      inkEllipse(ctx, 975, 1765, 130, 130, pen, { width: 10, color: '#211B18', fill: 'rgba(180,230,255,0.14)', seed: 426 })
    },
  },
}

export function getSet(id) {
  return SETS[id] || SETS['living-room']
}
