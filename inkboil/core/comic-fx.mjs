// Hand-Drawn Comic Effects, 2.5D Floating Props & Grapheme-Safe Thai Cartoon Captions
import { STAGE_H, STAGE_W, easeOutBack } from './camera-stage.mjs'
import { inkEllipse, inkLine, inkPolyline, inkRect, shadedFill } from './ink-pen.mjs'

const thaiSeg = new Intl.Segmenter('th', { granularity: 'grapheme' })

export function segmentGraphemes(text) {
  return Array.from(thaiSeg.segment(String(text || '')), (s) => s.segment)
}

// Wrap Thai phrases cleanly without breaking grapheme clusters
export function wrapThaiTokens(ctx, tokens, maxWidth) {
  const lines = []
  let cur = []
  let curWidth = 0
  for (const tok of tokens) {
    const w = ctx.measureText((cur.length ? ' ' : '') + tok.word).width
    if (cur.length && curWidth + w > maxWidth) {
      lines.push(cur)
      cur = [tok]
      curWidth = ctx.measureText(tok.word).width
    } else {
      cur.push(tok)
      curWidth += w
    }
  }
  if (cur.length) lines.push(cur)
  return lines
}

export function drawComicFx(ctx, fxList = [], pen, t, localT, { darkMood = false } = {}) {
  for (const item of fxList) {
    const fx = typeof item === 'string' ? { type: item } : item
    const x = fx.x ?? 540
    const y = fx.y ?? 540
    const pop = easeOutBack(Math.min(1, localT / 0.28))

    ctx.save()
    switch (fx.type) {
      case 'speed-lines': {
        ctx.translate(x, y)
        const rot = Math.floor(t * 12) * 0.14
        ctx.rotate(rot)
        const col = darkMood ? 'rgba(180, 232, 255, 0.22)' : 'rgba(28, 18, 12, 0.20)'
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2
          const r0 = 330 + (i % 3) * 45
          const r1 = 820
          inkLine(ctx, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, pen, {
            width: 3 + (i % 2) * 2.5,
            color: col,
            seed: 900 + i,
          })
        }
        break
      }

      case 'lightbulb': {
        ctx.translate(x, y)
        ctx.scale(pop, pop)
        const pulse = 0.85 + 0.15 * Math.sin(t * 10)
        const rg = ctx.createRadialGradient(0, 0, 8, 0, 0, 120 * pulse)
        rg.addColorStop(0, 'rgba(255, 240, 120, 0.85)')
        rg.addColorStop(1, 'rgba(255, 210, 60, 0)')
        ctx.fillStyle = rg
        ctx.beginPath()
        ctx.arc(0, 0, 120 * pulse, 0, Math.PI * 2)
        ctx.fill()
        shadedFill(ctx, () => {
          ctx.beginPath()
          ctx.arc(0, -10, 34, Math.PI * 0.72, Math.PI * 2.28)
          ctx.lineTo(16, 36)
          ctx.lineTo(-16, 36)
          ctx.closePath()
        }, { x: -34, y: -44, w: 68, h: 80 }, pen, { base: '#FFF26A', shadow: '#E5B226', inkWidth: 4.5, seed: 920 })
        inkRect(ctx, -14, 36, 28, 16, pen, { width: 4, fill: '#94A0AD', seed: 921 })
        for (let r = 0; r < 6; r++) {
          const a = -Math.PI * 0.9 + (r / 5) * Math.PI * 0.8
          inkLine(ctx, Math.cos(a) * 48, -10 + Math.sin(a) * 48, Math.cos(a) * 72, -10 + Math.sin(a) * 72, pen, {
            width: 4.5,
            color: '#FFD94D',
            seed: 922 + r,
          })
        }
        break
      }

      case 'comic-burst': {
        const label = fx.text || '?!'
        ctx.translate(x, y)
        ctx.scale(pop, pop)
        ctx.rotate((fx.rot ?? -6) * Math.PI / 180)
        const pts = []
        const spikes = 16
        const rx = Math.max(108, label.length * 24 + 34)
        const ry = 84
        for (let i = 0; i < spikes; i++) {
          const a = (i / spikes) * Math.PI * 2
          const s = i % 2 === 0 ? 1.08 : 0.68
          pts.push([Math.cos(a) * rx * s, Math.sin(a) * ry * s])
        }
        inkPolyline(ctx, pts, pen, { closed: true, width: 5, fill: fx.fill || '#FFE04A', color: '#171210', seed: 930 })
        ctx.font = '900 50px "Mitr", "Kanit", sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.lineWidth = 8
        ctx.strokeStyle = '#171210'
        ctx.strokeText(label, 0, 2)
        ctx.fillStyle = '#E53528'
        ctx.fillText(label, 0, 2)
        break
      }

      case 'thought-lasagna': {
        ctx.translate(x, y + Math.sin(t * 3) * 8)
        ctx.scale(pop, pop)
        inkEllipse(ctx, -78, 92, 12, 10, pen, { width: 3.5, fill: '#FFFDF7', seed: 940 })
        inkEllipse(ctx, -45, 58, 18, 14, pen, { width: 3.5, fill: '#FFFDF7', seed: 941 })
        inkEllipse(ctx, 0, 0, 108, 66, pen, { width: 4.5, fill: '#FFFDF7', seed: 942 })
        // Mini lasagna icon inside thought bubble
        inkRect(ctx, -46, -12, 92, 32, pen, { width: 4, fill: '#F4A63B', seed: 943 })
        inkLine(ctx, -42, 0, 42, 0, pen, { width: 4, color: '#D43F2A', seed: 944 })
        inkLine(ctx, -42, 10, 42, 10, pen, { width: 4, color: '#FFF09E', seed: 945 })
        break
      }

      case 'lasagna-table': {
        ctx.translate(x, y)
        shadedFill(ctx, () => {
          ctx.beginPath()
          ctx.roundRect(-145, -10, 290, 28, 10)
        }, { x: -145, y: -10, w: 290, h: 28 }, pen, { base: '#8E5730', shadow: '#5B3418', inkWidth: 4.5, seed: 950 })
        inkLine(ctx, -105, 18, -105, 150, pen, { width: 10, color: '#6E3E1D', seed: 951 })
        inkLine(ctx, 105, 18, 105, 150, pen, { width: 10, color: '#6E3E1D', seed: 952 })
        // Giant lasagna platter on table
        shadedFill(ctx, () => {
          ctx.beginPath()
          ctx.roundRect(-78, -56, 156, 48, 10)
        }, { x: -78, y: -56, w: 156, h: 48 }, pen, { base: '#F5B83D', shadow: '#CF4E26', inkWidth: 4.5, seed: 953 })
        for (let s = 0; s < 3; s++) {
          const sy = -72 - ((t * 42 + s * 22) % 52)
          inkLine(ctx, -35 + s * 35, sy, -26 + s * 35, sy - 22, pen, { width: 3.5, color: 'rgba(255,255,255,0.78)', seed: 954 + s })
        }
        break
      }

      case 'chalk-equations': {
        const items = fx.items || ['IQ 300', 'ค่าเช่า = 0฿', 'ลาซานญ่า = ∞']
        ctx.font = '700 34px "Itim", "Mitr", sans-serif'
        ctx.textAlign = 'center'
        items.forEach((txt, idx) => {
          const px = (fx.positions?.[idx]?.[0] ?? (250 + idx * 290))
          const py = (fx.positions?.[idx]?.[1] ?? (385 + (idx % 2) * 85)) + Math.sin(t * 2.4 + idx) * 9
          ctx.save()
          ctx.translate(px, py)
          ctx.rotate((idx - 1) * 0.06)
          ctx.fillStyle = 'rgba(255, 247, 198, 0.92)'
          ctx.strokeStyle = '#181412'
          ctx.lineWidth = 6
          ctx.strokeText(txt, 0, 0)
          ctx.fillText(txt, 0, 0)
          ctx.restore()
        })
        break
      }

      case 'chess-float': {
        // 2.5D foreground drifting chess silhouettes
        const pieces = [
          { px: 135, py: 1520, s: 1.1 },
          { px: 945, py: 1470, s: 1.25 },
        ]
        pieces.forEach((pc, idx) => {
          const fy = pc.py + Math.sin(t * 2.1 + idx * 2) * 18
          ctx.save()
          ctx.translate(pc.px, fy)
          ctx.scale(pc.s, pc.s)
          ctx.rotate((idx === 0 ? -0.18 : 0.16) + Math.sin(t + idx) * 0.05)
          inkPolyline(ctx, [[-26, 38], [-14, -24], [14, -24], [26, 38]], pen, {
            closed: true,
            width: 4.5,
            fill: '#17141E',
            color: '#8DE2FF',
            seed: 960 + idx,
          })
          inkEllipse(ctx, 0, -36, 18, 18, pen, { width: 4, fill: '#17141E', color: '#8DE2FF', seed: 962 + idx })
          ctx.restore()
        })
        break
      }

      case 'letterbox': {
        ctx.fillStyle = '#070609'
        ctx.fillRect(0, 0, STAGE_W, 130)
        ctx.fillRect(0, STAGE_H - 130, STAGE_W, 130)
        break
      }
    }
    ctx.restore()
  }
}

