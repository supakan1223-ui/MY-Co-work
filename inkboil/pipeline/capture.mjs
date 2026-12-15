// Pure-Node Multi-Worker CDP Chromium Driver + Direct Canvas-JPEG-to-FFmpeg Capture Pipeline
import { once } from 'node:events'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { getPlatformProfile } from './platform.mjs'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.unref()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port
      srv.close(() => resolve(p))
    })
  })
}

export function startStaticServer(rootDir) {
  const srv = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || '/').split('?')[0])
    const abs = path.normalize(path.join(rootDir, clean))
    if (!abs.startsWith(rootDir) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
      res.writeHead(404).end('Not found')
      return
    }
    const ext = path.extname(abs).toLowerCase()
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
    fs.createReadStream(abs).pipe(res)
  })
  return new Promise((resolve) => {
    srv.listen(0, '127.0.0.1', () => resolve({ server: srv, port: srv.address().port }))
  })
}

async function connectCdpTarget(wsUrl, width, height) {
  const ws = new WebSocket(wsUrl)
  await new Promise((resolve, reject) => {
    const tm = setTimeout(() => reject(new Error('CDP WebSocket open timeout')), 10000)
    ws.addEventListener('open', () => { clearTimeout(tm); resolve() }, { once: true })
    ws.addEventListener('error', (e) => { clearTimeout(tm); reject(e) }, { once: true })
  })

  let nextId = 1
  const pending = new Map()
  const listeners = new Map()
  const consoleErrors = []

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString('utf8'))
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`))
      else resolve(msg.result)
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params || {})
    }
  })

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })

  listeners.set('Runtime.consoleAPICalled', [(params) => {
    if (params.type === 'error' || params.type === 'warning') {
      const text = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ')
      if (text) consoleErrors.push(`[${params.type}] ${text}`)
    }
  }])
  listeners.set('Runtime.exceptionThrown', [(params) => {
    const desc = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Page exception'
    consoleErrors.push(`[exception] ${desc}`)
  }])

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (res.exceptionDetails) {
      throw new Error(`Page eval error: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`)
    }
    return res.result?.value
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })

  const goto = async (url) => {
    const loaded = new Promise((resolve, reject) => {
      const tm = setTimeout(() => reject(new Error(`Page load timeout (${url}): ${consoleErrors.join('; ')}`)), 30000)
      const list = listeners.get('Page.loadEventFired') || []
      const h = () => {
        clearTimeout(tm)
        listeners.set('Page.loadEventFired', (listeners.get('Page.loadEventFired') || []).filter((f) => f !== h))
        resolve()
      }
      list.push(h)
      listeners.set('Page.loadEventFired', list)
    })
    await send('Page.navigate', { url })
    await loaded
    await evaluate(`new Promise((resolve, reject) => {
      const t0 = Date.now();
      const chk = () => {
        if (window.__ready) return resolve(true);
        if (Date.now() - t0 > 60000) return reject(new Error('Timed out waiting for window.__ready'));
        setTimeout(chk, 50);
      };
      chk();
    })`).catch((err) => {
      const extra = consoleErrors.length ? ` | browser logs: ${consoleErrors.join(' ; ')}` : ''
      throw new Error(`${err.message}${extra}`)
    })
  }

  const screenshotJpeg = async (quality = 90) => {
    const res = await send('Page.captureScreenshot', { format: 'jpeg', quality })
    return Buffer.from(res.data, 'base64')
  }

  return { ws, send, goto, evaluate, screenshotJpeg, consoleErrors }
}

export async function openCdpPool({ width = 1080, height = 1920, profile = 'auto', webgl = false, workers = null } = {}) {
  const plat = getPlatformProfile(profile, { webgl, workers })
  if (!plat.executablePath) throw new Error('Chromium executable not found; set CHROME_PATH')
  const port = await getFreePort()
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkboil-cdp-'))
  const stderrBuf = []
  const proc = spawn(plat.executablePath, [
    ...plat.launchArgs,
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], env: plat.env })
  proc.stderr.on('data', (d) => { if (stderrBuf.length < 40) stderrBuf.push(d.toString('utf8')) })

  const pages = []
  const cleanup = () => {
    for (const p of pages) {
      try { p.ws?.close() } catch {}
    }
    try { if (proc.exitCode === null) proc.kill('SIGKILL') } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }) } catch {}
  }

  try {
    let firstTarget = null
    const t0 = Date.now()
    while (Date.now() - t0 < 15000) {
      if (proc.exitCode !== null) throw new Error(`Chromium exited (${proc.exitCode}): ${stderrBuf.join('')}`)
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`)
        if (res.ok) {
          const list = await res.json()
          firstTarget = list.find((x) => x.type === 'page' && x.webSocketDebuggerUrl)
          if (firstTarget) break
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 120))
    }
    if (!firstTarget) throw new Error('Timed out waiting for Chromium CDP target')

    const firstPage = await connectCdpTarget(firstTarget.webSocketDebuggerUrl, width, height)
    pages.push(firstPage)

    // Spawn extra concurrent page tabs inside the same Chromium instance for PC parallel capture
    for (let i = 1; i < plat.workers; i++) {
      const { targetId } = await firstPage.send('Target.createTarget', { url: 'about:blank' })
      let extra = null
      for (let attempt = 0; attempt < 25; attempt++) {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
        extra = list.find((x) => x.id === targetId && x.webSocketDebuggerUrl)
        if (extra) break
        await new Promise((r) => setTimeout(r, 50))
      }
      if (!extra) throw new Error(`Timed out opening extra CDP worker tab #${i}`)
      pages.push(await connectCdpTarget(extra.webSocketDebuggerUrl, width, height))
    }

    return { pages, platform: plat, close: async () => cleanup() }
  } catch (err) {
    cleanup()
    throw err
  }
}

