// Termux FFmpeg Muxer: merges Gemini Cloud silent MP4/WebM with master Thai voice + foley audio
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { runFfmpegSync } from './capture.mjs'

const ANIMATION_EXPORT_ROOT = '/storage/emulated/0/Download/ANIMATION'

function probeDurationSec(filePath) {
  const r = spawnSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    filePath,
  ], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`ffprobe failed on ${filePath}: ${r.stderr}`)
  const dur = Number.parseFloat((r.stdout || '').trim())
  return Number.isFinite(dur) ? dur : 0
}

export function resolveSilentVideoPath(studioRoot, showDir, slug, explicitPath = null) {
  if (explicitPath) {
    const abs = path.resolve(explicitPath)
    if (!fs.existsSync(abs)) throw new Error(`Silent video not found at --video ${abs}`)
    return abs
  }

  const bridgeRenders = path.join(studioRoot, 'bridge/renders')
  const candidates = [
    path.join(bridgeRenders, `silent_${slug}.mp4`),
    path.join(bridgeRenders, `${slug}.mp4`),
    path.join(showDir, 'out', `silent_${slug}.mp4`),
  ]
  for (const c of candidates) {
    if (fs.existsSync(c)) return c
  }

  if (fs.existsSync(bridgeRenders)) {
    const match = fs.readdirSync(bridgeRenders).find(
      (f) => f.includes(slug) && (f.endsWith('.mp4') || f.endsWith('.webm') || f.endsWith('.avi')),
    )
    if (match) return path.join(bridgeRenders, match)
  }

  throw new Error(
    `No silent cloud render found for "${slug}". Checked:\n  - ${candidates.join('\n  - ')}\nRun "node pipeline/cli.mjs bridge pull-renders" or pass --video <path>.`,
  )
}

export async function muxCloudVideoWithAudio({ studioRoot, showDir, videoPath = null } = {}) {
  const showJsonPath = path.join(showDir, 'show.toon.json')
  const showSpec = fs.existsSync(showJsonPath) ? JSON.parse(fs.readFileSync(showJsonPath, 'utf8')) : {}
  const slug = showSpec.slug || path.basename(showDir)

  const silentVideo = resolveSilentVideoPath(studioRoot, showDir, slug, videoPath)
  const mixWav = path.join(showDir, 'audio/mix.wav')
  const nomusicWav = path.join(showDir, 'audio/mix-nomusic.wav')
  if (!fs.existsSync(mixWav)) {
    throw new Error(`Missing ${mixWav} — run "node pipeline/cli.mjs voice ${slug}" and "sound ${slug}" first`)
  }

  const outDir = path.join(showDir, 'out')
  fs.mkdirSync(outDir, { recursive: true })
  const finalMp4 = path.join(outDir, 'final.mp4')
  const nomusicMp4 = path.join(outDir, 'final-nomusic.mp4')
  const contactSheet = path.join(outDir, 'contact-sheet.jpg')

  const vDur = probeDurationSec(silentVideo)
  const aDur = probeDurationSec(mixWav)

  const vfSteps = []
  if (vDur > 0 && aDur > 0 && Math.abs(vDur - aDur) > 0.15) {
    const ratio = aDur / vDur
    if (ratio >= 0.9 && ratio <= 1.1) {
      vfSteps.push(`setpts=${ratio.toFixed(5)}*PTS`)
    } else if (vDur < aDur) {
      vfSteps.push(`tpad=stop_mode=clone:stop_duration=${(aDur - vDur + 0.15).toFixed(2)}`)
    }
  }
  vfSteps.push('scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=070609')
  vfSteps.push('scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p')

  runFfmpegSync([
    '-v', 'error', '-y',
    '-i', silentVideo,
    '-i', mixWav,
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-vf', vfSteps.join(','),
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '17',
    '-profile:v', 'high',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    finalMp4,
  ])

  if (fs.existsSync(nomusicWav)) {
    runFfmpegSync([
      '-v', 'error', '-y',
      '-i', finalMp4,
      '-i', nomusicWav,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      nomusicMp4,
    ])
  }

  runFfmpegSync([
    '-v', 'error', '-y',
    '-i', finalMp4,
    '-vf', `fps=12/${Math.max(4, aDur || vDur).toFixed(2)},scale=320:568,tile=4x3:padding=8:color=151218`,
    '-frames:v', '1', '-q:v', '3',
    contactSheet,
  ])

  const probe = spawnSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate',
    '-of', 'json',
    finalMp4,
  ], { encoding: 'utf8' })

  let exportedPath = null
  if (fs.existsSync(ANIMATION_EXPORT_ROOT)) {
    const destDir = path.join(ANIMATION_EXPORT_ROOT, 'output', slug)
    fs.mkdirSync(destDir, { recursive: true })
    exportedPath = path.join(destDir, 'final.mp4')
    fs.copyFileSync(finalMp4, exportedPath)
  }

  return {
    slug,
    silentVideo,
    finalMp4,
    nomusicMp4: fs.existsSync(nomusicMp4) ? nomusicMp4 : null,
    contactSheet,
    exportedPath,
    videoDuration: Number(vDur.toFixed(3)),
    audioDuration: Number(aDur.toFixed(3)),
    probe: JSON.parse(probe.stdout || '{}'),
  }
}
