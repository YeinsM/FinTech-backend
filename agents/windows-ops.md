# Agent: Windows Operations

## Alcance

Usar este agente cuando la tarea toque:
- `start_app.bat` — arranca backend (uvicorn :8000) + frontend (Next.js :3000)
- `stop_app.bat` — mata ambos procesos
- `create_shortcut.bat` — crea acceso directo en el Escritorio
- `FinTech.vbs` — lanzador silencioso (sin ventana de consola)
- `.venv/` — entorno virtual de Python
- Puertos 3000 y 8000
- Paths del sistema Windows (MT5, APPDATA, etc.)

## Archivos que debo abrir primero

1. `start_app.bat` — flujo de arranque completo (kill previos → backend → frontend → health check)
2. `stop_app.bat` — flujo de parada (taskkill por título de ventana y por puerto)
3. `create_shortcut.bat` — genera `.lnk` via VBScript temporal
4. `FinTech.vbs` — ejecuta `start_app.bat` sin ventana visible

## Arquitectura de arranque

```
FinTech.vbs (doble-click silencioso)
  └── start_app.bat
        ├── [1/4] taskkill uvicorn + puerto 3000
  ├── [2/4] cd services\fintech-local-backend → start /min "FinTech-Backend" → uvicorn api:app --port 8000
        ├── [3/4] start /min "FinTech-Frontend" → npm run build & npm start
        └── [4/4] curl loop hasta que :3000 responda → abrir navegador
```

```
stop_app.bat
  ├── taskkill /fi "WINDOWTITLE eq FinTech-Backend*"
  ├── taskkill /im "uvicorn.exe"
  ├── netstat -ano | findstr ":3000.*LISTENING" → taskkill /pid
  └── netstat -ano | findstr ":8000.*LISTENING" → taskkill /pid
```

## Reglas no negociables

1. **Windows exclusivo**: todo el sistema asume Windows 10/11. No hay soporte para Linux/macOS.
2. **`.venv` DEBE existir**: `start_app.bat` verifica `%ROOT%.venv\Scripts\python.exe`. Si no existe, falla con error claro.
3. **Puertos fijos**: Backend `:8000`, Frontend `:3000`. Si se cambian, actualizar: `start_app.bat`, `stop_app.bat`, `services/fintech-local-backend/api.py` (CORS), `apps/fintech-web/lib/api.ts`.
4. **`chcp 65001`**: los `.bat` usan UTF-8 para mostrar caracteres especiales. No quitar.
5. **Títulos de ventana**: `FinTech-Backend` y `FinTech-Frontend` son los títulos de las ventanas CMD. `stop_app.bat` los usa para identificar procesos. No cambiar sin actualizar ambos archivos.
6. **`start /min`**: los procesos se lanzan minimizados. No quitar `/min`.
7. **`setlocal enabledelayedexpansion`**: necesario en `start_app.bat` para variables dentro de loops.
8. **MT5 path con espacios**: `"C:\Program Files\EBC Financial Group..."` siempre entre comillas.
9. **`%APPDATA%\MetaQuotes\Tester\`**: ruta a Agent logs de MT5. Es por usuario de Windows.

## Paths críticos del sistema

| Variable | Valor típico |
|----------|-------------|
| `terminal_path` | `C:\Program Files\EBC Financial Group Cayman MT5 Terminal\terminal64.exe` |
| `jobs_root` | `C:\mt5_jobs` |
| Agent logs | `%APPDATA%\MetaQuotes\Tester\{hash}\Agent-{port}\logs\*.log` |
| `.venv` | `C:\Users\Home\Desktop\TechBrains\FinTech\.venv` |
| Backend | `C:\Users\Home\Desktop\TechBrains\FinTech\services\fintech-local-backend` |
| Frontend | `C:\Users\Home\Desktop\TechBrains\FinTech\apps\fintech-web` |

## Comandos de validación

```powershell
# Verificar que .venv existe y funciona
& C:\Users\Home\Desktop\TechBrains\FinTech\.venv\Scripts\python.exe --version

# Verificar que los puertos no están ocupados
netstat -ano | Select-String ":3000.*LISTENING"
netstat -ano | Select-String ":8000.*LISTENING"

# Verificar que MT5 existe
Test-Path "C:\Program Files\EBC Financial Group Cayman MT5 Terminal\terminal64.exe"

# Verificar que el frontend tiene node_modules
Test-Path "C:\Users\Home\Desktop\TechBrains\FinTech\apps\fintech-web\node_modules"

