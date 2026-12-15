#!/usr/bin/env node
// Universal HTML-Preview-First generator for a story folder.
// Usage:
//   node scripts/build-preview-html.mjs --story <story-dir>
//   node scripts/build-preview-html.mjs --self-test
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const SELF = fileURLToPath(import.meta.url)

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderPreviewHtml(story, assets = {}) {
  const title = story.title || 'Untitled Roblox Story'
  const engine = story.engine || 'roblox-reels'
  const tone = story.tone || 'mystery-twist'
  const rule = story.rule || ''
  const twist = story.twist || ''
  const planted = Array.isArray(story.plantedDetails) ? story.plantedDetails : []
  const beats = Array.isArray(story.beats) ? story.beats : []
  const timingLines = assets.timing?.lines || []
  const duration = assets.timing?.duration ?? beats.reduce((s, b) => s + Number(b.seconds || 2.5), 0)

  const stillsHtml = (assets.stills || []).length
    ? `<div class="stills-grid">${assets.stills
        .map(
          (rel) =>
            `<figure class="still-card"><img src="${esc(rel)}" alt="${esc(path.basename(rel))}" loading="lazy" /><figcaption>${esc(path.basename(rel))}</figcaption></figure>`
        )
        .join('\n')}</div>`
    : '<p class="muted">ยังไม่มีภาพ Keyframe Stills (สร้างด้วย <code>--stills</code> เพื่อตรวจมุมกล้องก่อนเรนเดอร์จริง)</p>'

  const videoHtml = assets.videoRel
    ? `<div class="video-wrap"><video controls playsinline preload="metadata" src="${esc(assets.videoRel)}"></video></div>`
    : ''

  const audioHtml = assets.audioRel
    ? `<div class="audio-box"><span class="label">เสียงพากย์ไทย (Voiceover):</span><audio controls src="${esc(assets.audioRel)}"></audio></div>`
    : '<p class="muted">ยังไม่มีไฟล์เสียง <code>voice/voice.mp3</code></p>'

  const plantedHtml = planted.length
    ? `<ul>${planted.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`
    : '<p class="muted">ไม่มีรายละเอียดที่ระบุไว้</p>'

  const rowsHtml = beats
    .map((b, i) => {
      const tLine = timingLines[i]
      const timeStr = tLine ? `${tLine.start.toFixed(2)}s – ${tLine.end.toFixed(2)}s` : `${b.seconds ?? '-'}s`
      const text = b.line || b.text || ''
      const shot = b.shot || b.camera || b.note || '-'
      const sticker = b.sticker || '-'
      return `<tr><td>#${i + 1}</td><td class="mono">${esc(timeStr)}</td><td>${esc(text)}</td><td class="muted">${esc(shot)}</td><td><span class="badge">${esc(sticker)}</span></td></tr>`
    })
    .join('\n')

  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>HTML Preview — ${esc(title)}</title>
<style>
  :root { --bg:#0c0f17; --card:#151a26; --border:#262e42; --text:#eef2ff; --muted:#98a2b8; --accent:#ffd21f; --pink:#ff5fb0; --blue:#39a7ff; }
  * { box-sizing:border-box; }
  body { margin:0; padding:20px 14px 48px; background:radial-gradient(circle at top,#171e30 0%,var(--bg) 55%); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans Thai",sans-serif; line-height:1.55; }
  .wrap { max-width:1080px; margin:0 auto; display:grid; gap:16px; }
  .card { background:var(--card); border:1.5px solid var(--border); border-radius:16px; padding:16px 18px; }
  h1 { margin:0 0 6px; font-size:clamp(20px,4vw,28px); }
  h2 { margin:0 0 10px; font-size:17px; color:var(--accent); }
  .meta { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px; }
  .badge { display:inline-block; font-size:12px; font-weight:700; padding:3px 10px; border-radius:999px; background:rgba(57,167,255,0.16); color:var(--blue); }
  .badge.pink { background:rgba(255,95,176,0.16); color:var(--pink); }
  .muted { color:var(--muted); font-size:13px; }
  .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; white-space:nowrap; }
  .audio-box { display:flex; flex-wrap:wrap; align-items:center; gap:12px; }
  audio { width:100%; max-width:460px; }
  .video-wrap { max-width:340px; aspect-ratio:9/16; background:#05070c; border-radius:12px; overflow:hidden; margin-bottom:12px; }
  video { width:100%; height:100%; object-fit:contain; }
  .stills-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; }
  .still-card { margin:0; background:#0e121b; border:1px solid var(--border); border-radius:12px; overflow:hidden; text-align:center; }
  .still-card img { width:100%; aspect-ratio:9/16; object-fit:cover; display:block; }
  .still-card figcaption { padding:6px; font-size:12px; color:var(--muted); }
  table { width:100%; border-collapse:collapse; font-size:14px; }
  th, td { text-align:left; padding:8px 10px; border-bottom:1px solid var(--border); vertical-align:top; }
  th { color:var(--muted); font-size:12px; text-transform:uppercase; }
  ul { margin:6px 0 0; padding-left:20px; }
  code { background:#0b0e16; padding:2px 6px; border-radius:6px; font-size:12px; }
</style>
</head>
<body>
<div class="wrap">
  <header class="card">
    <div class="meta">
      <span class="badge pink">HTML Preview Gate</span>
      <span class="badge">${esc(engine)}</span>
      <span class="badge">${esc(tone)}</span>
      <span class="badge">~${Number(duration).toFixed(1)}s (${beats.length} beats)</span>
    </div>
    <h1 style="margin-top:10px;">${esc(title)}</h1>
    ${rule ? `<p><strong>กฎของเมือง:</strong> ${esc(rule)}</p>` : ''}
  </header>

  <section class="card">
    <h2>1. ปมเรื่อง &amp; จุดหักมุม (Planted Details &amp; Twist)</h2>
    ${plantedHtml}
    ${twist ? `<p style="margin-top:10px;"><strong>หักมุม:</strong> ${esc(twist)}</p>` : ''}
  </section>

  <section class="card">
    <h2>2. เสียงพากย์ &amp; ภาพตัวอย่าง (Visual + Voice Check)</h2>
    ${audioHtml}
    <div style="margin-top:14px;">${videoHtml}${stillsHtml}</div>
  </section>

  <section class="card">
    <h2>3. บทพูดและแผนกล้องรายท่อน (Shot &amp; Script Plan)</h2>
    <table>
      <thead><tr><th>#</th><th>เวลา</th><th>บทพูด</th><th>มุมกล้อง / เหตุการณ์</th><th>สติกเกอร์</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </section>
</div>
</body>
</html>
`
}

function collectAssets(storyDir) {
  const voiceMp3 = path.join(storyDir, 'voice', 'voice.mp3')
  const timingJson = path.join(storyDir, 'voice', 'timing.json')
  const stillsDir = path.join(storyDir, 'stills')
  const files = fs.readdirSync(storyDir)
  const previewVid = files.find((f) => /^preview.*\.mp4$/i.test(f))

  const stills = fs.existsSync(stillsDir)
    ? fs.readdirSync(stillsDir)
        .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
        .sort()
        .map((f) => `stills/${f}`)
    : []

  return {
    audioRel: fs.existsSync(voiceMp3) ? 'voice/voice.mp3' : null,
    timing: fs.existsSync(timingJson) ? JSON.parse(fs.readFileSync(timingJson, 'utf8')) : null,
    videoRel: previewVid || null,
    stills,
  }
}

function selfTest() {
  const html = renderPreviewHtml(
    {
      title: 'Test Mystery Story',
      engine: 'roblox-reels',
      tone: 'mystery',
      rule: 'Do not turn around.',
      plantedDetails: ['Crack on wall', 'Silent clock'],
      twist: 'The friend in front has no mouth.',
      beats: [{ line: 'In this town, never turn around.', shot: 'Medium front hero', sticker: '???' }],
    },
    { stills: ['stills/f00010.jpg'], audioRel: 'voice/voice.mp3', timing: { duration: 3.2, lines: [{ start: 0, end: 3.2 }] } }
  )
  assert.ok(html.includes('<!doctype html>'), 'missing doctype')
  assert.ok(html.includes('HTML Preview Gate'), 'missing HTML Preview Gate badge')
  assert.ok(html.includes('Crack on wall'), 'missing planted detail')
  assert.ok(html.includes('The friend in front has no mouth.'), 'missing twist')
  assert.ok(html.includes('stills/f00010.jpg'), 'missing still')
  console.log('build-preview-html self-test passed')
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) {
    selfTest()
  } else {
    const idx = args.indexOf('--story')
    const storyArg = idx >= 0 ? args[idx + 1] : null
    if (!storyArg) {
      console.error('Usage: node scripts/build-preview-html.mjs --story <story-dir> | --self-test')
      process.exit(1)
    }
    const storyDir = path.resolve(storyArg)
    const story = JSON.parse(fs.readFileSync(path.join(storyDir, 'story.json'), 'utf8'))
    const html = renderPreviewHtml(story, collectAssets(storyDir))
    const outPath = path.join(storyDir, 'preview.html')
    fs.writeFileSync(outPath, html, 'utf8')
    console.log(`PREVIEW HTML READY: ${outPath}`)
  }
}
