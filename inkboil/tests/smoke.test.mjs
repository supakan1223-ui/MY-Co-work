import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { computeCameraState, PLANE_DEPTH, getMood } from '../core/camera-stage.mjs'
import { compileShowPages } from '../core/cel-runtime.mjs'
import { segmentGraphemes } from '../core/comic-fx.mjs'
import { getBoilFrame, signedNoise } from '../core/ink-pen.mjs'
import { readModelIndex } from '../pipeline/assets-3d.mjs'
import { verifyCloudPackIntegrity } from '../pipeline/cloud-bridge.mjs'
import { computeBuildId, generateCloudRenderPython, sha256File } from '../pipeline/cloud-pack.mjs'
import { muxCloudVideoWithAudio } from '../pipeline/mux-audio.mjs'
import { approveAndPushPcJob, buildPublishMetadata, preparePcJob, resolveGitTopLevel, verifyPcJobIntegrity } from '../pipeline/pc-handoff.mjs'
import { RENDER_PROFILES, getPlatformProfile, formatSpecSummary } from '../pipeline/platform.mjs'

test('InkPen deterministic 10fps boil frames and signed noise', () => {
  assert.equal(getBoilFrame(0.0, 10), 0)
  assert.equal(getBoilFrame(0.12, 10), 1)
  assert.equal(getBoilFrame(0.25, 10), 2)
  assert.equal(getBoilFrame(0.35, 10), 0)
  assert.equal(signedNoise(12, 4, 1), signedNoise(12, 4, 1))
  assert.notEqual(signedNoise(12, 4, 0), signedNoise(12, 4, 1))
})

test('Thai grapheme segmentation keeps tone marks and vowels attached', () => {
  const clusters = segmentGraphemes('การ์ฟิวฉลาดกว่าที่คิด')
  // "การ์" -> ก, า, ร์ (3 clusters), not split from above-vowel/karan
  assert.ok(clusters.includes('ร์'))
  assert.ok(clusters.includes('ก'))
  assert.ok(clusters.includes('ว่'))
  assert.ok(clusters.includes('ที่'))
})

test('CameraRig 2.5D multiplane parallax and zoom interpolation', () => {
  const startCam = computeCameraState({ preset: 'push-in', intensity: 1 }, 0, 0)
  const endCam = computeCameraState({ preset: 'push-in', intensity: 1 }, 1, 3)
  assert.ok(endCam.zoom > startCam.zoom)
  assert.ok(PLANE_DEPTH.far < PLANE_DEPTH.mid)
  assert.ok(PLANE_DEPTH.mid < PLANE_DEPTH.actors)
  assert.ok(PLANE_DEPTH.actors < PLANE_DEPTH.fore)
  assert.equal(getMood('hollow-lantern').dark, true)
  assert.equal(getMood('cuphead-sun').dark, false)
})

test('Pilot episode show.toon.json structure and global skill installation', () => {
  const spec = JSON.parse(fs.readFileSync(path.resolve('shows/what-if-garfield-genius/show.toon.json'), 'utf8'))
  assert.equal(spec.engine, 'three3d')
  assert.equal(spec.beats.length, 7)
  assert.equal(spec.shots.length, 7)
  assert.ok(spec.shots.some((s) => s.mood === 'hollow-lantern'))
  assert.ok(spec.shots.some((s) => s.mood === 'cuphead-stage'))
  assert.ok(fs.existsSync(path.resolve('.agents/skills/inkboil-studio/SKILL.md')))
})

test('Polyfork GLB starter pack and Three.js importmap HTML compilation', () => {
  const idx = readModelIndex(path.resolve('assets/models'))
  assert.ok(idx['cat-option-b-base'])
  assert.ok(idx['leading-man-d3366a'])
  assert.ok(Object.keys(idx).length >= 16)
  for (const id of Object.keys(idx)) {
    const glbPath = path.resolve('assets/models', `${id}.glb`)
    assert.ok(fs.existsSync(glbPath), `Missing ${glbPath}`)
    assert.ok(fs.statSync(glbPath).size > 5000, `Empty GLB ${glbPath}`)
  }
  const realShowDir = path.resolve('shows/what-if-garfield-genius')
  const spec = JSON.parse(fs.readFileSync(path.join(realShowDir, 'show.toon.json'), 'utf8'))
  const tmpShowDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkboil-test-'))
  try {
    compileShowPages({ showDir: tmpShowDir, showSpec: spec, timing: null, mouthCurve: null, studioRoot: path.resolve('.') })
    const stageHtml = fs.readFileSync(path.join(tmpShowDir, 'stage.html'), 'utf8')
    assert.ok(stageHtml.includes('type="importmap"'))
    assert.ok(stageHtml.includes('three.module.js'))
    assert.ok(stageHtml.includes('initStage3D'))

    const remixSpec = { ...spec, engine: 'remix3d' }
    compileShowPages({ showDir: tmpShowDir, showSpec: remixSpec, timing: null, mouthCurve: null, studioRoot: path.resolve('.') })
    const remixHtml = fs.readFileSync(path.join(tmpShowDir, 'stage.html'), 'utf8')
    assert.ok(remixHtml.includes('type="importmap"'))
    assert.ok(remixHtml.includes('initRemixStage3D'))
  } finally {
    fs.rmSync(tmpShowDir, { recursive: true, force: true })
  }
})

