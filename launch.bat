@echo off
rem Subway Surfers: Neon Edition - local launch
setlocal
cd /d "%~dp0"
set "PORT=8080"

where python >nul 2>nul
if %errorlevel%==0 (
  set "PY=python"
) else (
  where py >nul 2>nul
  if %errorlevel%==0 (
    set "PY=py -3"
  ) else (
    echo Python not found. Simply open index.html in your browser - the game works from file:// too.
    pause
    exit /b 1
  )
)

echo Starting local server at http://localhost:%PORT%/ ...
start "Subway Surfers local server" /min cmd /c "%PY% -m http.server %PORT% --bind 127.0.0.1"
timeout /t 2 /nobreak >nul
start "" "http://localhost:%PORT%/"
echo Server is running in a minimized window. Close that window to stop it.
timeout /t 3 /nobreak >nul
endlocal
