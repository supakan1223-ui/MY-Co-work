// PC / GitHub / Antigravity IDE Handoff: dual-version prep, snapshot approval push, PC FFmpeg render & publish metadata
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { generateSoundtrack } from '../audio/foley-synth.mjs'
import { generateVoice } from '../audio/voice-lab.mjs'
import { compileShowPages } from '../core/cel-runtime.mjs'
import { capturePreviewAssets, openCdpPool, renderVideoPipe, startStaticServer } from './capture.mjs'
import { computeBuildId } from './cloud-pack.mjs'
import { RENDER_PROFILES, normalizeProfileName } from './platform.mjs'

const ANIMATION_EXPORT_ROOT = '/storage/emulated/0/Download/ANIMATION'

function decodeDataUrl(dataUrl) {
  const idx = String(dataUrl || '').indexOf(',')
  if (idx < 0) throw new Error('Invalid image dataUrl returned from browser')
  return Buffer.from(dataUrl.slice(idx + 1), 'base64')
}

function safeSlugPart(str, fallback = 'shot') {
  const cleaned = String(str || fallback).replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '')
  return cleaned || fallback
}

function runGit(cwd, args, { allowFail = false } = {}) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' })
  if (r.status !== 0 && !allowFail) {
    throw new Error(`git ${args.join(' ')} failed: ${r.stderr || r.stdout}`)
  }
  return r
}

export function resolveGitTopLevel(dir) {
  const realDir = fs.realpathSync(dir)
  const r = runGit(realDir, ['rev-parse', '--show-toplevel'], { allowFail: true })
  if (r.status !== 0) return null
  return r.stdout.trim() || null
}

function readQueue(studioRoot) {
  const queuePath = path.join(studioRoot, 'pc-queue/QUEUE.json')
  if (!fs.existsSync(queuePath)) return { queuePath, data: { updatedAt: null, jobs: [] } }
  return { queuePath, data: JSON.parse(fs.readFileSync(queuePath, 'utf8')) }
}

function upsertQueueEntry(studioRoot, entry) {
  const { queuePath, data } = readQueue(studioRoot)
  fs.mkdirSync(path.dirname(queuePath), { recursive: true })
  const jobs = Array.isArray(data.jobs) ? data.jobs : []
  const idx = jobs.findIndex((j) => j.slug === entry.slug)
  if (idx >= 0) jobs[idx] = { ...jobs[idx], ...entry }
  else jobs.push(entry)
  const next = { updatedAt: new Date().toISOString(), jobs }
  fs.writeFileSync(queuePath, JSON.stringify(next, null, 2) + '\n')
  return queuePath
}

export function buildPublishMetadata(showSpec, slug) {
  const title = showSpec.title || slug
  const hookLine = showSpec.beats?.[0]?.line || title
  const coverTitle = showSpec.coverTitle || title
  const coverSub = showSpec.coverSub || 'ถ้าสมมุติว่า...'

  return {
    slug,
    title,
    coverTitle,
    coverSub,
    language: 'th',
    aspectRatio: '9:16',
    assets: {
      finalMp4: `shows/${slug}/out/final.mp4`,
      nomusicMp4: `shows/${slug}/out/final-nomusic.mp4`,
      coverV1: `shows/${slug}/out/cover-v1.jpg`,
      coverV2: `shows/${slug}/out/cover-v2.jpg`,
      contactSheet: `shows/${slug}/out/contact-sheet.jpg`,
    },
    platforms: {
      youtubeShorts: {
        title: `${title} #Shorts`,
        description: `${hookLine}\n\n${coverSub}\n#Shorts #การ์ตูน #ถ้าสมมุติว่า #อนิเมชั่น #เล่าเรื่อง`,
        tags: ['Shorts', 'การ์ตูน', 'ถ้าสมมุติว่า', 'อนิเมชั่น', 'เล่าเรื่อง'],
        category: 'Entertainment',
        madeForKids: false,
      },
      tiktok: {
        caption: `${title} — ${hookLine}`,
        hashtags: ['#ถ้าสมมุติว่า', '#การ์ตูนสั้น', '#เล่าเรื่อง', '#อนิเมชั่นไทย', '#fyp'],
      },
      instagramReels: {
        caption: `${title}\n${hookLine}`,
        hashtags: ['#ถ้าสมมุติว่า', '#การ์ตูนสั้น', '#reels', '#animation'],
      },
    },
  }
}

