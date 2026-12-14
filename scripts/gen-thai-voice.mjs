#!/usr/bin/env node
// Synthesize per-beat Thai voiceover with edge-tts -> voice/voice.mp3 + voice/timing.json (+ optional voice/mouth.json)
// Defaults to th-TH-NiwatNeural, --rate +10%, --tempo 1.0 (clear and articulate Thai speech)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const opt = (k, d) => {
  const i = args.indexOf(k)
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d
}

const storyArg = opt('--story', null)
if (!storyArg) {
  console.error('Usage: node scripts/gen-thai-voice.mjs --story <path/to/story.json> [--out-dir <voice-dir>] [--voice th-TH-NiwatNeural] [--rate +10%] [--tempo 1.0] [--mouth]')
  process.exit(1)
}

const storyPath = path.resolve(storyArg)
const storyDir = path.dirname(storyPath)
const VOICE = opt('--voice', 'th-TH-NiwatNeural')
const RATE = opt('--rate', '+10%')
const TEMPO = Number(opt('--tempo', '1.0'))
const vdir = path.resolve(opt('--out-dir', path.join(storyDir, 'voice')))
const withMouth = args.includes('--mouth')

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { encoding: 'utf8' })
  if (r.status !== 0) {
    throw new Error(`${cmd} failed (${r.status}): ${(r.stderr || r.stdout || '').slice(0, 500)}`)
  }
  return r.stdout
}

function durationSec(file) {
  const out = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]).trim()
  return Number(out)
}

function spreadTokens(tokens, dur) {
  const weights = tokens.map((t) => Math.max(2, [...t].length))
  const sum = weights.reduce((a, b) => a + b, 0)
  let cur = 0
  return tokens.map((word, idx) => {
    const wDur = (dur * weights[idx]) / sum
    const item = { word, start: cur, end: cur + wDur }
    cur += wDur
    return item
  })
}

const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'))
if (!Array.isArray(story.beats) || !story.beats.length) {
  throw new Error(`No beats array found in ${storyPath}`)
}

const cache = path.join(vdir, 'cache')
fs.mkdirSync(cache, { recursive: true })

const r3 = (v) => Math.round(v * 1000) / 1000
const parts = []
const lines = []
let t = 0

for (let i = 0; i < story.beats.length; i++) {
  const b = story.beats[i]
  const text = String(b.line || b.text || '').trim()
  if (!text) continue

  const hash = crypto.createHash('sha1').update(`${VOICE}|${RATE}|${text}`).digest('hex').slice(0, 10)
  const rawMp3 = path.join(cache, `beat_${String(i + 1).padStart(2, '0')}_${hash}.mp3`)
  const wav = path.join(cache, `beat_${String(i + 1).padStart(2, '0')}_${hash}_t${Math.round(TEMPO * 100)}.wav`)

  if (!fs.existsSync(rawMp3) || fs.statSync(rawMp3).size < 1000) {
    process.stdout.write(`TTS [${i + 1}/${story.beats.length}] ${text.slice(0, 36)}...\n`)
    run('edge-tts', ['--voice', VOICE, `--rate=${RATE}`, '--text', text, '--write-media', rawMp3])
  }
  if (!fs.existsSync(wav) || fs.statSync(wav).size < 1000) {
    const tempoFilter = TEMPO !== 1 ? `,atempo=${TEMPO}` : ''
    run('ffmpeg', [
      '-v', 'error', '-y', '-i', rawMp3,
      '-af', `silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB,areverse${tempoFilter}`,
      '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', wav,
    ])
  }

  const dur = durationSec(wav)
  const tokens = Array.isArray(b.tokens) && b.tokens.length ? b.tokens : text.split(/\s+/).filter(Boolean)
  const words = spreadTokens(tokens, dur).map((w) => ({
    word: w.word,
    start: r3(t + w.start),
    end: r3(t + w.end),
  }))
  lines.push({ index: i, text, start: r3(t), end: r3(t + dur), words })
  parts.push(wav)
  t += dur

  const pause = Number(b.pause ?? 0.12)
  if (i < story.beats.length - 1 && pause > 0) {
    const pwav = path.join(cache, `sil_${Math.round(pause * 1000)}ms.wav`)
    if (!fs.existsSync(pwav)) {
      run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', String(pause), '-c:a', 'pcm_s16le', pwav])
    }
    parts.push(pwav)
    t += pause
  }
}

const tail = path.join(cache, 'sil_500ms.wav')
if (!fs.existsSync(tail)) {
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '0.5', '-c:a', 'pcm_s16le', tail])
}
parts.push(tail)
t += 0.5

const listFile = path.join(vdir, 'concat.txt')
const concatLines = parts.map((f) => {
  const posixPath = f.replace(/\\/g, '/').replace(/'/g, "'\\''")
  return `file '${posixPath}'\n`
})
fs.writeFileSync(listFile, concatLines.join(''))
run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c:a', 'libmp3lame', '-q:a', '2', path.join(vdir, 'voice.mp3')])
fs.rmSync(listFile, { force: true })

const timing = { provider: 'edge-tts', voice: VOICE, rate: RATE, tempo: TEMPO, duration: r3(t), lines }
fs.writeFileSync(path.join(vdir, 'timing.json'), JSON.stringify(timing, null, 2))

if (withMouth) {
  const mouthScript = path.join(REPO_ROOT, 'engines', 'roblox-shorts', 'mouth.mjs')
  if (fs.existsSync(mouthScript)) {
    run(process.execPath, [mouthScript])
  }
}

console.log(`AUDIO READY: ${path.relative(process.cwd(), path.join(vdir, 'voice.mp3'))} (${r3(t)}s, ${lines.length} lines)`)
