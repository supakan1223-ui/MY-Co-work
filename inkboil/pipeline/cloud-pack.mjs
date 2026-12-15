// Cloud Render Pack Builder: Separate Snapshots + Pure-Python (Pillow+NumPy+OpenCV, NO ffmpeg) Bundle
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { compileShowPages } from '../core/cel-runtime.mjs'
import { openCdpPool, startStaticServer } from './capture.mjs'
import { getPlatformProfile } from './platform.mjs'

const ANIMATION_EXPORT_ROOT = '/storage/emulated/0/Download/ANIMATION'

export function sha256File(filePath) {
  const hash = crypto.createHash('sha256')
  hash.update(fs.readFileSync(filePath))
  return hash.digest('hex')
}

export function computeBuildId(showDir) {
  const hash = crypto.createHash('sha256')
  const files = ['show.toon.json', 'audio/timing.json', 'audio/mouth-curve.json']
  for (const rel of files) {
    const abs = path.join(showDir, rel)
    hash.update(rel + '\n')
    if (fs.existsSync(abs)) {
      const parsed = JSON.parse(fs.readFileSync(abs, 'utf8'))
      hash.update(JSON.stringify(parsed))
    } else {
      hash.update('MISSING')
    }
    hash.update('\n')
  }
  return hash.digest('hex').slice(0, 12)
}

function decodeDataUrl(dataUrl) {
  const idx = String(dataUrl || '').indexOf(',')
  if (idx < 0) throw new Error('Invalid image dataUrl returned from browser')
  return Buffer.from(dataUrl.slice(idx + 1), 'base64')
}

function safeSlugPart(str, fallback = 'shot') {
  const cleaned = String(str || fallback).replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '')
  return cleaned || fallback
}

