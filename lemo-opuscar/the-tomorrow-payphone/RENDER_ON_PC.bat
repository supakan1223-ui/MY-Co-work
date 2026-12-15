@echo off
cd /d "%~dp0"
echo === Rendering The Tomorrow Payphone (9:16 3D) ===
node pc-render.mjs %*
echo.
pause
