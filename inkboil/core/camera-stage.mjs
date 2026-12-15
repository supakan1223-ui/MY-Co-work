// 2.5D Multiplane Camera Rig, 4 Lighting Moods & Vintage Cartoon Transitions

export const STAGE_W = 1080
export const STAGE_H = 1920

export const PLANE_DEPTH = {
  sky: 0.08,
  far: 0.28,
  mid: 0.65,
  actors: 1.0,
  fore: 1.38,
}

export const MOODS = {
  'cuphead-sun': {
    id: 'cuphead-sun',
    dark: false,
    skyTop: '#F7DFB2',
    skyMid: '#F2C679',
    skyBot: '#E69F5C',
    horizonGlow: 'rgba(255, 244, 210, 0.55)',
    inkColor: '#191311',
    ambientWash: null,
    vignetteColor: 'rgba(42, 22, 10, 0.34)',
    sporeColor: null,
  },
  'cuphead-stage': {
    id: 'cuphead-stage',
    dark: true,
    skyTop: '#2E1114',
    skyMid: '#4A181D',
    skyBot: '#1E0D10',
    horizonGlow: 'rgba(255, 206, 102, 0.42)',
    inkColor: '#140C0C',
    ambientWash: 'rgba(255, 198, 105, 0.06)',
    vignetteColor: 'rgba(12, 4, 6, 0.62)',
    sporeColor: 'rgba(255, 228, 150, 0.55)',
  },
  'hollow-lantern': {
    id: 'hollow-lantern',
    dark: true,
    skyTop: '#070A14',
    skyMid: '#0F1830',
    skyBot: '#192646',
    horizonGlow: 'rgba(110, 175, 220, 0.22)',
    inkColor: '#070910',
    ambientWash: 'rgba(28, 52, 94, 0.16)',
    vignetteColor: 'rgba(3, 5, 12, 0.72)',
    sporeColor: 'rgba(218, 245, 255, 0.85)',
  },
  'sketch-blueprint': {
    id: 'sketch-blueprint',
    dark: false,
    skyTop: '#F3EAD8',
    skyMid: '#EBE0C8',
    skyBot: '#DFD0B1',
    horizonGlow: 'rgba(255, 250, 238, 0.5)',
    inkColor: '#1E1A18',
    ambientWash: 'rgba(180, 48, 36, 0.04)',
    vignetteColor: 'rgba(48, 36, 22, 0.28)',
    sporeColor: null,
  },
}

export function getMood(id) {
  return MOODS[id] || MOODS['cuphead-sun']
}

export function clamp01(v) {
  return Math.max(0, Math.min(1, v))
}

export function easeInOutCubic(t) {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

export function easeOutBack(t) {
  const x = clamp01(t)
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp01(t), 3)
}

