#!/usr/bin/env node
// Renders the 2-Mood Proof-of-Look Showcase (Day Cuphead Parlor + Night Hollow Street + 3.5s 3D Motion Clip)
import { once } from 'node:events'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPlatformProfile } from '../pipeline/platform.mjs'

const STUDIO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = path.join(STUDIO_ROOT, 'shows', 'remix-look-test')
const EXPORT_DIR = '/storage/emulated/0/Download/ANIMATION/output/remix-look-test'
fs.mkdirSync(OUT_DIR, { recursive: true })
fs.mkdirSync(EXPORT_DIR, { recursive: true })

const stageHtml = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>Inkboil Remix Proof-of-Look</title>
  <style>
    @font-face { font-family: 'Mitr'; src: url('/assets/fonts/Mitr-Bold.ttf') format('truetype'); font-weight: 700; font-display: block; }
    @font-face { font-family: 'Kanit'; src: url('/assets/fonts/Kanit-Black.ttf') format('truetype'); font-weight: 900; font-display: block; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { overflow: hidden; background: #070608; }
    canvas { display: block; }
  </style>
  <script type="importmap">
  {
    "imports": {
      "three": "/node_modules/three/build/three.module.js",
      "three/addons/": "/node_modules/three/examples/jsm/"
    }
  }
  </script>
</head>
<body>
  <canvas id="stage" width="1080" height="1920"></canvas>
  <script type="module">
    import { initRemixShowcase } from '/core/remix/remix-demo.mjs';
    await initRemixShowcase();
  </script>
</body>
</html>`
fs.writeFileSync(path.join(OUT_DIR, 'remix.html'), stageHtml)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.ttf': 'font/ttf',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.unref()
    s.on('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port
      s.close(() => resolve(p))
    })
  })
}

function startStatic(rootDir) {
  const srv = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || '/').split('?')[0])
    const abs = path.normalize(path.join(rootDir, clean))
    if (!abs.startsWith(rootDir) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
      res.writeHead(404).end('Not found')
      return
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream' })
    fs.createReadStream(abs).pipe(res)
  })
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve({ server: srv, port: srv.address().port })))
}

async function openCdp(width, height) {
  const plat = getPlatformProfile('auto', { webgl: true })
  const port = await getFreePort()
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkboil-remix-'))
  const proc = spawn(plat.executablePath, [
    ...plat.launchArgs,
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], env: plat.env })

  let ws
  const cleanup = () => {
    try { ws?.close() } catch {}
    try { if (proc.exitCode === null) proc.kill('SIGKILL') } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }) } catch {}
  }

  try {
    let target = null
    const t0 = Date.now()
    while (Date.now() - t0 < 15000) {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`).catch(() => null)
      if (res?.ok) {
        target = (await res.json()).find((x) => x.type === 'page' && x.webSocketDebuggerUrl)
        if (target) break
      }
      await new Promise((r) => setTimeout(r, 120))
    }
    if (!target) throw new Error('Timed out waiting for CDP target')
    ws = new WebSocket(target.webSocketDebuggerUrl)
    await once(ws, 'open')

    let nextId = 1
    const pending = new Map()
    const listeners = new Map()
    const consoleLogs = []
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data.toString())
      if (m.id && pending.has(m.id)) {
        const { resolve, reject } = pending.get(m.id)
        pending.delete(m.id)
        if (m.error) reject(new Error(m.error.message))
        else resolve(m.result)
      } else if (m.method && listeners.has(m.method)) {
        for (const fn of listeners.get(m.method)) fn(m.params || {})
      }
    })
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
    listeners.set('Runtime.consoleAPICalled', [(p) => {
      if (p.type === 'error' || p.type === 'warning') {
        consoleLogs.push(`[${p.type}] ${(p.args || []).map((a) => a.value ?? a.description ?? '').join(' ')}`)
      }
    }])
    listeners.set('Runtime.exceptionThrown', [(p) => {
      consoleLogs.push(`[exception] ${p.exceptionDetails?.exception?.description || p.exceptionDetails?.text}`)
    }])

    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })

    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) {
        throw new Error(`Eval error: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`)
      }
      return r.result?.value
    }

    const goto = async (url) => {
      const loaded = new Promise((resolve) => {
        const list = listeners.get('Page.loadEventFired') || []
        const h = () => {
          listeners.set('Page.loadEventFired', (listeners.get('Page.loadEventFired') || []).filter((x) => x !== h))
          resolve()
        }
        list.push(h)
        listeners.set('Page.loadEventFired', list)
      })
      await send('Page.navigate', { url })
      await loaded
      await evaluate(`new Promise((res, rej) => {
        const t0 = Date.now();
        const chk = () => window.__ready ? res(true) : Date.now() - t0 > 30000 ? rej(new Error('timeout __ready')) : setTimeout(chk, 40);
        chk();
      })`)
    }

    return { goto, evaluate, consoleLogs, close: async () => cleanup() }
  } catch (err) {
    cleanup()
    throw err
  }
}