// Top hook banner inside top safe zone (y: 165..315)
export function drawHookBanner(ctx, title, sub, pen, localT) {
  if (!title) return
  const scale = easeOutBack(Math.min(1, localT / 0.35))
  ctx.save()
  ctx.translate(STAGE_W * 0.5, 225)
  ctx.scale(scale, scale)
  ctx.rotate(-0.018)

  // Hand-drawn comic wooden/parchment ribbon
  shadedFill(ctx, () => {
    ctx.beginPath()
    ctx.roundRect(-440, -68, 880, 136, 26)
  }, { x: -440, y: -68, w: 880, h: 136 }, pen, {
    base: '#FFE06B',
    shadow: '#E2A62B',
    inkWidth: 6,
    hatch: false,
    seed: 980,
  })

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '900 44px "Kanit", "Mitr", sans-serif'
  ctx.lineWidth = 7
  ctx.strokeStyle = '#171210'
  ctx.strokeText(title, 0, sub ? -14 : 2)
  ctx.fillStyle = '#FFFDF7'
  ctx.fillText(title, 0, sub ? -14 : 2)

  if (sub) {
    ctx.font = '700 28px "Mitr", "Itim", sans-serif'
    ctx.fillStyle = '#3C1B0D'
    ctx.fillText(sub, 0, 36)
  }
  ctx.restore()
}