// Compute camera transform at local shot progress p (0..1) and global time t
export function computeCameraState(cameraSpec, p, t) {
  const preset = typeof cameraSpec === 'string' ? cameraSpec : (cameraSpec?.preset || 'push-in')
  const intensity = typeof cameraSpec === 'object' ? (cameraSpec.intensity ?? 1.0) : 1.0
  const focusX = typeof cameraSpec === 'object' ? (cameraSpec.focusX ?? 540) : 540
  const focusY = typeof cameraSpec === 'object' ? (cameraSpec.focusY ?? 900) : 900
  const e = easeInOutCubic(p)

  let zoom = 1.0
  let panX = 0
  let panY = 0
  let tiltDeg = 0
  let shakeX = 0
  let shakeY = 0

  switch (preset) {
    case 'push-in':
      zoom = 1.0 + 0.14 * intensity * e
      panY = -18 * intensity * e
      break
    case 'pull-out':
      zoom = 1.18 * intensity - 0.16 * intensity * e
      break
    case 'dramatic-zoom': {
      const zEase = p < 0.22 ? easeOutBack(p / 0.22) : 1 + 0.08 * ((p - 0.22) / 0.78)
      zoom = 1.0 + 0.28 * intensity * zEase
      panX = (540 - focusX) * 0.28 * zEase
      panY = (900 - focusY) * 0.22 * zEase
      break
    }
    case 'pan-left':
      zoom = 1.08
      panX = (75 - 150 * e) * intensity
      break
    case 'pan-right':
      zoom = 1.08
      panX = (-75 + 150 * e) * intensity
      break
    case 'whip-pan': {
      const wp = easeOutBack(Math.min(1, p / 0.24))
      zoom = 1.08 + 0.08 * Math.sin(Math.min(1, p / 0.24) * Math.PI)
      panX = (-140 + 140 * wp) * intensity
      tiltDeg = (1 - wp) * -3.5
      break
    }
    case 'dutch-creepy':
      zoom = 1.04 + 0.18 * intensity * e
      tiltDeg = (-2.8 + 5.6 * e) * intensity
      panY = -20 * e
      break
    case 'impact-shake': {
      const decay = Math.exp(-p * 5.2)
      zoom = 1.14 + 0.08 * decay
      shakeX = Math.sin(t * 78) * 18 * intensity * decay
      shakeY = Math.cos(t * 64) * 14 * intensity * decay
      tiltDeg = Math.sin(t * 50) * 2.2 * intensity * decay
      break
    }
    case 'breathe':
    default:
      zoom = 1.02 + Math.sin(t * 1.8) * 0.025 * intensity
      panX = Math.sin(t * 0.9) * 12 * intensity
      panY = Math.cos(t * 1.2) * 8 * intensity
      break
  }

  // Subtle 1930s gate weave
  const weaveX = Math.sin(t * 17.3) * 0.9
  const weaveY = Math.cos(t * 13.7) * 0.9

  return {
    zoom,
    panX: panX + shakeX + weaveX,
    panY: panY + shakeY + weaveY,
    tiltDeg,
    focusX,
    focusY,
    progress: p,
  }
}

// Apply 2.5D multiplane transform for a given depth factor
export function withDepthPlane(ctx, cam, depthFactor, drawFn, { w = STAGE_W, h = STAGE_H } = {}) {
  const cx = w * 0.5
  const cy = h * 0.48
  const planeZoom = 1 + (cam.zoom - 1) * (0.28 + depthFactor * 0.72)
  const px = cam.panX * depthFactor
  const py = cam.panY * depthFactor
  const tilt = (cam.tiltDeg * Math.PI) / 180 * (0.35 + depthFactor * 0.65)

  ctx.save()
  ctx.translate(cx + px, cy + py)
  if (Math.abs(tilt) > 0.0001) ctx.rotate(tilt)
  ctx.scale(planeZoom, planeZoom)
  ctx.translate(-cx, -cy)
  drawFn()
  ctx.restore()
}

