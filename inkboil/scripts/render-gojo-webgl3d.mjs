#!/usr/bin/env node
// Renders 100% Pure-Code 3D WebGL2 Raymarched SDF Cuphead Watercolor Gojo Satoru
// Flags: --still-only (renders 1080x1920 still quickly for visual QA)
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
const SHOW_DIR = path.join(STUDIO_ROOT, 'shows', 'gojo-webgl3d')
const OUT_DIR = path.join(SHOW_DIR, 'out')
const AUDIO_DIR = path.join(SHOW_DIR, 'audio')
const SHARED_DIR = '/storage/emulated/0/Download/ANIMATION/output'
const SHARED_SUB = path.join(SHARED_DIR, 'gojo-webgl3d-cuphead')
fs.mkdirSync(OUT_DIR, { recursive: true })
fs.mkdirSync(AUDIO_DIR, { recursive: true })
fs.mkdirSync(SHARED_SUB, { recursive: true })

const stillOnly = process.argv.includes('--still-only')
const DUR = 4.0

// 1. Write WebGL2 host page
const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { margin: 0; padding: 0; }
    html, body { width: 1080px; height: 1920px; overflow: hidden; background: #0e0a0c; }
    canvas { display: block; width: 1080px; height: 1920px; }
  </style>
</head>
<body>
  <canvas id="gl" width="1080" height="1920"></canvas>
  <script type="module">
    import { initWebGL3DCuphead } from '../../core/webgl3d-cuphead.mjs';
    const canvas = document.getElementById('gl');
    const renderFrame = initWebGL3DCuphead(canvas);
    window.__renderAt = (t, w = 1080, h = 1920) => {
      renderFrame(t, ${DUR}, w, h);
      return canvas.toDataURL('image/jpeg', 0.93);
    };
    window.__ready = true;
  </script>
</body>
</html>`
fs.writeFileSync(path.join(SHOW_DIR, 'index.html'), html)

// 2. Synthesize 4s mystical Hollow Purple + 1930s ambience soundtrack
const SR = 48000
const N = SR * DUR
const L = new Float32Array(N)
const R = new Float32Array(N)
let seed = 884422
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 4294967296 - 0.5) * 2 }
for (let i = 0; i < N; i++) {
  const t = i / SR
  const env = Math.min(1, t / 0.35) * Math.min(1, (DUR - t) / 0.35)
  const swoosh = t < 0.45 ? rand() * Math.sin((t / 0.45) * Math.PI) * 0.14 : 0
  const hum = (Math.sin(2 * Math.PI * 110 * t) * 0.16 + Math.sin(2 * Math.PI * 164.81 * t) * 0.12) * (0.7 + 0.3 * Math.sin(t * 3.5))
  const chime = Math.sin(2 * Math.PI * 659.25 * t) * 0.06 * Math.exp(-Math.max(0, t - 0.3) * 1.1)
  const sig = (hum + chime + swoosh + rand() * 0.004) * env * 0.55
  L[i] = sig; R[i] = sig
}
const wavPath = path.join(AUDIO_DIR, 'ambient.wav')
const pcm = Buffer.allocUnsafe(44 + N * 4)
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVE', 8)
pcm.write('fmt ', 12); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22)
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34)
pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40)
let off = 44
for (let i = 0; i < N; i++) {
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), off)
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), off + 2)
  off += 4
}
fs.writeFileSync(wavPath, pcm)

const MIME = { '.html': 'text/html; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8' }
const srv = http.createServer((req, res) => {
  const clean = decodeURIComponent((req.url || '/').split('?')[0])
  const abs = path.normalize(path.join(STUDIO_ROOT, clean))
  if (!abs.startsWith(STUDIO_ROOT) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
    res.writeHead(404).end('Not found')
    return
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(abs)] || 'application/octet-stream' })
  fs.createReadStream(abs).pipe(res)
})
const port = await new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv.address().port)))
const cdpPort = await new Promise((r) => {
  const s = net.createServer()
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)) })
})

const plat = getPlatformProfile('auto')
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'gojo-gl-cdp-'))
const launchArgs = [
  '--headless=new',
  '--no-sandbox',
  '--no-zygote',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--renderer-process-limit=1',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--use-gl=angle',
  '--use-angle=gles-egl',
  '--enable-unsafe-swiftshader',
  '--hide-scrollbars',
  '--mute-audio',
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userData}`,
  '--window-size=1080,1920',
  'about:blank',
]
const proc = spawn(plat.executablePath, launchArgs, {
  stdio: 'ignore',
  env: {
    ...process.env,
    LIBGL_ALWAYS_SOFTWARE: '1',
    GALLIUM_DRIVER: 'llvmpipe',
    LP_NUM_THREADS: '3',
    NO_AT_BRIDGE: '1',
    DBUS_SESSION_BUS_ADDRESS: '/dev/null',
  },
})