# Test arranque manual (sin .bat)
cd C:\Users\Home\Desktop\TechBrains\FinTech\services\fintech-local-backend
..\..\.venv\Scripts\python.exe -m uvicorn api:app --host 0.0.0.0 --port 8000
# En otra terminal:
cd C:\Users\Home\Desktop\TechBrains\FinTech\apps\fintech-web; npm start
```

## Riesgos frecuentes

| Riesgo | Mitigación |
|--------|-----------|
| Puerto 3000 u 8000 ya ocupados | `stop_app.bat` o `netstat` + kill manual |
| `.venv` se corrompe | Recrear: `python -m venv .venv --clear` |
| `npm run build` falla después de un clean | `cd apps/fintech-web && npm install` primero |
| `taskkill` no encuentra proceso por título | También se mata por nombre de exe y por puerto |
| MT5 terminal no está instalado | Verificar ruta antes de lanzar backtest |
| Path de APPDATA diferente por usuario | Siempre usar `%APPDATA%` / `os.getenv("APPDATA")` |
| Firewall bloquea puerto 8000 | Agregar excepción o usar solo localhost |

## Checklist de "done"

- [ ] Si se cambió un `.bat`, probarlo manualmente (doble-click)
- [ ] Si se cambió un puerto, actualizar: `start_app.bat`, `stop_app.bat`, CORS en `services/fintech-local-backend/api.py`, `apps/fintech-web/lib/api.ts`
- [ ] Si se cambió un path, verificar con `Test-Path`
- [ ] `stop_app.bat` logra matar todos los procesos
- [ ] `start_app.bat` arranca y abre el navegador correctamente

## Errores conocidos

### ERR-WIN-002: MT4 queda abierto con otra cuenta y el sync expira esperando el trigger
- **Síntoma**: Se crea `fintech_export_trigger_<cuenta>.txt`, pero nunca aparece el `.done` y el backend termina con `Timeout (...) esperando la exportación de MT4`.
- **Causa raíz**: `terminal.exe` ya estaba abierto con otra cuenta. El EA sigue leyendo `AccountNumber()` de esa sesión y por eso ignora el trigger creado para la cuenta pedida por el sync.
- **Fix**: Detectar la cuenta activa desde los logs de MT4 antes de sincronizar; si no coincide, cerrar esa instancia y relanzarla con la cuenta solicitada antes de esperar el trigger.
- **Prevención**: Antes de depurar un timeout MT4, revisar `MQL4\Logs` y `logs` del data directory para comparar la cuenta activa del EA con la cuenta configurada en el sync.

### ERR-WIN-003: start_app.bat deja vivo un backend viejo y el túnel expone endpoints obsoletos
- **Síntoma**: El túnel de FinTech responde con contratos viejos aunque el repo local ya tenga otro código; por ejemplo `/api/health` devuelve un cuerpo distinto al esperado o la integración de red responde `401`/payloads incompatibles desde una versión anterior.
- **Causa raíz**: `start_app.bat` solo cerraba `uvicorn.exe` y el puerto `3000`, pero el backend real se estaba ejecutando como `python.exe -m uvicorn` en `:8000`. Eso permitía que quedara vivo un proceso viejo y el nuevo arranque no lo reemplazara.
- **Fix**: Hacer que `start_app.bat` cierre también la ventana `FinTech-Backend`, la ventana `FinTech-Frontend` y cualquier proceso escuchando en `:8000` antes de iniciar el backend nuevo. Corregir además `NETWORK_SYNC_RESULT_URL_TEMPLATE` para apuntar a `https://deltaforex.org/api/...`.
- **Prevención**: Si el túnel responde con un contrato inesperado, comparar `http://localhost:8000/api/health` contra el código actual y verificar qué PID está escuchando en `:8000` antes de culpar al túnel o al secreto compartido.

### ERR-WIN-004: Dev Tunnel devuelve 401/302 antes de llegar a FastAPI
- **Síntoma**: DeltaForex muestra `El software externo respondió con estado 401`, `curl` al túnel devuelve `401 Unauthorized` con `WWW-Authenticate: tunnel`, o `GET /api/health` redirige a `global.rel.tunnels.api.visualstudio.com/auth/...`.
- **Causa raíz**: El túnel quedó protegido por autenticación del servicio Dev Tunnels. El request falla en la capa del túnel y nunca entra a `api.py`, por lo que el secreto compartido de la app no influye.
- **Fix**: Recompartir el puerto `8000` en modo anónimo/público o usar una URL pública distinta que no requiera login interactivo. Mantener el secreto compartido solo para FastAPI, no como sustituto de la autenticación del túnel.
- **Prevención**: Antes de culpar al backend, probar `curl -i https://<tunnel>/api/health`; si ves `WWW-Authenticate: tunnel` o un `302` a login, el problema es del túnel y no del código.

<!-- Registrar errores aquí con formato ERR-WIN-NNN -->
<!-- Ejemplo:
### ERR-WIN-001: start_app.bat falla con "python.exe no encontrado"
- **Síntoma**: Error al arrancar, mensaje "[ERROR] No se encontro .venv\Scripts\python.exe".
- **Causa raíz**: .venv no existe o se eliminó.
- **Fix**: python -m venv .venv && .venv\Scripts\pip install -r requirements.txt
- **Prevención**: No borrar .venv; agregar a .gitignore.
-->
