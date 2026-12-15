#!/usr/bin/env node
// Cross-platform renderer for roblox-reels (auto-detects PC vs Termux).
// Usage:
//   node engines/roblox-reels/render.mjs [--profile auto|pc|termux] [--story stories/<slug>] [--beats-stills] [--stills 0,60,120] [--stills-dir <dir>]
//   node engines/roblox-reels/render.mjs [--story stories/<slug>] [--fps 20] [--frames 100] [--step 1] [--audio <mp3>] [--out <mp4>] [--clean]
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer'
import { detectPlatform } from '../../scripts/detect-platform.mjs'

const ENGINE_ROOT = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(ENGINE_ROOT, '../..')
const argv = process.argv.slice(2)
const opt = (k, d) => {
  const i = argv.indexOf(k)
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d
}

const profileInfo = detectPlatform(opt('--profile', 'auto'))
const D = profileInfo.defaults
const fps = Number(opt('--fps', String(D.fps)))
const glScale = Number(opt('--gl-scale', String(D.glScale)))
const aa = Number(opt('--aa', String(D.aa)))
const shadow = Number(opt('--shadow', String(D.shadow)))
const batchSize = Number(opt('--batch', String(D.batchSize)))
const ffmpegThreads = Number(opt('--ffmpeg-threads', String(D.ffmpegThreads)))
const step = Number(opt('--step', '1'))
const storyArg = opt('--story', null)
const storyDir = storyArg ? path.resolve(REPO_ROOT, storyArg) : null
const storySlug = storyDir ? path.basename(storyDir) : null
const beatsStills = argv.includes('--beats-stills')
const stillsArg = opt('--stills', null)
const stillsDir = path.resolve(opt('--stills-dir', storyDir ? path.join(storyDir, 'stills') : path.join(ENGINE_ROOT, 'out', 'stills')))
const outMp4 = path.resolve(opt('--out', storyDir ? path.join(storyDir, 'out', 'video.mp4') : path.join(ENGINE_ROOT, 'out', 'video.mp4')))
const defaultAudio = storyDir ? path.join(storyDir, 'voice', 'voice.mp3') : null
const audioArg = opt('--audio', null)
const audioPath = audioArg ? path.resolve(audioArg) : (defaultAudio && fs.existsSync(defaultAudio) ? defaultAudio : null)
const framesDir = storyDir ? path.join(storyDir, 'out', 'frames') : path.join(ENGINE_ROOT, 'out', 'frames')
const clean = argv.includes('--clean')

if (!fs.existsSync(path.join(ENGINE_ROOT, 'bundle.js'))) {
  throw new Error('Missing engines/roblox-reels/bundle.js — run `npm run build:reels` first.')
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
}

function resolveServedFile(pathname) {
  const rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname).replace(/^\/+/, '')
  let base = ENGINE_ROOT
  if (rel.startsWith('stories/') || rel.startsWith('assets/')) {
    base = REPO_ROOT
  }
  const file = path.resolve(base, rel)
  if (file !== base && !file.startsWith(base + path.sep)) return null
  return file
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  const file = resolveServedFile(url.pathname)
  if (!file) {
    res.writeHead(403)
    return res.end()
  }
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    })
    res.end(buf)
  })
})

await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const qsParams = new URLSearchParams({
  glScale: String(glScale),
  aa: String(aa),
  shadow: String(shadow),
  fps: String(fps),
})
if (storySlug) qsParams.set('story', storySlug)
const qs = qsParams.toString()

function launchOpts() {
  const opts = {
    headless: true,
    protocolTimeout: 300000,
    env: profileInfo.env,
    args: profileInfo.args,
  }
  if (profileInfo.executablePath) opts.executablePath = profileInfo.executablePath
  return opts
}

