// 2D Overlay HUD, diegetic phone/callout graphics, and Shorts-safe Thai captions
import { clamp, seg, ss, hash } from '/core/lib.js';

const PHASE_COLOR = {
  1: '#fbbf24', // Warm amber neon
  2: '#2dd4bf', // Cold teal (shifts red on warning)
  3: '#93c5fd', // Pale silver moonlight blue
  4: '#ef4444', // Crimson horror
};

function wrapThaiLines(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      if (ctx.measureText(w).width <= maxW) {
        cur = w;
      } else {
        // Balanced split near midpoint of graphemes so no 1-2 char orphan hangs on line 2
        const graphemes = Array.from(seg.segment(w), (g) => g.segment);
        const mid = Math.ceil(graphemes.length / 2);
        let splitIdx = mid;
        while (splitIdx > 1 && ctx.measureText(graphemes.slice(0, splitIdx).join('')).width > maxW) {
          splitIdx--;
        }
        lines.push(graphemes.slice(0, splitIdx).join(''));
        cur = graphemes.slice(splitIdx).join('');
      }
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

function drawBlockCard(ctx, x, y, w, h, bg, border, accentColor, accentSide = 'left') {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, w, h);
  }
  if (accentColor) {
    ctx.fillStyle = accentColor;
    if (accentSide === 'left') ctx.fillRect(x, y, 10, h);
    else if (accentSide === 'top') ctx.fillRect(x, y, w, 8);
  }
  ctx.restore();
}

export function getDiegeticCards(t, bMap) {
  const cards = [];

  // 1. Opening Title Card (>=4s hold)
  if (t >= 0.45 && t <= 5.05) {
    cards.push({
      id: 'title_main',
      text: 'ตู้โทรศัพท์ที่โทรหาพรุ่งนี้ได้',
      x0: 90, y0: 150, x1: 990, y1: 280,
    });
  }

  // 2. Beat 1: Severed wire callout
  if (t >= 3.2 && t <= 6.4) {
    cards.push({
      id: 'wire_callout',
      text: 'สายไฟขาด — NO POWER',
      x0: 540, y0: 1120, x1: 1000, y1: 1220,
    });
  }

  // 3. Beat 2: Lottery CORRECT! & 09:00 Office Check
  if (t >= 13.4 && t <= 16.5) {
    cards.push({
      id: 'lotto_correct',
      text: 'CORRECT!',
      x0: 290, y0: 360, x1: 790, y1: 490,
    });
  }
  if (t >= 16.6 && t <= 19.8) {
    cards.push({
      id: 'office_check',
      text: '09:00 CHECK',
      x0: 560, y0: 220, x1: 980, y1: 325,
    });
  }

  // 4. Beat 3: Cheat mode badge
  if (t >= 21.2 && t <= 25.0) {
    cards.push({
      id: 'cheat_badge',
      text: 'CHEAT MODE: ON',
      x0: 90, y0: 180, x1: 560, y1: 270,
    });
  }

  // 5. Beat 4: Pond Static vs Win Signal
  if (t >= 33.6 && t <= 37.1) {
    cards.push({
      id: 'pond_static',
      text: 'STATIC — NO SIGNAL',
      x0: 120, y0: 210, x1: 680, y1: 310,
    });
  }
  if (t >= 37.2 && t <= 40.5) {
    cards.push({
      id: 'win_signal',
      text: 'VOICE LINKED',
      x0: 440, y0: 210, x1: 960, y1: 310,
    });
  }

  // 6. Beat 5: Emergency Crimson Warning
  if (t >= 47.5 && t <= 52.5) {
    cards.push({
      id: 'warn_rooftop',
      text: 'หนีขึ้นดาดฟ้าเดี๋ยวนี้!',
      x0: 120, y0: 260, x1: 960, y1: 410,
    });
  }

  // 7. Beat 7: Smartphone 23:59
  if (t >= 64.5 && t <= 71.2) {
    cards.push({
      id: 'phone_2359',
      text: '23:59',
      x0: 310, y0: 280, x1: 770, y1: 480,
    });
  }

  // 8. Beat 8: Timestamp Horror Reveal
  if (t >= 75.5 && t <= 82.5) {
    cards.push({
      id: 'log_yesterday',
      text: 'TODAY: 15 DEC\nLOG: 14 DEC (YESTERDAY)',
      x0: 110, y0: 240, x1: 970, y1: 520,
    });
  }

  return cards;
}

