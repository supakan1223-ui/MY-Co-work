#!/usr/bin/env node
// Pure Node.js 48kHz Stereo Cartoon Foley & Dual-Mood Adaptive Score Synthesizer
// Mixes voice.wav + synthesized cartoon foley + adaptive Cuphead/Hollow Knight music bed
// Outputs: audio/mix.wav & audio/mix-nomusic.wav (2-pass EBU R128 -13 LUFS)
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const SR = 48000

function decodeF32(filePath, channels = 1) {
  const res = spawnSync('ffmpeg', ['-v', 'error', '-i', filePath, '-ac', String(channels), '-ar', String(SR), '-f', 'f32le', '-'], {
    maxBuffer: 256 * 1024 * 1024,
  })
  if (res.status !== 0) throw new Error(`ffmpeg decode failed: ${res.stderr?.toString()}`)
  const buf = res.stdout
  return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4))
}

function writeWavStereo(outPath, left, right) {
  const n = left.length
  const pcm = Buffer.allocUnsafe(44 + n * 4)
  pcm.write('RIFF', 0)
  pcm.writeUInt32LE(36 + n * 4, 4)
  pcm.write('WAVE', 8)
  pcm.write('fmt ', 12)
  pcm.writeUInt32LE(16, 16)
  pcm.writeUInt16LE(1, 20)
  pcm.writeUInt16LE(2, 22)
  pcm.writeUInt32LE(SR, 24)
  pcm.writeUInt32LE(SR * 4, 28)
  pcm.writeUInt16LE(4, 32)
  pcm.writeUInt16LE(16, 34)
  pcm.write('data', 36)
  pcm.writeUInt32LE(n * 4, 40)
  let off = 44
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]))
    const r = Math.max(-1, Math.min(1, right[i]))
    pcm.writeInt16LE(Math.round(l * 32767), off)
    pcm.writeInt16LE(Math.round(r * 32767), off + 2)
    off += 4
  }
  fs.writeFileSync(outPath, pcm)
}

