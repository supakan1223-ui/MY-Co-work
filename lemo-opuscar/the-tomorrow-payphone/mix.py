#!/usr/bin/env python3
"""
Pure-stdlib + ffmpeg audio synthesis and master mix for "The Tomorrow Payphone".
Reads timeline.json, events.json, and voice/b01..b10.wav -> out/mix.wav + out/mix_master.m4a (-14 LUFS).
"""
import array
import json
import math
import os
import random
import re
import subprocess
import wave

PROJ = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(PROJ, 'out')
os.makedirs(OUT_DIR, exist_ok=True)

SR = 48000
TAU = math.pi * 2.0


def clamp(x, a=-1.0, b=1.0):
    return a if x < a else b if x > b else x


def add_mono_event(buf_l, buf_r, at_sec, samples, gain=1.0, pan=0.0):
    """Mix a mono float sample array into stereo L/R buffers at at_sec."""
    start = int(round(at_sec * SR))
    n = len(buf_l)
    gl = gain * math.sqrt(0.5 * (1.0 - clamp(pan, -1.0, 1.0)))
    gr = gain * math.sqrt(0.5 * (1.0 + clamp(pan, -1.0, 1.0)))
    for i, s in enumerate(samples):
        idx = start + i
        if 0 <= idx < n:
            buf_l[idx] += s * gl
            buf_r[idx] += s * gr


def synth_note(freq, dur, kind='marimba', vel=0.5):
    m = max(1, int(round(dur * SR)))
    out = [0.0] * m
    for i in range(m):
        t = i / SR
        u = t / dur
        if kind == 'marimba':
            env = math.exp(-t * 9.5) * min(1.0, t / 0.004)
            s = math.sin(TAU * freq * t) + 0.35 * math.sin(TAU * freq * 4.0 * t) * math.exp(-t * 24.0)
        elif kind == 'bass':
            env = math.exp(-t * 5.0) * min(1.0, t / 0.008) * min(1.0, (dur - t) / 0.015)
            s = 0.7 * math.sin(TAU * freq * t) + 0.35 * math.sin(TAU * freq * 2.0 * t) + 0.15 * math.sin(TAU * freq * 3.0 * t)
        elif kind == 'pad':
            env = math.sin(math.pi * u) ** 1.4
            s = (
                0.55 * math.sin(TAU * freq * t)
                + 0.30 * math.sin(TAU * freq * 1.003 * t)
                + 0.20 * math.sin(TAU * freq * 2.0 * t)
            )
        elif kind == 'hat':
            env = math.exp(-t * 65.0)
            s = (random.random() * 2.0 - 1.0) * (1.0 if i % 2 == 0 else -0.7)
        else:
            env = math.exp(-t * 7.0)
            s = math.sin(TAU * freq * t)
        out[i] = s * env * vel
    return out


