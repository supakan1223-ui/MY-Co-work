#!/usr/bin/env node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, '.agents', 'skills', 'inkboil-studio')
const DEST = path.join(os.homedir(), '.gemini', 'config', 'skills', 'inkboil-studio')

if (!fs.existsSync(path.join(SRC, 'SKILL.md'))) {
  throw new Error(`Missing source skill at ${SRC}`)
}

fs.mkdirSync(path.dirname(DEST), { recursive: true })
fs.cpSync(SRC, DEST, { recursive: true, force: true })
console.log(`Installed global skill: ${DEST}`)