// Shorts/Reels/TikTok Safe-Zone Thai Bouncy Captions (bottom 18% & right 130px stay clear)
export function drawCartoonCaption(ctx, activeLine, t, pen, { darkMood = false } = {}) {
  if (!activeLine || !activeLine.text) return
  const tokens = Array.isArray(activeLine.words) && activeLine.words.length
    ? activeLine.words
    : [{ word: activeLine.text, start: activeLine.start, end: activeLine.end }]

  ctx.save()
  ctx.font = '700 46px "Mitr", "Kanit", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'

  const maxW = 860
  const wrapped = wrapThaiTokens(ctx, tokens, maxW)
  const lineH = 62
  const boxH = wrapped.length * lineH + 34
  const centerY = 1435

  // Soft hand-inked dark comic backdrop pill for maximum readability over any scene
  const widths = wrapped.map((row) => ctx.measureText(row.map((r) => r.word).join(' ')).width)
  const boxW = Math.min(920, Math.max(...widths, 260) + 64)
  const bx = (STAGE_W - boxW) * 0.5 - 18 // nudged slightly left of right-side TikTok/Shorts buttons
  const by = centerY - boxH * 0.5

  ctx.save()
  ctx.fillStyle = darkMood ? 'rgba(9, 13, 28, 0.86)' : 'rgba(22, 16, 13, 0.84)'
  ctx.strokeStyle = darkMood ? '#8DE2FF' : '#FFE06B'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.roundRect(bx, by, boxW, boxH, 24)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  wrapped.forEach((row, rIdx) => {
    const fullRow = row.map((r) => r.word).join(' ')
    const rowW = ctx.measureText(fullRow).width
    let curX = (STAGE_W - rowW) * 0.5 - 18
    const ry = by + 18 + lineH * (rIdx + 0.5)

    row.forEach((tok, tIdx) => {
      const text = tok.word + (tIdx < row.length - 1 ? ' ' : '')
      const isActive = t >= tok.start - 0.04 && t <= tok.end + 0.06
      const popScale = isActive ? 1.07 : 1.0
      const w = ctx.measureText(text).width

      ctx.save()
      ctx.translate(curX + w * 0.5, ry)
      ctx.scale(popScale, popScale)
      ctx.translate(-w * 0.5, 0)

      ctx.lineWidth = 7
      ctx.strokeStyle = '#0E0B0A'
      ctx.strokeText(text, 0, 0)
      ctx.fillStyle = isActive ? '#FFE052' : '#FFFDF5'
      ctx.fillText(text, 0, 0)
      ctx.restore()

      curX += w
    })
  })
  ctx.restore()
}

export function drawSafeZoneOverlay(ctx) {
  ctx.save()
  ctx.strokeStyle = 'rgba(0, 255, 160, 0.85)'
  ctx.lineWidth = 3
  ctx.setLineDash([12, 8])
  ctx.strokeRect(64, 145, STAGE_W - 180, STAGE_H - 145 - 350)
  ctx.fillStyle = 'rgba(255, 60, 60, 0.22)'
  ctx.fillRect(0, STAGE_H - 345, STAGE_W, 345)
  ctx.fillRect(STAGE_W - 116, 700, 116, 880)
  ctx.restore()
}
