#!/usr/bin/env node
// Systematic-Debugging Phase 1 Telemetry Probe + Visual QA Still Check
// Renders 5 spread beats in a single lean Termux Chromium session, measuring MemAvailable, RSS, ms/frame,
// verifying non-black pixels & zero CLIP issues, and writing out/probe-report.json + stills/probe_*.jpg
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.css': 'text/css' }

function readMemAvailableMB() {
  const m = fs.readFileSync('/proc/meminfo', 'utf8').match(/^MemAvailable:\s+(\d+)/m)
  return m ? Math.round(Number(m[1]) / 1024) : 0
}

function readProcessTreeRssMB(pids) {
  let kb = 0
  for (const pid of pids) {
    try {
      const s = fs.readFileSync(`/proc/${pid}/status`, 'utf8')
      const m = s.match(/^VmRSS:\s+(\d+)/m)
      if (m) kb += Number(m[1])
    } catch {}
  }
  return Math.round(kb / 1024)
}

function allTermuxChromeAndNodePids() {
  const out = spawnSync('ps', ['-eo', 'pid,comm'], { encoding: 'utf8' }).stdout || ''
  const pids = []
  for (const line of out.split('\n')) {
    const m = line.trim().match(/^(\d+)\s+(\S+)/)
    if (m && /chrome|chromium|node/i.test(m[2])) pids.push(Number(m[1]))
  }
  return pids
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

await new Promise((r) => server.listen(0, '127.0.0.1', r))
const memStart = readMemAvailableMB()
let memMin = memStart
let peakRss = 0
const execPath = ['/data/data/com.termux/files/usr/bin/chromium-browser', '/data/data/com.termux/files/usr/bin/chromium'].find((p) => fs.existsSync(p))
const browser = await puppeteer.launch({
  executablePath: execPath,
  headless: true,
  protocolTimeout: 300000,
  env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe', LP_NUM_THREADS: '2', NO_AT_BRIDGE: '1', DBUS_SESSION_BUS_ADDRESS: '/dev/null' },
  args: ['--no-sandbox', '--no-zygote', '--disable-dev-shm-usage', '--renderer-process-limit=1', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--no-first-run', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gles-egl', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
})

const page = await browser.newPage()
page.on('pageerror', (e) => console.error('[pageerror]', e.message))
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'load', timeout: 120000 })
await page.waitForFunction(() => window.READY || window.FAILED, { timeout: 120000 })
const failed = await page.evaluate(() => window.FAILED)
if (failed) { await browser.close(); server.close(); throw new Error(failed) }

await page.evaluate(() => { window.FK_STILLS = true })
const [DUR, FPS, BEATS] = await page.evaluate(() => [window.DUR, window.FPS, window.BEATS])

// Sample 6 key beats across the entire 19-beat story (1, 3, 5, 7, 15, 19)
const pickBeats = [0, 2, 4, 6, 14, 18].filter((i) => i < BEATS.length)
fs.mkdirSync(path.join(ROOT, 'stills'), { recursive: true })
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true })

const samples = []
let clipCount = 0
let allNonBlack = true

for (const bi of pickBeats) {
  const b = BEATS[bi]
  const tSec = b.start + b.dur * 0.65
  const t0 = Date.now()
  const b64 = await page.evaluate((v) => window.frame(v), tSec)
  const ms = Date.now() - t0
  const buf = Buffer.from(b64, 'base64')
  const outName = `probe_beat${String(bi + 1).padStart(2, '0')}.jpg`
  fs.writeFileSync(path.join(ROOT, 'stills', outName), buf)

  const [issues, nonBlack] = await page.evaluate(() => {
    const out = document.getElementById('out')
    const d = out.getContext('2d').getImageData(0, 0, out.width, out.height).data
    let sum = 0
    for (let i = 0; i < d.length; i += 4000) sum += d[i] + d[i + 1] + d[i + 2]
    return [window.FK_ISSUES ?? [], sum > 500]
  })
  if (!nonBlack || buf.length < 15000) allNonBlack = false
  clipCount += issues.length

  const avail = readMemAvailableMB()
  const rss = readProcessTreeRssMB(allTermuxChromeAndNodePids())
  memMin = Math.min(memMin, avail)
  peakRss = Math.max(peakRss, rss)

  samples.push({ beat: bi + 1, tSec: Number(tSec.toFixed(2)), ms, bytes: buf.length, availMB: avail, rssMB: rss, nonBlack, issues })
  console.log(`Beat ${String(bi + 1).padStart(2)} @ ${tSec.toFixed(2)}s | ${ms}ms | ${Math.round(buf.length / 1024)}KB | avail=${avail}MB | rss=${rss}MB | issues=${issues.length}`)
  if (issues.length) console.log('  ISSUES:', issues.join('; '))
}

// Build contact sheet of probe stills
spawnSync('ffmpeg', [
  '-v', 'error', '-y', '-pattern_type', 'glob', '-framerate', '1',
  '-i', path.join(ROOT, 'stills', 'probe_beat*.jpg'),
  '-vf', 'scale=360:-1,tile=3x2:padding=6:color=black',
  '-frames:v', '1', path.join(ROOT, 'stills', 'probe_sheet.jpg')
])

const avgMsPerFrame = Math.round(samples.reduce((a, s) => a + s.ms, 0) / samples.length)
// Target ~30-60s per chunk (so Android never kills a single chunk and RAM resets cleanly)
const targetFramesPerChunk = Math.max(15, Math.min(90, Math.round(45000 / Math.max(200, avgMsPerFrame))))
const recommendedChunkSec = Math.max(1, Math.round((targetFramesPerChunk / FPS) * 10) / 10)

const report = {
  durationSec: DUR,
  fps: FPS,
  beats: BEATS.length,
  memAvailableStartMB: memStart,
  memAvailableMinMB: memMin,
  peakRssMB: peakRss,
  avgMsPerFrame,
  framesTested: samples.length,
  allNonBlack,
  clipCount,
  recommendedChunkSec,
  samples,
}
fs.writeFileSync(path.join(ROOT, 'out', 'probe-report.json'), JSON.stringify(report, null, 2))
console.log('\nPROBE REPORT:', JSON.stringify({ ...report, samples: undefined }, null, 2))

await browser.close()
server.close()
