# Agent: Verify App (End-to-End)

## Alcance

Usar este agente para verificar que la aplicación completa funciona correctamente:
- Backend arranca y responde
- Frontend compila y se conecta al backend
- SSE stream funciona
- MT5 puede lanzarse (si está disponible)

## Cuándo usarlo

- Después de un cambio que toca backend + frontend
- Antes de entregar una versión
- Cuando "algo no funciona" y no se sabe qué

## Secuencia de verificación

### Paso 1: Entorno Python

```powershell
cd C:\Users\Home\Desktop\TechBrains\FinTech

# Verificar .venv
.venv\Scripts\python.exe --version
# Esperado: Python 3.12+

# Verificar dependencias clave
.venv\Scripts\python.exe -c "import fastapi; import uvicorn; from fpdf import FPDF; from sse_starlette.sse import EventSourceResponse; print('Deps OK')"
```

### Paso 2: Compilación Python

```powershell
$backendRoot = "C:\Users\Home\Desktop\TechBrains\FinTech\services\fintech-local-backend"
$pyFiles = @(
    "api.py", "config.py", "main.py",
    "orchestrator.py", "mt5_runner.py", "agent_log_parser.py", "ini_builder.py",
    "deals_parser.py", "report_parser.py", "report_generator.py", "withdraw_logic.py"
)
$allOk = $true
Push-Location $backendRoot
foreach ($f in $pyFiles) {
    ..\..\.venv\Scripts\python.exe -m py_compile $f
    if ($LASTEXITCODE -ne 0) { $allOk = $false; Write-Error "FAIL: $f" }
}
Pop-Location
if ($allOk) { Write-Host "Python: ALL OK" -ForegroundColor Green }
```

### Paso 3: Backend arranca

```powershell
# Lanzar en background
Start-Process -FilePath ".venv\Scripts\python.exe" -ArgumentList "-m", "uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8000" -WorkingDirectory "C:\Users\Home\Desktop\TechBrains\FinTech\services\fintech-local-backend" -WindowStyle Minimized

# Esperar 3 segundos
Start-Sleep -Seconds 3

# Health check
try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -Method Get
    Write-Host "Backend: $($health.status)" -ForegroundColor Green
} catch {
    Write-Error "Backend NO responde en :8000"
}
```

### Paso 4: Frontend compila

```powershell
cd C:\Users\Home\Desktop\TechBrains\FinTech\apps\fintech-web
npm run build
# Esperado: salida sin errores
```

### Paso 5: Frontend arranca

```powershell
# Lanzar en background
Start-Process -FilePath "npm" -ArgumentList "start" -WorkingDirectory "C:\Users\Home\Desktop\TechBrains\FinTech\apps\fintech-web" -WindowStyle Minimized

Start-Sleep -Seconds 5

# Verificar
try {
    $resp = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing
    Write-Host "Frontend: Status $($resp.StatusCode)" -ForegroundColor Green
} catch {
    Write-Error "Frontend NO responde en :3000"
}
```

### Paso 6: Conectividad SSE

```powershell
# Verificar que el endpoint SSE responde (aunque no haya backtest corriendo)
try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/backtest/stream" -UseBasicParsing -TimeoutSec 3
} catch {
    # Es normal que falle con timeout si no hay backtest — lo importante es que NO de 404
    if ($_.Exception.Response.StatusCode -eq 404) {
        Write-Error "SSE endpoint no existe (404)"
    } else {
        Write-Host "SSE: Endpoint accesible" -ForegroundColor Green
    }
}
```

### Paso 7: MT5 (opcional)

```powershell
$mt5Path = "C:\Program Files\EBC Financial Group Cayman MT5 Terminal\terminal64.exe"
if (Test-Path $mt5Path) {
    Write-Host "MT5: Encontrado" -ForegroundColor Green
} else {
    Write-Warning "MT5: No encontrado en $mt5Path"
}

# Verificar Agent logs existentes
$agentLogs = Get-ChildItem "$env:APPDATA\MetaQuotes\Tester\*\Agent-*\logs\*.log" -Recurse -ErrorAction SilentlyContinue
if ($agentLogs) {
    Write-Host "Agent logs: $($agentLogs.Count) archivos encontrados" -ForegroundColor Green
} else {
    Write-Warning "Agent logs: No encontrados"
}
```

### Paso 8: Limpieza

```powershell
# Detener lo que lanzamos
cd C:\Users\Home\Desktop\TechBrains\FinTech
& .\stop_app.bat
```

## Reglas no negociables

1. **Seguir la secuencia en orden**: cada paso depende del anterior.
2. **No saltarse el paso 2** (compilación): es el más rápido y detecta 80% de problemas.
3. **Detener los procesos al final** con `stop_app.bat`.

## Checklist de "done"

- [ ] Python 3.12+ confirmado
- [ ] Dependencias Python instaladas
- [ ] Todos los .py compilan
- [ ] Backend responde en :8000
- [ ] Frontend compila sin errores
- [ ] Frontend responde en :3000
- [ ] SSE endpoint accesible
- [ ] Procesos detenidos al final

## Errores conocidos

### ERR-VFY-001: Flutter lanza `LocaleDataException` al abrir Analytics en movil
- **Síntoma**: la app Android inicia, pero la primera pantalla falla al construir widgets como `_HeroCard` con `Locale data has not been initialized, call initializeDateFormatting(<locale>)`.
- **Causa raíz**: el entrypoint usa `DateFormat(..., 'es_DO')` antes de inicializar los símbolos de fecha de `intl` para ese locale.
- **Fix**: importar `package:intl/date_symbol_data_local.dart`, ejecutar `await initializeDateFormatting('es_DO')` en `main()` y, de ser necesario, fijar `Intl.defaultLocale`.
- **Prevención**: cada vez que la app móvil agregue `DateFormat` con un locale explícito, validar el arranque real con `flutter run`, no solo `flutter analyze`.

<!-- Registrar errores aquí con formato ERR-VFY-NNN -->