export async function preparePcJob({
  studioRoot,
  showDir,
  profile = 'pc',
  previewProfile = 'mobile',
  skipSnapshots = false,
  forceMetadata = false,
} = {}) {
  const showJsonPath = path.join(showDir, 'show.toon.json')
  if (!fs.existsSync(showJsonPath)) throw new Error(`Missing ${showJsonPath}`)
  const showSpec = JSON.parse(fs.readFileSync(showJsonPath, 'utf8'))
  const slug = showSpec.slug || path.basename(showDir)

  const normProfile = normalizeProfileName(profile, false)
  const targetProfile = normProfile === 'pc-ultra' ? 'pc-ultra' : 'pc'
  const targetSpec = RENDER_PROFILES[targetProfile]

  const timingPath = path.join(showDir, 'audio/timing.json')
  const mouthPath = path.join(showDir, 'audio/mouth-curve.json')
  const timing = fs.existsSync(timingPath) ? JSON.parse(fs.readFileSync(timingPath, 'utf8')) : null
  const mouthCurve = fs.existsSync(mouthPath) ? JSON.parse(fs.readFileSync(mouthPath, 'utf8')) : null

  compileShowPages({ showDir, showSpec, timing, mouthCurve, studioRoot })
  const buildId = computeBuildId(showDir)

  const snapDir = path.join(showDir, 'out/snapshots')
  let snapshotFiles = []
  let exportedSnapDir = null

  if (!skipSnapshots) {
    fs.rmSync(snapDir, { recursive: true, force: true })
    fs.mkdirSync(snapDir, { recursive: true })

    const engine = showSpec.engine || 'remix3d'
    const webgl = engine === 'remix3d' || engine === 'three3d'
    const prevW = 1080
    const prevH = 1920
    const relShow = path.relative(studioRoot, showDir).split(path.sep).join('/')
    const { server, port } = await startStaticServer(studioRoot)
    const baseUrl = `http://127.0.0.1:${port}/${relShow}`
    const pool = await openCdpPool({ width: prevW, height: prevH, profile: previewProfile, webgl, workers: 1 })
    const page = pool.pages[0]

    try {
      const q = `profile=${encodeURIComponent(normalizeProfileName(previewProfile, true))}&w=${prevW}&h=${prevH}`
      for (const v of ['v1', 'v2']) {
        await page.goto(`${baseUrl}/cover.html?v=${v}&${q}`)
        const fname = `cover-${v}.jpg`
        fs.writeFileSync(path.join(snapDir, fname), await page.screenshotJpeg(92))
        snapshotFiles.push(fname)
      }

      await page.goto(`${baseUrl}/stage.html?${q}`)
      const shots = await page.evaluate(`window.__shots`)
      const duration = await page.evaluate(`window.__duration`)
      const shotSummaries = []

      for (let i = 0; i < shots.length; i++) {
        const s = shots[i]
        const mid = s.start + (s.end - s.start) * 0.55
        const dataUrl = await page.evaluate(`(function(){
          if (window.__setCloudBgOnly) window.__setCloudBgOnly(false);
          window.__renderAt(${mid.toFixed(3)});
          return window.__grabFrameJpeg(0.92);
        })()`)
        const fname = `${String(i + 1).padStart(2, '0')}_${safeSlugPart(s.id, `shot${i + 1}`)}.jpg`
        fs.writeFileSync(path.join(snapDir, fname), decodeDataUrl(dataUrl))
        snapshotFiles.push(fname)
        const beatLine = timing?.lines?.[s.beat]?.text || ''
        shotSummaries.push({ index: i + 1, id: s.id || `shot-${i + 1}`, file: fname, start: s.start, end: s.end, line: beatLine })
      }

      const indexLines = [
        `INKBOIL STUDIO — PC MASTER PREVIEW SNAPSHOTS`,
        `Slug: ${slug}`,
        `Title: ${showSpec.title || slug}`,
        `Target PC Profile: ${targetProfile} (${targetSpec.width}x${targetSpec.height} @ ${targetSpec.fps}fps)`,
        `Engine: ${engine}`,
        `Build ID: ${buildId}`,
        `Duration: ${Number(duration).toFixed(2)}s`,
        `Snapshots (${snapshotFiles.length} separate files):`,
        `- cover-v1.jpg`,
        `- cover-v2.jpg`,
        ...shotSummaries.map((s) => `- ${s.file} [${s.start.toFixed(2)}s - ${s.end.toFixed(2)}s]: ${s.line || s.id}`),
      ]
      fs.writeFileSync(path.join(snapDir, 'SNAPSHOT_INDEX.txt'), indexLines.join('\n') + '\n')
    } finally {
      await pool.close()
      server.close()
    }

    if (fs.existsSync(ANIMATION_EXPORT_ROOT)) {
      exportedSnapDir = path.join(ANIMATION_EXPORT_ROOT, 'output', slug, 'snapshots')
      fs.rmSync(exportedSnapDir, { recursive: true, force: true })
      fs.mkdirSync(exportedSnapDir, { recursive: true })
      for (const f of fs.readdirSync(snapDir)) {
        fs.copyFileSync(path.join(snapDir, f), path.join(exportedSnapDir, f))
      }
    }
  } else {
    fs.mkdirSync(snapDir, { recursive: true })
    snapshotFiles = fs.readdirSync(snapDir).filter((f) => /\.(jpg|jpeg|png)$/i.test(f)).sort()
  }

  const snapManifestPath = path.join(snapDir, 'PC_SNAPSHOT_MANIFEST.json')
  fs.writeFileSync(
    snapManifestPath,
    JSON.stringify({ slug, title: showSpec.title || slug, buildId, targetProfile, snapshotFiles, createdAt: new Date().toISOString() }, null, 2) + '\n',
  )

  const jobPath = path.join(showDir, 'PC_RENDER_JOB.json')
  const job = {
    version: 1,
    mode: 'pc-github-agy-ide',
    slug,
    title: showSpec.title || slug,
    engine: showSpec.engine || 'remix3d',
    buildId,
    targetProfile,
    renderSpec: {
      width: targetSpec.width,
      height: targetSpec.height,
      fps: targetSpec.fps,
      workers: targetSpec.workers,
      webglQuality: targetSpec.webglQuality,
      ffmpeg: targetSpec.ffmpeg,
    },
    voicePreset: showSpec.voicePreset || 'kid-bright',
    status: 'pending-approval',
    approvedAt: null,
    renderedAt: null,
    snapshotFiles,
    commands: {
      pcRender: `node pipeline/cli.mjs pc-run ${slug}`,
      pcRenderDirect: `node pipeline/cli.mjs render ${slug} --profile ${targetProfile}`,
    },
  }
  fs.writeFileSync(jobPath, JSON.stringify(job, null, 2) + '\n')

  const publishPath = path.join(showDir, 'PUBLISH_METADATA.json')
  if (forceMetadata || !fs.existsSync(publishPath)) {
    fs.writeFileSync(publishPath, JSON.stringify(buildPublishMetadata(showSpec, slug), null, 2) + '\n')
  }

  upsertQueueEntry(studioRoot, {
    slug,
    title: showSpec.title || slug,
    buildId,
    targetProfile,
    status: 'pending-approval',
    updatedAt: new Date().toISOString(),
  })

  return {
    slug,
    buildId,
    targetProfile,
    jobPath,
    publishPath,
    snapDir,
    exportedSnapDir,
    snapshotFiles,
  }
}

