#!/usr/bin/env node
// Per-Frame Resumable RAM-Safe Renderer supervised by Systematic Debugging
// Usage:
//   node scripts/safe_render.mjs [--fps 20] [--chunk-frames 15] [--workers 2] [--threads 3] [--gl-scale 0.75] [--aa 0] [--shadow 1] [--until <sec>] [--out <file>] [--min-free-mb 500] [--clean]
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { detectPlatform } from '../../../scripts/detect-platform.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SELF = fileURLToPath(import.meta.url)

export function planChunks(totalFrames, chunkFrames) {
  const cf = Math.max(1, Math.floor(chunkFrames))
  const chunks = []
  let idx = 0
  for (let start = 0; start < totalFrames; start += cf) {
    chunks.push({ index: idx++, start, end: Math.min(totalFrames, start + cf) })
  }
  return chunks
}

export function halveChunkFrames(chunkFrames, minFrames = 15) {
  return Math.max(minFrames, Math.floor(chunkFrames / 2))
}

export function readMemAvailableMB() {
  try {
    const m = fs.readFileSync('/proc/meminfo', 'utf8').match(/^MemAvailable:\s+(\d+)/m)
    return m ? Math.round(Number(m[1]) / 1024) : 1024
  } catch {
    return 1024
  }
}

function getOpt(argv, key, fallback) {
  const i = argv.indexOf(key)
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback
}

function framePaths(framesDir, n) {
  const stem = `f${String(n).padStart(5, '0')}`
  return {
    jpg: path.join(framesDir, `${stem}.jpg`),
    ev: path.join(framesDir, `${stem}.ev.json`),
  }
}

function isFrameDone(framesDir, n) {
  const { jpg } = framePaths(framesDir, n)
  return fs.existsSync(jpg) && fs.statSync(jpg).size > 8000
}

function startStaticServer() {
  const TYPES = {
    '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
    '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css',
    '.ttf': 'font/ttf', '.glb': 'model/gltf-binary',
  }
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    const file = path.join(ROOT, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname))
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end() }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end() }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
      res.end(buf)
    })
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}

function spawnAsync(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, opts)
    child.on('close', (code, signal) => resolve({ status: code, signal }))
    child.on('error', (err) => resolve({ status: 1, signal: null, error: err }))
  })
}