// Render 4-layer watercolor / deep abyssal sky backdrop + atmospheric glow
export function drawMoodBackdrop(ctx, mood, cam, t, { w = STAGE_W, h = STAGE_H } = {}) {
  const grad = ctx.createLinearGradient(0, 0, 0, h)
  grad.addColorStop(0, mood.skyTop)
  grad.addColorStop(0.55, mood.skyMid)
  grad.addColorStop(1, mood.skyBot)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  // Subtle radial horizon glow shifting gently in sky parallax
  if (mood.horizonGlow) {
    const gx = w * 0.5 + cam.panX * PLANE_DEPTH.sky
    const gy = h * 0.42 + cam.panY * PLANE_DEPTH.sky
    const rg = ctx.createRadialGradient(gx, gy, 40, gx, gy, w * 0.85)
    rg.addColorStop(0, mood.horizonGlow)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg
    ctx.fillRect(0, 0, w, h)
  }

  // Cuphead vintage sunburst rays on bright/stage moods
  if (mood.id === 'cuphead-sun' || mood.id === 'cuphead-stage') {
    ctx.save()
    ctx.translate(w * 0.5 + cam.panX * 0.1, h * 0.44 + cam.panY * 0.1)
    ctx.rotate(t * 0.04)
    const rayCount = 16
    ctx.fillStyle = mood.id === 'cuphead-stage' ? 'rgba(255, 204, 110, 0.06)' : 'rgba(255, 250, 224, 0.18)'
    for (let i = 0; i < rayCount; i++) {
      const a0 = (i / rayCount) * Math.PI * 2
      const a1 = a0 + (Math.PI / rayCount) * 0.9
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(Math.cos(a0) * 1600, Math.sin(a0) * 1600)
      ctx.lineTo(Math.cos(a1) * 1600, Math.sin(a1) * 1600)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }
}

// Hollow Knight floating glowing spores / stage dust motes in 2.5D foreground
export function drawAtmosphericParticles(ctx, mood, cam, t, { w = STAGE_W, h = STAGE_H } = {}) {
  if (!mood.sporeColor) return
  ctx.save()
  const count = mood.id === 'hollow-lantern' ? 28 : 14
  for (let i = 0; i < count; i++) {
    const depth = 0.55 + (i % 5) * 0.22
    const speed = 18 + (i % 7) * 9
    const bx = ((i * 193 + t * (i % 2 === 0 ? 14 : -11)) % (w + 120)) - 60 + cam.panX * depth * 0.4
    const by = h - ((i * 257 + t * speed) % (h + 120)) + 60 + cam.panY * depth * 0.4
    const pulse = 0.45 + 0.55 * Math.sin(t * 2.6 + i * 1.7)
    const r = (2.5 + (i % 4) * 1.6) * (0.8 + pulse * 0.4)

    ctx.globalAlpha = pulse * (mood.id === 'hollow-lantern' ? 0.78 : 0.42)
    const rg = ctx.createRadialGradient(bx, by, 0, bx, by, r * 4.5)
    rg.addColorStop(0, mood.sporeColor)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.arc(bx, by, r * 4.5, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.arc(bx, by, r * 0.7, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export function drawVignetteAndLighting(ctx, mood, { w = STAGE_W, h = STAGE_H } = {}) {
  ctx.save()
  if (mood.ambientWash) {
    ctx.fillStyle = mood.ambientWash
    ctx.fillRect(0, 0, w, h)
  }
  if (mood.vignetteColor) {
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.28, w * 0.5, h * 0.48, h * 0.72)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, mood.vignetteColor)
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}

// 1930s Iris-In / Iris-Out / Ink-Blot shot transitions
export function drawTransitionMask(ctx, shot, localT, shotDur, { w = STAGE_W, h = STAGE_H } = {}) {
  const enterType = shot.enter || 'cut'
  const exitType = shot.exit || 'cut'
  const enterDur = 0.42
  const exitDur = 0.42
  const maxR = Math.hypot(w, h) * 0.65

  let radius = null
  const cx = shot.irisX ?? w * 0.5
  const cy = shot.irisY ?? h * 0.46

  if (enterType === 'iris-in' && localT < enterDur) {
    const k = easeOutCubic(localT / enterDur)
    radius = 28 + (maxR - 28) * k
  } else if (exitType === 'iris-out' && localT > shotDur - exitDur) {
    const k = easeInOutCubic((shotDur - localT) / exitDur)
    radius = Math.max(0, maxR * k)
  }

  if (radius !== null) {
    ctx.save()
    ctx.fillStyle = '#070608'
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    ctx.arc(cx, cy, Math.max(2, radius), 0, Math.PI * 2, true)
    ctx.fill('evenodd')
    ctx.strokeStyle = '#F6ECD4'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, Math.max(2, radius), 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  if (enterType === 'fade-in' && localT < 0.3) {
    ctx.save()
    ctx.fillStyle = `rgba(8, 7, 10, ${(1 - localT / 0.3).toFixed(3)})`
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }
  if (exitType === 'fade-out' && localT > shotDur - 0.3) {
    ctx.save()
    ctx.fillStyle = `rgba(8, 7, 10, ${((localT - (shotDur - 0.3)) / 0.3).toFixed(3)})`
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }
}
