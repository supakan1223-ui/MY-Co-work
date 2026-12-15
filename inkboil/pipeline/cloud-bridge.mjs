// Google Drive AI_BRIDGE/inkboil/ Sync + Snapshot/Bundle Integrity Verification Guard
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { computeBuildId, sha256File } from './cloud-pack.mjs'

export const BRIDGE_REMOTE = 'gdrive:AI_BRIDGE/inkboil'

function hasGdriveRemote() {
  const r = spawnSync('rclone', ['listremotes'], { encoding: 'utf8' })
  if (r.status !== 0) return false
  return (r.stdout || '').split(/\r?\n/).some((line) => line.trim() === 'gdrive:')
}

function runRclone(args) {
  const r = spawnSync('rclone', args, { encoding: 'utf8' })
  if (r.status !== 0) {
    throw new Error(`rclone ${args.join(' ')} failed (${r.status}): ${r.stderr || r.stdout}`)
  }
  return r.stdout || ''
}

function copyDirContents(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true })
  for (const name of fs.readdirSync(srcDir)) {
    const s = path.join(srcDir, name)
    const d = path.join(dstDir, name)
    if (fs.statSync(s).isFile()) fs.copyFileSync(s, d)
  }
}

export function verifyCloudPackIntegrity(showDir) {
  const snapDir = path.join(showDir, 'out/snapshots')
  const cloudDir = path.join(showDir, 'out/cloud')
  const snapVerifyPath = path.join(snapDir, 'VERIFY_MANIFEST.json')
  const cloudVerifyPath = path.join(cloudDir, 'VERIFY_MANIFEST.json')

  if (!fs.existsSync(snapVerifyPath) || !fs.existsSync(cloudVerifyPath)) {
    throw new Error(
      `Missing VERIFY_MANIFEST.json in snapshots/ or cloud/. Run "node pipeline/cli.mjs cloud-pack <slug>" first.`,
    )
  }

  const snapManifest = JSON.parse(fs.readFileSync(snapVerifyPath, 'utf8'))
  const cloudManifest = JSON.parse(fs.readFileSync(cloudVerifyPath, 'utf8'))

  if (snapManifest.buildId !== cloudManifest.buildId || snapManifest.slug !== cloudManifest.slug) {
    throw new Error(
      `Snapshot vs Cloud manifest mismatch! snapshots=(${snapManifest.slug}:${snapManifest.buildId}) cloud=(${cloudManifest.slug}:${cloudManifest.buildId})`,
    )
  }
  if (snapManifest.bundleSha256 !== cloudManifest.bundleSha256 || snapManifest.pythonSha256 !== cloudManifest.pythonSha256) {
    throw new Error('Snapshot vs Cloud SHA-256 mismatch — re-run cloud-pack before pushing.')
  }

  const liveBuildId = computeBuildId(showDir)
  if (liveBuildId !== cloudManifest.buildId) {
    throw new Error(
      `Stale cloud pack! show.toon.json or audio timing changed since snapshots were generated (live=${liveBuildId} vs packed=${cloudManifest.buildId}). Re-run "cloud-pack" first so snapshots match the render script.`,
    )
  }

  for (const fname of cloudManifest.snapshotFiles || []) {
    if (!fs.existsSync(path.join(snapDir, fname))) {
      throw new Error(`Missing separate snapshot file: ${path.join(snapDir, fname)}`)
    }
  }

  const pyPath = path.join(cloudDir, cloudManifest.pythonScript)
  if (!fs.existsSync(pyPath)) throw new Error(`Missing Python script: ${pyPath}`)
  const pySrc = fs.readFileSync(pyPath, 'utf8')
  if (!pySrc.includes(`BUILD_ID = ${JSON.stringify(cloudManifest.buildId)}`) || !pySrc.includes(`SLUG = ${JSON.stringify(cloudManifest.slug)}`)) {
    throw new Error(`Python script ${pyPath} does not embed expected SLUG/BUILD_ID — refusing to push wrong script!`)
  }
  if (sha256File(pyPath) !== cloudManifest.pythonSha256) {
    throw new Error(`SHA-256 mismatch on ${pyPath} — file was altered after cloud-pack.`)
  }

  const zipPath = path.join(cloudDir, cloudManifest.bundleZip)
  if (!fs.existsSync(zipPath)) throw new Error(`Missing bundle zip: ${zipPath}`)
  if (sha256File(zipPath) !== cloudManifest.bundleSha256) {
    throw new Error(`SHA-256 mismatch on ${zipPath} — bundle altered after cloud-pack.`)
  }

  return cloudManifest
}