test('Dual-profile render spec scales resolution, workers, and WebGL quality across mobile, pc, and pc-ultra', () => {
  assert.equal(RENDER_PROFILES.mobile.width, 540)
  assert.equal(RENDER_PROFILES.mobile.fps, 24)
  assert.equal(RENDER_PROFILES.pc.width, 1080)
  assert.equal(RENDER_PROFILES.pc.fps, 30)
  assert.equal(RENDER_PROFILES.pc.workers, 3)
  assert.equal(RENDER_PROFILES['pc-ultra'].width, 1440)
  assert.equal(RENDER_PROFILES['pc-ultra'].fps, 60)

  const mob = getPlatformProfile('mobile', { webgl: true })
  const pc = getPlatformProfile('pc', { webgl: true })
  const ultra = getPlatformProfile('pc-ultra', { webgl: true })
  assert.ok(mob.webglQuality.dofTaps < pc.webglQuality.dofTaps)
  assert.ok(pc.webglQuality.dofTaps < ultra.webglQuality.dofTaps)
  assert.ok(mob.webglQuality.shadowSize < pc.webglQuality.shadowSize)
  assert.equal(pc.ffmpeg.bt709, true)
  assert.ok(formatSpecSummary(pc).includes('1080x1920'))
})

test('Cloud render Python generator has zero ffmpeg and passes py_compile + integrity guard', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkboil-cloud-'))
  try {
    const slug = 'test-cloud-show'
    const snapDir = path.join(tmpDir, 'out/snapshots')
    const cloudDir = path.join(tmpDir, 'out/cloud')
    fs.mkdirSync(path.join(tmpDir, 'audio'), { recursive: true })
    fs.mkdirSync(snapDir, { recursive: true })
    fs.mkdirSync(cloudDir, { recursive: true })

    fs.writeFileSync(path.join(tmpDir, 'show.toon.json'), JSON.stringify({ slug, title: 'ทดสอบ', engine: 'remix3d', beats: [], shots: [] }))
    const buildId = computeBuildId(tmpDir)
    assert.equal(buildId.length, 12)
    assert.equal(computeBuildId(tmpDir), buildId)

    const pyCode = generateCloudRenderPython({ slug, title: 'ทดสอบ', buildId, width: 1080, height: 1920, fps: 30 })
    assert.ok(pyCode.includes(`SLUG = ${JSON.stringify(slug)}`))
    assert.ok(pyCode.includes(`BUILD_ID = ${JSON.stringify(buildId)}`))
    assert.ok(pyCode.includes('import cv2'))
    assert.ok(!/ffmpeg/i.test(pyCode.replace(/ZERO ffmpeg|NO ffmpeg/gi, '')))

    const pyPath = path.join(cloudDir, `render_${slug}.py`)
    const zipPath = path.join(cloudDir, `CLOUD_BUNDLE_${slug}.zip`)
    const snapName = '01_hook.jpg'
    fs.writeFileSync(pyPath, pyCode)
    fs.writeFileSync(zipPath, 'dummy-zip-bytes')
    fs.writeFileSync(path.join(snapDir, snapName), 'dummy-jpg')

    const pyChk = spawnSync('python3', ['-m', 'py_compile', pyPath], { encoding: 'utf8' })
    assert.equal(pyChk.status, 0, pyChk.stderr)

    const manifest = {
      slug,
      title: 'ทดสอบ',
      buildId,
      engine: 'remix3d',
      snapshotFiles: [snapName],
      pythonScript: `render_${slug}.py`,
      pythonSha256: sha256File(pyPath),
      bundleZip: `CLOUD_BUNDLE_${slug}.zip`,
      bundleSha256: sha256File(zipPath),
    }
    fs.writeFileSync(path.join(snapDir, 'VERIFY_MANIFEST.json'), JSON.stringify(manifest))
    fs.writeFileSync(path.join(cloudDir, 'VERIFY_MANIFEST.json'), JSON.stringify(manifest))

    // Valid pack passes
    assert.equal(verifyCloudPackIntegrity(tmpDir).buildId, buildId)

    // Mismatched BUILD_ID inside Python script must be rejected
    fs.writeFileSync(pyPath, pyCode.replace(buildId, 'deadbeef0000'))
    assert.throws(() => verifyCloudPackIntegrity(tmpDir), /SLUG\/BUILD_ID|SHA-256/)

    // Restore Python script, modify show.toon.json -> stale snapshot rejection
    fs.writeFileSync(pyPath, pyCode)
    fs.writeFileSync(path.join(tmpDir, 'show.toon.json'), JSON.stringify({ slug, title: 'แก้ไขบทแล้ว', engine: 'remix3d', beats: [], shots: [] }))
    assert.throws(() => verifyCloudPackIntegrity(tmpDir), /Stale cloud pack/)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('muxCloudVideoWithAudio combines synthetic silent MP4 and WAV into dual-stream final.mp4', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkboil-mux-'))
  try {
    const showDir = path.join(tmpDir, 'shows/sample-mux')
    fs.mkdirSync(path.join(showDir, 'audio'), { recursive: true })
    fs.writeFileSync(path.join(showDir, 'show.toon.json'), JSON.stringify({ slug: 'sample-mux', engine: 'remix3d' }))

    const silentMp4 = path.join(tmpDir, 'silent_sample-mux.mp4')
    const mixWav = path.join(showDir, 'audio/mix.wav')

    const vGen = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x1e2436:s=540x960:r=24:d=1', '-c:v', 'libx264', silentMp4], { encoding: 'utf8' })
    assert.equal(vGen.status, 0, vGen.stderr)
    const aGen = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=1', mixWav], { encoding: 'utf8' })
    assert.equal(aGen.status, 0, aGen.stderr)

    const res = await muxCloudVideoWithAudio({ studioRoot: tmpDir, showDir, videoPath: silentMp4 })
    assert.ok(fs.existsSync(res.finalMp4))
    const types = (res.probe.streams || []).map((s) => s.codec_type)
    assert.ok(types.includes('video'), 'Expected video stream in final.mp4')
    assert.ok(types.includes('audio'), 'Expected audio stream in final.mp4')
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('PC / GitHub handoff prepares job, enforces BUILD_ID approval integrity, and builds PUBLISH_METADATA', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'inkboil-pc-'))
  try {
    const slug = 'pc-test-ep'
    const showDir = path.join(tmpRoot, 'shows', slug)
    const snapDir = path.join(showDir, 'out/snapshots')
    fs.mkdirSync(path.join(showDir, 'audio'), { recursive: true })
    fs.mkdirSync(snapDir, { recursive: true })
    fs.writeFileSync(path.join(snapDir, '01_hook.jpg'), 'fake-snap')

    const spec = {
      slug,
      engine: 'remix3d',
      title: 'ถ้าสมมุติว่า แมวครองโลก',
      coverTitle: 'ถ้าสมมุติว่า...',
      coverSub: 'แมวฉลาดเกินไปแล้ว!',
      beats: [{ line: 'ถ้าสมมุติว่า แมวแอบเขียนโค้ดตอนกลางคืนล่ะ?!' }],
      shots: [],
    }
    fs.writeFileSync(path.join(showDir, 'show.toon.json'), JSON.stringify(spec, null, 2))

    const prep = await preparePcJob({ studioRoot: tmpRoot, showDir, profile: 'pc-ultra', skipSnapshots: true })
    assert.equal(prep.targetProfile, 'pc-ultra')
    assert.ok(fs.existsSync(prep.jobPath))
    assert.ok(fs.existsSync(prep.publishPath))

    const jobBefore = verifyPcJobIntegrity(showDir)
    assert.equal(jobBefore.status, 'pending-approval')

    const pub = JSON.parse(fs.readFileSync(prep.publishPath, 'utf8'))
    assert.ok(pub.platforms.youtubeShorts.title.includes('#Shorts'))
    assert.ok(pub.platforms.tiktok.hashtags.length >= 3)
    assert.ok(pub.platforms.instagramReels.hashtags.length >= 2)

    const pushed = await approveAndPushPcJob({ studioRoot: tmpRoot, showDir, dryRun: true })
    assert.equal(pushed.job.status, 'approved-for-pc-render')
    const queue = JSON.parse(fs.readFileSync(path.join(tmpRoot, 'pc-queue/QUEUE.json'), 'utf8'))
    assert.equal(queue.jobs[0].status, 'approved-for-pc-render')

    // Mutating show.toon.json must fail verifyPcJobIntegrity
    spec.title = 'แก้บททีหลังโดยไม่พรีวิวใหม่'
    fs.writeFileSync(path.join(showDir, 'show.toon.json'), JSON.stringify(spec, null, 2))
    assert.throws(() => verifyPcJobIntegrity(showDir), /Stale PC job/)

    const directMeta = buildPublishMetadata(spec, slug)
    assert.equal(directMeta.slug, slug)

    // Monorepo git root resolution check
    const monorepoRoot = path.resolve('..')
    if (fs.existsSync(path.join(monorepoRoot, '.git'))) {
      assert.equal(resolveGitTopLevel(path.resolve('.')), monorepoRoot)
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  }
})