export function verifyPcJobIntegrity(showDir) {
  const jobPath = path.join(showDir, 'PC_RENDER_JOB.json')
  if (!fs.existsSync(jobPath)) {
    throw new Error(`Missing ${jobPath}. Run "node pipeline/cli.mjs pc-prep <slug>" first.`)
  }
  const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'))
  const liveBuildId = computeBuildId(showDir)
  if (liveBuildId !== job.buildId) {
    throw new Error(
      `Stale PC job! show.toon.json or audio timing changed since pc-prep snapshots were rendered (live=${liveBuildId} vs job=${job.buildId}). Re-run "pc-prep" first.`,
    )
  }

  const snapDir = path.join(showDir, 'out/snapshots')
  const pcSnapManifest = path.join(snapDir, 'PC_SNAPSHOT_MANIFEST.json')
  const cloudSnapManifest = path.join(snapDir, 'VERIFY_MANIFEST.json')
  const manifestPath = fs.existsSync(pcSnapManifest) ? pcSnapManifest : cloudSnapManifest
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing snapshot manifest in ${snapDir}. Re-run "pc-prep" first.`)
  }
  const snapManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  if (snapManifest.buildId !== job.buildId) {
    throw new Error(`Snapshot manifest mismatch (snap=${snapManifest.buildId} vs job=${job.buildId}). Re-run "pc-prep" first.`)
  }

  for (const fname of job.snapshotFiles || []) {
    if (!fs.existsSync(path.join(snapDir, fname))) {
      throw new Error(`Missing preview snapshot file: ${path.join(snapDir, fname)}`)
    }
  }

  return job
}

export async function approveAndPushPcJob({
  studioRoot,
  showDir,
  remoteUrl = null,
  branch = 'main',
  dryRun = false,
} = {}) {
  const job = verifyPcJobIntegrity(showDir)
  const slug = job.slug || path.basename(showDir)
  const approvedAt = new Date().toISOString()

  job.status = 'approved-for-pc-render'
  job.approvedAt = approvedAt
  fs.writeFileSync(path.join(showDir, 'PC_RENDER_JOB.json'), JSON.stringify(job, null, 2) + '\n')

  upsertQueueEntry(studioRoot, {
    slug,
    title: job.title,
    buildId: job.buildId,
    targetProfile: job.targetProfile,
    status: 'approved-for-pc-render',
    approvedAt,
    updatedAt: approvedAt,
  })

  if (dryRun) {
    return { job, pushed: false, dryRun: true, branch }
  }

  const realStudioRoot = fs.realpathSync(studioRoot)
  let repoRoot = resolveGitTopLevel(realStudioRoot)
  if (!repoRoot) {
    if (!remoteUrl) {
      throw new Error(
        `No git repository initialized in ${realStudioRoot}. Pass "--remote <your-github-repo-url>" or run:\n  git init -b ${branch} && git remote add origin <your-github-repo-url>`,
      )
    }
    runGit(realStudioRoot, ['init', '-b', branch])
    repoRoot = realStudioRoot
  }

  const studioRel = path.relative(repoRoot, realStudioRoot).split(path.sep).join('/')
  const prefix = (rel) => (studioRel ? `${studioRel}/${rel}` : rel)

  if (!runGit(repoRoot, ['config', 'user.name'], { allowFail: true }).stdout.trim()) {
    runGit(repoRoot, ['config', 'user.name', 'Inkboil Studio'])
  }
  if (!runGit(repoRoot, ['config', 'user.email'], { allowFail: true }).stdout.trim()) {
    runGit(repoRoot, ['config', 'user.email', 'studio@local.dev'])
  }

  const existingOrigin = runGit(repoRoot, ['remote', 'get-url', 'origin'], { allowFail: true })
  if (existingOrigin.status !== 0) {
    if (!remoteUrl) {
      throw new Error(`No git remote "origin" configured. Pass "--remote <your-github-repo-url>" or run "git remote add origin <url>".`)
    }
    runGit(repoRoot, ['remote', 'add', 'origin', remoteUrl])
  } else if (remoteUrl && existingOrigin.stdout.trim() !== remoteUrl) {
    runGit(repoRoot, ['remote', 'set-url', 'origin', remoteUrl])
  }

  const pathsToAdd = [
    ...(fs.existsSync(path.join(repoRoot, '.gitignore')) ? ['.gitignore'] : []),
    prefix('package.json'),
    prefix('core'),
    prefix('pipeline'),
    prefix('audio'),
    prefix('assets'),
    prefix('scripts'),
    prefix('.agents'),
    prefix('pc-queue/QUEUE.json'),
    prefix(`shows/${slug}/show.toon.json`),
    prefix(`shows/${slug}/PC_RENDER_JOB.json`),
    prefix(`shows/${slug}/PUBLISH_METADATA.json`),
    prefix(`shows/${slug}/out/snapshots`),
  ]
  for (const optional of [`shows/${slug}/audio/timing.json`, `shows/${slug}/audio/mouth-curve.json`]) {
    if (fs.existsSync(path.join(realStudioRoot, optional))) pathsToAdd.push(prefix(optional))
  }

  const existingPaths = pathsToAdd.filter((rel) => fs.existsSync(path.join(repoRoot, rel)))
  runGit(repoRoot, ['add', ...existingPaths])

  const staged = runGit(repoRoot, ['diff', '--cached', '--quiet'], { allowFail: true })
  if (staged.status !== 0) {
    runGit(repoRoot, ['commit', '-m', `feat(pc-queue): approve ${slug} (${job.targetProfile}, BUILD_ID=${job.buildId})`])
  }

  runGit(repoRoot, ['push', '-u', 'origin', branch])
  return { job, pushed: true, dryRun: false, branch, repoRoot, studioRel }
}

export async function runPcRenderJob({ studioRoot, slug = null, profileOverride = null } = {}) {
  let targetSlug = slug
  if (!targetSlug || targetSlug === '--next') {
    const { data } = readQueue(studioRoot)
    const nextJob = (data.jobs || []).find((j) => j.status === 'approved-for-pc-render')
    if (!nextJob) {
      throw new Error('No approved jobs with status "approved-for-pc-render" in pc-queue/QUEUE.json')
    }
    targetSlug = nextJob.slug
  }

  const showDir = path.join(studioRoot, 'shows', targetSlug)
  const showJsonPath = path.join(showDir, 'show.toon.json')
  if (!fs.existsSync(showJsonPath)) throw new Error(`Missing ${showJsonPath}`)
  const showSpec = JSON.parse(fs.readFileSync(showJsonPath, 'utf8'))

  const jobPath = path.join(showDir, 'PC_RENDER_JOB.json')
  const job = fs.existsSync(jobPath)
    ? JSON.parse(fs.readFileSync(jobPath, 'utf8'))
    : { version: 1, slug: targetSlug, title: showSpec.title || targetSlug, targetProfile: 'pc' }

  const profile = normalizeProfileName(profileOverride || job.targetProfile || 'pc', false)

  // Rebuild WAV audio locally on PC if omitted from GitHub repo
  const voiceWav = path.join(showDir, 'audio/voice.wav')
  const mixWav = path.join(showDir, 'audio/mix.wav')
  if (!fs.existsSync(voiceWav)) {
    await generateVoice({ showDir, presetName: showSpec.voicePreset || job.voicePreset || null })
  }
  if (!fs.existsSync(mixWav)) {
    await generateSoundtrack({ showDir })
  }

  const timingPath = path.join(showDir, 'audio/timing.json')
  const mouthPath = path.join(showDir, 'audio/mouth-curve.json')
  const timing = fs.existsSync(timingPath) ? JSON.parse(fs.readFileSync(timingPath, 'utf8')) : null
  const mouthCurve = fs.existsSync(mouthPath) ? JSON.parse(fs.readFileSync(mouthPath, 'utf8')) : null
  compileShowPages({ showDir, showSpec, timing, mouthCurve, studioRoot })

  const engine = showSpec.engine || 'remix3d'
  const webgl = engine === 'remix3d' || engine === 'three3d'

  await capturePreviewAssets({ studioRoot, showDir, profile, webgl })
  const renderResult = await renderVideoPipe({ studioRoot, showDir, profile, webgl })

  const renderedAt = new Date().toISOString()
  job.status = 'rendered-ready-to-publish'
  job.renderedAt = renderedAt
  job.targetProfile = profile
  job.renderResult = {
    finalMp4: path.relative(studioRoot, renderResult.finalMp4),
    nomusicMp4: renderResult.nomusicMp4 && fs.existsSync(renderResult.nomusicMp4)
      ? path.relative(studioRoot, renderResult.nomusicMp4)
      : null,
    contactSheet: path.relative(studioRoot, renderResult.contactSheet),
    width: renderResult.width,
    height: renderResult.height,
    fps: renderResult.fps,
    totalFrames: renderResult.totalFrames,
  }
  fs.writeFileSync(jobPath, JSON.stringify(job, null, 2) + '\n')

  upsertQueueEntry(studioRoot, {
    slug: targetSlug,
    title: job.title || showSpec.title || targetSlug,
    buildId: job.buildId || computeBuildId(showDir),
    targetProfile: profile,
    status: 'rendered-ready-to-publish',
    renderedAt,
    updatedAt: renderedAt,
  })

  const publishMetadataPath = path.join(showDir, 'PUBLISH_METADATA.json')
  if (!fs.existsSync(publishMetadataPath)) {
    fs.writeFileSync(publishMetadataPath, JSON.stringify(buildPublishMetadata(showSpec, targetSlug), null, 2) + '\n')
  }

  return { job, renderResult, publishMetadataPath }
}