function buildCliSkillsText() {
  return `# CLI_SKILLS — Inkboil Studio (Cuphead + Hollow Knight 9:16)
Bridge Folder: gdrive:AI_BRIDGE/inkboil/

========================================================================
SCHOOL / CLOUD WORKFLOW (NO-PC MODE)
========================================================================
1. Gemini writes a Thai "ถ้าสมมุติว่า..." script and uploads SCRIPT_<slug>.txt (or Google Doc)
   into Google Drive folder: AI_BRIDGE/inkboil/inbox/
2. Termux pulls the script, synthesizes bright child-like Thai voice (kid-bright) + foley,
   renders SEPARATE shot snapshots in snapshots/, pre-renders layered remix3d 3D plates +
   Thai HarfBuzz captions, and pushes a verified bundle to: AI_BRIDGE/inkboil/outbox/<slug>/
3. Gemini renders SILENT MP4/AVI on Cloud using ONLY Python (Pillow + NumPy + OpenCV, ZERO ffmpeg):
   - Use CLOUD_BUNDLE_<slug>.zip + render_<slug>.py from AI_BRIDGE/inkboil/outbox/<slug>/
   - Always verify VERIFY_MANIFEST.json buildId matches BUILD_ID inside render_<slug>.py
   - Run: python3 render_<slug>.py --out silent_<slug>.mp4
   - Upload silent_<slug>.mp4 to: AI_BRIDGE/inkboil/renders/
4. Termux runs bridge pull-renders + mux <slug> to merge silent video + audio/mix.wav via ffmpeg.

========================================================================
SCRIPT_<slug>.txt RECOMMENDED FORMAT
========================================================================
TITLE: ถ้าสมมุติว่า...
SLUG: my-episode-slug
VOICE: kid-bright
ENGINE: remix3d

BEATS:
1. [set: spotlight-stage | mood: cuphead-stage | actor: tabby-cat]
   Text: ถ้าสมมุติว่า...
2. [set: hollow-vault | mood: hollow-lantern | actor: tabby-cat | cloak: true]
   Text: ความจริงที่ซ่อนอยู่...
`
}