export function generateCloudRenderPython({ slug, title, buildId, width = 1080, height = 1920, fps = 30 }) {
  return `#!/usr/bin/env python3
"""
Inkboil Studio Cloud Renderer (Pure Pillow + NumPy + OpenCV — ZERO ffmpeg)
Generated for Gemini Code Execution / Sandbox environments.
"""
import argparse
import json
import math
import os
import sys
import tempfile
import zipfile
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

SLUG = ${JSON.stringify(slug)}
TITLE = ${JSON.stringify(title || slug)}
BUILD_ID = ${JSON.stringify(buildId)}
DEFAULT_WIDTH = ${Number(width)}
DEFAULT_HEIGHT = ${Number(height)}
DEFAULT_FPS = ${Number(fps)}


def ease_out_back(t):
    t = max(0.0, min(1.0, float(t)))
    c1 = 1.70158
    c3 = c1 + 1.0
    return 1.0 + c3 * ((t - 1.0) ** 3) + c1 * ((t - 1.0) ** 2)


def ease_in_out_cubic(t):
    t = max(0.0, min(1.0, float(t)))
    if t < 0.5:
        return 4.0 * t * t * t
    return 1.0 - ((-2.0 * t + 2.0) ** 3) / 2.0


def locate_assets_dir(explicit_assets=None):
    script_dir = Path(__file__).resolve().parent
    candidates = []
    if explicit_assets:
        candidates.append(Path(explicit_assets))
    candidates.extend([
        Path.cwd() / "assets",
        script_dir / "assets",
    ])
    for d in candidates:
        if (d / "manifest.json").is_file():
            return d, None

    zip_name = f"CLOUD_BUNDLE_{SLUG}.zip"
    zip_candidates = [
        Path.cwd() / zip_name,
        script_dir / zip_name,
        Path("/mnt/data") / zip_name,
    ]
    for zc in zip_candidates:
        if zc.is_file():
            tmp_dir = Path(tempfile.mkdtemp(prefix=f"inkboil_{SLUG}_"))
            with zipfile.ZipFile(zc, "r") as zf:
                zf.extractall(tmp_dir)
            if (tmp_dir / "assets" / "manifest.json").is_file():
                return tmp_dir / "assets", tmp_dir

    raise FileNotFoundError(
        f"Could not find assets/manifest.json or {zip_name} in current dir, {script_dir}, or /mnt/data"
    )


def load_rgba(path_obj):
    im = Image.open(path_obj).convert("RGBA")
    return np.array(im, dtype=np.uint8)


def load_bgr(path_obj, w, h):
    im = Image.open(path_obj).convert("RGB").resize((w, h), Image.Resampling.LANCZOS)
    rgb = np.array(im, dtype=np.uint8)
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)


def alpha_blit(dst_bgr, src_rgba, dest_x, dest_y, scale_x=1.0, scale_y=1.0, angle_deg=0.0):
    if src_rgba is None or src_rgba.size == 0:
        return
    sh, sw = src_rgba.shape[:2]
    nw = max(1, int(round(sw * scale_x)))
    nh = max(1, int(round(sh * scale_y)))
    if nw != sw or nh != sh:
        interp = cv2.INTER_AREA if (nw < sw and nh < sh) else cv2.INTER_LINEAR
        img = cv2.resize(src_rgba, (nw, nh), interpolation=interp)
    else:
        img = src_rgba

    if abs(angle_deg) > 0.05:
        center = (nw * 0.5, nh * 0.5)
        M = cv2.getRotationMatrix2D(center, angle_deg, 1.0)
        img = cv2.warpAffine(img, M, (nw, nh), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))

    dh, dw = dst_bgr.shape[:2]
    x0 = int(round(dest_x))
    y0 = int(round(dest_y))
    x1 = x0 + nw
    y1 = y0 + nh

    cx0 = max(0, x0)
    cy0 = max(0, y0)
    cx1 = min(dw, x1)
    cy1 = min(dh, y1)
    if cx0 >= cx1 or cy0 >= cy1:
        return

    sx0 = cx0 - x0
    sy0 = cy0 - y0
    sx1 = sx0 + (cx1 - cx0)
    sy1 = sy0 + (cy1 - cy0)

    crop = img[sy0:sy1, sx0:sx1]
    alpha = crop[:, :, 3:4].astype(np.float32) / 255.0
    if np.max(alpha) <= 0.001:
        return

    fg_bgr = crop[:, :, 2::-1].astype(np.float32)
    bg_region = dst_bgr[cy0:cy1, cx0:cx1].astype(np.float32)
    blended = fg_bgr * alpha + bg_region * (1.0 - alpha)
    dst_bgr[cy0:cy1, cx0:cx1] = np.clip(blended, 0, 255).astype(np.uint8)


def apply_camera_motion(bg_bgr, cam_spec, p, t, W, H):
    preset = (cam_spec or {}).get("preset", "push-in")
    intensity = float((cam_spec or {}).get("intensity", 1.0))
    ease = ease_in_out_cubic(p)

    scale = 1.06
    tx = 0.0
    ty = 0.0

    if preset == "push-in":
        scale = 1.05 + 0.12 * ease * intensity
        ty = -0.012 * ease * H
    elif preset == "pan-right":
        scale = 1.14
        tx = (-0.04 + 0.08 * ease) * W * intensity
    elif preset == "dramatic-zoom":
        scale = 1.04 + 0.20 * ease * intensity
        ty = -0.018 * ease * H
    elif preset == "impact-shake":
        scale = 1.12
        if p < 0.35:
            damp = 1.0 - (p / 0.35)
            tx = math.sin(t * 48.0) * 0.018 * W * damp
            ty = math.cos(t * 42.0) * 0.014 * H * damp

    tx += math.sin(t * 1.9) * 0.004 * W
    ty += math.cos(t * 1.4) * 0.003 * H

    cx = W * 0.5
    cy = H * 0.5
    M = np.array([
        [scale, 0.0, (1.0 - scale) * cx + tx],
        [0.0, scale, (1.0 - scale) * cy + ty],
    ], dtype=np.float32)
    return cv2.warpAffine(bg_bgr, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)


def draw_speed_lines(frame, t, dark_mood, W, H):
    overlay = frame.copy()
    cx, cy = int(W * 0.5), int(H * 0.48)
    rot = math.floor(t * 12.0) * 0.14
    col = (255, 232, 180) if dark_mood else (18, 22, 32)
    r0 = int(min(W, H) * 0.30)
    r1 = int(max(W, H) * 0.78)
    for i in range(24):
        a = (i / 24.0) * math.pi * 2.0 + rot
        ri = r0 + (i % 3) * int(W * 0.04)
        p0 = (int(cx + math.cos(a) * ri), int(cy + math.sin(a) * ri))
        p1 = (int(cx + math.cos(a) * r1), int(cy + math.sin(a) * r1))
        thick = max(2, int((3 + (i % 2) * 2.5) * (W / 1080.0)))
        cv2.line(overlay, p0, p1, col, thick, lineType=cv2.LINE_AA)
    cv2.addWeighted(overlay, 0.22, frame, 0.78, 0, dst=frame)


def draw_spores(frame, t, dark_mood, W, H):
    col = (255, 226, 141) if dark_mood else (195, 240, 255)
    count = 14 if dark_mood else 8
    for i in range(count):
        px = int(((i * 197.0 + math.sin(t * 0.7 + i) * 55.0) % 1080.0) * (W / 1080.0))
        py = int((((i * 251.0 - t * (34.0 + (i % 4) * 10.0)) % 1920.0)) * (H / 1920.0))
        rad = max(2, int((3 + (i % 3) * 1.8) * (W / 1080.0)))
        cv2.circle(frame, (px, py), rad, col, -1, lineType=cv2.LINE_AA)


def draw_transition_mask(frame, shot, local_t, shot_dur, W, H):
    fade = 0.24
    enter = shot.get("enter")
    exit_fx = shot.get("exit")
    cx, cy = W // 2, int(H * 0.46)
    max_r = int(math.hypot(W, H) * 0.65)

    if enter == "iris-in" and local_t < fade:
        prog = ease_out_back(local_t / fade)
        rad = max(4, int(max_r * prog))
        mask = np.zeros((H, W), dtype=np.uint8)
        cv2.circle(mask, (cx, cy), rad, 255, -1, lineType=cv2.LINE_AA)
        frame[mask == 0] = (10, 9, 14)
    elif exit_fx == "iris-out" and (shot_dur - local_t) < fade:
        prog = max(0.0, (shot_dur - local_t) / fade)
        rad = max(4, int(max_r * prog))
        mask = np.zeros((H, W), dtype=np.uint8)
        cv2.circle(mask, (cx, cy), rad, 255, -1, lineType=cv2.LINE_AA)
        frame[mask == 0] = (10, 9, 14)


def build_vignette(W, H):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = (xx - W * 0.5) / (W * 0.5)
    ny = (yy - H * 0.5) / (H * 0.5)
    dist = np.sqrt(nx * nx + ny * ny)
    vig = 1.0 - np.clip((dist - 0.55) / 0.85, 0.0, 1.0) * 0.26
    return vig[:, :, None].astype(np.float32)


def render_cloud_video(assets_dir, out_path, width, height, fps):
    manifest_path = assets_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    if manifest.get("slug") != SLUG:
        raise RuntimeError(f"Slug mismatch: script={SLUG} vs manifest={manifest.get('slug')}")
    if manifest.get("buildId") != BUILD_ID:
        raise RuntimeError(
            f"BUILD_ID mismatch! script={BUILD_ID} vs manifest={manifest.get('buildId')}. "
            "Refusing to render wrong assets."
        )

    shots = manifest["shots"]
    lines = manifest.get("lines", [])
    mouth_frames = manifest.get("mouthCurve", [])
    duration = float(manifest["duration"])
    total_frames = max(1, int(math.ceil(duration * fps)))
    sx_glob = width / 1080.0
    sy_glob = height / 1920.0

    bg_cache = {}
    sprite_cache = {}
    overlay_cache = {}

    def get_bg(rel):
        if rel not in bg_cache:
            bg_cache[rel] = load_bgr(assets_dir / rel, width, height)
        return bg_cache[rel]

    def get_rgba(rel, cache):
        if not rel:
            return None
        if rel not in cache:
            p = assets_dir / rel
            cache[rel] = load_rgba(p) if p.is_file() else None
        return cache[rel]

    vig = build_vignette(width, height)
    out_file = Path(out_path)
    out_file.parent.mkdir(parents=True, exist_ok=True)

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(out_file), fourcc, float(fps), (width, height))
    if not writer.isOpened():
        out_file = out_file.with_suffix(".avi")
        writer = cv2.VideoWriter(str(out_file), cv2.VideoWriter_fourcc(*"MJPG"), float(fps), (width, height))
        if not writer.isOpened():
            raise RuntimeError("cv2.VideoWriter failed to open output stream")

    grain_seed = 0
    rng = np.random.default_rng(1337)
    grain_noise = rng.integers(-6, 7, size=(height // 4, width // 4, 1), dtype=np.int16)

    for f in range(total_frames):
        t = min(duration, f / float(fps))
        shot_idx = len(shots) - 1
        for i, s in enumerate(shots):
            if s["start"] <= t < s["end"]:
                shot_idx = i
                break
        shot = shots[shot_idx]
        shot_dur = max(0.25, float(shot["end"]) - float(shot["start"]))
        local_t = max(0.0, t - float(shot["start"]))
        p = max(0.0, min(1.0, local_t / shot_dur))
        dark_mood = bool(shot.get("darkMood", False))

        bg = get_bg(shot["bg"])
        frame = apply_camera_motion(bg, shot.get("camera"), p, t, width, height)

        active_line_idx = -1
        for k, ln in enumerate(lines):
            if ln["start"] - 0.04 <= t <= ln["end"] + 0.08:
                active_line_idx = k
                break

        mouth_lvl = 0
        if mouth_frames:
            m_idx = max(0, min(len(mouth_frames) - 1, int(math.floor(t * 30.0))))
            mouth_lvl = int(mouth_frames[m_idx]) % 4
        else:
            mouth_lvl = int(abs(math.sin(t * 14.0)) * 3.0) % 4

        boil_f = int(math.floor(t * 10.0)) % 3
        is_blink = (t % 3.1) > 2.95

        for a_idx, act in enumerate(shot.get("actors", [])):
            cx = act["cx"] * sx_glob
            bottom_y = act["bottomY"] * sy_glob
            target_h = act["height"] * sy_glob
            target_w = act["width"] * sx_glob

            # Contact shadow ellipse
            shadow_overlay = frame.copy()
            cv2.ellipse(
                shadow_overlay,
                (int(cx), int(bottom_y - 4 * sy_glob)),
                (max(12, int(target_w * 0.34)), max(6, int(18 * sy_glob))),
                0, 0, 360, (12, 10, 16), -1, lineType=cv2.LINE_AA
            )
            cv2.addWeighted(shadow_overlay, 0.42, frame, 0.58, 0, dst=frame)

            speaks = bool(act.get("speaks", a_idx == 0)) and (active_line_idx >= 0)
            key = "blink" if is_blink else f"m{mouth_lvl if speaks else 0}"
            sprite_rel = act["sprites"].get(key) or act["sprites"].get("m0")
            sprite = get_rgba(sprite_rel, sprite_cache)
            if sprite is not None:
                sh, sw = sprite.shape[:2]
                base_scale = target_h / float(max(1, sh))
                breath = math.sin(t * 3.1 + a_idx) * 0.022
                sc_x = base_scale * (1.0 - breath * 0.4)
                sc_y = base_scale * (1.0 + breath)
                jitter_x = ((boil_f - 1) * 1.4) * sx_glob
                jitter_y = (((boil_f * 2) % 3 - 1) * 1.0) * sy_glob
                dw = sw * sc_x
                dh = sh * sc_y
                dx = cx - dw * 0.5 + jitter_x
                dy = bottom_y - dh + (breath * 14.0 * sy_glob) + jitter_y
                alpha_blit(frame, sprite, dx, dy, scale_x=sc_x, scale_y=sc_y)

        draw_spores(frame, t, dark_mood, width, height)
        if shot.get("hasSpeedLines"):
            draw_speed_lines(frame, t, dark_mood, width, height)

        if shot.get("fxOverlay"):
            ov = shot["fxOverlay"]
            rgba = get_rgba(ov["file"], overlay_cache)
            alpha_blit(frame, rgba, ov["x"] * sx_glob, ov["y"] * sy_glob, scale_x=sx_glob, scale_y=sy_glob)

        if shot.get("banner"):
            bn = shot["banner"]
            rgba = get_rgba(bn["file"], overlay_cache)
            pop = ease_out_back(min(1.0, local_t / 0.35))
            if rgba is not None and pop > 0.02:
                bh, bw = rgba.shape[:2]
                cx_bn = (bn["x"] + bw * 0.5) * sx_glob
                cy_bn = (bn["y"] + bh * 0.5) * sy_glob
                scx = sx_glob * pop
                scy = sy_glob * pop
                alpha_blit(frame, rgba, cx_bn - (bw * scx) * 0.5, cy_bn - (bh * scy) * 0.5, scale_x=scx, scale_y=scy)

        if active_line_idx >= 0 and active_line_idx < len(lines):
            ln = lines[active_line_idx]
            if ln.get("captionOverlay"):
                cap = ln["captionOverlay"]
                rgba = get_rgba(cap["file"], overlay_cache)
                pop = ease_out_back(min(1.0, max(0.0, t - ln["start"]) / 0.16))
                if rgba is not None:
                    sc_pop = 0.90 + 0.10 * pop
                    ch, cw = rgba.shape[:2]
                    cx_cap = (cap["x"] + cw * 0.5) * sx_glob
                    cy_cap = (cap["y"] + ch * 0.5) * sy_glob
                    scx = sx_glob * sc_pop
                    scy = sy_glob * sc_pop
                    alpha_blit(frame, rgba, cx_cap - (cw * scx) * 0.5, cy_cap - (ch * scy) * 0.5, scale_x=scx, scale_y=scy)

        if shot.get("hasLetterbox"):
            bar_h = int(130 * sy_glob)
            frame[:bar_h, :] = (7, 6, 9)
            frame[-bar_h:, :] = (7, 6, 9)

        draw_transition_mask(frame, shot, local_t, shot_dur, width, height)

        # Vignette + lightweight 10fps film grain
        grain_step = int(math.floor(t * 10.0))
        if grain_step != grain_seed:
            grain_seed = grain_step
            grain_noise = rng.integers(-6, 7, size=(height // 4, width // 4, 1), dtype=np.int16)
        grain_full = cv2.resize(grain_noise.squeeze(-1), (width, height), interpolation=cv2.INTER_NEAREST)[:, :, None]
        frame = np.clip(frame.astype(np.float32) * vig + grain_full, 0, 255).astype(np.uint8)

        writer.write(frame)
        if (f + 1) % max(1, fps * 2) == 0 or f + 1 == total_frames:
            print(f"[{SLUG} | BUILD_ID={BUILD_ID}] {f + 1}/{total_frames} frames rendered")

    writer.release()
    size_mb = out_file.stat().st_size / (1024.0 * 1024.0)
    print(f"DONE: {out_file} ({width}x{height} @ {fps}fps, {total_frames} frames, {size_mb:.2f} MB, BUILD_ID={BUILD_ID})")
    return str(out_file)


def main():
    parser = argparse.ArgumentParser(description=f"Inkboil Cloud Renderer for {SLUG} (BUILD_ID={BUILD_ID})")
    parser.add_argument("--assets", default=None, help="Path to extracted assets directory containing manifest.json")
    parser.add_argument("--out", default=f"silent_{SLUG}.mp4", help="Output silent MP4 path")
    parser.add_argument("--width", type=int, default=DEFAULT_WIDTH)
    parser.add_argument("--height", type=int, default=DEFAULT_HEIGHT)
    parser.add_argument("--fps", type=int, default=DEFAULT_FPS)
    args = parser.parse_args()

    assets_dir, tmp_dir = locate_assets_dir(args.assets)
    render_cloud_video(assets_dir, args.out, args.width, args.height, args.fps)


if __name__ == "__main__":
    main()
`
}