export function runFfmpegSync(argv) {
  const r = spawnSync('ffmpeg', argv, { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr}`)
}

export async function capturePreviewAssets({ studioRoot, showDir, profile = 'auto', webgl = false }) {
  const plat = getPlatformProfile(profile, { webgl, workers: 1 })
  const prevW = plat.previewWidth
  const prevH = plat.previewHeight
  const outDir = path.join(showDir, 'out')
  const stillsDir = path.join(outDir, 'stills')
  fs.mkdirSync(stillsDir, { recursive: true })

  const relShow = path.relative(studioRoot, showDir).split(path.sep).join('/')
  const { server, port } = await startStaticServer(studioRoot)
  const baseUrl = `http://127.0.0.1:${port}/${relShow}`
  const pool = await openCdpPool({ width: prevW, height: prevH, profile, webgl, workers: 1 })
  const page = pool.pages[0]

  try {
    const q = `profile=${encodeURIComponent(plat.profileName)}&w=${prevW}&h=${prevH}`
    const c1 = path.join(outDir, 'cover-v1.jpg')
    const c2 = path.join(outDir, 'cover-v2.jpg')
    await page.goto(`${baseUrl}/cover.html?v=v1&${q}`)
    fs.writeFileSync(c1, await page.screenshotJpeg(92))
    await page.goto(`${baseUrl}/cover.html?v=v2&${q}`)
    fs.writeFileSync(c2, await page.screenshotJpeg(92))
    const coverPair = path.join(outDir, 'cover-pair.jpg')
    runFfmpegSync(['-v', 'error', '-y', '-i', c1, '-i', c2, '-filter_complex', 'hstack=inputs=2,scale=1080:-1', coverPair])

    await page.goto(`${baseUrl}/stage.html?${q}`)
    const shots = await page.evaluate(`window.__shots`)
    const files = []
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]
      const mid = s.start + (s.end - s.start) * 0.55
      const dataUrl = await page.evaluate(`(function(){ window.__renderAt(${mid.toFixed(3)}); return window.__grabFrameJpeg(${plat.ffmpeg.jpegQuality}); })()`)
      const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
      const out = path.join(stillsDir, `shot-${String(i + 1).padStart(2, '0')}.jpg`)
      fs.writeFileSync(out, buf)
      files.push(out)
    }

    const cols = Math.min(4, Math.max(1, files.length))
    const rows = Math.ceil(files.length / cols)
    const stillsGrid = path.join(outDir, 'stills-grid.jpg')
    runFfmpegSync([
      '-v', 'error', '-y',
      '-pattern_type', 'glob', '-i', path.join(stillsDir, 'shot-*.jpg'),
      '-vf', `scale=360:640,tile=${cols}x${rows}:padding=8:color=151218`,
      '-q:v', '3',
      stillsGrid,
    ])
    return { coverPair, stillsGrid, files, shotCount: files.length, profileName: plat.profileName }
  } finally {
    await pool.close()
    server.close()
  }
}