export async function runBridgeCli(subArgs = [], studioRoot) {
  const sub = subArgs[0] || 'status'
  const argSlug = subArgs[1] || null
  const bridgeRoot = path.join(studioRoot, 'bridge')
  const inboxDir = path.join(bridgeRoot, 'inbox')
  const outboxDir = path.join(bridgeRoot, 'outbox')
  const rendersDir = path.join(bridgeRoot, 'renders')
  const gdriveReady = hasGdriveRemote()

  if (sub === 'init') {
    fs.mkdirSync(inboxDir, { recursive: true })
    fs.mkdirSync(outboxDir, { recursive: true })
    fs.mkdirSync(rendersDir, { recursive: true })
    const skillsPath = path.join(outboxDir, 'CLI_SKILLS.txt')
    fs.writeFileSync(skillsPath, buildCliSkillsText())

    if (gdriveReady) {
      for (const folder of ['', '/inbox', '/outbox', '/renders']) {
        runRclone(['mkdir', `${BRIDGE_REMOTE}${folder}`])
      }
      runRclone(['copyto', skillsPath, `${BRIDGE_REMOTE}/CLI_SKILLS.txt`])
      console.log(`Initialized remote bridge at ${BRIDGE_REMOTE}/ (inbox, outbox, renders) and uploaded CLI_SKILLS.txt`)
    } else {
      console.log(`Initialized local bridge at ${bridgeRoot} (rclone remote "gdrive:" not configured — remote sync skipped)`)
    }
    return
  }

  if (sub === 'pull') {
    if (!gdriveReady) throw new Error('rclone remote "gdrive:" is not configured.')
    fs.mkdirSync(inboxDir, { recursive: true })
    runRclone(['copy', `${BRIDGE_REMOTE}/inbox`, inboxDir, '--drive-export-formats', 'txt'])
    const files = fs.readdirSync(inboxDir).sort()
    console.log(`Pulled ${files.length} file(s) into ${inboxDir}:`)
    for (const f of files) console.log(`  - ${f}`)
    return
  }

  if (sub === 'push') {
    if (!argSlug) throw new Error('Usage: node pipeline/cli.mjs bridge push <slug>')
    const showDir = path.join(studioRoot, 'shows', argSlug)
    const manifest = verifyCloudPackIntegrity(showDir)
    const snapSrc = path.join(showDir, 'out/snapshots')
    const cloudSrc = path.join(showDir, 'out/cloud')

    const stageOut = path.join(outboxDir, argSlug)
    fs.rmSync(stageOut, { recursive: true, force: true })
    copyDirContents(snapSrc, path.join(stageOut, 'snapshots'))
    fs.mkdirSync(stageOut, { recursive: true })
    for (const f of [manifest.bundleZip, manifest.pythonScript, 'VERIFY_MANIFEST.json', 'GEMINI_RUN_PROMPT.txt']) {
      fs.copyFileSync(path.join(cloudSrc, f), path.join(stageOut, f))
    }

    const statusLines = [
      `# CLI_STATUS — Inkboil Studio Cloud Bridge`,
      `Updated: ${new Date().toISOString()}`,
      `Latest Show: ${manifest.slug} ("${manifest.title}")`,
      `Build ID: ${manifest.buildId}`,
      `Engine: ${manifest.engine}`,
      `Bundle: outbox/${manifest.slug}/${manifest.bundleZip} (sha256=${manifest.bundleSha256})`,
      `Python Script: outbox/${manifest.slug}/${manifest.pythonScript} (pure Pillow+NumPy+OpenCV, NO ffmpeg)`,
      `Expected Output from Gemini: renders/${manifest.expectedSilentVideo}`,
      `Separate Snapshots (${manifest.snapshotFiles.length}):`,
      ...manifest.snapshotFiles.map((f) => `  - outbox/${manifest.slug}/snapshots/${f}`),
    ]
    const statusPath = path.join(outboxDir, 'CLI_STATUS.txt')
    fs.writeFileSync(statusPath, statusLines.join('\n') + '\n')

    if (!gdriveReady) throw new Error(`Verified locally (${manifest.buildId}), but rclone remote "gdrive:" is not configured for upload.`)
    runRclone(['mkdir', `${BRIDGE_REMOTE}/outbox/${argSlug}`])
    runRclone(['copy', stageOut, `${BRIDGE_REMOTE}/outbox/${argSlug}`])
    runRclone(['copyto', statusPath, `${BRIDGE_REMOTE}/CLI_STATUS.txt`])
    console.log(`Verified & pushed ${argSlug} (BUILD_ID=${manifest.buildId}, ${manifest.snapshotFiles.length} separate snapshots) -> ${BRIDGE_REMOTE}/outbox/${argSlug}`)
    return
  }

  if (sub === 'pull-renders') {
    if (!gdriveReady) throw new Error('rclone remote "gdrive:" is not configured.')
    fs.mkdirSync(rendersDir, { recursive: true })
    runRclone(['copy', `${BRIDGE_REMOTE}/renders`, rendersDir])
    const files = fs.readdirSync(rendersDir).sort()
    console.log(`Pulled ${files.length} render file(s) into ${rendersDir}:`)
    for (const f of files) console.log(`  - ${f}`)
    return
  }

  if (sub === 'status') {
    console.log(`Inkboil Cloud Bridge Status (remote: ${BRIDGE_REMOTE}, rclone=${gdriveReady ? 'ready' : 'unavailable'})`)
    if (fs.existsSync(inboxDir)) {
      console.log(`Local inbox (${inboxDir}): ${fs.readdirSync(inboxDir).join(', ') || '(empty)'}`)
    }
    if (fs.existsSync(rendersDir)) {
      console.log(`Local renders (${rendersDir}): ${fs.readdirSync(rendersDir).join(', ') || '(empty)'}`)
    }
    const showsRoot = path.join(studioRoot, 'shows')
    if (fs.existsSync(showsRoot)) {
      for (const d of fs.readdirSync(showsRoot).sort()) {
        const sd = path.join(showsRoot, d)
        if (!fs.existsSync(path.join(sd, 'out/cloud/VERIFY_MANIFEST.json'))) continue
        try {
          const m = verifyCloudPackIntegrity(sd)
          console.log(`  [PACKED OK] ${d} | BUILD_ID=${m.buildId} | snapshots=${m.snapshotFiles.length}`)
        } catch (err) {
          console.log(`  [STALE/BAD] ${d} | ${err.message}`)
        }
      }
    }
    if (gdriveReady) {
      const top = runRclone(['lsf', BRIDGE_REMOTE]).trim().split(/\r?\n/).filter(Boolean)
      console.log(`Remote ${BRIDGE_REMOTE}/ entries: ${top.join(', ') || '(empty)'}`)
    }
    return
  }

  throw new Error(`Unknown bridge subcommand "${sub}". Use: init | pull | push <slug> | pull-renders | status`)
}
