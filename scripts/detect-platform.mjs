#!/usr/bin/env node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SELF = fileURLToPath(import.meta.url)

function resolveChromePath(platform) {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH
  }
  const candidates =
    platform === 'termux'
      ? [
          '/data/data/com.termux/files/usr/bin/chromium-browser',
          '/data/data/com.termux/files/usr/bin/chromium',
        ]
      : platform === 'win32'
        ? [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
            'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
            path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
          ]
        : platform === 'darwin'
          ? [
              '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
              '/Applications/Chromium.app/Contents/MacOS/Chromium',
            ]
          : [
              '/usr/bin/google-chrome',
              '/usr/bin/chromium',
              '/usr/bin/chromium-browser',
              '/snap/bin/chromium',
            ]
  return candidates.find((p) => fs.existsSync(p))
}

export function detectPlatform(profileOverride = 'auto') {
  const isTermuxEnv =
    Boolean(process.env.TERMUX_VERSION) ||
    process.platform === 'android' ||
    fs.existsSync('/data/data/com.termux/files/usr/bin/chromium-browser')

  const osType = isTermuxEnv ? 'termux' : process.platform
  const profile =
    profileOverride === 'termux' || profileOverride === 'pc'
      ? profileOverride
      : isTermuxEnv
        ? 'termux'
        : 'pc'

  const executablePath = resolveChromePath(osType)

  if (profile === 'termux') {
    return {
      osType,
      profile: 'termux',
      arch: process.arch,
      cpuCount: os.cpus().length,
      executablePath,
      env: {
        ...process.env,
        LIBGL_ALWAYS_SOFTWARE: '1',
        GALLIUM_DRIVER: 'llvmpipe',
        LP_NUM_THREADS: String(process.env.LP_NUM_THREADS ?? '3'),
        NO_AT_BRIDGE: '1',
        DBUS_SESSION_BUS_ADDRESS: '/dev/null',
      },
      args: [
        '--no-sandbox',
        '--no-zygote',
        '--disable-dev-shm-usage',
        '--renderer-process-limit=1',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-sync',
        '--no-first-run',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--use-gl=angle',
        '--use-angle=gles-egl',
        '--enable-unsafe-swiftshader',
        '--autoplay-policy=no-user-gesture-required',
      ],
      defaults: {
        fps: 20,
        glScale: 0.75,
        aa: 0,
        shadow: 1024,
        workers: 2,
        batchSize: 25,
        ffmpegThreads: 1,
      },
    }
  }

  return {
    osType,
    profile: 'pc',
    arch: process.arch,
    cpuCount: os.cpus().length,
    executablePath,
    env: { ...process.env },
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
    defaults: {
      fps: 30,
      glScale: 1.0,
      aa: 1,
      shadow: 2048,
      workers: 4,
      batchSize: 60,
      ffmpegThreads: 0,
    },
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const override = process.argv[2] || 'auto'
  const info = detectPlatform(override)
  const printable = { ...info, env: { ...info.env, PATH: '[omitted]' } }
  console.log(JSON.stringify(printable, null, 2))
}
