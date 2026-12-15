#!/usr/bin/env node
// Pure-Node + FFmpeg Chroma-Key (Exterior + Enclosed Pockets) & Color Despill Matte Tool
// Usage: node pipeline/matte-layer.mjs --in src.png --out out.png --key green|magenta [--dom 26]
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const opt = (k, d) => {
  const i = args.indexOf(k)
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d
}

const inPath = opt('--in', null)
const outPath = opt('--out', null)
const keyMode = opt('--key', 'green')
const minDom = Number(opt('--dom', '26'))

if (!inPath || !outPath) {
  console.error('Usage: node pipeline/matte-layer.mjs --in <src> --out <out.png> --key <green|magenta> [--dom 26]')
  process.exit(1)
}

const probe = spawnSync('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0',
  '-show_entries', 'stream=width,height', '-of', 'json', inPath,
], { encoding: 'utf8' })
if (probe.status !== 0) throw new Error(`ffprobe failed: ${probe.stderr}`)
const stream = JSON.parse(probe.stdout).streams[0]
const W = stream.width
const H = stream.height

const dec = spawnSync('ffmpeg', [
  '-v', 'error', '-i', inPath, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-',
], { maxBuffer: 64 * 1024 * 1024 })
if (dec.status !== 0) throw new Error(`ffmpeg decode failed: ${dec.stderr?.toString()}`)
const buf = Buffer.from(dec.stdout)

function chromaDom(r, g, b) {
  if (keyMode === 'green') return g - Math.max(r, b)
  return Math.min(r, b) - g
}

function isKeyPixel(idx, domThresh = minDom) {
  const r = buf[idx], g = buf[idx + 1], b = buf[idx + 2]
  if (keyMode === 'green') {
    return g > 75 && (g - Math.max(r, b)) > domThresh
  }
  return r > 115 && b > 115 && (Math.min(r, b) - g) > domThresh
}

// 1. Border BFS flood-fill + interior pure-chroma pocket seeds (handles arm/finger holes!)
const cleared = new Uint8Array(W * H)
const queue = new Int32Array(W * H)
let qHead = 0, qTail = 0

const pushIfBg = (p, thresh) => {
  if (cleared[p]) return
  if (!isKeyPixel(p * 4, thresh)) return
  cleared[p] = 1
  queue[qTail++] = p
}

for (let x = 0; x < W; x++) {
  pushIfBg(x, minDom)
  pushIfBg((H - 1) * W + x, minDom)
}
for (let y = 0; y < H; y++) {
  pushIfBg(y * W, minDom)
  pushIfBg(y * W + (W - 1), minDom)
}
// Also seed any unmistakable bright interior chroma pockets (e.g. enclosed under-arm loop)
for (let p = 0; p < W * H; p++) {
  if (!cleared[p] && isKeyPixel(p * 4, Math.max(48, minDom + 20))) {
    cleared[p] = 1
    queue[qTail++] = p
  }
}

while (qHead < qTail) {
  const p = queue[qHead++]
  const x = p % W
  const y = (p - x) / W
  if (x > 0) pushIfBg(p - 1, minDom)
  if (x < W - 1) pushIfBg(p + 1, minDom)
  if (y > 0) pushIfBg(p - W, minDom)
  if (y < H - 1) pushIfBg(p + W, minDom)
}

for (let p = 0; p < W * H; p++) {
  if (cleared[p]) buf[p * 4 + 3] = 0
}

// 2. Soft anti-aliased edge feather + strong color despill on 2px boundary ring
const isEdge = new Uint8Array(W * H)
for (let y = 1; y < H - 1; y++) {
  for (let x = 1; x < W - 1; x++) {
    const p = y * W + x
    if (cleared[p]) continue
    if (cleared[p - 1] || cleared[p + 1] || cleared[p - W] || cleared[p + W]) {
      isEdge[p] = 1
    } else if (
      (x > 1 && cleared[p - 2]) || (x < W - 2 && cleared[p + 2]) ||
      (y > 1 && cleared[p - 2 * W]) || (y < H - 2 && cleared[p + 2 * W])
    ) {
      isEdge[p] = 2
    }
  }
}

for (let p = 0; p < W * H; p++) {
  if (!isEdge[p]) continue
  const i = p * 4
  const r = buf[i], g = buf[i + 1], b = buf[i + 2]
  const dom = chromaDom(r, g, b)
  if (isEdge[p] === 1 && dom > 4) {
    buf[i + 3] = Math.max(0, Math.min(255, Math.round(255 * (1 - dom / 36))))
  }
  if (keyMode === 'green') {
    if (g > Math.max(r, b)) buf[i + 1] = Math.round(Math.max(r, b) * 0.94)
  } else {
    if (r > g && b > g) {
      const cap = Math.round(g * 1.04 + 8)
      buf[i] = Math.min(r, cap)
      buf[i + 2] = Math.min(b, cap)
    }
  }
}

let minX = W, minY = H, maxX = -1, maxY = -1
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (buf[(y * W + x) * 4 + 3] > 24) {
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
}

fs.mkdirSync(path.dirname(outPath), { recursive: true })
const enc = spawnSync('ffmpeg', [
  '-v', 'error', '-y',
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-',
  '-c:v', 'png', outPath,
], { input: buf })
if (enc.status !== 0) throw new Error(`ffmpeg png encode failed: ${enc.stderr?.toString()}`)

const bbox = { width: W, height: H, keyMode, bbox: { minX, minY, maxX, maxY } }
fs.writeFileSync(outPath.replace(/\.png$/i, '.bbox.json'), JSON.stringify(bbox, null, 2))
console.log(`Keyed (${keyMode}) -> ${outPath} bbox=[${minX},${minY}..${maxX},${maxY}]`)