def synth_sfx(kind, rng):
    """Synthesize procedural foley for each event type."""
    if kind == 'ring':
        dur = 1.45
        m = int(dur * SR)
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            gate = 1.0 if (t < 0.62 or t > 0.76) else 0.05
            trill = 0.5 + 0.5 * math.sin(TAU * 22.0 * t)
            env = math.exp(-t * 1.1) * min(1.0, t / 0.01) * gate * (0.4 + 0.6 * trill)
            s = 0.55 * math.sin(TAU * 1180.0 * t) + 0.45 * math.sin(TAU * 1520.0 * t) + 0.2 * math.sin(TAU * 2650.0 * t)
            out[i] = s * env * 0.48
        return out

    if kind == 'spark':
        m = int(0.18 * SR)
        return [(rng.random() * 2 - 1) * math.exp(-i / SR * 28.0) * (0.4 + 0.6 * math.sin(i * 0.6)) * 0.35 for i in range(m)]

    if kind in ('pickup', 'bolt_click', 'snap_cut'):
        m = int(0.12 * SR)
        return [
            (math.sin(TAU * 1900.0 * (i / SR)) * 0.5 + (rng.random() * 2 - 1) * 0.5) * math.exp(-i / SR * 55.0) * 0.42
            for i in range(m)
        ]

    if kind == 'pen_scratch':
        m = int(0.45 * SR)
        prev = 0.0
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            w = rng.random() * 2 - 1
            hp = w - prev
            prev = w
            env = math.sin(math.pi * t / 0.45) * (0.5 + 0.5 * math.sin(TAU * 14.0 * t))
            out[i] = hp * env * 0.16
        return out

    if kind == 'ding':
        m = int(0.85 * SR)
        return [
            (0.6 * math.sin(TAU * 1760.0 * (i / SR)) + 0.4 * math.sin(TAU * 2637.0 * (i / SR)))
            * math.exp(-i / SR * 6.5) * 0.42
            for i in range(m)
        ]

    if kind in ('whoosh', 'wrench_whoosh'):
        dur = 0.32 if kind == 'wrench_whoosh' else 0.48
        m = int(dur * SR)
        lp = 0.0
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            u = t / dur
            coef = 0.08 + 0.35 * math.sin(math.pi * u)
            lp += coef * ((rng.random() * 2 - 1) - lp)
            out[i] = lp * math.sin(math.pi * u) * (0.65 if kind == 'wrench_whoosh' else 0.40)
        return out

    if kind == 'truck_pass':
        dur = 1.6
        m = int(dur * SR)
        lp = 0.0
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            u = t / dur
            env = math.sin(math.pi * u) ** 1.3
            lp += 0.04 * ((rng.random() * 2 - 1) - lp)
            f = 95.0 - 35.0 * u
            out[i] = (lp * 1.4 + 0.4 * math.sin(TAU * f * t)) * env * 0.38
        return out

    if kind == 'umbrella_pop':
        m = int(0.24 * SR)
        return [
            (math.sin(TAU * (240.0 - 140.0 * (i / m)) * (i / SR)) * 0.7 + (rng.random() * 2 - 1) * 0.4)
            * math.exp(-i / SR * 22.0) * 0.55
            for i in range(m)
        ]

    if kind == 'water_splash':
        dur = 1.15
        m = int(dur * SR)
        lp = 0.0
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            w = rng.random() * 2 - 1
            lp += 0.28 * (w - lp)
            env = min(1.0, t / 0.03) * math.exp(-t * 2.8)
            out[i] = lp * env * 0.52
        return out

    if kind == 'static_burst':
        dur = 0.95
        m = int(dur * SR)
        prev = 0.0
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            w = rng.random() * 2 - 1
            hp = w - 0.75 * prev
            prev = w
            env = min(1.0, t / 0.04) * min(1.0, (dur - t) / 0.08)
            out[i] = hp * env * 0.24
        return out

    if kind in ('beep_link', 'phone_chime'):
        dur = 0.38
        m = int(dur * SR)
        f1 = 1046.5 if kind == 'phone_chime' else 880.0
        f2 = 1318.5 if kind == 'phone_chime' else 1320.0
        return [
            (math.sin(TAU * f1 * (i / SR)) if i < m // 2 else math.sin(TAU * f2 * (i / SR)))
            * math.exp(-((i % (m // 2)) / SR) * 9.0) * 0.35
            for i in range(m)
        ]

    if kind == 'record_scratch':
        dur = 0.36
        m = int(dur * SR)
        return [
            math.sin(TAU * (520.0 * math.exp(-i / SR * 7.0)) * (i / SR))
            * (1.0 - i / m) * 0.48
            for i in range(m)
        ]

    if kind == 'heartbeat':
        dur = 0.55
        m = int(dur * SR)
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            b1 = math.sin(TAU * (62.0 - 20.0 * min(1.0, t / 0.14)) * t) * math.exp(-t * 16.0)
            b2 = 0.0
            if t > 0.20:
                t2 = t - 0.20
                b2 = 0.72 * math.sin(TAU * (54.0 - 16.0 * min(1.0, t2 / 0.12)) * t2) * math.exp(-t2 * 18.0)
            out[i] = (b1 + b2) * 0.62
        return out

    if kind in ('alert_glitch', 'ui_twist'):
        dur = 0.42
        m = int(dur * SR)
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            f = 180.0 + 950.0 * ((i // 480) % 3) if kind == 'alert_glitch' else (95.0 if t < 0.2 else 1480.0)
            out[i] = math.sin(TAU * f * t) * math.exp(-t * 8.0) * 0.42
        return out

    if kind == 'footstep_run':
        dur = 0.42
        m = int(dur * SR)
        out = [0.0] * m
        for offset in (0.0, 0.21):
            st = int(offset * SR)
            for j in range(int(0.14 * SR)):
                if st + j < m:
                    t = j / SR
                    thud = math.sin(TAU * (115.0 - 50.0 * min(1.0, t / 0.08)) * t) * math.exp(-t * 28.0)
                    grit = (rng.random() * 2 - 1) * math.exp(-t * 45.0) * 0.35
                    out[st + j] += (thud + grit) * 0.48
        return out

    if kind == 'door_slam':
        dur = 0.65
        m = int(dur * SR)
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            boom = math.sin(TAU * (92.0 - 45.0 * min(1.0, t / 0.15)) * t) * math.exp(-t * 8.5)
            clang = (math.sin(TAU * 430.0 * t) + 0.6 * math.sin(TAU * 685.0 * t)) * math.exp(-t * 14.0) * 0.35
            burst = (rng.random() * 2 - 1) * math.exp(-t * 32.0) * 0.45
            out[i] = (boom + clang + burst) * 0.68
        return out

    if kind == 'clock_tick':
        m = int(0.12 * SR)
        return [
            (0.6 * math.sin(TAU * 2350.0 * (i / SR)) + 0.4 * (rng.random() * 2 - 1))
            * math.exp(-i / SR * 52.0) * 0.36
            for i in range(m)
        ]

    if kind == 'gravel_step':
        dur = 0.26
        m = int(dur * SR)
        prev = 0.0
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            w = rng.random() * 2 - 1
            hp = w - 0.8 * prev
            prev = w
            crunch = 0.4 + 0.6 * abs(math.sin(TAU * 28.0 * t))
            env = min(1.0, t / 0.015) * math.exp(-t * 13.0)
            out[i] = (hp * crunch * 0.55 + math.sin(TAU * 90.0 * t) * math.exp(-t * 24.0) * 0.35) * env
        return out

    if kind == 'wrench_hit':
        dur = 0.20
        m = int(dur * SR)
        out = [0.0] * m
        for i in range(m):
            t = i / SR
            thud = math.sin(TAU * (120.0 - 70.0 * min(1.0, t / 0.08)) * t) * math.exp(-t * 16.0)
            clang = (math.sin(TAU * 620.0 * t) + 0.7 * math.sin(TAU * 980.0 * t)) * math.exp(-t * 20.0) * 0.55
            snap = (rng.random() * 2 - 1) * math.exp(-t * 40.0) * 0.65
            out[i] = clamp((thud + clang + snap) * 0.90)
        return out

    return [0.0]


def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def main():
    with open(os.path.join(PROJ, 'timeline.json'), 'r', encoding='utf-8') as f:
        tl = json.load(f)
    with open(os.path.join(PROJ, 'events.json'), 'r', encoding='utf-8') as f:
        ev_data = json.load(f)

    dur = float(tl['totalDur'])
    n_samples = int(math.ceil(dur * SR))
    beats = {b['id']: b for b in tl['beats']}
    rng = random.Random(20261215)

    # Voice activity envelope for music ducking
    vo_ranges = [(b['voStart'], b['voEnd']) for b in tl['beats']]

    def is_voice_active(t):
        for a, b in vo_ranges:
            if a - 0.12 <= t <= b + 0.12:
                return True
        return False

    # 1. AMBIENCE BEDS
    amb_l = array.array('f', [0.0] * n_samples)
    amb_r = array.array('f', [0.0] * n_samples)
    lp_l = 0.0
    lp_r = 0.0
    cut_black = 102.55
    for i in range(n_samples):
        t = i / SR
        if t >= cut_black:
            break
        w1 = rng.random() * 2.0 - 1.0
        w2 = rng.random() * 2.0 - 1.0
        lp_l += 0.06 * (w1 - lp_l)
        lp_r += 0.06 * (w2 - lp_r)

        # Rain alley (b01, b04, b05)
        rain_gain = 0.0
        if t < beats['b02']['t0'] + 0.3:
            rain_gain = 0.11 * min(1.0, (beats['b02']['t0'] + 0.3 - t) / 0.4)
        elif beats['b04']['t0'] - 0.25 <= t <= beats['b06']['t0']:
            rain_gain = 0.10

        # Daytime street/office (b02, b03)
        day_gain = 0.0
        if beats['b02']['t0'] <= t <= beats['b04']['t0']:
            day_gain = 0.07

        # Stairwell electrical buzz (b06)
        buzz_gain = 0.0
        if beats['b06']['t0'] <= t <= beats['b07']['t0']:
            buzz_gain = 0.06

        # Rooftop howling wind (b07..b10, J-cut at b07.t0 - 0.35)
        wind_gain = 0.0
        if t >= beats['b07']['t0'] - 0.35:
            wind_gain = 0.11 + 0.05 * math.sin(TAU * 0.23 * t)
            # Drop near silence during Silence #2 (72.14..72.99)
            if beats['b08']['t0'] <= t <= beats['b08']['voStart']:
                wind_gain *= 0.22

        buzz = math.sin(TAU * 100.0 * t) * 0.4 + math.sin(TAU * 200.0 * t) * 0.25
        amb_l[i] = lp_l * (rain_gain + day_gain + wind_gain) + buzz * buzz_gain
        amb_r[i] = lp_r * (rain_gain + day_gain + wind_gain) + buzz * buzz_gain

    # 2. ORIGINAL 4-PHASE SCORE
    score_l = array.array('f', [0.0] * n_samples)
    score_r = array.array('f', [0.0] * n_samples)

    # Phase 1: Mysterious marimba/bass (b01 & b04) and playful upbeat groove (b02 & b03)
    p1_b01_notes = [62, 65, 69, 67, 65, 62, 60, 62]  # D minor moody
    p1_fun_notes = [65, 69, 72, 74, 72, 69, 67, 72]  # F major bright
    for bid in ('b01', 'b02', 'b03', 'b04'):
        b = beats[bid]
        step = 60.0 / b['bpm'] / 2.0  # eighth notes
        notes = p1_fun_notes if bid in ('b02', 'b03') else p1_b01_notes
        bass_roots = [41, 43, 45, 48] if bid in ('b02', 'b03') else [38, 38, 41, 43]
        t = b['t0']
        k = 0
        while t < b['t1'] - 0.05:
            m_note = notes[k % len(notes)]
            add_mono_event(score_l, score_r, t, synth_note(midi_to_hz(m_note), step * 1.3, 'marimba', 0.22), 1.0, math.sin(k * 0.7) * 0.35)
            if k % 2 == 0:
                r_note = bass_roots[(k // 2) % len(bass_roots)]
                add_mono_event(score_l, score_r, t, synth_note(midi_to_hz(r_note + 12), step * 1.8, 'bass', 0.20), 1.0, 0.0)
            if bid in ('b02', 'b03') and k % 2 == 1:
                add_mono_event(score_l, score_r, t, synth_note(8000, 0.06, 'hat', 0.12), 1.0, 0.2)
            t += step
            k += 1

    # Silence #1: b05 prePause (40.85..41.60) -> NO score!

    # Phase 2: Urgent driving bassline + ticks (b05 voStart .. b06 end)
    for bid in ('b05', 'b06'):
        b = beats[bid]
        step = 60.0 / b['bpm'] / 2.0
        t = b['voStart'] if bid == 'b05' else b['t0']
        k = 0
        bass_seq = [38, 38, 41, 39]  # D - F - Eb tension
        while t < b['t1'] - 0.04:
            r_note = bass_seq[(k // 2) % len(bass_seq)] + 12
            add_mono_event(score_l, score_r, t, synth_note(midi_to_hz(r_note), step * 0.9, 'bass', 0.28), 1.0, 0.0)
            if k % 2 == 1:
                add_mono_event(score_l, score_r, t, synth_note(9000, 0.05, 'hat', 0.16), 1.0, -0.2)
            t += step
            k += 1

    # Phase 3: Fragile warm pad chord (b07 only; drops dead before b08 Silence #2!)
    b7 = beats['b07']
    for chord_idx, chord in enumerate(([62, 65, 69, 76], [60, 64, 67, 74])):
        ct = b7['t0'] + chord_idx * (b7['dur'] * 0.48)
        cd = b7['dur'] * 0.50
        for mn in chord:
            add_mono_event(score_l, score_r, ct, synth_note(midi_to_hz(mn), cd, 'pad', 0.11), 1.0, (mn - 68) * 0.04)

    # Silence #2: b08 prePause (72.14..72.99) -> NO score!

    # Phase 4: Rising dissonant sub-bass drone + high shimmer (72.99..102.55s)
    p4_start = beats['b08']['voStart']
    p4_end = 102.55
    for i in range(int(p4_start * SR), int(p4_end * SR)):
        t = i / SR
        u = (t - p4_start) / max(1.0, (p4_end - p4_start))
        fade_in = min(1.0, (t - p4_start) / 0.8)
        drone = (
            0.55 * math.sin(TAU * (55.0 + 9.0 * u) * t)
            + 0.35 * math.sin(TAU * (110.0 + 18.0 * u) * t)
            + 0.25 * math.sin(TAU * (58.3 + 9.0 * u) * t)  # minor second rub!
        )
        shimmer = 0.12 * u * math.sin(TAU * (1244.0 + 30.0 * math.sin(t * 2.1)) * t)
        val = (drone * (0.14 + 0.16 * u) + shimmer) * fade_in
        score_l[i] += val
        score_r[i] += val

    # Duck score ~45% under active voiceover & silence everything after 102.55s
    for i in range(n_samples):
        t = i / SR
        if t >= cut_black:
            score_l[i] = 0.0
            score_r[i] = 0.0
            continue
        duck = 0.52 if is_voice_active(t) else 1.0
        score_l[i] *= duck
        score_r[i] *= duck

    # 3. PROCEDURAL FOLEY AT EXACT EV TIMESTAMPS
    sfx_l = array.array('f', [0.0] * n_samples)
    sfx_r = array.array('f', [0.0] * n_samples)
    for ev in ev_data['ev']:
        samples = synth_sfx(ev['type'], rng)
        pan = 0.0
        if ev['type'] in ('clock_tick', 'gravel_step'):
            pan = 0.25 if int(ev['t'] * 10) % 2 == 0 else -0.25
        add_mono_event(sfx_l, sfx_r, ev['t'], samples, gain=0.85, pan=pan)

    # Combine Ambience + Score + SFX into bed.wav
    bed_wav = os.path.join(OUT_DIR, '_bed.wav')
    pcm = array.array('h')
    for i in range(n_samples):
        l = clamp(amb_l[i] + score_l[i] + sfx_l[i], -0.98, 0.98)
        r = clamp(amb_r[i] + score_r[i] + sfx_r[i], -0.98, 0.98)
        pcm.append(int(l * 32767))
        pcm.append(int(r * 32767))
    with wave.open(bed_wav, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    # 4. ASSEMBLE & COMPRESS VOICEOVER TRACK AT EXACT voStart TIMESTAMPS
    voice_raw_wav = os.path.join(OUT_DIR, '_voice.wav')
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', f'anullsrc=r={SR}:cl=stereo:d={dur:.3f}']
    f_parts = []
    mix_inputs = ['[0:a]']
    for idx, b in enumerate(tl['beats'], start=1):
        wpath = os.path.join(PROJ, b['wav'])
        cmd.extend(['-i', wpath])
        delay_ms = int(round(b['voStart'] * 1000))
        f_parts.append(
            f'[{idx}:a]pan=stereo|c0=c0|c1=c0,adelay={delay_ms}|{delay_ms},'
            f'highpass=f=85,acompressor=threshold=-20dB:ratio=3.5:attack=8:release=110:makeup=2[v{idx}]'
        )
        mix_inputs.append(f'[v{idx}]')

    f_parts.append(f'{"".join(mix_inputs)}amix=inputs={len(mix_inputs)}:normalize=0:duration=first[vout]')
    cmd.extend(['-filter_complex', ';'.join(f_parts), '-map', '[vout]', '-c:a', 'pcm_s16le', voice_raw_wav])
    subprocess.run(cmd, check=True)

    # 5. COMBINE VOICE + BED INTO out/mix.wav (voice prominent ~10dB over bed)
    mix_wav = os.path.join(OUT_DIR, 'mix.wav')
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error',
        '-i', voice_raw_wav, '-i', bed_wav,
        '-filter_complex', '[0:a]volume=1.35[vo];[1:a]volume=0.80[bd];[vo][bd]amix=inputs=2:normalize=0:duration=first[out]',
        '-map', '[out]', '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s16le', mix_wav,
    ], check=True)

    # 6. PRE-MASTER TWO-PASS LOUDNORM (-14 LUFS, TP -1.2) -> out/mix_master.m4a for Colab stream-copy mux
    p1 = subprocess.run([
        'ffmpeg', '-hide_banner', '-nostats', '-i', mix_wav,
        '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json',
        '-f', 'null', '-',
    ], capture_output=True, text=True, check=True)
    m = re.search(r'\{[\s\S]*?\}', p1.stderr)
    assert m, f'loudnorm JSON missing: {p1.stderr[-400:]}'
    ln = json.loads(m.group(0))
    ln_filter = (
        f"loudnorm=I=-14:TP=-1.2:LRA=11:"
        f"measured_I={ln['input_i']}:measured_TP={ln['input_tp']}:"
        f"measured_LRA={ln['input_lra']}:measured_thresh={ln['input_thresh']}:"
        f"offset={ln['target_offset']}:linear=true,"
        f"aresample=192000,alimiter=limit=0.8318:attack=10:release=200:level=disabled:latency=1,aresample=48000"
    )
    master_m4a = os.path.join(OUT_DIR, 'mix_master.m4a')
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error', '-i', mix_wav,
        '-af', ln_filter, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', master_m4a,
    ], check=True)

    for tmp in (bed_wav, voice_raw_wav):
        if os.path.exists(tmp):
            os.remove(tmp)

    print(f'Mix complete: {mix_wav} & {master_m4a} ({dur:.3f}s)')


if __name__ == '__main__':
    main()
