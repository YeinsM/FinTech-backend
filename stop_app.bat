@echo off
chcp 65001 >nul 2>&1
echo Deteniendo FinTech...

:: Kill backend (uvicorn)
taskkill /f /fi "WINDOWTITLE eq FinTech-Backend*" >nul 2>&1
taskkill /f /im "uvicorn.exe" >nul 2>&1

:: Kill frontend (next.js on port 3000)
taskkill /f /fi "WINDOWTITLE eq FinTech-Frontend*" >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000.*LISTENING" 2^>nul') do (
    taskkill /f /pid %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000.*LISTENING" 2^>nul') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo FinTech detenido.
timeout /t 2 /nobreak >nul
