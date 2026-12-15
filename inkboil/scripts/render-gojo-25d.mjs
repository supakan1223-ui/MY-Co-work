#!/usr/bin/env node
// Renders Gojo Satoru Hybrid 2.5D Cuphead Watercolor Proof:
// - 1080x1920 Hero Still (gojo_25d_cuphead_still.jpg)
// - 4s 720x1280 @ 24fps 2.5D Motion MP4 (gojo_25d_cuphead_motion.mp4)
// - 6-frame Contact Sheet (gojo_25d_contact.jpg)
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
const SHOW_DIR = path.join(STUDIO_ROOT, 'shows', 'gojo-25d-cuphead')
const OUT_DIR = path.join(SHOW_DIR, 'out')
const AUDIO_DIR = path.join(SHOW_DIR, 'audio')
const SHARED_DIR = '/storage/emulated/0/Download/ANIMATION/output'
const SHARED_SUB = path.join(SHARED_DIR, 'gojo-25d-cuphead')
fs.mkdirSync(OUT_DIR, { recursive: true })
fs.mkdirSync(AUDIO_DIR, { recursive: true })
fs.mkdirSync(SHARED_SUB, { recursive: true })

// 1. Synthesize subtle 4.0s 48kHz stereo mystical Hollow Purple hum + iris swoosh + warm vinyl ambience
const SR = 48000
const DUR = 4.0
const N = SR * DUR
const L = new Float32Array(N)
const R = new Float32Array(N)
let seed = 919191
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 4294967296 - 0.5) * 2 }

for (let i = 0; i < N; i++) {
  const t = i / SR
  const env = Math.min(1, t / 0.35) * Math.min(1, (DUR - t) / 0.35)
  const swoosh = t < 0.45 ? rand() * Math.sin((t / 0.45) * Math.PI) * 0.14 : 0
  const hum = (Math.sin(2 * Math.PI * 110 * t) * 0.16 + Math.sin(2 * Math.PI * 164.81 * t) * 0.12 + Math.sin(2 * Math.PI * 220 * t) * 0.08) * (0.7 + 0.3 * Math.sin(t * 3.5))
  const chime = (Math.sin(2 * Math.PI * 659.25 * t) * 0.06 + Math.sin(2 * Math.PI * 987.77 * t) * 0.04) * Math.exp(-Math.max(0, t - 0.3) * 1.1)
  const crackle = rand() > 0.996 ? rand() * 0.08 : rand() * 0.004
  const sig = (hum + chime + crackle + swoosh) * env * 0.55
  L[i] = sig * (0.95 + 0.05 * Math.sin(t * 1.8))
  R[i] = sig * (0.95 + 0.05 * Math.cos(t * 1.8))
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

// 2. Write Stage HTML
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
  <canvas id="stage" width="1080" height="1920"></canvas>
  <script type="module">
    import { create25DScene } from '../../core/multiplane-25d.mjs';
    const canvas = document.getElementById('stage');
    const render = await create25DScene({
      bgUrl: './layers/bg_inkwell.jpg',
      charUrl: './layers/char_gojo.png',
      fgUrl: './layers/fg_botanicals.png',
    });
    window.__renderAt = (t) => render(canvas, t, ${DUR});
    window.__grab = (q = 0.94) => canvas.toDataURL('image/jpeg', q);
    window.__renderAt(2.4);
    window.__ready = true;
  </script>
</body>
</html>`
fs.writeFileSync(path.join(SHOW_DIR, 'index.html'), html)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
}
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
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'gojo-25d-cdp-'))
const proc = spawn(plat.executablePath, [
  ...plat.launchArgs,
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userData}`,
  '--window-size=1080,1920',
  'about:blank',
], { stdio: 'ignore' })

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
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/shows/gojo-25d-cuphead/index.html` })
  await evEval(`new Promise((res, rej) => {
    const t = Date.now();
    const wait = () => window.__ready ? res(true) : (Date.now() - t > 25000 ? rej(new Error('timeout')) : setTimeout(wait, 40));
    wait();
  })`)

  // 3. Capture 1080x1920 Hero Still at t=2.4s
  const stillUrl = await evEval(`(function(){ window.__renderAt(2.4); return window.__grab(0.95); })()`)
  const stillPath = path.join(OUT_DIR, 'gojo_25d_cuphead_still.jpg')
  fs.writeFileSync(stillPath, Buffer.from(stillUrl.split(',')[1], 'base64'))

  // 4. Stream 96 frames (4s @ 24fps) directly into FFmpeg -> 720x1280 MP4
  const fps = 24
  const totalFrames = Math.round(DUR * fps)
  const mp4Path = path.join(OUT_DIR, 'gojo_25d_cuphead_motion.mp4')
  const ff = spawn('ffmpeg', [
    '-v', 'error', '-y',
    '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', '-',
    '-i', wavPath,
    '-map', '0:v:0', '-map', '1:a:0',
    '-vf', 'scale=720:1280:flags=lanczos,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
    mp4Path,
  ], { stdio: ['pipe', 'inherit', 'pipe'] })

  const ffErr = []
  ff.stderr.on('data', (d) => ffErr.push(d.toString('utf8')))

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps
    const dataUrl = await evEval(`(function(){ window.__renderAt(${t.toFixed(4)}); return window.__grab(0.92); })()`)
    const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
    if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain')
    if ((f + 1) % 24 === 0) console.log(`Rendered ${f + 1}/${totalFrames} frames (2.5D motion)`)
  }
  ff.stdin.end()
  const [code] = await once(ff, 'close')
  if (code !== 0) throw new Error(`ffmpeg encode failed (${code}): ${ffErr.join('')}`)

  // 5. Generate 6-frame 3x2 contact sheet across the 4s motion
  const contactPath = path.join(OUT_DIR, 'gojo_25d_contact.jpg')
  const cs = spawnSync('ffmpeg', [
    '-v', 'error', '-y', '-i', mp4Path,
    '-vf', 'fps=1.5,scale=360:640,tile=3x2:padding=8:color=151218',
    '-frames:v', '1', '-q:v', '2', contactPath,
  ], { encoding: 'utf8' })
  if (cs.status !== 0) throw new Error(`contact sheet failed: ${cs.stderr}`)

  // 6. Export to shared output folders
  fs.copyFileSync(stillPath, path.join(SHARED_SUB, 'gojo_25d_cuphead_still.jpg'))
  fs.copyFileSync(mp4Path, path.join(SHARED_SUB, 'gojo_25d_cuphead_motion.mp4'))
  fs.copyFileSync(contactPath, path.join(SHARED_SUB, 'gojo_25d_contact.jpg'))
  fs.copyFileSync(stillPath, path.join(SHARED_DIR, 'gojo_25d_cuphead_still.jpg'))
  fs.copyFileSync(mp4Path, path.join(SHARED_DIR, 'gojo_25d_cuphead_motion.mp4'))

  console.log(`Done -> ${stillPath}, ${mp4Path}, ${contactPath}`)
} finally {
  try { ws?.close() } catch {}
  try { proc.kill('SIGKILL') } catch {}
  try { fs.rmSync(userData, { recursive: true, force: true }) } catch {}
  srv.close()
}
