# Cross-Platform Rendering & Termux Stability

Use `node scripts/detect-platform.mjs` to inspect active hardware defaults (`pc` vs `termux`).

## Hardware Profile Comparison

| Setting | `pc` Profile (Windows/macOS/Linux) | `termux` Profile (Android ARM64) |
|---|---|---|
| Browser | System Chrome / Edge / Puppeteer Chromium | `/data/data/com.termux/files/usr/bin/chromium-browser` |
| WebGL Backend | Hardware GPU ANGLE / Vulkan / Metal / D3D11 | Mesa `llvmpipe` (`--use-gl=angle --use-angle=gles-egl`) |
| Defaults | `30 fps`, `glScale=1.0`, `aa=1`, `shadow=2048` | `20 fps`, `glScale=0.75`, `aa=0`, `shadow=1024` |
| Workers / Batch | `workers=4`, `batch=60` | `workers=2`, `batch=25` |
| FFmpeg Threads | `0` (auto multi-core) | `1` (strictly non-overlapping, after Chromium closes) |

## Termux WebGL & Anti-Kill Rules (Learned the Hard Way)

1. **Software WebGL Flag Combo:** Chromium 159 on Termux returns black frames (`[0,0,0,0]`) with bundled SwiftShader Vulkan JIT. Always launch with:
   - Env: `LIBGL_ALWAYS_SOFTWARE=1`, `GALLIUM_DRIVER=llvmpipe`, `LP_NUM_THREADS=3`, `NO_AT_BRIDGE=1`, `DBUS_SESSION_BUS_ADDRESS=/dev/null`
   - Args: `--no-sandbox --no-zygote --disable-dev-shm-usage --renderer-process-limit=1 --use-gl=angle --use-angle=gles-egl --enable-unsafe-swiftshader`
2. **Orphan Process & Subshell Safety:** `NO_AT_BRIDGE=1 DBUS_SESSION_BUS_ADDRESS=/dev/null` stops `dbus-daemon` leaks. Never run `pkill -f <pattern>` when `<pattern>` matches your own shell command; use `pkill -x` if cleanup is needed.
3. **Never Overlap Chromium & Multi-Thread FFmpeg:** Finish all frame renders, close all browser instances completely, THEN encode with `ffmpeg -threads 1`.
4. **Atomic Resumable Frames:** Write to `fNNNNN.jpg.part` -> validate byte size (`>= 8000` bytes; fail fast on black frames) -> atomic `renameSync` to `fNNNNN.jpg`.
5. **Memory & Shadow Optimizations Already Applied:**
   - `sceneCache` in `engines/roblox-shorts/engine.js` prevents creating duplicate Three.js scenes per beat (~15 GB leak fixed).
   - Directional shadow maps clamped to `1024×1024` (`blurSamples=4`) on Termux and `dof: null` (avoids 18s/frame CPU BokehPass stalls).
6. **Android 16 OS Safeguard Checklist:** For long Termux renders (>3 min), keep `termux-wake-lock` active, Developer Options → *Disable child process restrictions* ON, and Termux battery set to *Unrestricted*.
