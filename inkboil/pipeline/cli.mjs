#!/usr/bin/env node
// Unified CLI for Inkboil Studio
// Commands: init, voice, sound, preview, render, all
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateVoice } from '../audio/voice-lab.mjs'
import { generateSoundtrack } from '../audio/foley-synth.mjs'
import { compileShowPages } from '../core/cel-runtime.mjs'
import { capturePreviewAssets, renderVideoPipe } from './capture.mjs'
import { buildCloudRenderPack } from './cloud-pack.mjs'
import { muxCloudVideoWithAudio } from './mux-audio.mjs'
import { runBridgeCli } from './cloud-bridge.mjs'
import { approveAndPushPcJob, preparePcJob, runPcRenderJob } from './pc-handoff.mjs'
import { RENDER_PROFILES, formatSpecSummary, getPlatformProfile } from './platform.mjs'
import { runAssetsCli } from './assets-3d.mjs'

const STUDIO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const cmd = args[0]
const slug = args[1]

function opt(flag, fallback = null) {
  const idx = args.indexOf(flag)
  return idx >= 0 && args[idx + 1] !== undefined ? args[idx + 1] : fallback
}

if (!cmd || (!['assets', 'spec', 'bridge', 'pc-run'].includes(cmd) && !slug)) {
  console.log(`Inkboil Studio CLI
Usage:
  node pipeline/cli.mjs spec [--profile auto|mobile|pc|pc-ultra]
  node pipeline/cli.mjs init <slug> [--title "..."] [--engine remix3d|three3d|2d]
  node pipeline/cli.mjs voice <slug> [--preset kid-bright] [--audio path/to/vo.mp3]
  node pipeline/cli.mjs sound <slug>
  node pipeline/cli.mjs preview <slug> [--profile auto|mobile|termux|pc|pc-ultra]
  node pipeline/cli.mjs cloud-pack <slug> [--profile auto|mobile|pc] [--fps 30] [--width 1080] [--height 1920]
  node pipeline/cli.mjs bridge <init|pull|push|pull-renders|status> [slug]
  node pipeline/cli.mjs mux <slug> [--video path/to/silent.mp4]
  node pipeline/cli.mjs pc-prep <slug> [--profile pc|pc-ultra] [--skip-snapshots]
  node pipeline/cli.mjs pc-push <slug> [--remote <git-url>] [--branch main] [--dry-run]
  node pipeline/cli.mjs pc-run [slug|--next] [--profile pc|pc-ultra]
  node pipeline/cli.mjs render <slug> [--profile auto|mobile|termux|pc|pc-ultra] [--fps N] [--scale F] [--workers N]
  node pipeline/cli.mjs all <slug> [--profile auto|mobile|pc|pc-ultra]
  node pipeline/cli.mjs assets <search|kits|kit|get|list> [...]`)
  process.exit(1)
}

if (cmd === 'assets') {
  await runAssetsCli(args.slice(1))
  process.exit(0)
}

if (cmd === 'bridge') {
  await runBridgeCli(args.slice(1), STUDIO_ROOT)
  process.exit(0)
}

if (cmd === 'pc-run') {
  const target = slug && !slug.startsWith('--') ? slug : '--next'
  const res = await runPcRenderJob({
    studioRoot: STUDIO_ROOT,
    slug: target,
    profileOverride: opt('--profile', null),
  })
  console.log(`PC Master rendered (${res.renderResult.width}x${res.renderResult.height} @ ${res.renderResult.fps}fps) -> ${res.renderResult.finalMp4}`)
  console.log(`Publish metadata -> ${res.publishMetadataPath}`)
  process.exit(0)
}

if (cmd === 'spec') {
  const plat = getPlatformProfile(opt('--profile', 'auto'), { webgl: true })
  console.log(formatSpecSummary(plat))
  console.log('\nAll Render Profiles:')
  for (const [k, s] of Object.entries(RENDER_PROFILES)) {
    const q = s.webglQuality
    console.log(`- ${k.padEnd(9)} ${s.width}x${s.height} @ ${s.fps}fps | preview ${s.previewWidth}x${s.previewHeight} | workers=${s.workers} | tex=${q.texSize} shadow=${q.shadowSize} dof=${q.dofTaps} bloom=${q.bloomTaps} | crf=${s.ffmpeg.crf} (${s.ffmpeg.preset}${s.ffmpeg.bt709 ? ', BT.709' : ''})`)
  }
  process.exit(0)
}

