@echo off
setlocal enabledelayedexpansion
title QuantSight Terminal v2.5
cd /d "%~dp0"

echo.
echo   ██████  ██    ██  █████  ███    ██ ████████ ███████ ██  ██████  ██   ██ ████████
echo  ██    ██ ██    ██ ██   ██ ████   ██    ██    ██      ██ ██       ██   ██    ██
echo  ██    ██ ██    ██ ███████ ██ ██  ██    ██    ███████ ██ ██   ███ ███████    ██
echo  ██  ████ ██    ██ ██   ██ ██  ██ ██    ██         ██ ██ ██    ██ ██   ██    ██
echo   ██████   ██████  ██   ██ ██   ████    ██    ███████ ██  ██████  ██   ██    ██
echo.
echo   QuantSight — Professional Trading Terminal v2.5
echo   Forex  ·  Indian Stocks  ·  Commodities  ·  Crypto
echo  ──────────────────────────────────────────────────────────
echo.

:: Locate Python (prefer Anaconda if system python is missing or Windows Store stub)
set "PY_EXE="
if exist "C:\Users\sankp\anaconda3\python.exe" (
    set "PY_EXE=C:\Users\sankp\anaconda3\python.exe"
) else (
    for /f "delims=" %%P in ('where python 2^>nul') do (
        echo "%%P" | findstr /i "WindowsApps" >nul
        if errorlevel 1 (
            if not defined PY_EXE set "PY_EXE=%%P"
        )
    )
)

if not defined PY_EXE (
    echo [ERROR] Python executable not found. Please install Python or Anaconda.
    pause
    exit /b 1
)

echo [Python] Using: %PY_EXE%

:: Check if Node/npm + node_modules exist for Vite dev mode
set "HAS_VITE=0"
where npm >nul 2>&1
if not errorlevel 1 (
    if exist "%~dp0frontend\node_modules" set "HAS_VITE=1"
)

:: Check if backend is already listening on port 8000
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 (
    echo [Info] QuantSight backend is already running on port 8000.
    if "%HAS_VITE%"=="1" (
        start "" "http://localhost:5173"
    ) else (
        start "" "http://localhost:8000"
    )
    goto :eof
)

if "%HAS_VITE%"=="1" (
    echo Starting backend API  ^(port 8000^)...
    start "QuantSight Backend" cmd /k "cd /d "%~dp0backend" && "%PY_EXE%" -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload"

    timeout /t 3 /nobreak >nul

    echo Starting frontend UI  ^(port 5173^)...
    start "QuantSight Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

    timeout /t 4 /nobreak >nul
    echo Opening terminal in browser...
    start "" "http://localhost:5173"

    echo.
    echo   Backend  -^> http://localhost:8000
    echo   Terminal -^> http://localhost:5173
    echo.
    pause
) else (
    echo Starting QuantSight Terminal server ^(port 8000^)...
    :: Launch background poller to open browser once server is ready
    start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 30; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/api/health' -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:8000'; break } } catch {}; Start-Sleep -Milliseconds 500 }"

    echo.
    echo   Terminal URL -^> http://localhost:8000
    echo   Keep this window open while using QuantSight. Close it to stop the server.
    echo.
    cd /d "%~dp0backend"
    "%PY_EXE%" -m uvicorn main:app --host 127.0.0.1 --port 8000
)