export function drawHUD(ctx, W, H, t, timeline, cues, impactCutTime) {
  ctx.clearRect(0, 0, W, H);

  // Hard cut to pure black after wrench strike in Beat 10
  if (t >= impactCutTime) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    return;
  }

  // Find active beat
  const beat = timeline.beats.find((b) => t >= b.t0 && t < b.t1) || timeline.beats[timeline.beats.length - 1];
  const phase = beat.phase;
  const accent = beat.id === 'b05' && t >= 47.2 ? '#ef4444' : PHASE_COLOR[phase];

  // Subtle top/bottom cinematic framing vignette (darker in Phase 4)
  const vigAlpha = phase === 4 ? 0.58 : phase === 2 ? 0.40 : 0.28;
  const topGrad = ctx.createLinearGradient(0, 0, 0, 280);
  topGrad.addColorStop(0, `rgba(6, 8, 14, ${vigAlpha})`);
  topGrad.addColorStop(1, 'rgba(6, 8, 14, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 280);

  const botGrad = ctx.createLinearGradient(0, H - 480, 0, H);
  botGrad.addColorStop(0, 'rgba(6, 8, 14, 0)');
  botGrad.addColorStop(1, `rgba(6, 8, 14, ${vigAlpha + 0.25})`);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H - 480, W, 480);

  // Beat 5 & Beat 9-10 crimson pulse border
  if ((beat.id === 'b05' && t >= 47.2) || phase === 4) {
    const pulse = 0.14 + 0.10 * Math.sin(t * 14);
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, W - 24, H - 24);
  }

  // --- DIEGETIC OVERLAYS ---
  const cards = getDiegeticCards(t, timeline);
  for (const c of cards) {
    const cw = c.x1 - c.x0;
    const ch = c.y1 - c.y0;

    if (c.id === 'title_main') {
      const a = Math.min(seg(t, 0.45, 0.8), 1 - seg(t, 4.65, 5.05));
      ctx.save();
      ctx.globalAlpha = clamp(a);
      drawBlockCard(ctx, c.x0, c.y0, cw, ch, 'rgba(11, 15, 23, 0.88)', 'rgba(251, 191, 36, 0.65)', '#fbbf24', 'left');
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 26px "Montserrat", "Kanit", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('23:55  |  THE TOMORROW PAYPHONE', c.x0 + 34, c.y0 + 22);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 44px "Kanit", sans-serif';
      ctx.fillText(c.text, c.x0 + 34, c.y0 + 62);
      ctx.restore();
    } else if (c.id === 'wire_callout') {
      const a = Math.min(seg(t, 3.2, 3.45), 1 - seg(t, 6.1, 6.4));
      ctx.save();
      ctx.globalAlpha = clamp(a);
      drawBlockCard(ctx, c.x0, c.y0, cw, ch, 'rgba(15, 23, 42, 0.90)', '#f97316', '#f97316', 'left');
      ctx.fillStyle = '#fdba74';
      ctx.font = '700 32px "Kanit", "Montserrat", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.text, c.x0 + 28, c.y0 + ch / 2);
      ctx.restore();
    } else if (c.id === 'lotto_correct') {
      const pop = ss(seg(t, 13.4, 13.6));
      ctx.save();
      ctx.translate(c.x0 + cw / 2, c.y0 + ch / 2);
      ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
      drawBlockCard(ctx, -cw / 2, -ch / 2, cw, ch, 'rgba(6, 78, 59, 0.92)', '#22c55e', '#4ade80', 'top');
      ctx.fillStyle = '#4ade80';
      ctx.font = '700 62px "Montserrat", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CORRECT!', 0, -10);
      ctx.fillStyle = '#dcfce7';
      ctx.font = '700 26px "Montserrat", sans-serif';
      ctx.fillText('2-DIGIT MATCH : 48', 0, 38);
      ctx.restore();
    } else if (c.id === 'office_check') {
      ctx.save();
      drawBlockCard(ctx, c.x0, c.y0, cw, ch, 'rgba(15, 23, 42, 0.88)', '#38bdf8', '#38bdf8', 'left');
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '700 36px "Montserrat", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('09:00 CHECK', c.x0 + 28, c.y0 + ch / 2);
      ctx.restore();
    } else if (c.id === 'cheat_badge') {
      ctx.save();
      drawBlockCard(ctx, c.x0, c.y0, cw, ch, 'rgba(15, 23, 42, 0.88)', '#fbbf24', '#fbbf24', 'left');
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 34px "Montserrat", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.text, c.x0 + 28, c.y0 + ch / 2);
      ctx.restore();
    } else if (c.id === 'pond_static' || c.id === 'win_signal') {
      const isPond = c.id === 'pond_static';
      const col = isPond ? '#94a3b8' : '#fbbf24';
      ctx.save();
      drawBlockCard(ctx, c.x0, c.y0, cw, ch, 'rgba(15, 23, 42, 0.88)', col, col, 'left');
      ctx.fillStyle = col;
      ctx.font = '700 32px "Montserrat", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.text, c.x0 + 28, c.y0 + ch / 2);
      ctx.restore();
    } else if (c.id === 'warn_rooftop') {
      const jx = (hash(Math.floor(t * 24) * 3.1) - 0.5) * 14;
      const jy = (hash(Math.floor(t * 24) * 7.3) - 0.5) * 10;
      ctx.save();
      ctx.translate(jx, jy);
      drawBlockCard(ctx, c.x0, c.y0, cw, ch, 'rgba(127, 29, 29, 0.94)', '#ef4444', '#fca5a5', 'top');
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 54px "Kanit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.text, c.x0 + cw / 2, c.y0 + ch / 2 + 4);
      ctx.restore();
    } else if (c.id === 'phone_2359') {
      ctx.save();
      drawBlockCard(ctx, c.x0, c.y0, cw, ch, 'rgba(9, 15, 28, 0.92)', '#93c5fd', '#60a5fa', 'top');
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 92px "Montserrat", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('23:59', c.x0 + cw / 2, c.y0 + ch / 2 - 12);
      ctx.fillStyle = '#93c5fd';
      ctx.font = '700 24px "Montserrat", sans-serif';
      ctx.fillText('ROOFTOP • SAFE?', c.x0 + cw / 2, c.y0 + ch - 38);
      ctx.restore();
    } else if (c.id === 'log_yesterday') {
      const blinkRed = Math.sin(t * 14) > 0 ? '#ef4444' : '#f87171';
      ctx.save();
      drawBlockCard(ctx, c.x0, c.y0, cw, ch, 'rgba(20, 8, 12, 0.95)', blinkRed, blinkRed, 'top');
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 34px "Montserrat", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TODAY: 15 DEC', c.x0 + cw / 2, c.y0 + 78);
      ctx.fillStyle = blinkRed;
      ctx.font = '700 44px "Montserrat", sans-serif';
      ctx.fillText('INCOMING VOICE LOG:', c.x0 + cw / 2, c.y0 + 150);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 50px "Montserrat", sans-serif';
      ctx.fillText('14 DEC (YESTERDAY)', c.x0 + cw / 2, c.y0 + 216);
      ctx.restore();
    }
  }

  // --- AUDIO WAVEFORM OVERLAYS (Beats 1, 4, 5) ---
  if (beat.id === 'b01' && t >= 6.0 && t <= 10.8) {
    drawWaveform(ctx, 540, 290, 380, 70, t, '#fbbf24', 'smooth');
  } else if (beat.id === 'b04' && t >= 33.6 && t <= 40.5) {
    const isWin = t >= 37.2;
    drawWaveform(ctx, 540, 360, 420, 64, t, isWin ? '#fbbf24' : '#94a3b8', isWin ? 'smooth' : 'flat');
  } else if (beat.id === 'b05' && t >= 44.0 && t <= 52.5) {
    drawWaveform(ctx, 540, 465, 560, 90, t, '#ef4444', 'jagged');
  }

  // --- SHORTS-SAFE BURNED-IN THAI CAPTIONS ---
  const activeCue = cues.find((c) => t >= c.t0 && t < c.t1);
  if (activeCue) {
    ctx.save();
    ctx.font = '700 36px "Kanit", sans-serif';
    const maxW = 890;
    const lines = wrapThaiLines(ctx, activeCue.text, maxW);
    const lineH = 50;
    const padX = 36;
    const padY = 22;
    const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const boxW = Math.min(920, Math.max(360, textW + padX * 2 + 14));
    const boxH = lines.length * lineH + padY * 2;
    const boxX = (W - boxW) / 2;
    const boxY = 1530 - boxH / 2;

    drawBlockCard(ctx, boxX, boxY, boxW, boxH, 'rgba(10, 14, 22, 0.88)', 'rgba(255, 255, 255, 0.16)', accent, 'left');

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      const ly = boxY + padY + lineH * (idx + 0.5);
      ctx.fillText(line, W / 2 + 4, ly);
    });
    ctx.restore();
  }
}

function drawWaveform(ctx, cx, cy, w, h, t, color, mode) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  const N = 36;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = cx - w / 2 + u * w;
    let yOff = 0;
    if (mode === 'flat') {
      yOff = (hash(i * 19.3 + Math.floor(t * 24)) - 0.5) * 8;
    } else if (mode === 'jagged') {
      const env = Math.sin(u * Math.PI);
      yOff = (hash(i * 7.7 + Math.floor(t * 30)) - 0.5) * h * 1.3 * env;
    } else {
      const env = Math.sin(u * Math.PI);
      yOff = Math.sin(u * 14 - t * 11) * (h * 0.45) * env;
    }
    if (i === 0) ctx.moveTo(x, cy + yOff);
    else ctx.lineTo(x, cy + yOff);
  }
  ctx.stroke();
  ctx.restore();
}