async function runWorker(argv) {
  const startFrame = Number(getOpt(argv, '--start', 0))
  const endFrame = Number(getOpt(argv, '--end', 1))
  const fps = Number(getOpt(argv, '--fps', 12))
  const glScale = getOpt(argv, '--gl-scale', '0.5')
  const aa = getOpt(argv, '--aa', '0')
  const shadow = getOpt(argv, '--shadow', '0')
  const lpThreads = getOpt(argv, '--threads', process.env.LP_NUM_THREADS ?? '3')
  const profileOverride = getOpt(argv, '--profile', 'auto')
  const framesDir = path.resolve(getOpt(argv, '--frames-dir', path.join(ROOT, 'out', 'frames')))
  const allowClips = argv.includes('--allow-clips')

  fs.mkdirSync(framesDir, { recursive: true })
  const missing = []
  for (let n = startFrame; n < endFrame; n++) {
    if (!isFrameDone(framesDir, n)) missing.push(n)
  }
  if (!missing.length) {
    console.log(`[worker] frames ${startFrame}..${endFrame - 1} already on disk`)
    return
  }

  const puppeteer = (await import('puppeteer')).default
  const server = await startStaticServer()
  const plat = detectPlatform(profileOverride)
  const launchEnv = plat.profile === 'termux' ? { ...plat.env, LP_NUM_THREADS: String(lpThreads) } : plat.env
  const args = plat.args

  let browser
  const clips = []
  const tStart = Date.now()
  let rendered = 0
  try {
    const launchOpts = { headless: true, protocolTimeout: 600000, env: launchEnv, args }
    if (plat.executablePath) launchOpts.executablePath = plat.executablePath
    browser = await puppeteer.launch(launchOpts)
    const page = await browser.newPage()
    page.on('pageerror', (e) => console.error('[worker:pageerror]', e.message))
    const qs = `glScale=${encodeURIComponent(glScale)}&aa=${encodeURIComponent(aa)}&shadow=${encodeURIComponent(shadow)}`
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html?${qs}`, { waitUntil: 'load', timeout: 120000 })
    await page.waitForFunction(() => window.READY || window.FAILED, { timeout: 120000 })
    const failed = await page.evaluate(() => window.FAILED)
    if (failed) throw new Error(failed)

    for (const n of missing) {
      const tSec = n / fps
      const b64 = await page.evaluate((v) => window.frame(v), tSec)
      const buf = Buffer.from(b64, 'base64')
      if (buf.length < 8000) throw new Error(`BLACK_OR_CORRUPT_FRAME at frame ${n} (${buf.length} bytes)`)
      const [issues, ev] = await page.evaluate(() => [window.FK_ISSUES ?? [], window.FK_EVENTS ?? []])
      if (issues.length) clips.push({ frame: n, t: Number(tSec.toFixed(2)), issues })

      if (clips.length && !allowClips) {
        console.error(`CLIP_DETECTED at frame ${n}:`, JSON.stringify(clips[0]))
        process.exitCode = 2
        return
      }

      const { jpg, ev: evPath } = framePaths(framesDir, n)
      const jpgPart = `${jpg}.part`
      const evPart = `${evPath}.part`
      fs.writeFileSync(evPart, JSON.stringify(ev))
      fs.renameSync(evPart, evPath)
      fs.writeFileSync(jpgPart, buf)
      fs.renameSync(jpgPart, jpg)
      rendered++
    }
  } finally {
    if (browser) await browser.close().catch(() => {})
    server.close()
  }

  const elapsedMs = Date.now() - tStart
  const perFrame = Math.round(elapsedMs / Math.max(1, rendered))
  console.log(`[worker] frames ${startFrame}..${endFrame - 1} (+${rendered} saved) in ${(elapsedMs / 1000).toFixed(1)}s (${perFrame}ms/f) | avail=${readMemAvailableMB()}MB | clips=${clips.length}`)
}

async function runSupervisor(argv) {
  const plat = detectPlatform(getOpt(argv, '--profile', 'auto'))
  const story = JSON.parse(fs.readFileSync(path.join(ROOT, 'story.json'), 'utf8'))
  const timing = fs.existsSync(path.join(ROOT, 'voice/timing.json'))
    ? JSON.parse(fs.readFileSync(path.join(ROOT, 'voice/timing.json'), 'utf8'))
    : null
  const DUR = timing?.duration ?? story.beats.reduce((a, b) => a + (b.seconds ?? 2.5), 0)
  const fps = Number(getOpt(argv, '--fps', story.fps ?? plat.defaults.fps))
  const until = getOpt(argv, '--until', null) ? Math.min(DUR, Number(getOpt(argv, '--until', DUR))) : DUR
  const glScale = getOpt(argv, '--gl-scale', String(plat.defaults.glScale))
  const aa = getOpt(argv, '--aa', String(plat.defaults.aa))
  const shadow = getOpt(argv, '--shadow', plat.profile === 'pc' ? '1' : '0')
  const workers = Math.max(1, Math.min(8, Number(getOpt(argv, '--workers', String(plat.defaults.workers)))))
  const lpThreads = Math.max(1, Math.min(8, Number(getOpt(argv, '--threads', 3))))
  const ffThreads = String(plat.defaults.ffmpegThreads)
  const minFreeMB = Number(getOpt(argv, '--min-free-mb', 500))
  const chunkFramesArg = getOpt(argv, '--chunk-frames', null)
  const chunkSec = Number(getOpt(argv, '--chunk-sec', 1.25))
  const outFile = path.resolve(ROOT, getOpt(argv, '--out', 'out/video.mp4'))
  const allowClips = argv.includes('--allow-clips')
  const cleanFrames = argv.includes('--clean')

  const framesDir = path.join(ROOT, 'out', 'frames')
  const chunksDir = path.join(ROOT, 'out', 'chunks')
  if (fs.existsSync(chunksDir)) fs.rmSync(chunksDir, { recursive: true, force: true })
  if (cleanFrames) fs.rmSync(framesDir, { recursive: true, force: true })
  fs.mkdirSync(framesDir, { recursive: true })
  fs.mkdirSync(path.dirname(outFile), { recursive: true })

  const totalFrames = Math.max(1, Math.round(until * fps))
  let batchSize = chunkFramesArg ? Math.max(1, Math.round(Number(chunkFramesArg))) : Math.max(5, Math.round(chunkSec * fps))
  const renderLog = []

  const countDone = () => {
    let c = 0
    for (let n = 0; n < totalFrames; n++) if (isFrameDone(framesDir, n)) c++
    return c
  }

  console.log(`SAFE RENDER: ${until.toFixed(2)}s @ ${fps} fps (${totalFrames} frames, ${countDone()} cached) | workers=${workers} threads=${lpThreads} | glScale=${glScale} aa=${aa} shadow=${shadow} | batch=${batchSize}f | avail=${readMemAvailableMB()}MB`)

  // Build queue of contiguous missing batches; run up to `workers` concurrently when RAM permits
  while (true) {
    const missingBatches = []
    let n = 0
    while (n < totalFrames) {
      if (isFrameDone(framesDir, n)) { n++; continue }
      const start = n
      const end = Math.min(totalFrames, start + batchSize)
      missingBatches.push({ start, end })
      n = end
    }
    if (!missingBatches.length) break

    let avail = readMemAvailableMB()
    if (avail < minFreeMB) {
      console.log(`[watchdog] MemAvailable ${avail}MB < ${minFreeMB}MB; waiting 4s for OS reclaim...`)
      await new Promise((r) => setTimeout(r, 4000))
      avail = readMemAvailableMB()
    }

    // Cap active workers safely if MemAvailable is below 1400 MB
    const activeSlots = avail >= 1400 ? workers : 1
    const round = missingBatches.slice(0, activeSlots)
    let hadClip = false
    let hadFailure = false
    const beforeDone = countDone()

    await Promise.all(round.map(async (b) => {
      const tag = `f${String(b.start).padStart(5, '0')}_${String(b.end).padStart(5, '0')}`
      const workerArgs = [
        SELF, '--worker',
        '--profile', plat.profile,
        '--start', String(b.start), '--end', String(b.end),
        '--fps', String(fps), '--gl-scale', String(glScale), '--aa', String(aa), '--shadow', String(shadow),
        '--threads', String(lpThreads), '--frames-dir', framesDir,
      ]
      if (allowClips) workerArgs.push('--allow-clips')

      const t0 = Date.now()
      const r = await spawnAsync(process.execPath, workerArgs, { cwd: ROOT, stdio: 'inherit' })
      const dt = Math.round((Date.now() - t0) / 1000)
      const nowDone = countDone()
      renderLog.push({ batch: tag, exitCode: r.status, signal: r.signal, elapsedSec: dt, framesDone: nowDone, totalFrames, memAfterMB: readMemAvailableMB() })
      fs.writeFileSync(path.join(ROOT, 'out', 'render-log.json'), JSON.stringify(renderLog, null, 2))

      if (r.status === 2) hadClip = true
      else if (r.status !== 0) hadFailure = true
    }))

    if (hadClip) {
      console.error('REFUSED: CLIP error detected. Fix scene and re-run.')
      process.exit(2)
    }

    const afterDone = countDone()
    const pct = Math.round((afterDone / totalFrames) * 100)
    console.log(`Progress: ${pct}% (${afterDone}/${totalFrames} frames) | avail=${readMemAvailableMB()}MB`)

    if (hadFailure) {
      const nextSize = halveChunkFrames(batchSize, 5)
      if (nextSize < batchSize) {
        console.log(`[watchdog] worker failed; halving batch size ${batchSize} -> ${nextSize} frames...`)
        batchSize = nextSize
      } else if (afterDone <= beforeDone) {
        throw new Error('Workers failed repeatedly with zero frame progress')
      }
      await new Promise((r) => setTimeout(r, 3000))
    }
  }

  // 1. Collect all per-frame SFX events in order
  const allEvents = []
  for (let n = 0; n < totalFrames; n++) {
    const { ev: evPath } = framePaths(framesDir, n)
    if (fs.existsSync(evPath)) {
      try { allEvents.push(...JSON.parse(fs.readFileSync(evPath, 'utf8'))) } catch {}
    }
  }

  // 2. Encode all rendered frames into H.264 video in one single-threaded pass
  const pictureFile = outFile.replace(/\.mp4$/, '') + '.picture.mp4'
  const encRes = spawnSync('ffmpeg', [
    '-v', 'error', '-y', '-threads', ffThreads, '-framerate', String(fps),
    '-i', path.join(framesDir, 'f%05d.jpg'),
    '-frames:v', String(totalFrames),
    '-c:v', 'libx264', '-threads', ffThreads, '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'veryfast', '-movflags', '+faststart', pictureFile,
  ], { encoding: 'utf8' })
  if (encRes.status !== 0) throw new Error(`ffmpeg encode failed: ${encRes.stderr}`)

  // 3. Build soundtrack + SFX mix (-14 LUFS)
  const voice = fs.existsSync(path.join(ROOT, 'voice/voice.mp3')) ? path.join(ROOT, 'voice/voice.mp3') : null
  const music = story.music && fs.existsSync(path.resolve(ROOT, story.music)) ? path.resolve(ROOT, story.music) : null
  let base = null
  try {
    base = await (await import('../audio/soundtrack.mjs')).soundtrack(ROOT, story)
  } catch (e) {
    console.error('soundtrack fallback:', e.message)
  }
  if (!base && (voice || music)) {
    const mv = story.musicVolume ?? 0.12
    const b = path.join(ROOT, 'out', 'base.wav')
    const a = []
    if (voice) a.push('-i', voice)
    if (music) a.push('-stream_loop', '-1', '-i', music)
    const f = voice && music ? `[1:a]volume=${mv}[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]` : '[0:a]anull[a]'
    if (spawnSync('ffmpeg', ['-v', 'error', '-y', ...a, '-filter_complex', f, '-map', '[a]', '-t', until.toFixed(3), b]).status === 0) base = b
  }

  let audio = base
  if (base && story.sfx !== false && allEvents.length) {
    try {
      const { planSfx, savePlan } = await import('../audio/sfx-plan.mjs')
      const { mixSfx } = await import('../audio/sfx-mix.mjs')
      const plan = planSfx(allEvents.filter((e) => e.at <= until))
      savePlan(ROOT, plan)
      audio = mixSfx(base, voice, plan, path.join(ROOT, 'out', 'final.wav'))
      console.log(`SFX mixed: ${plan.length} sounds -> out/sfx-plan.json`)
    } catch (e) {
      console.error('SFX mix skipped:', e.message)
    }
  }

  // 4. Final mux
  const partOut = outFile.replace(/\.mp4$/, '') + '.part.mp4'
  const muxArgs = audio
    ? ['-v', 'error', '-y', '-i', pictureFile, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', until.toFixed(3), '-movflags', '+faststart', partOut]
    : ['-v', 'error', '-y', '-i', pictureFile, '-c', 'copy', '-movflags', '+faststart', partOut]
  const mRes = spawnSync('ffmpeg', muxArgs, { encoding: 'utf8' })
  fs.rmSync(pictureFile, { force: true })
  if (mRes.status !== 0) throw new Error(`mux failed: ${mRes.stderr}`)
  fs.renameSync(partOut, outFile)
  console.log(`DONE: ${outFile} (${until.toFixed(2)}s @ ${fps} fps, ${totalFrames} frames)`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const argv = process.argv.slice(2)
  if (argv.includes('--worker')) await runWorker(argv)
  else await runSupervisor(argv)
}
