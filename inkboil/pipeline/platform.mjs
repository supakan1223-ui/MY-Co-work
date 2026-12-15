// Cross-platform Render Spec Profiles (Mobile/Termux vs PC vs PC-Ultra) for Inkboil Studio
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const RENDER_PROFILES = {
  mobile: {
    name: 'mobile',
    label: 'Mobile / Android Termux (Fast Software WebGL2)',
    width: 540,
    height: 960,
    previewWidth: 1080,
    previewHeight: 1920,
    scale: 0.5,
    fps: 24,
    workers: 1,
    webglQuality: {
      texSize: 512,
      cardScale: 0.8,
      shadowSize: 512,
      dofTaps: 12,
      bloomTaps: 8,
      inkSteps: 4,
      inkAA: 'cross5',
      antialias: false,
      halfFloat: false,
      wetEdge: false,
      paperSize: 512,
    },
    ffmpeg: {
      preset: 'medium',
      crf: 19,
      jpegQuality: 0.90,
      bt709: false,
    },
  },
  pc: {
    name: 'pc',
    label: 'PC Desktop GPU (Full-HD 1080p, Multi-Worker Parallel)',
    width: 1080,
    height: 1920,
    previewWidth: 1080,
    previewHeight: 1920,
    scale: 1.0,
    fps: 30,
    workers: 3,
    webglQuality: {
      texSize: 1024,
      cardScale: 1.15,
      shadowSize: 2048,
      dofTaps: 24,
      bloomTaps: 16,
      inkSteps: 6,
      inkAA: 'tent9',
      antialias: true,
      halfFloat: true,
      wetEdge: true,
      paperSize: 1024,
    },
    ffmpeg: {
      preset: 'slow',
      crf: 16,
      jpegQuality: 0.95,
      bt709: true,
    },
  },
  'pc-ultra': {
    name: 'pc-ultra',
    label: 'PC Desktop Ultra (2K 1440x2560 @ 60fps Master)',
    width: 1440,
    height: 2560,
    previewWidth: 1440,
    previewHeight: 2560,
    scale: 1.3333,
    fps: 60,
    workers: 4,
    webglQuality: {
      texSize: 2048,
      cardScale: 1.5,
      shadowSize: 2048,
      dofTaps: 36,
      bloomTaps: 24,
      inkSteps: 8,
      inkAA: 'tent9',
      antialias: true,
      halfFloat: true,
      wetEdge: true,
      paperSize: 1024,
    },
    ffmpeg: {
      preset: 'slow',
      crf: 14,
      jpegQuality: 0.97,
      bt709: true,
    },
  },
}

function findBrowser(isTermux) {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH
  }
  const candidates = isTermux
    ? ['/data/data/com.termux/files/usr/bin/chromium-browser', '/data/data/com.termux/files/usr/bin/chromium']
    : process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
        ]
      : process.platform === 'darwin'
        ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
        : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium']
  return candidates.find((p) => fs.existsSync(p)) || null
}

export function normalizeProfileName(override = 'auto', isTermuxHost = false) {
  const key = String(override || 'auto').toLowerCase()
  if (key === 'termux' || key === 'mobile') return 'mobile'
  if (key === 'pc') return 'pc'
  if (key === 'pc-ultra' || key === 'ultra') return 'pc-ultra'
  return isTermuxHost ? 'mobile' : 'pc'
}

export function getPlatformProfile(override = 'auto', { webgl = false, workers = null } = {}) {
  const isTermuxHost =
    Boolean(process.env.TERMUX_VERSION) ||
    process.platform === 'android' ||
    fs.existsSync('/data/data/com.termux/files/usr/bin/chromium-browser')

  const profileName = normalizeProfileName(override, isTermuxHost)
  const spec = RENDER_PROFILES[profileName]
  const profile = isTermuxHost && profileName === 'mobile' ? 'termux' : profileName
  const executablePath = findBrowser(isTermuxHost)

  const baseArgs = [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--mute-audio',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--autoplay-policy=no-user-gesture-required',
  ]

  let launchArgs = baseArgs
  let env = { ...process.env }

  if (webgl) {
    if (isTermuxHost) {
      // Android Termux Chromium 159 requires Mesa llvmpipe + ANGLE gles-egl for WebGL2
      env = {
        ...process.env,
        LIBGL_ALWAYS_SOFTWARE: '1',
        GALLIUM_DRIVER: 'llvmpipe',
        LP_NUM_THREADS: '3',
        NO_AT_BRIDGE: '1',
        DBUS_SESSION_BUS_ADDRESS: '/dev/null',
      }
      launchArgs = [
        '--headless=new',
        '--no-sandbox',
        '--no-zygote',
        '--disable-dev-shm-usage',
        '--renderer-process-limit=1',
        '--hide-scrollbars',
        '--mute-audio',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--autoplay-policy=no-user-gesture-required',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--use-gl=angle',
        '--use-angle=gles-egl',
        '--enable-unsafe-swiftshader',
      ]
    } else {
      // Desktop GPU hardware-accelerated WebGL2
      launchArgs = [...baseArgs, '--enable-webgl', '--ignore-gpu-blocklist']
    }
  } else if (isTermuxHost) {
    launchArgs = [...baseArgs, '--disable-gpu']
  }

  const effectiveWorkers = Math.max(1, Math.min(6, workers ? Number(workers) : (isTermuxHost ? 1 : spec.workers)))

  return {
    profile,
    profileName,
    host: isTermuxHost ? 'termux-arm64' : `${process.platform}-${process.arch}`,
    webgl,
    executablePath,
    launchArgs,
    env,
    spec,
    defaultWidth: spec.width,
    defaultHeight: spec.height,
    previewWidth: spec.previewWidth,
    previewHeight: spec.previewHeight,
    defaultFps: spec.fps,
    defaultScale: spec.scale,
    workers: effectiveWorkers,
    webglQuality: spec.webglQuality,
    ffmpeg: spec.ffmpeg,
  }
}

export function formatSpecSummary(plat) {
  const s = plat.spec
  const q = s.webglQuality
  return [
    `Host: ${plat.host} | Active Profile: ${plat.profileName} (${s.label})`,
    `  Video   : ${s.width}x${s.height} @ ${s.fps}fps | Preview: ${s.previewWidth}x${s.previewHeight} | CDP Workers: ${plat.workers}`,
    `  WebGL2  : textures ${q.texSize}px | shadows ${q.shadowSize}px | DoF ${q.dofTaps}-tap | Bloom ${q.bloomTaps}-tap | Ink ${q.inkSteps}-step ${q.inkAA} | wetEdge=${q.wetEdge}`,
    `  FFmpeg  : preset=${s.ffmpeg.preset} | crf=${s.ffmpeg.crf} | bt709=${s.ffmpeg.bt709} | jpeg=${s.ffmpeg.jpegQuality}`,
  ].join('\n')
}
