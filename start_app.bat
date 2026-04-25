@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul 2>&1
title FinTech - Withdrawal Simulator
color 0A

set "ROOT=%~dp0"
set "VENV=%ROOT%.venv\Scripts"
set "BACKEND=%ROOT%services\fintech-local-backend"
set "FRONTEND=%ROOT%apps\fintech-web"

:: ── Local integration env (DeltaForex) ─────────────────
:: FinTech corre localmente, asi que estas variables se fijan aqui
:: antes de lanzar uvicorn para que el backend las herede.
set "DELTAFOREX_BASE_URL=https://deltaforex.org"
set "NETWORK_SYNC_RESULT_URL_TEMPLATE=%DELTAFOREX_BASE_URL%/api/integration/network-reports/{batch_id}/result"
set "NETWORK_SYNC_SHARED_SECRET=DFX_FINTECH_SYNC_2026_04_22_Q7m4K9p2X8v6N3s1"

echo ╔══════════════════════════════════════════╗
echo ║   FinTech - Withdrawal Simulator         ║
echo ╚══════════════════════════════════════════╝
echo.

:: ── Check prerequisites ─────────────────────────────────
if not exist "%VENV%\python.exe" (
    echo [ERROR] No se encontro .venv\Scripts\python.exe
    echo         Ejecuta:  python -m venv .venv
    pause
    exit /b 1
)
if not exist "%BACKEND%\api.py" (
    echo [ERROR] No se encontro services\fintech-local-backend\api.py
    pause
    exit /b 1
)
if not exist "%FRONTEND%\package.json" (
    echo [ERROR] No se encontro apps\fintech-web\package.json
    pause
    exit /b 1
)

:: ── Kill previous instances ─────────────────────────────
echo [1/4] Cerrando instancias previas...
taskkill /f /fi "WINDOWTITLE eq FinTech-Backend*" >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq FinTech-Frontend*" >nul 2>&1
taskkill /f /im "uvicorn.exe" >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000.*LISTENING" 2^>nul') do (
    taskkill /f /pid %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000.*LISTENING" 2^>nul') do (
    taskkill /f /pid %%a >nul 2>&1
)
timeout /t 1 /nobreak >nul

:: ── Start Backend (FastAPI) ─────────────────────────────
echo [2/4] Iniciando Backend (FastAPI :8000)...
start "FinTech-Backend" /min cmd /k "cd /d %BACKEND% & %VENV%\python.exe -m uvicorn api:app --host 0.0.0.0 --port 8000"
timeout /t 2 /nobreak >nul

:: ── Build & Start Frontend (Next.js) ────────────────────
echo [3/4] Compilando e iniciando Frontend (Next.js :3000)...
start "FinTech-Frontend" /min cmd /k "cd /d %FRONTEND% & npm run build & npm start"

:: ── Wait for frontend to be ready ───────────────────────
echo [4/4] Esperando que el frontend este listo...
set "READY=0"
for /l %%i in (1,1,30) do (
    if "!READY!"=="0" (
        timeout /t 2 /nobreak >nul
        powershell -command "try { $r = Invoke-WebRequest -Uri http://localhost:3000 -UseBasicParsing -TimeoutSec 2; exit 0 } catch { exit 1 }" && set "READY=1"
    )
)

:: ── Open browser ────────────────────────────────────────
echo.
echo ════════════════════════════════════════════
echo   App lista en: http://localhost:3000
echo   Backend API:  http://localhost:8000/docs
echo   DeltaForex:   %DELTAFOREX_BASE_URL%
echo ════════════════════════════════════════════
echo.
echo   Para detener, ejecuta stop_app.bat
echo   o simplemente cierra esta ventana.
echo.
start "" http://localhost:3000

echo Presiona cualquier tecla para detener todo...
pause >nul

:: ── Cleanup on exit ─────────────────────────────────────
call "%ROOT%stop_app.bat"
