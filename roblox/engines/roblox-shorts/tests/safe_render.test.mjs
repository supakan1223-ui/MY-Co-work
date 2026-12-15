import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ENGINE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MOD = pathToFileURL(path.join(ENGINE_ROOT, 'scripts', 'safe_render.mjs')).href

test('planChunks covers [0, totalFrames) with zero gaps and zero overlaps', async () => {
  const { planChunks } = await import(MOD)
  const chunks = planChunks(100, 30)
  assert.deepEqual(chunks, [
    { index: 0, start: 0, end: 30 },
    { index: 1, start: 30, end: 60 },
    { index: 2, start: 60, end: 90 },
    { index: 3, start: 90, end: 100 },
  ])
})

test('halveChunkFrames halves cleanly and respects minimum floor', async () => {
  const { halveChunkFrames } = await import(MOD)
  assert.equal(halveChunkFrames(60, 15), 30)
  assert.equal(halveChunkFrames(20, 15), 15)
  assert.equal(halveChunkFrames(15, 15), 15)
})

test('readMemAvailableMB returns a positive number on Linux/Android/PC', async () => {
  const { readMemAvailableMB } = await import(MOD)
  const mb = readMemAvailableMB()
  assert.ok(Number.isFinite(mb) && mb > 100, `Expected >100 MB, got ${mb}`)
})
