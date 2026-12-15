#!/usr/bin/env node
// Cross-platform 1-command PC render script for "The Tomorrow Payphone"
// Usage: node pc-render.mjs [--fps 30] [--workers 4] [--size 1080x1920] [--angle default]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJ = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.resolve(PROJ, '..', 'lib');

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d;
};

const FPS = opt('--fps', '30');
const WORKERS = opt('--workers', '4');
const SIZE = opt('--size', '1080x1920');
const FORCED_ANGLE = opt('--angle', null);

function run(cmd, argv, { cwd = LIB, env = process.env, shell = false, allowFail = false } = {}) {
  const r = spawnSync(cmd, argv, { cwd, env, stdio: 'inherit', shell });
  if (!allowFail && r.status !== 0) {
    throw new Error(`${cmd} ${argv.join(' ')} exited with code ${r.status}`);
  }
  return r;
}

// 1. Check Node 20+ and ffmpeg
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor < 20) {
  console.error(`Error: Node.js 20+ required (found ${process.versions.node}).`);
  process.exit(1);
}
const ffCheck = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
if (ffCheck.status !== 0) {
  console.error('Error: ffmpeg not found on PATH. Install ffmpeg and re-run.');
  process.exit(1);
}

// 2. Install Node deps & Chromium headless shell inside ../lib if missing
const hasPw = fs.existsSync(path.join(LIB, 'node_modules', 'playwright-core'));
const hasThree = fs.existsSync(path.join(LIB, 'node_modules', 'three'));
if (!hasPw || !hasThree) {
  console.log('Installing Node dependencies (playwright-core, three) into ../lib ...');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  run(npmCmd, ['install', '--no-audit', '--no-fund', '--loglevel=error'], {
    cwd: LIB,
    shell: process.platform === 'win32',
  });
}

console.log('Ensuring Playwright chromium-headless-shell is installed...');
run('node', ['node_modules/playwright-core/cli.js', 'install', 'chromium-headless-shell'], { cwd: LIB });

// 3. Probe 1 frame to choose working WebGL backend
const probeDir = path.join(PROJ, 'out', '_probe');
fs.mkdirSync(probeDir, { recursive: true });
const candidates = FORCED_ANGLE ? [FORCED_ANGLE] : ['default', 'swiftshader'];
let angle = null;
for (const cand of candidates) {
  console.log(`Probing WebGL with LEMO_ANGLE=${cand}...`);
  const r = run(
    'node',
    ['core/render/still.mjs', PROJ, '4.2', '--size', SIZE, '--out', probeDir],
    { cwd: LIB, env: { ...process.env, LEMO_ANGLE: cand }, allowFail: true }
  );
  if (r.status === 0) {
    angle = cand;
    break;
  }
}
fs.rmSync(probeDir, { recursive: true, force: true });
if (!angle) {
  console.error('WebGL failed in all probe modes. Try passing --angle gl or --angle swiftshader.');
  process.exit(1);
}
console.log(`WebGL ready (LEMO_ANGLE=${angle}).`);

// 4. Render full video
const videoMp4 = path.join(PROJ, 'out', 'video.mp4');
console.log(`Rendering full video (${SIZE}, ${FPS} fps, ${WORKERS} workers)...`);
run(
  'node',
  ['core/render/video.mjs', PROJ, '--size', SIZE, '--fps', FPS, '--workers', WORKERS, '--out', videoMp4],
  { cwd: LIB, env: { ...process.env, LEMO_ANGLE: angle } }
);

// 5. Mux video + pre-mastered -14 LUFS audio
const masterAudio = path.join(PROJ, 'out', 'mix_master.m4a');
const mixWav = path.join(PROJ, 'out', 'mix.wav');
const finalMp4 = path.join(PROJ, 'the-tomorrow-payphone.mp4');

if (fs.existsSync(masterAudio)) {
  console.log('Muxing video with pre-mastered -14 LUFS audio (out/mix_master.m4a)...');
  run(
    'ffmpeg',
    [
      '-y', '-loglevel', 'error',
      '-i', videoMp4, '-i', masterAudio,
      '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart',
      finalMp4,
    ],
    { cwd: PROJ }
  );
} else if (fs.existsSync(mixWav)) {
  console.log('Muxing video with out/mix.wav via core/render/mux.sh...');
  run('sh', ['core/render/mux.sh', videoMp4, mixWav, finalMp4, FPS, '0'], { cwd: LIB });
} else {
  console.error('Error: neither out/mix_master.m4a nor out/mix.wav found.');
  process.exit(1);
}

const sizeMB = (fs.statSync(finalMp4).size / (1024 * 1024)).toFixed(2);
console.log(`\nDONE! Render complete (${sizeMB} MB):`);
console.log(`  MP4: ${finalMp4}`);
console.log(`  SRT: ${path.join(PROJ, 'subtitles.srt')}`);