try {
  if (beatsStills || stillsArg) {
    let items = []
    if (beatsStills) {
      if (!storyDir) throw new Error('--beats-stills requires --story <story-dir>')
      const timingFile = path.join(storyDir, 'voice', 'timing.json')
      if (!fs.existsSync(timingFile)) throw new Error(`Missing ${timingFile}`)
      const timing = JSON.parse(fs.readFileSync(timingFile, 'utf8'))
      items = (timing.lines || []).map((ln, idx) => ({
        frame: Math.max(0, Math.round(((ln.start + ln.end) / 2) * fps)),
        name: `b${String(idx + 1).padStart(2, '0')}.jpg`,
      }))
    } else {
      items = stillsArg
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n))
        .map((f) => ({ frame: f, name: `f${String(f).padStart(5, '0')}.jpg` }))
    }

    fs.mkdirSync(stillsDir, { recursive: true })
    const browser = await puppeteer.launch(launchOpts())
    try {
      const page = await browser.newPage()
      page.on('pageerror', (e) => console.error('[pageerror]', e.message))
      await page.goto(`http://127.0.0.1:${port}/index.html?${qs}`, { waitUntil: 'load', timeout: 120000 })
      await page.waitForFunction(() => window.REELS_READY, { timeout: 120000 })
      for (const item of items) {
        const b64 = await page.evaluate((fr) => window.renderFrame(fr), item.frame)
        const buf = Buffer.from(b64, 'base64')
        if (buf.length < 8000) throw new Error(`BLACK_FRAME at frame=${item.frame}`)
        const out = path.join(stillsDir, item.name)
        fs.writeFileSync(`${out}.part`, buf)
        fs.renameSync(`${out}.part`, out)
        console.log(`[still] saved ${out}`)
      }
    } finally {
      await browser.close().catch(() => {})
    }
  } else {
    let defaultFrames = fps * 5
    if (storyDir && !opt('--frames', null)) {
      const timingFile = path.join(storyDir, 'voice', 'timing.json')
      if (fs.existsSync(timingFile)) {
        const timing = JSON.parse(fs.readFileSync(timingFile, 'utf8'))
        if (Number(timing.duration) > 0) {
          defaultFrames = Math.ceil(Number(timing.duration) * fps)
        }
      }
    }
    const totalOut = Number(opt('--frames', String(defaultFrames)))
    if (clean) fs.rmSync(framesDir, { recursive: true, force: true })
    fs.mkdirSync(framesDir, { recursive: true })
    fs.mkdirSync(path.dirname(outMp4), { recursive: true })

    // Invalidate stale cached frames automatically whenever bundle.js or render config changes
    const bundleHash = crypto
      .createHash('sha1')
      .update(fs.readFileSync(path.join(ENGINE_ROOT, 'bundle.js')))
      .digest('hex')
      .slice(0, 12)
    const sig = `${bundleHash}|${storySlug ?? 'hat'}|${fps}|${glScale}|${aa}|${shadow}|${step}`
    const sigFile = path.join(framesDir, '.render_sig')
    const prevSig = fs.existsSync(sigFile) ? fs.readFileSync(sigFile, 'utf8').trim() : ''
    if (prevSig !== sig) {
      for (const f of fs.readdirSync(framesDir)) {
        if (/^f\d+\.jpg(\.part)?$/.test(f)) fs.rmSync(path.join(framesDir, f), { force: true })
      }
      fs.writeFileSync(sigFile, sig)
    }

    console.log(`REELS RENDER (${profileInfo.profile}/${profileInfo.osType}): ${totalOut}f @ ${fps}fps | glScale=${glScale} aa=${aa} shadow=${shadow}`)
    const tAll = Date.now()

    for (let start = 0; start < totalOut; start += batchSize) {
      const end = Math.min(totalOut, start + batchSize)
      const missing = []
      for (let i = start; i < end; i++) {
        const jpg = path.join(framesDir, `f${String(i).padStart(5, '0')}.jpg`)
        if (!fs.existsSync(jpg) || fs.statSync(jpg).size < 8000) missing.push(i)
      }
      if (!missing.length) continue

      const browser = await puppeteer.launch(launchOpts())
      try {
        const page = await browser.newPage()
        page.on('pageerror', (e) => console.error('[pageerror]', e.message))
        await page.goto(`http://127.0.0.1:${port}/index.html?${qs}`, { waitUntil: 'load', timeout: 120000 })
        await page.waitForFunction(() => window.REELS_READY, { timeout: 120000 })
        const t0 = Date.now()
        for (const i of missing) {
          const f = i * step
          const b64 = await page.evaluate((fr) => window.renderFrame(fr), f)
          const buf = Buffer.from(b64, 'base64')
          if (buf.length < 8000) throw new Error(`BLACK_OR_CORRUPT_FRAME at i=${i} (${buf.length} bytes)`)
          const out = path.join(framesDir, `f${String(i).padStart(5, '0')}.jpg`)
          fs.writeFileSync(`${out}.part`, buf)
          fs.renameSync(`${out}.part`, out)
        }
        console.log(`[roblox-reels] batch ${start}..${end - 1} (+${missing.length}f) in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
      } finally {
        await browser.close().catch(() => {})
      }
    }

    const ffArgs = [
      '-v', 'error', '-y', '-threads', String(ffmpegThreads),
      '-framerate', String(fps),
      '-i', path.join(framesDir, 'f%05d.jpg'),
    ]
    if (audioPath && fs.existsSync(audioPath)) {
      ffArgs.push('-i', audioPath, '-shortest')
    } else {
      ffArgs.push('-an')
    }
    ffArgs.push(
      '-frames:v', String(totalOut),
      '-c:v', 'libx264', '-threads', String(ffmpegThreads),
      '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'veryfast',
      ...(audioPath && fs.existsSync(audioPath) ? ['-c:a', 'aac', '-b:a', '192k'] : []),
      '-movflags', '+faststart',
      outMp4
    )
    const enc = spawnSync('ffmpeg', ffArgs, { encoding: 'utf8' })
    if (enc.status !== 0) throw new Error(`ffmpeg failed: ${enc.stderr}`)
    console.log(`DONE: ${outMp4} in ${((Date.now() - tAll) / 1000).toFixed(1)}s`)
  }
} finally {
  server.close()
}
