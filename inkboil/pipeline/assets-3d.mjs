// Polyfork 3D Asset Fetcher & Catalog Manager for Inkboil Studio
// Usage:
//   node pipeline/assets-3d.mjs search <words> [--class prop|animal|building|vehicle]
//   node pipeline/assets-3d.mjs kits [words]
//   node pipeline/assets-3d.mjs kit <kit-id>
//   node pipeline/assets-3d.mjs get <id...>
//   node pipeline/assets-3d.mjs list
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const STUDIO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const MODELS_DIR = path.join(STUDIO_ROOT, 'assets', 'models')
export const INDEX_PATH = path.join(MODELS_DIR, 'index.json')
const API = 'https://polyfork.dev/api'
const HEADERS = { 'user-agent': 'inkboil-studio/2.0 (stylized 3D cel animation toolkit)' }

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function fetchWithRetry(url, as = 'json') {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: HEADERS })
    if (res.status === 429 || res.status >= 500) {
      await sleep(1200 * 2 ** attempt)
      continue
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`)
    }
    return as === 'json' ? res.json() : Buffer.from(await res.arrayBuffer())
  }
  throw new Error(`Exceeded retries fetching ${url}`)
}

export function readModelIndex(modelsDir = MODELS_DIR) {
  const idxPath = path.join(modelsDir, 'index.json')
  if (!fs.existsSync(idxPath)) return {}
  return JSON.parse(fs.readFileSync(idxPath, 'utf8'))
}

function writeModelIndex(idx, modelsDir = MODELS_DIR) {
  fs.mkdirSync(modelsDir, { recursive: true })
  fs.writeFileSync(path.join(modelsDir, 'index.json'), JSON.stringify(idx, null, 2))
}

export async function searchAssets(query, { assetClass = null, limit = 12 } = {}) {
  const params = new URLSearchParams({
    q: String(query || '').trim(),
    free: '1',
    per_page: String(limit),
  })
  if (assetClass) params.set('class', assetClass)
  const data = await fetchWithRetry(`${API}/assets?${params}`)
  return data.assets || []
}

export async function listKits(filterWords = []) {
  const data = await fetchWithRetry(`${API}/kits`)
  const kits = data.kits || data || []
  const words = filterWords.map((w) => String(w).toLowerCase()).filter(Boolean)
  if (!words.length) return kits
  return kits.filter((k) => words.some((w) => `${k.id} ${k.title}`.toLowerCase().includes(w)))
}

export async function getKit(kitId) {
  return fetchWithRetry(`${API}/kits/${encodeURIComponent(kitId)}`)
}

export async function downloadAssets(ids, { modelsDir = MODELS_DIR, force = false } = {}) {
  fs.mkdirSync(modelsDir, { recursive: true })
  const idx = readModelIndex(modelsDir)
  const results = []
  for (const id of ids) {
    const cleanId = String(id || '').trim()
    if (!cleanId) continue
    const outPath = path.join(modelsDir, `${cleanId}.glb`)
    const meta = await fetchWithRetry(`${API}/assets/${encodeURIComponent(cleanId)}`)
    if (force || !fs.existsSync(outPath) || fs.statSync(outPath).size < 1024) {
      const glbUrl = meta.download?.glb || `https://polyfork.dev/cdn/${cleanId}.glb`
      const buf = await fetchWithRetry(glbUrl, 'buffer')
      if (!buf || buf.length < 1024) {
        throw new Error(`Downloaded GLB too small for ${cleanId}`)
      }
      fs.writeFileSync(outPath, buf)
      await sleep(180)
    }
    idx[cleanId] = {
      title: meta.title || cleanId,
      class: meta.class || 'prop',
      kit: meta.kit || null,
      size_m: meta.size_m || null,
      rigged_parts: meta.rigged_parts || {},
      description: meta.description || '',
      bytes: fs.statSync(outPath).size,
    }
    results.push({ id: cleanId, path: outPath, ...idx[cleanId] })
  }
  writeModelIndex(idx, modelsDir)
  return results
}

export function listLocalAssets(modelsDir = MODELS_DIR) {
  const idx = readModelIndex(modelsDir)
  return Object.entries(idx).map(([id, info]) => ({
    id,
    exists: fs.existsSync(path.join(modelsDir, `${id}.glb`)),
    ...info,
  }))
}

export async function runAssetsCli(argv = process.argv.slice(2)) {
  const cmd = argv[0]
  const opt = (flag, fallback = null) => {
    const i = argv.indexOf(flag)
    return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback
  }
  const args = argv.slice(1).filter((w, i, arr) => !w.startsWith('--') && !(arr[i - 1] || '').startsWith('--'))

  if (cmd === 'search') {
    const assets = await searchAssets(args.join(' '), {
      assetClass: opt('--class'),
      limit: Number(opt('--n', 12)),
    })
    if (!assets.length) {
      console.log(`No Polyfork assets found for "${args.join(' ')}"`)
      return
    }
    for (const a of assets) {
      console.log(`${String(a.id).padEnd(42)} ${a.title} · ${a.class} · ${a.triangles} tris${a.kit ? ' · kit ' + a.kit : ''}`)
    }
  } else if (cmd === 'kits') {
    const kits = await listKits(args)
    for (const k of kits) {
      console.log(`${String(k.id).padEnd(42)} ${k.title}`)
    }
  } else if (cmd === 'kit') {
    if (!args[0]) throw new Error('Specify <kit-id>')
    const kit = await getKit(args[0])
    console.log(kit.title || args[0])
    for (const p of kit.parts || kit.assets || []) {
      console.log(`  ${String(p.id).padEnd(42)} ${p.title} · ${p.class || ''} · ${p.triangles} tris`)
    }
  } else if (cmd === 'get') {
    if (!args.length) throw new Error('Specify one or more asset IDs')
    const downloaded = await downloadAssets(args)
    for (const d of downloaded) {
      const s = d.size_m ? `${d.size_m.x}x${d.size_m.y}x${d.size_m.z}m` : ''
      const rig = Object.keys(d.rigged_parts || {})
      console.log(`✓ ${d.id} · ${d.title} · ${(d.bytes / 1024).toFixed(1)} KB ${s}${rig.length ? ' · rigged: ' + rig.slice(0, 6).join(', ') + (rig.length > 6 ? '...' : '') : ''}`)
    }
  } else if (cmd === 'list') {
    const items = listLocalAssets()
    if (!items.length) {
      console.log('No local 3D models cached yet.')
      return
    }
    for (const item of items) {
      const s = item.size_m ? `${item.size_m.x}x${item.size_m.y}x${item.size_m.z}m` : ''
      console.log(`${item.exists ? '✓' : '✗'} ${item.id.padEnd(36)} ${item.title} · ${(item.bytes / 1024).toFixed(1)} KB ${s}`)
    }
  } else {
    console.log(`Inkboil 3D Assets CLI (Polyfork)
Usage:
  node pipeline/assets-3d.mjs search <words> [--class prop|animal|building|vehicle] [--n 12]
  node pipeline/assets-3d.mjs kits [words]
  node pipeline/assets-3d.mjs kit <kit-id>
  node pipeline/assets-3d.mjs get <id> [<id> ...]
  node pipeline/assets-3d.mjs list`)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runAssetsCli().catch((err) => {
    console.error(err.message || err)
    process.exit(1)
  })
}
