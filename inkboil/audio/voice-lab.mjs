#!/usr/bin/env node
// Kid-Bright Thai Voice Lab for Inkboil Studio
// Mode A: edge-tts (th-TH-PremwadeeNeural) + single-stage rubberband formant sculpting
// Mode B: --audio <file> imports external voiceover, trims dead air & maps beats
// Outputs: audio/voice.wav (48kHz mono), audio/timing.json, audio/mouth-curve.json
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export const VOICE_PRESETS = {
  'kid-bright': {
    voice: 'th-TH-PremwadeeNeural',
    rate: '+10%',
    af: 'rubberband=pitch=1.16:formant=shifted,highpass=f=110,equalizer=f=260:t=q:w=1.2:g=-2.5,treble=g=2.5:f=4600,acompressor=threshold=-18dB:ratio=2.5:attack=8:release=80',
  },
  'kid-playful': {
    voice: 'th-TH-PremwadeeNeural',
    rate: '+12%',
    af: 'rubberband=pitch=1.20:formant=shifted,highpass=f=120,equalizer=f=280:t=q:w=1.2:g=-3.0,treble=g=3.0:f=4800,acompressor=threshold=-18dB:ratio=2.5:attack=8:release=80',
  },
  'kid-soft': {
    voice: 'th-TH-PremwadeeNeural',
    rate: '+8%',
    af: 'rubberband=pitch=1.12:formant=shifted,highpass=f=105,equalizer=f=250:t=q:w=1.2:g=-2.0,treble=g=1.8:f=4400,acompressor=threshold=-18dB:ratio=2.2:attack=10:release=90',
  },
  'story-warm': {
    voice: 'th-TH-NiwatNeural',
    rate: '+8%',
    af: 'highpass=f=85,treble=g=1.5:f=4200,acompressor=threshold=-18dB:ratio=2.2:attack=10:release=90',
  },
}

const SR = 48000
const thaiSeg = new Intl.Segmenter('th', { granularity: 'grapheme' })

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { encoding: 'utf8' })
  if (r.status !== 0) {
    throw new Error(`${cmd} failed (${r.status}): ${(r.stderr || r.stdout || '').slice(0, 600)}`)
  }
  return r
}

function durationSec(filePath) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', filePath])
  return Number(r.stdout.trim())
}

function spreadWords(tokens, start, dur) {
  const weights = tokens.map((w) => Math.max(2, Array.from(thaiSeg.segment(w)).length))
  const total = weights.reduce((a, b) => a + b, 0) || 1
  let cur = start
  return tokens.map((word, idx) => {
    const wd = (dur * weights[idx]) / total
    const out = {
      word,
      start: Number(cur.toFixed(3)),
      end: Number((cur + wd).toFixed(3)),
    }
    cur += wd
    return out
  })
}

function computeMouthCurve30fps(wavPath) {
  const res = spawnSync('ffmpeg', ['-v', 'error', '-i', wavPath, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], {
    maxBuffer: 128 * 1024 * 1024,
  })
  if (res.status !== 0) throw new Error(`ffmpeg mouth decode failed: ${res.stderr?.toString()}`)
  const buf = res.stdout
  const samples = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4))
  const step = Math.floor(SR / 30)
  const raw = []
  let peak = 1e-6
  for (let i = 0; i < samples.length; i += step) {
    const end = Math.min(samples.length, i + step)
    let sum = 0
    for (let j = i; j < end; j++) sum += samples[j] * samples[j]
    const rms = Math.sqrt(sum / Math.max(1, end - i))
    if (rms > peak) peak = rms
    raw.push(rms)
  }
  const energy = raw.map((v) => Number(Math.min(1, v / (peak * 0.82)).toFixed(3)))
  const frames = energy.map((e) => (e < 0.08 ? 0 : e < 0.34 ? 1 : e < 0.68 ? 2 : 3))
  return { fps: 30, energy, frames }
}

function assertNonSilent(wavPath) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', wavPath, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' })
  const m = (r.stderr || '').match(/mean_volume:\s*([-\d.]+)\s*dB/)
  const meanDb = m ? Number(m[1]) : -99
  if (meanDb < -55) {
    throw new Error(`Generated voice is near-silent (${meanDb} dB): ${wavPath}`)
  }
  return meanDb
}

