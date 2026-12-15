#!/usr/bin/env node
// Build per-beat Thai voiceover (temporary edge-tts OR user-supplied Google AI Studio WAVs)
// and emit timeline.json + cues.json as the single source of truth.
//
// Usage:
//   node scripts/build_voice.mjs --mode tts
//   node scripts/build_voice.mjs --audio /path/to/folder_or_file.wav
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJ = path.resolve(HERE, '..');
const VOICE_DIR = path.join(PROJ, 'voice');
fs.mkdirSync(VOICE_DIR, { recursive: true });

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d;
};
const AUDIO_ARG = opt('--audio', null);
const MODE = AUDIO_ARG ? 'audio' : opt('--mode', 'tts');
const VOICE = opt('--voice', 'th-TH-NiwatNeural');

const BEATS = [
  {
    id: 'b01',
    phase: 1,
    label: 'HOOK',
    set: 'alley',
    bpm: 108,
    prePause: 0.55,
    postPause: 0.45,
    rate: '+12%',
    pitch: '+2Hz',
    vo: 'ท้ายซอยบ้านฉันมีตู้โทรศัพท์เก่าอยู่หนึ่งตู้ สายไฟข้างล่างขาดวิ่นไปนานแล้ว แต่ทุกคืนตอนห้าทุ่มห้าสิบห้า มันจะดังขึ้น... และคนที่โทรมา ก็คือเสียงของฉันเองในวันพรุ่งนี้',
    chunks: [
      'ท้ายซอยบ้านฉันมีตู้โทรศัพท์เก่าอยู่หนึ่งตู้',
      'สายไฟข้างล่างขาดวิ่นไปนานแล้ว',
      'แต่ทุกคืนตอน 23:55 มันจะดังขึ้น...',
      'และคนที่โทรมา คือเสียงฉันในวันพรุ่งนี้',
    ],
  },
  {
    id: 'b02',
    phase: 1,
    label: 'ESCALATION 1',
    set: 'office',
    bpm: 120,
    prePause: 0.25,
    postPause: 0.35,
    rate: '+14%',
    pitch: '+2Hz',
    vo: 'ตอนแรกฉันนึกว่าโดนเพื่อนแกล้ง แต่สายจากอนาคตบอกเลขท้ายสองตัวงวดล่าสุดตรงเป๊ะทุกหลัก แถมยังเตือนล่วงหน้าว่าพรุ่งนี้หัวหน้าจะเรียกตรวจงานด่วนตอนเก้าโมงเช้า',
    chunks: [
      'ตอนแรกฉันนึกว่าโดนเพื่อนแกล้ง',
      'แต่สายจากอนาคตบอกเลขท้ายสองตัวตรงเป๊ะทุกหลัก',
      'แถมยังเตือนว่าพรุ่งนี้หัวหน้าจะเรียกตรวจงานด่วน 09:00',
    ],
  },
  {
    id: 'b03',
    phase: 1,
    label: 'ESCALATION 2',
    set: 'crosswalk',
    bpm: 126,
    prePause: 0.25,
    postPause: 0.35,
    rate: '+14%',
    pitch: '+3Hz',
    vo: 'ตลอดสองอาทิตย์ที่ผ่านมา ฉันใช้ชีวิตเหมือนคนโกงเกม รู้ล่วงหน้าทุกอย่าง ทั้งหลบรถบรรทุกที่พุ่งสาดน้ำใส่ทางม้าลาย หรือพกร่มวันที่พยากรณ์อากาศบอกว่าแดดจ้า',
    chunks: [
      'ตลอด 2 อาทิตย์ที่ผ่านมา ฉันใช้ชีวิตเหมือนคนโกงเกม',
      'รู้ล่วงหน้าทั้งหลบรถบรรทุกที่พุ่งสาดน้ำใส่ทางม้าลาย',
      'หรือพกร่มวันที่พยากรณ์อากาศบอกว่าแดดจ้า',
    ],
  },
  {
    id: 'b04',
    phase: 1,
    label: 'PROOF OF RULE',
    set: 'alley',
    bpm: 114,
    prePause: 0.30,
    postPause: 0.45,
    rate: '+10%',
    pitch: '+0Hz',
    vo: 'ฉันเคยพาไอ้ปอนด์เพื่อนสนิทมายืนฟังด้วยกันตอนห้าทุ่มห้าสิบห้า แต่พอมันหยิบหูโทรศัพท์ไปแนบหู กลับได้ยินแค่เสียงซ่า... สายจากพรุ่งนี้จะคุยกับเจ้าของเงาที่ยืนในตู้เท่านั้น',
    chunks: [
      'ฉันเคยพาไอ้ปอนด์มายืนฟังด้วยกันตอน 23:55',
      'แต่พอมันหยิบหูโทรศัพท์ กลับได้ยินแค่เสียงซ่า...',
      'สายจากพรุ่งนี้จะคุยกับเจ้าของเงาในตู้เท่านั้น',
    ],
  },
  {
    id: 'b05',
    phase: 2,
    label: 'MID-ACT WARNING',
    set: 'alley',
    bpm: 138,
    prePause: 0.75, // Real silence drop before warning
    postPause: 0.25,
    rate: '+18%',
    pitch: '+4Hz',
    vo: 'จนกระทั่งคืนนี้ ตอนฉันรับสายตามปกติ แทนที่จะเป็นเลขเด็ด เสียงของฉันในอนาคตกลับหอบหายใจรัวแล้วตะโกนใส่หูว่า... ฟังให้ดี คืนนี้ห้ามกลับเข้าห้องเด็ดขาด รีบหนีขึ้นไปซ่อนบนดาดฟ้าเดี๋ยวนี้!',
    chunks: [
      'จนกระทั่งคืนนี้ ตอนฉันรับสายตามปกติ',
      'แทนที่จะเป็นเลขเด็ด เสียงอนาคตกลับหอบหายใจรัว...',
      'ฟังให้ดี! คืนนี้ห้ามกลับเข้าห้องเด็ดขาด',
      'รีบหนีขึ้นไปซ่อนบนดาดฟ้าเดี๋ยวนี้!',
    ],
  },
  {
    id: 'b06',
    phase: 2,
    label: 'ESCAPE',
    set: 'stairwell',
    bpm: 146,
    prePause: 0.20,
    postPause: 0.45,
    rate: '+18%',
    pitch: '+3Hz',
    vo: 'ฉันไม่รู้ว่าเกิดอะไรขึ้น แต่ที่ผ่านมาอนาคตไม่เคยโกหกฉัน ฉันทิ้งร่มแล้ววิ่งสุดชีวิตกลับอพาร์ตเมนต์ พุ่งขึ้นบันไดหนีไฟตรงไปยังชั้นดาดฟ้าทันที',
    chunks: [
      'ฉันไม่รู้ว่าเกิดอะไรขึ้น แต่อนาคตไม่เคยโกหกฉัน',
      'ฉันทิ้งร่มแล้ววิ่งสุดชีวิตกลับอพาร์ตเมนต์',
      'พุ่งขึ้นบันไดหนีไฟตรงไปยังชั้นดาดฟ้าทันที',
    ],
  },
  {
    id: 'b07',
    phase: 3,
    label: 'FALSE HOPE',
    set: 'rooftop',
    bpm: 84,
    prePause: 0.45,
    postPause: 0.40,
    rate: '+4%',
    pitch: '-1Hz',
    vo: 'ฉันแอบหลบอยู่หลังแทงก์น้ำสแตนเลสขนาดใหญ่บนดาดฟ้า ตอนนั้นเวลาห้าทุ่มห้าสิบเก้านาที ฉันถอนหายใจโล่งอก คิดว่าตัวเองหนีพ้นอันตรายของวันพรุ่งนี้ได้สำเร็จแล้ว',
    chunks: [
      'ฉันแอบหลบหลังแทงก์น้ำสแตนเลสบนดาดฟ้า',
      'ตอนนั้นเวลา 23:59 น. ฉันถอนหายใจโล่งอก',
      'คิดว่าหนีพ้นอันตรายของวันพรุ่งนี้ได้สำเร็จแล้ว',
    ],
  },
  {
    id: 'b08',
    phase: 3,
    label: 'TWIST BUILD',
    set: 'rooftop',
    bpm: 72,
    prePause: 0.85, // Second real silence / breath before the timestamp twist
    postPause: 0.30,
    rate: '+2%',
    pitch: '-4Hz',
    vo: 'แต่แสงจากจอมือถือทำให้ฉันเพิ่งสังเกตเห็นรายละเอียดบนหน้าจอ... วันนี้คือวันที่สิบห้า แต่ประวัติสายเรียกเข้าเมื่อกี้ที่ตู้โทรศัพท์ มันไม่ได้ระบุว่าโทรมาจากวันที่สิบหก',
    chunks: [
      'แต่แสงจากจอมือถือทำให้ฉันสังเกตเห็นบางอย่าง...',
      'วันนี้คือวันที่ 15 แต่ประวัติสายเมื่อกี้ที่ตู้โทรศัพท์',
      'มันไม่ได้ระบุว่าโทรมาจากวันที่ 16',
    ],
  },
  {
    id: 'b09',
    phase: 4,
    label: 'CLIMAX REALIZATION',
    set: 'rooftop',
    bpm: 66,
    prePause: 0.35,
    postPause: 0.45,
    rate: '+0%',
    pitch: '-5Hz',
    vo: 'ตู้โทรศัพท์นั่นไม่ได้โทรมาจากวันพรุ่งนี้... แต่มันโทรมาจากเมื่อวาน และคนที่เพิ่งสั่งให้ฉันขึ้นมาบนดาดฟ้านี้ ก็คือตัวฉันในอดีตที่วางกับดักล่อเหยื่อเอาไว้เอง',
    chunks: [
      'ตู้โทรศัพท์นั่นไม่ได้โทรมาจากวันพรุ่งนี้...',
      'แต่มันโทรมาจากเมื่อวาน',
      'คนที่สั่งให้ฉันขึ้นมาบนดาดฟ้า คือตัวฉันในอดีตที่วางกับดักไว้เอง',
    ],
  },
  {
    id: 'b10',
    phase: 4,
    label: 'TWIST ENDING',
    set: 'rooftop',
    bpm: 60,
    prePause: 0.40,
    postPause: 1.35, // Footsteps stop -> whisper -> wrench strike -> cut to black
    rate: '-6%',
    pitch: '-7Hz',
    vo: 'แล้วเสียงฝีเท้าก็หยุดลงข้างหลังฉัน พร้อมเสียงของฉันเองที่กระซิบเบาๆ ว่า... ขอโทษนะ แต่ในเมืองนี้ มีพื้นที่ให้เราอยู่ได้แค่คนเดียว',
    chunks: [
      'แล้วเสียงฝีเท้าก็หยุดลงข้างหลังฉัน...',
      'ขอโทษนะ แต่ในเมืองนี้ มีพื้นที่ให้เราอยู่ได้แค่คนเดียว',
    ],
  },
];

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${argv.join(' ')} failed (${r.status}): ${(r.stderr || r.stdout || '').slice(0, 800)}`);
  }
  return r;
}

function durationSec(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]);
  const v = Number(r.stdout.trim());
  if (!Number.isFinite(v) || v <= 0) throw new Error(`Invalid duration for ${file}: ${r.stdout}`);
  return v;
}

const r3 = (x) => Number(x.toFixed(3));
const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
const graphemeCount = (s) => Array.from(seg.segment(s.replace(/\s+/g, ''))).length;

function toTrimmedWav(srcPath, dstWav) {
  // Resample to 48kHz mono s16le and trim leading/trailing dead air cleanly without clipping speech
  run('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', srcPath,
    '-af', 'silenceremove=start_periods=1:start_duration=0.02:start_threshold=-46dB,areverse,silenceremove=start_periods=1:start_duration=0.02:start_threshold=-46dB,areverse,apad=pad_dur=0.04',
    '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', dstWav,
  ]);
}

function buildFromUserAudio(inputPath) {
  const resolved = path.resolve(inputPath);
  if (!fs.existsSync(resolved)) throw new Error(`Audio source not found: ${resolved}`);
  const stat = fs.statSync(resolved);
  if (stat.isDirectory()) {
    // Expect b01.wav..b10.wav (or .mp3/.m4a) OR chunk-1..chunk-3
    for (let i = 0; i < BEATS.length; i++) {
      const id = BEATS[i].id;
      const cand = ['wav', 'mp3', 'm4a', 'ogg'].map((e) => path.join(resolved, `${id}.${e}`)).find((p) => fs.existsSync(p));
      if (!cand) throw new Error(`Missing ${id}.(wav|mp3|m4a) inside ${resolved}`);
      toTrimmedWav(cand, path.join(VOICE_DIR, `${id}.wav`));
    }
    return;
  }
  // Single audio file: split at silences into 10 segments or proportionally if silence count differs
  const fullWav = path.join(VOICE_DIR, '_user_full.wav');
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', resolved, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', fullWav]);
  const total = durationSec(fullWav);
  const det = spawnSync('ffmpeg', ['-hide_banner', '-i', fullWav, '-af', 'silencedetect=n=-38dB:d=0.32', '-f', 'null', '-'], { encoding: 'utf8' });
  const log = det.stderr || '';
  const starts = [...log.matchAll(/silence_start:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const phrases = [];
  let cur = 0;
  for (let i = 0; i < starts.length; i++) {
    if (starts[i] - cur > 0.25) phrases.push([cur, starts[i]]);
    cur = ends[i] ?? total;
  }
  if (total - cur > 0.25) phrases.push([cur, total]);

  if (phrases.length === BEATS.length) {
    phrases.forEach(([a, b], idx) => {
      const raw = path.join(VOICE_DIR, `_${BEATS[idx].id}_slice.wav`);
      run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(a), '-to', String(b), '-i', fullWav, raw]);
      toTrimmedWav(raw, path.join(VOICE_DIR, `${BEATS[idx].id}.wav`));
      fs.rmSync(raw, { force: true });
    });
  } else {
    // Proportional fallback by VO grapheme length
    const weights = BEATS.map((b) => graphemeCount(b.vo));
    const sum = weights.reduce((a, c) => a + c, 0);
    let t = 0;
    BEATS.forEach((b, idx) => {
      const dur = (total * weights[idx]) / sum;
      const raw = path.join(VOICE_DIR, `_${b.id}_slice.wav`);
      run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', r3(t).toString(), '-t', r3(dur).toString(), '-i', fullWav, raw]);
      toTrimmedWav(raw, path.join(VOICE_DIR, `${b.id}.wav`));
      fs.rmSync(raw, { force: true });
      t += dur;
    });
  }
  fs.rmSync(fullWav, { force: true });
}

if (MODE === 'audio') {
  console.log(`Importing user audio from ${AUDIO_ARG}...`);
  buildFromUserAudio(AUDIO_ARG);
} else {
  console.log(`Generating temporary Thai TTS (${VOICE}) for 10 beats...`);
  for (const b of BEATS) {
    const rawMp3 = path.join(VOICE_DIR, `${b.id}.raw.mp3`);
    const wav = path.join(VOICE_DIR, `${b.id}.wav`);
    process.stdout.write(`  [${b.id}] ${b.label} (${b.rate}, ${b.pitch})...\n`);
    run('edge-tts', [
      '--voice', VOICE,
      `--rate=${b.rate}`,
      `--pitch=${b.pitch}`,
      '--text', b.vo,
      '--write-media', rawMp3,
    ]);
    toTrimmedWav(rawMp3, wav);
    fs.rmSync(rawMp3, { force: true });
  }
}

// Compute exact timeline & cues from measured WAV durations
let cursor = 0;
const timelineBeats = [];
const cues = [];

for (const b of BEATS) {
  const wavRel = `voice/${b.id}.wav`;
  const wavAbs = path.join(PROJ, wavRel);
  const voDur = r3(durationSec(wavAbs));
  const beatStart = r3(cursor);
  const voStart = r3(beatStart + b.prePause);
  const voEnd = r3(voStart + voDur);
  const beatEnd = r3(voEnd + b.postPause);

  // Split beat's subtitle chunks proportionally by grapheme weight
  const weights = b.chunks.map((c) => Math.max(4, graphemeCount(c)));
  const totalW = weights.reduce((a, w) => a + w, 0);
  // Keep subtitle window covering VO plus a tiny tail into postPause (without overlapping next beat)
  const subSpan = voDur + Math.min(0.25, b.postPause * 0.5);
  let subCur = voStart;
  const beatCues = b.chunks.map((text, idx) => {
    const d = (subSpan * weights[idx]) / totalW;
    const t0 = r3(subCur);
    const t1 = r3(idx === b.chunks.length - 1 ? voStart + subSpan : subCur + d);
    subCur = t1;
    const cue = { id: `${b.id}_c${idx + 1}`, beat: b.id, t0, t1, text };
    cues.push(cue);
    return cue;
  });

  timelineBeats.push({
    id: b.id,
    phase: b.phase,
    label: b.label,
    set: b.set,
    bpm: b.bpm,
    t0: beatStart,
    t1: beatEnd,
    dur: r3(beatEnd - beatStart),
    voStart,
    voEnd,
    voDur,
    wav: wavRel,
    vo: b.vo,
    cues: beatCues,
  });

  cursor = beatEnd;
}

const timeline = {
  slug: 'the-tomorrow-payphone',
  title: 'ตู้โทรศัพท์ที่โทรหาพรุ่งนี้ได้',
  titleEn: 'The Tomorrow Payphone',
  mode: MODE,
  voice: MODE === 'tts' ? VOICE : 'custom-audio',
  totalDur: r3(cursor),
  beats: timelineBeats,
};

fs.writeFileSync(path.join(PROJ, 'timeline.json'), JSON.stringify(timeline, null, 2));
fs.writeFileSync(path.join(PROJ, 'cues.json'), JSON.stringify(cues, null, 2));

console.log(`\nVoice & timeline ready: ${timeline.totalDur}s total (${BEATS.length} beats, ${cues.length} subtitle cues)`);
for (const b of timelineBeats) {
  console.log(`  ${b.id} [${b.t0.toFixed(2)}s - ${b.t1.toFixed(2)}s] vo=${b.voDur.toFixed(2)}s  ${b.label}`);
}
