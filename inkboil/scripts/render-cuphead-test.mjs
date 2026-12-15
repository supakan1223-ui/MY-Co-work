#!/usr/bin/env node
// Standalone 1080x1920 Pure-Code Cuphead Watercolor Still Renderer
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPlatformProfile } from '../pipeline/platform.mjs'

const STUDIO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TEST_DIR = path.join(STUDIO_ROOT, 'shows', 'cuphead-test')
const OUT_COPY = '/storage/emulated/0/Download/ANIMATION/output/cuphead_code_watercolor.jpg'
fs.mkdirSync(TEST_DIR, { recursive: true })

const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { margin: 0; padding: 0; }
    html, body { width: 1080px; height: 1920px; overflow: hidden; background: #140c08; }
    canvas { display: block; width: 1080px; height: 1920px; }
  </style>
</head>
<body>
  <canvas id="c" width="1080" height="1920"></canvas>
  <script type="module">
    import { renderPureCodeWatercolorCuphead } from '../../core/watercolor-engine.mjs';
    const c = document.getElementById('c');
    renderPureCodeWatercolorCuphead(c);
    window.__grab = () => c.toDataURL('image/jpeg', 0.95);
    window.__ready = true;
  </script>
</body>
</html>`
fs.writeFileSync(path.join(TEST_DIR, 'index.html'), html)

const MIME = { '.html': 'text/html; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8' }
const srv = http.createServer((req, res) => {
  const clean = decodeURIComponent((req.url || '/').split('?')[0])
  const abs = path.normalize(path.join(STUDIO_ROOT, clean))
  if (!abs.startsWith(STUDIO_ROOT) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
    res.writeHead(404).end('Not found')
    return
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(abs)] || 'application/octet-stream' })
  fs.createReadStream(abs).pipe(res)
})
const port = await new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv.address().port)))
const cdpPort = await new Promise((r) => {
  const s = net.createServer()
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)) })
})

const plat = getPlatformProfile('auto')
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'cuphead-wc-cdp-'))
const proc = spawn(plat.executablePath, [
  ...plat.launchArgs,
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userData}`,
  '--window-size=1080,1920',
  'about:blank',
], { stdio: 'ignore' })

let ws = null
try {
  let target = null
  const t0 = Date.now()
  while (Date.now() - t0 < 15000) {
    try {
      const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`)
      if (res.ok) {
        target = (await res.json()).find((x) => x.type === 'page' && x.webSocketDebuggerUrl)
        if (target) break
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  if (!target) throw new Error('Timed out waiting for Chromium CDP')

  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true })
    ws.addEventListener('error', rej, { once: true })
  })

  let nid = 1
  const pending = new Map()
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data.toString())
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id)
      pending.delete(m.id)
      m.error ? rej(new Error(m.error.message)) : res(m.result)
    }
  })
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = nid++
    pending.set(id, { res, rej })
    ws.send(JSON.stringify({ id, method, params }))
  })
  const evEval = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result?.value
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/shows/cuphead-test/index.html` })
  await evEval(`new Promise((res, rej) => {
    const t = Date.now();
    const wait = () => window.__ready ? res(true) : (Date.now() - t > 25000 ? rej(new Error('timeout')) : setTimeout(wait, 40));
    wait();
  })`)

  const dataUrl = await evEval(`window.__grab()`)
  const jpgBuf = Buffer.from(dataUrl.split(',')[1], 'base64')
  const outJpg = path.join(TEST_DIR, 'cuphead_code_watercolor.jpg')
  fs.writeFileSync(outJpg, jpgBuf)

  fs.mkdirSync(path.dirname(OUT_COPY), { recursive: true })
  fs.copyFileSync(outJpg, OUT_COPY)
  console.log(`Rendered 1080x1920 Pure-Code Watercolor Cuphead -> ${outJpg} (${jpgBuf.length} bytes) & ${OUT_COPY}`)
} finally {
  try { ws?.close() } catch {}
  try { proc.kill('SIGKILL') } catch {}
  try { fs.rmSync(userData, { recursive: true, force: true }) } catch {}
  srv.close()
}
