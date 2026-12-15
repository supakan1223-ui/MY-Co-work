import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('Thai Kanit fonts exist in fonts/', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'fonts', 'Kanit-Bold.ttf')), 'Kanit-Bold.ttf missing')
  assert.ok(fs.existsSync(path.join(ROOT, 'fonts', 'Kanit-Medium.ttf')), 'Kanit-Medium.ttf missing')
})

test('direct.js, soundtrack.mjs, engine.js do not use ASCII-only token stripping', () => {
  for (const rel of ['lib/blocky/direct.js', 'audio/soundtrack.mjs', 'engine.js']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    assert.equal(src.includes('[^a-z0-9'), false, `${rel} still contains ASCII-only [^a-z0-9] regex`)
  }
})

test('normalizeToken preserves Thai letters, tone/vowel marks, and digits', async () => {
  const { normalizeToken } = await import(pathToFileURL(path.join(ROOT, 'lib', 'blocky', 'thai.js')).href)
  assert.equal(normalizeToken('"เดี๋ยว!"'), 'เดี๋ยว')
  assert.equal(normalizeToken('โต๊ะยักษ์...'), 'โต๊ะยักษ์')
  assert.equal(normalizeToken('20'), '20')
  assert.equal(normalizeToken('Hello,'), 'hello')
})