export async function renderVideoPipe({ studioRoot, showDir, fps = null, scale = null, profile = 'auto', webgl = false, workers = null }) {
  const plat = getPlatformProfile(profile, { webgl, workers })
  const useFps = fps || plat.defaultFps
  const useScale = scale || plat.defaultScale
  const outW = Math.round(1080 * useScale / 2) * 2
  const outH = Math.round(1920 * useScale / 2) * 2
  const nativeCanvas = webgl
  const pageW = nativeCanvas ? outW : 1080
  const pageH = nativeCanvas ? outH : 1920

  const outDir = path.join(showDir, 'out')
  fs.mkdirSync(outDir, { recursive: true })
  const mixWav = path.join(showDir, 'audio/mix.wav')
  const nomusicWav = path.join(showDir, 'audio/mix-nomusic.wav')
  if (!fs.existsSync(mixWav)) throw new Error(`Missing ${mixWav} — run sound first`)

  const finalMp4 = path.join(outDir, 'final.mp4')
  const nomusicMp4 = path.join(outDir, 'final-nomusic.mp4')
  const contactSheet = path.join(outDir, 'contact-sheet.jpg')

  const relShow = path.relative(studioRoot, showDir).split(path.sep).join('/')
  const { server, port } = await startStaticServer(studioRoot)
  const baseUrl = `http://127.0.0.1:${port}/${relShow}`
  const pool = await openCdpPool({ width: pageW, height: pageH, profile, webgl, workers })

  try {
    const stageUrl = `${baseUrl}/stage.html?profile=${encodeURIComponent(plat.profileName)}&w=${pageW}&h=${pageH}`
    await Promise.all(pool.pages.map((p) => p.goto(stageUrl)))
    const duration = await pool.pages[0].evaluate(`window.__duration`)
    const totalFrames = Math.max(1, Math.ceil(duration * useFps))

    const colorVf = plat.ffmpeg.bt709
      ? 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p'
      : 'format=yuv420p'
    const vf = (pageW === outW && pageH === outH)
      ? colorVf
      : `scale=${outW}:${outH}:flags=lanczos,${colorVf}`

    const ffArgs = [
      '-v', 'error', '-y',
      '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(useFps), '-i', '-',
      '-i', mixWav,
      '-map', '0:v:0', '-map', '1:a:0',
      '-vf', vf,
      '-c:v', 'libx264',
      '-preset', plat.ffmpeg.preset,
      '-crf', String(plat.ffmpeg.crf),
      ...(plat.ffmpeg.bt709 ? ['-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'] : []),
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
      finalMp4,
    ]
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'pipe'] })
    const ffErr = []
    ff.stderr.on('data', (d) => ffErr.push(d.toString('utf8')))

    const jpgQ = plat.ffmpeg.jpegQuality
    const numWorkers = pool.pages.length
    const ready = new Map()
    const aheadLimit = numWorkers * 4
    let nextDispatch = 0
    let nextWrite = 0
    let writeErr = null
    let wakeWriter = null

    const writerPromise = (async () => {
      while (nextWrite < totalFrames) {
        if (!ready.has(nextWrite)) {
          await new Promise((res) => { wakeWriter = res })
          continue
        }
        const buf = ready.get(nextWrite)
        ready.delete(nextWrite)
        if (!ff.stdin.write(buf)) {
          await once(ff.stdin, 'drain')
        }
        nextWrite++
        if (nextWrite % 120 === 0 || nextWrite === totalFrames) {
          console.log(`Rendered ${nextWrite}/${totalFrames} frames (${outW}x${outH} @ ${useFps}fps, profile=${plat.profileName}, workers=${numWorkers})`)
        }
      }
      ff.stdin.end()
    })().catch((err) => { writeErr = err })

    async function runWorker(page) {
      while (true) {
        if (writeErr) return
        if (nextDispatch - nextWrite >= aheadLimit) {
          await new Promise((r) => setTimeout(r, 8))
          continue
        }
        const f = nextDispatch++
        if (f >= totalFrames) return
        const t = Math.min(duration, f / useFps)
        const dataUrl = await page.evaluate(`(function(){ window.__renderAt(${t.toFixed(4)}); return window.__grabFrameJpeg(${jpgQ}); })()`)
        ready.set(f, Buffer.from(dataUrl.split(',')[1], 'base64'))
        if (wakeWriter) {
          const w = wakeWriter
          wakeWriter = null
          w()
        }
      }
    }

    await Promise.all(pool.pages.map((p) => runWorker(p)))
    await writerPromise
    if (writeErr) throw writeErr

    const [code] = await once(ff, 'close')
    if (code !== 0) throw new Error(`ffmpeg encode failed (${code}): ${ffErr.join('')}`)

    if (fs.existsSync(nomusicWav)) {
      runFfmpegSync([
        '-v', 'error', '-y',
        '-i', finalMp4, '-i', nomusicWav,
        '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
        nomusicMp4,
      ])
    }

    runFfmpegSync([
      '-v', 'error', '-y', '-i', finalMp4,
      '-vf', `fps=12/${Math.max(4, duration).toFixed(2)},scale=320:568,tile=4x3:padding=8:color=151218`,
      '-frames:v', '1', '-q:v', '3', contactSheet,
    ])

    const probe = spawnSync('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration,size:stream=codec_type,width,height,r_frame_rate',
      '-of', 'json', finalMp4,
    ], { encoding: 'utf8' })

    return {
      finalMp4,
      nomusicMp4,
      contactSheet,
      width: outW,
      height: outH,
      fps: useFps,
      workers: numWorkers,
      profileName: plat.profileName,
      totalFrames,
      probe: JSON.parse(probe.stdout || '{}'),
    }
  } finally {
    await pool.close()
    server.close()
  }
}