const argv = process.argv.slice(2)
const opt = (flag, fb = null) => {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fb
}
const profileOverride = opt('--profile', 'auto')
const stillsOnly = argv.includes('--stills-only')

const { server, port } = await startStatic(STUDIO_ROOT)
const urlBase = `http://127.0.0.1:${port}/shows/remix-look-test/remix.html`
const plat = getPlatformProfile(profileOverride, { webgl: true })

try {
  // 1. Capture Full-Res Stills for both moods
  const pStill = await openCdp(plat.previewWidth, plat.previewHeight)
  try {
    await pStill.goto(`${urlBase}?profile=${encodeURIComponent(plat.profileName)}&w=${plat.previewWidth}&h=${plat.previewHeight}`)
    const dayUrl = await pStill.evaluate(`(function(){ window.__renderAt(0.85, 'day'); return window.__grabFrameJpeg(${plat.ffmpeg.jpegQuality}); })()`)
    const nightUrl = await pStill.evaluate(`(function(){ window.__renderAt(2.55, 'night'); return window.__grabFrameJpeg(${plat.ffmpeg.jpegQuality}); })()`)
    const dayPath = path.join(OUT_DIR, 'remix_day_cuphead.jpg')
    const nightPath = path.join(OUT_DIR, 'remix_night_hollow.jpg')
    fs.writeFileSync(dayPath, Buffer.from(dayUrl.split(',')[1], 'base64'))
    fs.writeFileSync(nightPath, Buffer.from(nightUrl.split(',')[1], 'base64'))

    const pairPath = path.join(OUT_DIR, 'remix_pair.jpg')
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', dayPath, '-i', nightPath, '-filter_complex', 'hstack=inputs=2,scale=1080:-1', pairPath], { stdio: 'inherit' })
    console.log(`Captured ${plat.previewWidth}x${plat.previewHeight} stills (profile=${plat.profileName}):`, dayPath, nightPath)
    if (pStill.consoleLogs.length) console.log('Console warnings/errors:', pStill.consoleLogs)
  } finally {
    await pStill.close()
  }

  // 2. Capture 3.5s Motion Clip using active profile settings unless --stills-only
  if (!stillsOnly) {
    const pMotion = await openCdp(plat.defaultWidth, plat.defaultHeight)
    try {
      await pMotion.goto(`${urlBase}?profile=${encodeURIComponent(plat.profileName)}&w=${plat.defaultWidth}&h=${plat.defaultHeight}`)
      const mp4Path = path.join(OUT_DIR, 'remix_motion_test.mp4')
      const fps = plat.defaultFps
      const totalFrames = Math.round(3.5 * fps)
      const ff = spawn('ffmpeg', [
        '-v', 'error', '-y',
        '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', '-',
        '-vf', 'format=yuv420p',
        '-c:v', 'libx264', '-preset', plat.ffmpeg.preset, '-crf', String(plat.ffmpeg.crf), '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        mp4Path,
      ], { stdio: ['pipe', 'inherit', 'pipe'] })

      const tStart = Date.now()
      for (let f = 0; f < totalFrames; f++) {
        const t = f / fps
        const dataUrl = await pMotion.evaluate(`(function(){ window.__renderAt(${t.toFixed(4)}); return window.__grabFrameJpeg(${plat.ffmpeg.jpegQuality}); })()`)
        const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
        if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain')
      }
      ff.stdin.end()
      const [code] = await once(ff, 'close')
      if (code !== 0) throw new Error(`ffmpeg failed (${code})`)
      console.log(`Rendered ${totalFrames} frames (${plat.defaultWidth}x${plat.defaultHeight}@${fps}fps) in ${((Date.now() - tStart) / 1000).toFixed(1)}s -> ${mp4Path}`)

      const contactPath = path.join(OUT_DIR, 'remix_motion_contact.jpg')
      spawnSync('ffmpeg', [
        '-v', 'error', '-y', '-i', mp4Path,
        '-vf', 'fps=8/3.5,scale=320:568,tile=4x2:padding=8:color=151218',
        '-frames:v', '1', '-q:v', '3',
        contactPath,
      ], { stdio: 'inherit' })
    } finally {
      await pMotion.close()
    }
  }

  for (const fname of ['remix_day_cuphead.jpg', 'remix_night_hollow.jpg', 'remix_pair.jpg', 'remix_motion_test.mp4', 'remix_motion_contact.jpg']) {
    const src = path.join(OUT_DIR, fname)
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(EXPORT_DIR, fname))
  }
  console.log(`Exported showcase to ${EXPORT_DIR}`)
} finally {
  server.close()
}