function loudnormMaster(inWav, outWav) {
  const p1 = spawnSync('ffmpeg', [
    '-hide_banner', '-i', inWav,
    '-af', 'loudnorm=I=-13:TP=-1.2:LRA=8:print_format=json',
    '-f', 'null', '-',
  ], { encoding: 'utf8' })
  const match = (p1.stderr || '').match(/\{[\s\S]*\}/)
  if (!match) {
    fs.copyFileSync(inWav, outWav)
    return
  }
  const m = JSON.parse(match[0])
  const af = `loudnorm=I=-13:TP=-1.2:LRA=8:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
  const p2 = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', inWav, '-af', af, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', outWav], { encoding: 'utf8' })
  if (p2.status !== 0) throw new Error(`loudnorm failed: ${p2.stderr}`)
}

let seed = 424242
function randn() {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return (seed / 4294967296 - 0.5) * 2
}

export function synthFoley(name) {
  const mk = (sec, fn) => {
    const n = Math.max(64, Math.floor(sec * SR))
    const out = new Float32Array(n)
    for (let i = 0; i < n; i++) out[i] = fn(i / SR)
    return out
  }
  switch (name) {
    case 'rubber-boing':
      return mk(0.38, (t) => {
        const f = 140 + 260 * Math.exp(-t * 9) + 55 * Math.sin(2 * Math.PI * 18 * t)
        return Math.sin(2 * Math.PI * f * t) * Math.min(1, t / 0.01) * Math.exp(-t * 7.5) * 0.52
      })
    case 'cheek-pop':
      return mk(0.11, (t) => Math.sin(2 * Math.PI * (340 + 680 * t) * t) * Math.exp(-t * 42) * 0.6)
    case 'slide-up':
      return mk(0.28, (t) => Math.sin(2 * Math.PI * (260 + 950 * (t / 0.28)) * t * 0.65) * Math.exp(-t * 6.5) * 0.42)
    case 'slide-down':
      return mk(0.32, (t) => Math.sin(2 * Math.PI * (920 - 650 * (t / 0.32)) * t * 0.6) * Math.exp(-t * 5.8) * 0.42)
    case 'wood-bonk':
      return mk(0.18, (t) => (Math.sin(2 * Math.PI * 240 * Math.exp(-t * 14) * t) + 0.4 * Math.sin(2 * Math.PI * 520 * t)) * Math.exp(-t * 22) * 0.55)
    case 'bulb-ding':
      return mk(0.55, (t) => (Math.sin(2 * Math.PI * 1318.5 * t) * 0.6 + Math.sin(2 * Math.PI * 2637 * t) * 0.3) * Math.min(1, t / 0.005) * Math.exp(-t * 6.5) * 0.45)
    case 'vinyl-stop':
      return mk(0.45, (t) => {
        const drop = Math.max(40, 480 * Math.pow(1 - t / 0.45, 2.2))
        return (Math.sin(2 * Math.PI * drop * t) * 0.5 + randn() * 0.12) * Math.exp(-t * 4.5) * 0.55
      })
    case 'hollow-chime':
      return mk(1.1, (t) => {
        const bell = Math.sin(2 * Math.PI * 587.33 * t) * 0.5 + Math.sin(2 * Math.PI * 880 * t) * 0.3 + Math.sin(2 * Math.PI * 1174.66 * t) * 0.2
        return bell * Math.min(1, t / 0.015) * Math.exp(-t * 3.1) * 0.45
      })
    case 'cloak-whoosh':
      return mk(0.34, (t) => randn() * Math.sin(Math.PI * Math.min(1, t / 0.34)) * Math.exp(-t * 4.2) * 0.35)
    case 'iris-zip':
      return mk(0.24, (t) => Math.sin(2 * Math.PI * (650 - 420 * (t / 0.24)) * t) * Math.exp(-t * 11) * 0.4)
    case 'giggle-pluck':
      return mk(0.24, (t) => Math.sin(2 * Math.PI * (523 + 220 * Math.floor(t * 16)) * t) * Math.exp(-t * 11) * 0.38)
    case 'dramatic-chord':
      return mk(0.95, (t) => {
        const chord = Math.sin(2 * Math.PI * 146.83 * t) + Math.sin(2 * Math.PI * 174.61 * t) * 0.8 + Math.sin(2 * Math.PI * 220 * t) * 0.7
        return chord * Math.min(1, t / 0.025) * Math.exp(-t * 2.8) * 0.26
      })
    default:
      return mk(0.14, (t) => Math.sin(2 * Math.PI * 440 * t) * Math.exp(-t * 24) * 0.35)
  }
}

function addStereo(L, R, sig, t0, gain = 0.7, pan = 0) {
  const s0 = Math.round(t0 * SR)
  const gL = gain * Math.cos((pan + 1) * Math.PI * 0.25)
  const gR = gain * Math.sin((pan + 1) * Math.PI * 0.25)
  for (let i = 0; i < sig.length; i++) {
    const idx = s0 + i
    if (idx >= 0 && idx < L.length) {
      L[idx] += sig[i] * gL
      R[idx] += sig[i] * gR
    }
  }
}

function resolveShotsTimeline(showSpec, timing) {
  const lines = timing?.lines || []
  const shots = showSpec.shots || []
  const duration = Number(timing?.duration || showSpec.duration || 36)
  const resolved = []
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i]
    let start = typeof s.start === 'number' ? s.start : null
    if (start === null && typeof s.beat === 'number' && lines[s.beat]) {
      start = i === 0 ? 0 : Math.max(0, lines[s.beat].start - 0.08)
    }
    if (start === null) start = (duration / Math.max(1, shots.length)) * i
    resolved.push({ ...s, start: i === 0 ? 0 : start })
  }
  for (let i = 0; i < resolved.length; i++) {
    resolved[i].end = i < resolved.length - 1 ? resolved[i + 1].start : duration
  }
  return { shots: resolved, duration }
}

export async function generateSoundtrack({ showDir }) {
  const specPath = path.join(showDir, 'show.toon.json')
  const timingPath = path.join(showDir, 'audio/timing.json')
  const voiceWav = path.join(showDir, 'audio/voice.wav')
  if (!fs.existsSync(voiceWav)) throw new Error(`Missing ${voiceWav} — run voice first`)

  const showSpec = JSON.parse(fs.readFileSync(specPath, 'utf8'))
  const timing = JSON.parse(fs.readFileSync(timingPath, 'utf8'))
  const { shots, duration } = resolveShotsTimeline(showSpec, timing)

  const vo = decodeF32(voiceWav, 1)
  const N = Math.max(vo.length, Math.ceil(duration * SR))

  const L = new Float32Array(N)
  const R = new Float32Array(N)
  const foleyL = new Float32Array(N)
  const foleyR = new Float32Array(N)

  // Place centered voice
  for (let i = 0; i < vo.length && i < N; i++) {
    L[i] += vo[i]
    R[i] += vo[i]
  }

  // Schedule foley from shots
  shots.forEach((s, idx) => {
    if (idx > 0) {
      const autoCue = s.mood === 'hollow-lantern' ? 'hollow-chime' : s.enter === 'iris-in' ? 'iris-zip' : 'cloak-whoosh'
      addStereo(foleyL, foleyR, synthFoley(autoCue), s.start, 0.34, idx % 2 === 0 ? -0.15 : 0.15)
    }
    for (const cue of s.sfx || []) {
      const name = typeof cue === 'string' ? cue : cue.name
      const at = typeof cue === 'string' ? s.start + 0.12 : s.start + (cue.offset ?? 0.12)
      const gain = typeof cue === 'object' && cue.gain !== undefined ? cue.gain : 0.45
      addStereo(foleyL, foleyR, synthFoley(name), at, gain, (cue.pan ?? 0))
    }
  })

  // Compute smooth voice envelope for automatic -11dB music ducking
  const env = new Float32Array(N)
  let eCur = 0
  for (let i = 0; i < N; i++) {
    const v = i < vo.length ? Math.abs(vo[i]) : 0
    const coeff = v > eCur ? 0.008 : 0.00025
    eCur += (v - eCur) * coeff
    env[i] = eCur
  }

  // Adaptive dual-mood music bed (Cuphead bouncy ragtime <-> Hollow Knight music box)
  const musicL = new Float32Array(N)
  const musicR = new Float32Array(N)
  const ragNotes = [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 349.23]
  const hollowNotes = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 261.63]
  const bassNotes = [130.81, 98.0, 146.83, 110.0]

  let hollowBlend = 0
  let sIdx = 0
  for (let i = 0; i < N; i++) {
    const t = i / SR
    while (sIdx < shots.length - 1 && t >= shots[sIdx].end) sIdx++
    const targetHollow = shots[sIdx]?.mood === 'hollow-lantern' ? 1 : 0
    hollowBlend += (targetHollow - hollowBlend) * 0.00018

    // Ragtime 120 BPM bounce
    const beatPos = (t * 2.0) % 1
    const stepRag = Math.floor(t * 4.0) % ragNotes.length
    const stepBass = Math.floor(t * 2.0) % bassNotes.length
    const fRag = ragNotes[stepRag]
    const fBass = bassNotes[stepBass]
    const pluckEnv = Math.exp(-beatPos * 7.5)
    const bassEnv = Math.exp(-((t * 2.0) % 0.5) * 6.5)
    const ragSig = (Math.sin(2 * Math.PI * fRag * t) * 0.35 + Math.sin(2 * Math.PI * fBass * t) * 0.45 * bassEnv) * pluckEnv * 0.32

    // Hollow Knight celesta / music-box minor arpeggio + airy pad
    const holStep = Math.floor(t * 2.5) % hollowNotes.length
    const holLocal = (t * 2.5) % 1
    const fHol = hollowNotes[holStep] * 2
    const celesta = (Math.sin(2 * Math.PI * fHol * t) * 0.5 + Math.sin(2 * Math.PI * fHol * 2 * t) * 0.18) * Math.exp(-holLocal * 4.2)
    const pad = (Math.sin(2 * Math.PI * 146.83 * t) + Math.sin(2 * Math.PI * 220 * t) * 0.7) * 0.14
    const holSig = (celesta * 0.38 + pad) * 0.55

    const m = ragSig * (1 - hollowBlend) + holSig * hollowBlend
    const duck = 1 - Math.min(0.76, env[i] * 7.5)
    musicL[i] = m * duck * (0.94 + 0.06 * Math.sin(t * 0.9))
    musicR[i] = m * duck * (0.94 + 0.06 * Math.cos(t * 0.9))
  }

  const rawNomusic = path.join(showDir, 'audio/.raw-nomusic.wav')
  const rawFull = path.join(showDir, 'audio/.raw-full.wav')
  const outNomusic = path.join(showDir, 'audio/mix-nomusic.wav')
  const outFull = path.join(showDir, 'audio/mix.wav')

  // Write nomusic (voice + foley)
  const nmL = new Float32Array(N)
  const nmR = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    nmL[i] = L[i] + foleyL[i]
    nmR[i] = R[i] + foleyR[i]
  }
  writeWavStereo(rawNomusic, nmL, nmR)
  loudnormMaster(rawNomusic, outNomusic)

  // Write full mix (voice + foley + adaptive music)
  const fullL = new Float32Array(N)
  const fullR = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    fullL[i] = nmL[i] + musicL[i] * 0.52
    fullR[i] = nmR[i] + musicR[i] * 0.52
  }
  writeWavStereo(rawFull, fullL, fullR)
  loudnormMaster(rawFull, outFull)

  try { fs.unlinkSync(rawNomusic) } catch {}
  try { fs.unlinkSync(rawFull) } catch {}

  return { outFull, outNomusic, duration }
}
