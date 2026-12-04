@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 server.py
) else (
  where python >nul 2>nul
  if not errorlevel 1 (
    python server.py
  ) else (
    start "" http://127.0.0.1:8765/
    node server.mjs
  )
)
pause