let ws = null
try {
  let target = null
  const t0 = Date.now()
  while (Date.now() - t0 < 15000) {
    try {
      const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`)
      if (res.ok) {
        target = (await res.json()).find((x) => x.type === 'page' && x.webSocketDebuggerUrl)
        if (target) break
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  if (!target) throw new Error('Timed out waiting for Chromium CDP')

  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true })
    ws.addEventListener('error', rej, { once: true })
  })

  let nid = 1
  const pending = new Map()
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data.toString())
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id)
      pending.delete(m.id)
      m.error ? rej(new Error(m.error.message)) : res(m.result)
    }
  })
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = nid++
    pending.set(id, { res, rej })
    ws.send(JSON.stringify({ id, method, params }))
  })
  const evEval = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result?.value
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/shows/gojo-webgl3d/index.html` })
  await evEval(`new Promise((res, rej) => {
    const t = Date.now();
    const wait = () => window.__ready ? res(true) : (Date.now() - t > 20000 ? rej(new Error('timeout')) : setTimeout(wait, 40));
    wait();
  })`)

  // Render full 1080x1920 3D still at t=2.0s
  const stillUrl = await evEval(`window.__renderAt(2.0, 1080, 1920)`)
  const stillPath = path.join(OUT_DIR, 'gojo_webgl3d_cuphead.jpg')
  fs.writeFileSync(stillPath, Buffer.from(stillUrl.split(',')[1], 'base64'))
  fs.copyFileSync(stillPath, path.join(SHARED_SUB, 'gojo_webgl3d_cuphead.jpg'))
  fs.copyFileSync(stillPath, path.join(SHARED_DIR, 'gojo_webgl3d_cuphead.jpg'))
  console.log(`Rendered 1080x1920 3D WebGL2 still -> ${stillPath}`)

  if (!stillOnly) {
    // Render 96 frames (4s @ 24fps, 540x960 native WebGL2 raymarch) into FFmpeg
    const fps = 24
    const totalFrames = Math.round(DUR * fps)
    const mp4Path = path.join(OUT_DIR, 'gojo_webgl3d_cuphead.mp4')
    const ff = spawn('ffmpeg', [
      '-v', 'error', '-y',
      '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', '-',
      '-i', wavPath,
      '-map', '0:v:0', '-map', '1:a:0',
      '-vf', 'format=yuv420p',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
      mp4Path,
    ], { stdio: ['pipe', 'inherit', 'pipe'] })
    const ffErr = []
    ff.stderr.on('data', (d) => ffErr.push(d.toString('utf8')))

    for (let f = 0; f < totalFrames; f++) {
      const t = f / fps
      const dataUrl = await evEval(`window.__renderAt(${t.toFixed(4)}, 540, 960)`)
      const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
      if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain')
      if ((f + 1) % 24 === 0) console.log(`Rendered ${f + 1}/${totalFrames} 3D WebGL2 frames`)
    }
    ff.stdin.end()
    const [code] = await once(ff, 'close')
    if (code !== 0) throw new Error(`ffmpeg encode failed (${code}): ${ffErr.join('')}`)

    const contactPath = path.join(OUT_DIR, 'gojo_webgl3d_contact.jpg')
    const cs = spawnSync('ffmpeg', [
      '-v', 'error', '-y', '-i', mp4Path,
      '-vf', 'fps=1.5,scale=360:640,tile=3x2:padding=8:color=151218',
      '-frames:v', '1', '-q:v', '2', contactPath,
    ], { encoding: 'utf8' })
    if (cs.status !== 0) throw new Error(`contact sheet failed: ${cs.stderr}`)

    fs.copyFileSync(mp4Path, path.join(SHARED_SUB, 'gojo_webgl3d_cuphead.mp4'))
    fs.copyFileSync(contactPath, path.join(SHARED_SUB, 'gojo_webgl3d_contact.jpg'))
    fs.copyFileSync(mp4Path, path.join(SHARED_DIR, 'gojo_webgl3d_cuphead.mp4'))
    console.log(`Rendered 3D WebGL2 MP4 -> ${mp4Path} & ${contactPath}`)
  }
} finally {
  try { ws?.close() } catch {}
  try { proc.kill('SIGKILL') } catch {}
  try { fs.rmSync(userData, { recursive: true, force: true }) } catch {}
  srv.close()
}