export async function buildCloudRenderPack({
  studioRoot,
  showDir,
  profile = 'mobile',
  cloudWidth = 1080,
  cloudHeight = 1920,
  cloudFps = 30,
} = {}) {
  const showJsonPath = path.join(showDir, 'show.toon.json')
  if (!fs.existsSync(showJsonPath)) throw new Error(`Missing ${showJsonPath}`)
  const showSpec = JSON.parse(fs.readFileSync(showJsonPath, 'utf8'))
  const slug = showSpec.slug || path.basename(showDir)

  const timingPath = path.join(showDir, 'audio/timing.json')
  const mouthPath = path.join(showDir, 'audio/mouth-curve.json')
  const timing = fs.existsSync(timingPath) ? JSON.parse(fs.readFileSync(timingPath, 'utf8')) : null
  const mouthCurve = fs.existsSync(mouthPath) ? JSON.parse(fs.readFileSync(mouthPath, 'utf8')) : null

  compileShowPages({ showDir, showSpec, timing, mouthCurve, studioRoot })

  const buildId = computeBuildId(showDir)
  const outDir = path.join(showDir, 'out')
  const snapDir = path.join(outDir, 'snapshots')
  const cloudDir = path.join(outDir, 'cloud')
  const assetsDir = path.join(cloudDir, 'assets')

  // Clean previous outputs so stale shots or bundles never remain
  fs.rmSync(snapDir, { recursive: true, force: true })
  fs.rmSync(cloudDir, { recursive: true, force: true })
  fs.mkdirSync(snapDir, { recursive: true })
  fs.mkdirSync(assetsDir, { recursive: true })

  const engine = showSpec.engine || 'remix3d'
  const webgl = engine === 'remix3d' || engine === 'three3d'
  const plat = getPlatformProfile(profile, { webgl, workers: 1 })
  const snapW = 1080
  const snapH = 1920

  const relShow = path.relative(studioRoot, showDir).split(path.sep).join('/')
  const { server, port } = await startStaticServer(studioRoot)
  const baseUrl = `http://127.0.0.1:${port}/${relShow}`
  const pool = await openCdpPool({ width: snapW, height: snapH, profile, webgl, workers: 1 })
  const page = pool.pages[0]

  const snapshotFiles = []

  try {
    const q = `profile=${encodeURIComponent(plat.profileName)}&w=${snapW}&h=${snapH}`

    // Separate cover snapshots
    for (const v of ['v1', 'v2']) {
      await page.goto(`${baseUrl}/cover.html?v=${v}&${q}`)
      const fname = `cover-${v}.jpg`
      fs.writeFileSync(path.join(snapDir, fname), await page.screenshotJpeg(92))
      snapshotFiles.push(fname)
    }

    // Separate full-frame shot snapshots
    await page.goto(`${baseUrl}/stage.html?${q}`)
    const shots = await page.evaluate(`window.__shots`)
    const duration = await page.evaluate(`window.__duration`)
    const hasRemixHooks = await page.evaluate(`typeof window.__setCloudBgOnly === 'function'`)

    const shotSummaries = []
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]
      const mid = s.start + (s.end - s.start) * 0.55
      const dataUrl = await page.evaluate(`(function(){
        if (window.__setCloudBgOnly) window.__setCloudBgOnly(false);
        window.__renderAt(${mid.toFixed(3)});
        return window.__grabFrameJpeg(0.92);
      })()`)
      const fname = `${String(i + 1).padStart(2, '0')}_${safeSlugPart(s.id, `shot${i + 1}`)}.jpg`
      fs.writeFileSync(path.join(snapDir, fname), decodeDataUrl(dataUrl))
      snapshotFiles.push(fname)
      const beatLine = timing?.lines?.[s.beat]?.text || ''
      shotSummaries.push({ index: i + 1, id: s.id || `shot-${i + 1}`, file: fname, start: s.start, end: s.end, line: beatLine })
    }

    const indexLines = [
      `INKBOIL STUDIO — SEPARATE SNAPSHOT VERIFICATION`,
      `Slug: ${slug}`,
      `Title: ${showSpec.title || slug}`,
      `Engine: ${engine}`,
      `Build ID: ${buildId}`,
      `Duration: ${Number(duration).toFixed(2)}s`,
      `Snapshots (${snapshotFiles.length} separate files):`,
      `- cover-v1.jpg (Cuphead Sun cover)`,
      `- cover-v2.jpg (Hollow Lantern cover)`,
      ...shotSummaries.map((s) => `- ${s.file} [${s.start.toFixed(2)}s - ${s.end.toFixed(2)}s]: ${s.line || s.id}`),
    ]
    fs.writeFileSync(path.join(snapDir, 'SNAPSHOT_INDEX.txt'), indexLines.join('\n') + '\n')

    // Build cloud render plates + actor sprites + overlays
    const manifestShots = []
    const mouthVals = [0.06, 0.35, 0.68, 0.98]

    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]
      const ii = String(i + 1).padStart(2, '0')
      const mid = s.start + (s.end - s.start) * 0.55
      const bgFile = `bg_${ii}.jpg`

      if (hasRemixHooks) {
        const bgUrl = await page.evaluate(`(function(){
          window.__setCloudBgOnly(true);
          window.__renderAt(${mid.toFixed(3)});
          const out = window.__grabFrameJpeg(0.90);
          window.__setCloudBgOnly(false);
          return out;
        })()`)
        fs.writeFileSync(path.join(assetsDir, bgFile), decodeDataUrl(bgUrl))
      } else {
        fs.copyFileSync(path.join(snapDir, shotSummaries[i].file), path.join(assetsDir, bgFile))
      }

      const layout = hasRemixHooks
        ? await page.evaluate(`window.__getShotActorsLayout(${i}, ${mid.toFixed(3)})`)
        : []

      const actorsMeta = []
      for (let j = 0; j < layout.length; j++) {
        const info = layout[j]
        const jj = String(j + 1).padStart(2, '0')
        const sprites = {}
        for (let m = 0; m < mouthVals.length; m++) {
          const spName = `actor_${ii}_${jj}_m${m}.png`
          const pngUrl = await page.evaluate(`window.__exportActorSpritePng(${i}, ${j}, { mouthOpen: ${mouthVals[m]}, blink: false, boilFrame: 0 })`)
          fs.writeFileSync(path.join(assetsDir, spName), decodeDataUrl(pngUrl))
          sprites[`m${m}`] = spName
        }
        const blinkName = `actor_${ii}_${jj}_blink.png`
        const blinkUrl = await page.evaluate(`window.__exportActorSpritePng(${i}, ${j}, { mouthOpen: 0.04, blink: true, boilFrame: 0 })`)
        fs.writeFileSync(path.join(assetsDir, blinkName), decodeDataUrl(blinkUrl))
        sprites.blink = blinkName

        actorsMeta.push({ ...info, sprites })
      }

      let banner = null
      if (hasRemixHooks && s.bannerTitle) {
        const bObj = await page.evaluate(`window.__exportOverlayPng('banner', ${JSON.stringify({ title: s.bannerTitle, sub: s.bannerSub || '' })})`)
        if (bObj?.dataUrl) {
          const bName = `banner_${ii}.png`
          fs.writeFileSync(path.join(assetsDir, bName), decodeDataUrl(bObj.dataUrl))
          banner = { file: bName, x: bObj.x, y: bObj.y, w: bObj.w, h: bObj.h }
        }
      }

      let fxOverlay = null
      const darkMood = s.mood === 'hollow-lantern'
      if (hasRemixHooks && Array.isArray(s.fx) && s.fx.length) {
        const fxObj = await page.evaluate(`window.__exportOverlayPng('fx', ${JSON.stringify({ fx: s.fx, darkMood })})`)
        if (fxObj?.dataUrl) {
          const fxName = `fx_${ii}.png`
          fs.writeFileSync(path.join(assetsDir, fxName), decodeDataUrl(fxObj.dataUrl))
          fxOverlay = { file: fxName, x: fxObj.x, y: fxObj.y, w: fxObj.w, h: fxObj.h }
        }
      }

      const fxTypes = (s.fx || []).map((item) => (typeof item === 'string' ? item : item?.type))
      manifestShots.push({
        id: s.id || `shot-${i + 1}`,
        start: s.start,
        end: s.end,
        mood: s.mood || 'cuphead-sun',
        darkMood,
        enter: s.enter || null,
        exit: s.exit || null,
        camera: s.camera || { preset: 'push-in', intensity: 1.0 },
        bg: bgFile,
        actors: actorsMeta,
        banner,
        fxOverlay,
        hasSpeedLines: fxTypes.includes('speed-lines'),
        hasLetterbox: fxTypes.includes('letterbox'),
      })
    }

    // Export pre-rendered Thai caption PNGs (avoids missing libraqm in Gemini Pillow)
    const rawLines = timing?.lines || []
    const manifestLines = []
    for (let k = 0; k < rawLines.length; k++) {
      const ln = rawLines[k]
      const midT = (Number(ln.start) + Number(ln.end)) * 0.5
      const coverShot = manifestShots.find((s) => midT >= s.start && midT < s.end) || manifestShots[0]
      const darkMood = Boolean(coverShot?.darkMood)
      let captionOverlay = null
      if (hasRemixHooks && ln.text) {
        const cObj = await page.evaluate(`window.__exportOverlayPng('caption', ${JSON.stringify({ line: ln, sampleT: midT, darkMood })})`)
        if (cObj?.dataUrl) {
          const capName = `cap_${String(k + 1).padStart(2, '0')}.png`
          fs.writeFileSync(path.join(assetsDir, capName), decodeDataUrl(cObj.dataUrl))
          captionOverlay = { file: capName, x: cObj.x, y: cObj.y, w: cObj.w, h: cObj.h }
        }
      }
      manifestLines.push({
        text: ln.text || '',
        start: Number(ln.start || 0),
        end: Number(ln.end || 0),
        captionOverlay,
      })
    }

    const manifest = {
      slug,
      title: showSpec.title || slug,
      buildId,
      engine,
      width: cloudWidth,
      height: cloudHeight,
      fps: cloudFps,
      duration: Number(duration),
      shots: manifestShots,
      lines: manifestLines,
      mouthCurve: mouthCurve?.frames || [],
    }
    fs.writeFileSync(path.join(assetsDir, 'manifest.json'), JSON.stringify(manifest, null, 2))
  } finally {
    await pool.close()
    server.close()
  }

  // Generate & compile-check Python renderer
  const pyName = `render_${slug}.py`
  const pyPath = path.join(cloudDir, pyName)
  fs.writeFileSync(pyPath, generateCloudRenderPython({
    slug,
    title: showSpec.title || slug,
    buildId,
    width: cloudWidth,
    height: cloudHeight,
    fps: cloudFps,
  }))
  const pyChk = spawnSync('python3', ['-m', 'py_compile', pyPath], { encoding: 'utf8' })
  if (pyChk.status !== 0) {
    throw new Error(`Python syntax check failed for ${pyPath}: ${pyChk.stderr}`)
  }

  // Create CLOUD_BUNDLE_<slug>.zip using Python stdlib zipfile
  const zipName = `CLOUD_BUNDLE_${slug}.zip`
  const zipPath = path.join(cloudDir, zipName)
  const zipRun = spawnSync('python3', [
    '-c',
    `import os, zipfile, pathlib
cloud = pathlib.Path(${JSON.stringify(cloudDir)})
zpath = cloud / ${JSON.stringify(zipName)}
with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as zf:
  zf.write(cloud / ${JSON.stringify(pyName)}, ${JSON.stringify(pyName)})
  for p in sorted((cloud / 'assets').rglob('*')):
    if p.is_file():
      zf.write(p, p.relative_to(cloud).as_posix())
`,
  ], { encoding: 'utf8' })
  if (zipRun.status !== 0) {
    throw new Error(`Failed creating cloud zip bundle: ${zipRun.stderr}`)
  }

  const verifyManifest = {
    slug,
    title: showSpec.title || slug,
    buildId,
    engine,
    createdAt: new Date().toISOString(),
    snapshotFiles,
    pythonScript: pyName,
    pythonSha256: sha256File(pyPath),
    bundleZip: zipName,
    bundleSha256: sha256File(zipPath),
    expectedSilentVideo: `silent_${slug}.mp4`,
  }
  const verifyJson = JSON.stringify(verifyManifest, null, 2) + '\n'
  fs.writeFileSync(path.join(snapDir, 'VERIFY_MANIFEST.json'), verifyJson)
  fs.writeFileSync(path.join(cloudDir, 'VERIFY_MANIFEST.json'), verifyJson)

  const promptTxt = `# GEMINI CLOUD RENDER INSTRUCTIONS
Episode: ${showSpec.title || slug} (${slug})
Verify Build ID: ${buildId}

1. ตรวจดูภาพในโฟลเดอร์ snapshots/ ก่อนว่าตรงกับตอน "${showSpec.title || slug}" (${snapshotFiles.length} ภาพแยก)
2. ใช้ไฟล์ในชุดนี้:
   - ${zipName}
   - ${pyName}
   - VERIFY_MANIFEST.json (buildId = ${buildId})
3. รันบน Gemini Code Execution (ใช้แค่ Python + Pillow + NumPy + OpenCV — ห้ามใช้ ffmpeg):
   - แตกไฟล์ ${zipName} แล้วรัน \`python3 ${pyName} --out silent_${slug}.mp4\`
   - สคริปต์จะเช็ก \`BUILD_ID == "${buildId}"\` และสร้างวิดีโอแนวตั้ง ${cloudWidth}x${cloudHeight} @ ${cloudFps}fps แบบไม่มีเสียงให้ทันที
4. ส่งไฟล์ \`silent_${slug}.mp4\` กลับเข้า Google Drive โฟลเดอร์ \`AI_BRIDGE/inkboil/renders/\`
5. กลับมาฝั่ง Termux แล้วรัน:
   node pipeline/cli.mjs bridge pull-renders && node pipeline/cli.mjs mux ${slug}
`
  fs.writeFileSync(path.join(cloudDir, 'GEMINI_RUN_PROMPT.txt'), promptTxt)

  // Mirror separate snapshots cleanly to Download/ANIMATION/output/<slug>/snapshots/ for easy phone viewing
  let exportedSnapDir = null
  if (fs.existsSync(ANIMATION_EXPORT_ROOT)) {
    exportedSnapDir = path.join(ANIMATION_EXPORT_ROOT, 'output', slug, 'snapshots')
    fs.rmSync(exportedSnapDir, { recursive: true, force: true })
    fs.mkdirSync(exportedSnapDir, { recursive: true })
    for (const f of fs.readdirSync(snapDir)) {
      fs.copyFileSync(path.join(snapDir, f), path.join(exportedSnapDir, f))
    }
  }

  return {
    slug,
    buildId,
    snapDir,
    exportedSnapDir,
    snapshotFiles,
    cloudDir,
    pyPath,
    zipPath,
    verifyManifest,
  }
}
