# Agent: MT5 Orchestration

## Alcance

Usar este agente cuando la tarea toque:
- `orchestrator.py` — loop de ciclos de backtest, lógica de withdraw iterativo
- `mt5_runner.py` — lanzamiento de MT5, early-stop, manejo de procesos Windows
- `agent_log_parser.py` — parsing del Agent log de MT5 (fuente primaria de deals)
- `ini_builder.py` — generación de `tester.ini` para MT5 Strategy Tester
- `mt5_jobs_local/` — directorio de jobs locales de prueba

## Archivos que debo abrir primero

1. `orchestrator.py` — `run_withdraw_cycles()` es el core del negocio
2. `mt5_runner.py` — `run_mt5_backtest()`, manejo de procesos, early-stop
3. `agent_log_parser.py` — `parse_last_mt5_run_from_agent_log()`
4. `ini_builder.py` — `TesterIniSpec`, `build_tester_ini()`
5. `config.py` — `Mt5Config`, `BacktestParams`

## Arquitectura actual

```
orchestrator.py (run_withdraw_cycles)
│
├── Por cada ciclo:
│   ├── ini_builder.py → genera tester.ini
│   ├── mt5_runner.py  → lanza terminal64.exe /config:tester.ini
│   │   ├── _kill_existing_mt5() — taskkill previo
│   │   ├── subprocess.Popen() — lanza minimizado (SW_MINIMIZE)
│   │   ├── Early-stop loop: cada 4s chequea Agent log
│   │   └── Timeout configurable (default 1 hora)
│   ├── agent_log_parser.py → parse deals del Agent log
│   └── withdraw_logic.py → find_withdraw_hit()
│
├── Modo normal: avanza current_start_dt al hit_time
└── Modo diario: avanza current_start_dt +1 día
```

### Flujo de datos de deals

```
MT5 Strategy Tester
  → %APPDATA%\MetaQuotes\Tester\{hash}\Agent-{port}\logs\*.log
    → agent_log_parser.py (regex: "Balance: NNN.NN USD")
      → lista de Deal(time, profit, commission=0, swap=0)
        → withdraw_logic.find_withdraw_hit()
```

## Reglas no negociables

1. **MT5 es single-instance**: siempre llamar `_kill_existing_mt5()` antes de lanzar uno nuevo.
2. **Agent log es la fuente de verdad**: NO usar `deals.csv` ni `report.htm` en el flujo automatizado. Esos son exports manuales.
3. **Encoding del Agent log**: MT5 puede escribir en UTF-16, UTF-8-BOM, UTF-8 o Latin-1. SIEMPRE usar `_read_text_with_fallback()`.
4. **`ShutdownTerminal=1`** en el `tester.ini`: obligatorio para que MT5 se cierre solo.
5. **Deals filtrados por tiempo**: en modo normal, filtrar `d.time >= current_start_dt`. En modo diario, `d.time >= cycle_start_dt`. No contar deals de ciclos anteriores.
6. **El exit code de MT5 debe ser 0**: si es != 0, es error fatal → `RuntimeError`.
7. **Early-stop**: solo activo en `daily_mode`. Chequea cada 4 segundos si el objetivo de retiro se alcanzó en los logs.
8. **`expected_from_date`**: se valida en early-stop para no detener MT5 con logs de una corrida anterior.
9. **`effective_deposit`**: en modo normal, recalcular el balance inicial sumando PnL de deals previos al `current_start_dt`.
10. **`taskkill /F /IM terminal64.exe`**: se ejecuta por nombre de proceso. Esto mata TODAS las instancias de MT5. No ejecutar si hay MT5 con cuentas reales abiertas.

## Rutas del sistema MT5

| Ruta | Propósito |
|------|-----------|
| `C:\Program Files\EBC Financial Group Cayman MT5 Terminal\terminal64.exe` | Ejecutable MT5 |
| `C:\mt5_jobs\cycle_NNN\tester.ini` | INI generado por ciclo |
| `%APPDATA%\MetaQuotes\Tester\{hash}\Agent-{port}\logs\*.log` | Agent logs (fuente de deals) |

## Comandos de validación

```powershell
# Verificar imports del orquestador
cd C:\Users\Home\Desktop\TechBrains\FinTech
.venv\Scripts\python.exe -m py_compile orchestrator.py
.venv\Scripts\python.exe -m py_compile mt5_runner.py
.venv\Scripts\python.exe -m py_compile agent_log_parser.py
.venv\Scripts\python.exe -m py_compile ini_builder.py

# Verificar que el INI se genera correctamente
.venv\Scripts\python.exe -c "
from ini_builder import TesterIniSpec, build_tester_ini
from datetime import date
spec = TesterIniSpec(expert='Test.ex5', symbol='XAUUSD', timeframe='M15', model=4, leverage=500, deposit=100, from_date=date(2024,1,1), to_date=date(2024,12,31), forward_mode=0, optimization=0, delay_ms=78)
print(build_tester_ini(spec))
"
```

## Riesgos frecuentes

| Riesgo | Mitigación |
|--------|-----------|
| MT5 no termina y consume timeout completo (1h) | Verificar que el EA existe en la ruta correcta |
| Agent log vacío o de corrida anterior | Validar `_latest_run_start_date()` vs `expected_from_date` |
| Deals duplicados entre ciclos | Filtrar siempre por `current_start_dt` |
| `taskkill` mata MT5 real del usuario | Advertir en docs; nunca correr con cuenta real abierta |
| Path con espacios en `terminal_path` | subprocess maneja bien con lista de args |
| MT5 escribe log en encoding inesperado | `_read_text_with_fallback()` intenta 4 encodings |

## Checklist de "done"

- [ ] `py_compile` pasa para los 4 archivos
- [ ] Si se cambió `TesterIniSpec`, verificar que `orchestrator.py` pasa todos los campos
- [ ] Si se cambió el regex del Agent log, probar con un log real
- [ ] Si se cambió la lógica de ciclos, verificar modo normal Y modo diario
- [ ] `CycleResult` coincide con lo que `api.py` serializa en `_serialize_cycle()`

## Errores conocidos

<!-- Registrar errores aquí con formato ERR-MT5-NNN -->
<!-- Ejemplo:
### ERR-MT5-001: Early-stop detiene MT5 con logs de corrida anterior
- **Síntoma**: Ciclo termina inmediatamente con "Objetivo detectado".
- **Causa raíz**: No se validaba expected_from_date contra el log.
- **Fix**: Agregar check de _latest_run_start_date() en mt5_runner.py.
- **Prevención**: Siempre pasar expected_from_date al runner.
-->