export async function generateVoice({ showDir, presetName = 'kid-bright', audioPath = null }) {
  const specPath = path.join(showDir, 'show.toon.json')
  if (!fs.existsSync(specPath)) throw new Error(`Missing ${specPath}`)
  const showSpec = JSON.parse(fs.readFileSync(specPath, 'utf8'))

  const audioDir = path.join(showDir, 'audio')
  const cacheDir = path.join(audioDir, 'cache')
  fs.mkdirSync(cacheDir, { recursive: true })

  const outWav = path.join(audioDir, 'voice.wav')
  const timingPath = path.join(audioDir, 'timing.json')
  const mouthPath = path.join(audioDir, 'mouth-curve.json')

  const preset = VOICE_PRESETS[presetName || showSpec.voicePreset || 'kid-bright'] || VOICE_PRESETS['kid-bright']
  const beats = showSpec.beats || []
  if (!beats.length) throw new Error('show.toon.json has no beats[]')

  let timing

  if (audioPath) {
    // Mode B: Tighten dead air in external audio & map proportionally to beats
    const srcAbs = path.resolve(audioPath)
    if (!fs.existsSync(srcAbs)) throw new Error(`Missing --audio file: ${srcAbs}`)
    const srcDur = durationSec(srcAbs)
    const det = spawnSync('ffmpeg', ['-hide_banner', '-i', srcAbs, '-af', 'silencedetect=n=-38dB:d=0.16', '-f', 'null', '-'], {
      encoding: 'utf8',
    })
    const log = det.stderr || ''
    const starts = [...log.matchAll(/silence_start:\s*([\d.]+)/g)].map((m) => Number(m[1]))
    const ends = [...log.matchAll(/silence_end:\s*([\d.]+)/g)].map((m) => Number(m[1]))
    const silences = starts.map((s, idx) => [s, ends[idx] ?? srcDur])
    const phrases = []
    let cur = 0
    for (const [p, q] of silences) {
      if (p - cur > 0.05) phrases.push([cur, p])
      cur = q
    }
    if (srcDur - cur > 0.05) phrases.push([cur, srcDur])
    if (!phrases.length) phrases.push([0, srcDur])

    const filters = []
    const labels = []
    phrases.forEach(([a, b], idx) => {
      const durSeg = Math.max(0.05, b - a)
      const fo = Math.max(0, durSeg - 0.008)
      filters.push(`[0:a]atrim=start=${a.toFixed(4)}:end=${b.toFixed(4)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.006,afade=t=out:st=${fo.toFixed(4)}:d=0.006[p${idx}]`)
      labels.push(`[p${idx}]`)
      if (idx < phrases.length - 1) {
        filters.push(`aevalsrc=0:s=${SR}:d=0.16[g${idx}]`)
        labels.push(`[g${idx}]`)
      }
    })
    filters.push(`${labels.join('')}concat=n=${labels.length}:v=0:a=1[out]`)
    run('ffmpeg', ['-v', 'error', '-y', '-i', srcAbs, '-filter_complex', filters.join(';'), '-map', '[out]', '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', outWav])

    const totalDur = durationSec(outWav)
    const charCounts = beats.map((b) => Math.max(4, Array.from(thaiSeg.segment(b.line || '')).length))
    const charSum = charCounts.reduce((a, b) => a + b, 0) || 1
    let tCur = 0
    const lines = beats.map((b, idx) => {
      const dur = (totalDur * charCounts[idx]) / charSum
      const tokens = Array.isArray(b.tokens) && b.tokens.length ? b.tokens : String(b.line || '').split(/\s+/).filter(Boolean)
      const item = {
        index: idx,
        text: b.line || '',
        start: Number(tCur.toFixed(3)),
        end: Number((tCur + dur).toFixed(3)),
        words: spreadWords(tokens, tCur, dur),
      }
      tCur += dur
      return item
    })
    timing = { mode: 'external-audio', duration: Number((totalDur + 0.4).toFixed(3)), lines }
  } else {
    // Mode A: Synthesize each beat cleanly with edge-tts + single-stage kid-bright formant sculpting
    const beatWavs = []
    const lines = []
    let cursor = 0.12 // clean breath before line 1

    for (let i = 0; i < beats.length; i++) {
      const b = beats[i]
      const spokenText = String(b.say || b.line || '').trim()
      const displayText = String(b.line || spokenText).trim()
      const key = crypto.createHash('sha256').update(JSON.stringify({ spokenText, voice: preset.voice, rate: preset.rate, af: preset.af })).digest('hex').slice(0, 16)
      const rawMp3 = path.join(cacheDir, `b${String(i).padStart(2, '0')}-${key}.mp3`)
      const sculptWav = path.join(cacheDir, `b${String(i).padStart(2, '0')}-${key}.wav`)

      const isNonEmpty = (p) => fs.existsSync(p) && fs.statSync(p).size > 200

      if (!isNonEmpty(rawMp3)) {
        try { if (fs.existsSync(rawMp3)) fs.unlinkSync(rawMp3) } catch {}
        let lastErr = null
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            run('edge-tts', ['--voice', preset.voice, `--rate=${preset.rate}`, '--text', spokenText, '--write-media', rawMp3])
            if (isNonEmpty(rawMp3)) { lastErr = null; break }
          } catch (e) {
            lastErr = e
            try { if (fs.existsSync(rawMp3)) fs.unlinkSync(rawMp3) } catch {}
          }
        }
        if (lastErr) throw lastErr
      }
      if (!isNonEmpty(sculptWav)) {
        // Trim leading/trailing TTS silence and apply single-stage rubberband formant sculpting
        const trimFilter = 'silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,areverse,silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,areverse'
        const fullAf = `${trimFilter},${preset.af}`
        try {
          run('ffmpeg', ['-v', 'error', '-y', '-i', rawMp3, '-af', fullAf, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', sculptWav])
        } catch {
          // Graceful fallback if rubberband rejects an option
          run('ffmpeg', ['-v', 'error', '-y', '-i', rawMp3, '-af', `${trimFilter},asetrate=${SR}*1.16,aresample=${SR},atempo=0.862`, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', sculptWav])
        }
      }

      const bDur = durationSec(sculptWav)
      const tokens = Array.isArray(b.tokens) && b.tokens.length ? b.tokens : displayText.split(/\s+/).filter(Boolean)
      lines.push({
        index: i,
        text: displayText,
        start: Number(cursor.toFixed(3)),
        end: Number((cursor + bDur).toFixed(3)),
        words: spreadWords(tokens, cursor, bDur),
      })
      beatWavs.push({ wav: sculptWav, pause: Number(b.pause ?? 0.22) })
      cursor += bDur + (i < beats.length - 1 ? Number(b.pause ?? 0.22) : 0.45)
    }

    // Build single FFmpeg concat filter with deterministic silence pads
    const inputs = []
    const filters = ['aevalsrc=0:s=48000:d=0.12[lead]']
    const labels = ['[lead]']
    beatWavs.forEach((bw, idx) => {
      inputs.push('-i', bw.wav)
      labels.push(`[${idx}:a]`)
      const padSec = idx < beatWavs.length - 1 ? bw.pause : 0.45
      filters.push(`aevalsrc=0:s=48000:d=${padSec.toFixed(3)}[p${idx}]`)
      labels.push(`[p${idx}]`)
    })
    filters.push(`${labels.join('')}concat=n=${labels.length}:v=0:a=1[out]`)
    run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', outWav])

    const actualDur = durationSec(outWav)
    timing = { mode: 'tts', preset: presetName, voice: preset.voice, duration: Number(actualDur.toFixed(3)), lines }
  }

  const meanDb = assertNonSilent(outWav)
  const mouthCurve = computeMouthCurve30fps(outWav)
  fs.writeFileSync(timingPath, JSON.stringify(timing, null, 2))
  fs.writeFileSync(mouthPath, JSON.stringify(mouthCurve))

  return { outWav, timingPath, mouthPath, duration: timing.duration, meanDb }
}