const showDir = path.join(STUDIO_ROOT, 'shows', slug)

function loadShowJson() {
  const p = path.join(showDir, 'show.toon.json')
  if (!fs.existsSync(p)) throw new Error(`Missing ${p}`)
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}

function compileHtml() {
  const showSpec = loadShowJson()
  const timingPath = path.join(showDir, 'audio/timing.json')
  const mouthPath = path.join(showDir, 'audio/mouth-curve.json')
  const timing = fs.existsSync(timingPath) ? JSON.parse(fs.readFileSync(timingPath, 'utf8')) : null
  const mouthCurve = fs.existsSync(mouthPath) ? JSON.parse(fs.readFileSync(mouthPath, 'utf8')) : null
  compileShowPages({ showDir, showSpec, timing, mouthCurve, studioRoot: STUDIO_ROOT })
}

if (cmd === 'init') {
  if (fs.existsSync(path.join(showDir, 'show.toon.json'))) {
    throw new Error(`Show "${slug}" already exists at ${showDir}`)
  }
  fs.mkdirSync(path.join(showDir, 'audio'), { recursive: true })
  fs.mkdirSync(path.join(showDir, 'out'), { recursive: true })
  const title = opt('--title', 'ถ้าสมมุติว่า...')
  const engine = opt('--engine', 'remix3d')
  const template = {
    slug,
    engine,
    title,
    coverTitle: title,
    coverSub: 'ความจริงที่ซ่อนอยู่?!',
    voicePreset: 'kid-bright',
    coverActor: { type: 'tabby-cat', palette: {} },
    beats: [
      { line: 'ถ้าสมมุติว่า เรื่องที่เราเห็นมันไม่ใช่ความจริงล่ะ?!', pause: 0.25 },
      { line: 'ลองสังเกตดีๆ สิ มีบางอย่างซ่อนอยู่!', pause: 0.3 },
    ],
    shots: [
      {
        id: 'hook',
        beat: 0,
        set: 'spotlight-stage',
        mood: 'cuphead-stage',
        enter: 'iris-in',
        camera: { preset: 'push-in', intensity: 1.0 },
        bannerTitle: title,
        bannerSub: '9:16 HAND-DRAWN STORY',
        actors: [{ type: 'tabby-cat', x: 540, y: 1260, scale: 1.35, action: 'smug-lean', face: 'smug', accessory: 'monocle' }],
        fx: [{ type: 'comic-burst', x: 840, y: 740, text: '?!' }],
        sfx: [{ name: 'rubber-boing', offset: 0.2 }],
      },
      {
        id: 'reveal',
        beat: 1,
        set: 'hollow-vault',
        mood: 'hollow-lantern',
        exit: 'iris-out',
        camera: { preset: 'dramatic-zoom', focusX: 540, focusY: 880 },
        actors: [{ type: 'tabby-cat', x: 540, y: 1260, scale: 1.45, action: 'scheming-rub', face: 'genius', cloak: true, glowEyes: true }],
        fx: ['chess-float', 'letterbox'],
        sfx: [{ name: 'hollow-chime', offset: 0.1 }],
      },
    ],
  }
  fs.writeFileSync(path.join(showDir, 'show.toon.json'), JSON.stringify(template, null, 2))
  compileHtml()
  console.log(`Initialized show -> ${showDir}`)
} else if (cmd === 'voice') {
  const res = await generateVoice({
    showDir,
    presetName: opt('--preset', null),
    audioPath: opt('--audio', null),
  })
  console.log(`Voice ready (${res.duration}s, mean ${res.meanDb} dB) -> ${res.outWav}`)
} else if (cmd === 'sound') {
  const res = await generateSoundtrack({ showDir })
  console.log(`Soundtrack mastered (${res.duration}s) -> ${res.outFull}`)
} else if (cmd === 'preview') {
  compileHtml()
  const eng = loadShowJson().engine
  const webgl = eng === 'three3d' || eng === 'remix3d'
  const res = await capturePreviewAssets({
    studioRoot: STUDIO_ROOT,
    showDir,
    profile: opt('--profile', 'auto'),
    webgl,
  })
  console.log(`Preview ready (${res.shotCount} shots, profile=${res.profileName}): ${res.stillsGrid} & ${res.coverPair}`)
} else if (cmd === 'cloud-pack') {
  const res = await buildCloudRenderPack({
    studioRoot: STUDIO_ROOT,
    showDir,
    profile: opt('--profile', 'mobile'),
    cloudWidth: opt('--width') ? Number(opt('--width')) : 1080,
    cloudHeight: opt('--height') ? Number(opt('--height')) : 1920,
    cloudFps: opt('--fps') ? Number(opt('--fps')) : 30,
  })
  console.log(`Cloud Pack ready (BUILD_ID=${res.buildId}, ${res.snapshotFiles.length} separate snapshots):`)
  console.log(`  Snapshots -> ${res.snapDir}${res.exportedSnapDir ? ` & ${res.exportedSnapDir}` : ''}`)
  console.log(`  Bundle    -> ${res.zipPath}`)
  console.log(`  Python    -> ${res.pyPath}`)
} else if (cmd === 'pc-prep') {
  const res = await preparePcJob({
    studioRoot: STUDIO_ROOT,
    showDir,
    profile: opt('--profile', 'pc'),
    skipSnapshots: args.includes('--skip-snapshots'),
  })
  console.log(`PC Job prepared (BUILD_ID=${res.buildId}, target=${res.targetProfile}, ${res.snapshotFiles.length} snapshots):`)
  console.log(`  Job      -> ${res.jobPath}`)
  console.log(`  Metadata -> ${res.publishPath}`)
  console.log(`  Snapshot -> ${res.snapDir}${res.exportedSnapDir ? ` & ${res.exportedSnapDir}` : ''}`)
} else if (cmd === 'pc-push') {
  const res = await approveAndPushPcJob({
    studioRoot: STUDIO_ROOT,
    showDir,
    remoteUrl: opt('--remote', null),
    branch: opt('--branch', 'main'),
    dryRun: args.includes('--dry-run'),
  })
  console.log(`PC Job ${res.dryRun ? 'dry-run approved' : `approved & pushed (${res.branch})`} -> ${res.job.slug} (${res.job.targetProfile}, BUILD_ID=${res.job.buildId})`)
} else if (cmd === 'mux') {
  const res = await muxCloudVideoWithAudio({
    studioRoot: STUDIO_ROOT,
    showDir,
    videoPath: opt('--video', null),
  })
  console.log(`Muxed audio + cloud silent video (${res.videoDuration}s video + ${res.audioDuration}s audio) -> ${res.finalMp4}`)
  if (res.exportedPath) console.log(`Exported -> ${res.exportedPath}`)
  console.log(`Contact sheet -> ${res.contactSheet}`)
} else if (cmd === 'render') {
  compileHtml()
  const eng = loadShowJson().engine
  const webgl = eng === 'three3d' || eng === 'remix3d'
  const res = await renderVideoPipe({
    studioRoot: STUDIO_ROOT,
    showDir,
    fps: opt('--fps') ? Number(opt('--fps')) : null,
    scale: opt('--scale') ? Number(opt('--scale')) : null,
    workers: opt('--workers') ? Number(opt('--workers')) : null,
    profile: opt('--profile', 'auto'),
    webgl,
  })
  console.log(`Rendered ${res.totalFrames} frames (${res.width}x${res.height} @ ${res.fps}fps, profile=${res.profileName}, workers=${res.workers}) -> ${res.finalMp4}`)
  console.log(`Contact sheet -> ${res.contactSheet}`)
} else if (cmd === 'all') {
  const v = await generateVoice({ showDir, presetName: opt('--preset', null), audioPath: opt('--audio', null) })
  console.log(`Voice (${v.duration}s, ${v.meanDb} dB)`)
  await generateSoundtrack({ showDir })
  compileHtml()
  const eng = loadShowJson().engine
  const webgl = eng === 'three3d' || eng === 'remix3d'
  const p = await capturePreviewAssets({ studioRoot: STUDIO_ROOT, showDir, profile: opt('--profile', 'auto'), webgl })
  console.log(`Preview -> ${p.stillsGrid}`)
  const r = await renderVideoPipe({
    studioRoot: STUDIO_ROOT,
    showDir,
    fps: opt('--fps') ? Number(opt('--fps')) : null,
    scale: opt('--scale') ? Number(opt('--scale')) : null,
    workers: opt('--workers') ? Number(opt('--workers')) : null,
    profile: opt('--profile', 'auto'),
    webgl,
  })
  console.log(`Video -> ${r.finalMp4} (${r.width}x${r.height} @ ${r.fps}fps, profile=${r.profileName})`)
} else {
  throw new Error(`Unknown command: ${cmd}`)
}
