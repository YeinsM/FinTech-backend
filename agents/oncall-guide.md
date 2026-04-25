# Agent: On-Call Guide

## Alcance

Usar este agente cuando:
- Hay un error en producción/ejecución
- Un backtest falló y necesitas diagnosticar por qué
- MT5 no arranca o no produce resultados
- El frontend no conecta con el backend
- Algo que "funcionaba antes" dejó de funcionar

## Flujo de diagnóstico

```
1. ¿Qué se ve? (error message, comportamiento, log)
   │
2. ¿Backend o Frontend?
   ├── Frontend → ¿Consola del navegador? ¿npm run build falla?
   └── Backend → ¿Log de uvicorn? ¿Error en terminal?
       │
3. ¿Es error de MT5?
   ├── Exit code != 0 → EA no encontrado / datos faltantes / config inválida
   ├── Timeout → MT5 colgado o backtest muy largo
   ├── Agent log vacío → MT5 no corrió realmente
   └── Deals vacíos → Filtro de fecha excluye todos los deals
       │
4. ¿Es error de datos?
   ├── Encoding incorrecto → _read_text_with_fallback
   ├── Formato de fecha inesperado → _parse_datetime_flexible
   └── CSV/HTML malformado → revisar sección Deals
```

## Comandos de diagnóstico rápido

### Estado de procesos

```powershell
# ¿Backend corriendo?
Get-Process -Name "python*" -ErrorAction SilentlyContinue | Format-Table Id, ProcessName, StartTime

# ¿Frontend corriendo?
netstat -ano | Select-String ":3000.*LISTENING"

# ¿MT5 corriendo?
Get-Process -Name "terminal64" -ErrorAction SilentlyContinue

# ¿Puertos ocupados?
netstat -ano | Select-String ":(3000|8000).*LISTENING"
```

### Health del backend

```powershell
# Desde PowerShell
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -Method Get

# Estado del backtest
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/backtest/result" -Method Get
```

### Agent logs de MT5

```powershell
# Encontrar el más reciente
$agentLogs = Get-ChildItem "$env:APPDATA\MetaQuotes\Tester\*\Agent-*\logs\*.log" -Recurse | Sort-Object LastWriteTime -Descending
$agentLogs | Select-Object -First 5 FullName, LastWriteTime, Length

# Ver las últimas líneas del más reciente
Get-Content $agentLogs[0].FullName -Tail 50 -Encoding Unicode
```

### Logs del último ciclo

```powershell
# Exit code del último ciclo en jobs_root
Get-ChildItem "C:\mt5_jobs\cycle_*\mt5_exit_code.txt" | ForEach-Object {
    "$($_.Directory.Name): $(Get-Content $_.FullName)"
}
```

## Problemas comunes y soluciones

### P1: "MT5 falló en ciclo X"
**Diagnóstico**:
1. Revisar `mt5_exit_code.txt` del ciclo
2. Revisar Agent log más reciente
3. Verificar que el EA existe en la ruta configurada
4. Verificar que hay datos históricos para el símbolo/período

**Causa frecuente**: EA no descargado del Market, o datos históricos no sincronizados.

### P2: "Sin deals nuevos después de [fecha]"
**Diagnóstico**:
1. MT5 corrió pero no generó trades en ese rango
2. O el filtro de fecha excluyó todos los deals

**Causa frecuente**: `current_start_dt` es posterior al último deal del Agent log.

### P3: "No se encontró Agent log"
**Diagnóstico**:
1. `%APPDATA%\MetaQuotes\Tester\` no existe → MT5 nunca se ha usado como tester
2. Existe pero no hay logs recientes → MT5 corrió pero no generó actividad

### P4: "Conexión perdida con el servidor" (frontend)
**Diagnóstico**:
1. ¿Backend corriendo? `http://127.0.0.1:8000/api/health`
2. ¿CORS configurado? Verificar origins en `services/fintech-local-backend/api.py`
3. ¿Firewall? Verificar que :8000 está accesible

### P5: "npm run build falla"
**Diagnóstico**:
1. ¿`node_modules` existe? `npm install`
2. ¿Error de tipos? Revisar `types.ts` vs `api.py`
3. ¿Node.js version? Next.js 16 requiere Node 20+

### P6: "PDF no se genera"
**Diagnóstico**:
1. ¿`fpdf2` instalado? `.venv\Scripts\pip list | Select-String fpdf`
2. ¿Permisos de escritura en el directorio?
3. Revisar el traceback en los logs de progreso (SSE)

## Reglas no negociables

1. **Nunca adivinar la causa**: seguir el flujo de diagnóstico.
2. **Siempre verificar el Agent log** para errores de MT5 — es la fuente de verdad.
3. **Registrar el error** en la sección "Errores conocidos" del agente de dominio correspondiente una vez resuelto.
4. **No reiniciar servicios como primera acción**: primero diagnosticar.

## Checklist de "done"

- [ ] Causa raíz identificada
- [ ] Fix aplicado y verificado
- [ ] Error documentado en el agente correspondiente (sección "Errores conocidos")
- [ ] `build-validator.md` pasa

## Errores conocidos

### ERR-OPS-001: browser import de copytrading falla con 422 opaco
- **Síntoma**: en DevTools aparece `POST /api/copytrading/followers/import 422 (Unprocessable Content)` al ejecutar `references/copytrading-browser-import.js`, pero el cuerpo del error no se ve porque el `fetch` usa `mode: "no-cors"`.
- **Causa raíz**: una o más filas parseadas no cumplen el esquema `CopyFollowerUpsertRequest` del backend, típicamente por `threshold_amount_usd < 0`, `follow_duration_days < 0` o `follower_account_ref` inválido. Antes el caso `net_equity < 0` tambien fallaba, pero el esquema ya fue corregido para permitir equity negativo.
- **Fix**: validar el payload en el navegador antes del `fetch` y mostrar en consola qué filas y campos fallan, para abortar antes de tocar el backend.
- **Prevención**: si el script informa `Filas invalidas por validacion > 0`, corregir esos registros antes de reintentar el import completo.

<!-- Registrar errores recurrentes aquí con formato ERR-OPS-NNN -->
