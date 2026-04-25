# Agent: Backend API

## Alcance

Usar este agente cuando la tarea toque:
- `services/fintech-local-backend/api.py` — endpoints FastAPI, SSE stream, state management
- `services/fintech-local-backend/backend/modules/trading/journal_api.py` — diario de trading, import MT5, analytics
- `services/fintech-local-backend/config.py` — dataclasses `Mt5Config` y `BacktestParams`
- `services/fintech-local-backend/main.py` — CLI interactivo (punto de entrada alternativo)
- Contratos backend ↔ frontend (Pydantic models, tipos compartidos)

## Archivos que debo abrir primero

1. `services/fintech-local-backend/api.py` — toda la API vive aquí (endpoints, models, thread de backtest)
2. `services/fintech-local-backend/backend/modules/trading/journal_api.py` — router y contratos del diario de trading
3. `services/fintech-local-backend/config.py` — `Mt5Config` y `BacktestParams` (frozen dataclasses)
4. `apps/fintech-web/lib/types.ts` — tipos TypeScript que deben coincidir con los Pydantic models
5. `apps/fintech-web/lib/trading/types.ts` — contratos TS del diario de trading

## Arquitectura actual

```
api.py
├── _state (dict global) — estado compartido con threading.Lock
├── _run_backtest_thread() — ejecuta el backtest en thread separado
├── _push_progress() — agrega mensajes al stream
├── _on_cycle_complete() — callback per-cycle para live updates
├── BacktestRequest (Pydantic) — payload del POST /api/backtest
├── POST /api/backtest — lanza backtest, devuelve job_id
├── GET  /api/backtest/stream — SSE (progress, cycle_result, done, error)
├── GET  /api/backtest/result — resultado final + pdf_path
├── include_router(trading_journal_router) — monta endpoints del diario
└── GET  /api/health — health check

backend/modules/trading/journal_api.py
├── ensure_trading_journal_tables() — crea tablas SQLite del diario
├── TradingJournal* (Pydantic) — contratos de cuentas, cash flows, trades, dashboard
├── _parse_mt5_history_positions() — parser de operaciones cerradas MT5
├── _parse_mt5_balance_deals() — convierte Deals balance en depositos/retiros
├── _discover_mt5_history_files() — detecta history*.csv bajo APPDATA\MetaQuotes
├── GET  /api/trading-journal/dashboard — resumen, series, forecast, automatizacion
├── POST /api/trading-journal/accounts — crea cuenta manual
├── PUT  /api/trading-journal/accounts/{id} — actualiza cuenta existente
├── DELETE /api/trading-journal/accounts/{id} — elimina cuenta y datos asociados
├── POST /api/trading-journal/cash-flows — registra deposito/retiro/ajuste
├── POST /api/trading-journal/trades — registra operacion cerrada manual
├── POST /api/trading-journal/import/history-content — importa CSV subido
└── POST /api/trading-journal/import/history-file — importa CSV local detectado
```

## Reglas no negociables

1. **Un solo backtest a la vez**: `_state["running"]` se verifica con lock antes de lanzar otro.
2. **Thread daemon**: el backtest corre en `threading.Thread(daemon=True)` — nunca usar `asyncio.run()` dentro del thread.
3. **SSE events deben tener `event:` explícito**: `progress`, `cycle_result`, `done`, `error`. El frontend depende de estos nombres exactos.
4. **CORS**: solo permite `localhost:3000` y `127.0.0.1:3000`. No abrir a `*` sin motivo.
5. **Fechas**: la API recibe `YYYY-MM-DD` string, convierte a `date` internamente. Nunca exponer objetos `date` en JSON.
6. **Monkey-patch de print**: se hace en `_run_backtest_thread` para capturar logs del orquestador. Siempre restaurar en `finally`.
7. **Serialización de CycleResult**: usar `_serialize_cycle()` — redondea profit a 2 decimales y convierte datetimes a ISO string.
8. **BacktestRequest ↔ types.ts**: cualquier campo nuevo en Pydantic DEBE reflejarse en `apps/fintech-web/lib/types.ts` y en `DEFAULT_PARAMS`.
9. **Trading journal contracts**: cualquier cambio en `TradingJournal*` de Python DEBE reflejarse en `apps/fintech-web/lib/trading/types.ts` y el cliente de `apps/fintech-web/lib/trading/api.ts`.
10. **Import MT5 por archivo**: mantener fallback de encodings `UTF-16 → UTF-8-BOM → UTF-8 → Latin-1` para historial exportado en Windows.

## Comandos de validación

```powershell
# Verificar que la API arranca sin errores
cd C:\Users\Home\Desktop\TechBrains\FinTech\services\fintech-local-backend
..\..\.venv\Scripts\python.exe -c "from api import app; print('API OK')"

# Verificar imports
..\..\.venv\Scripts\python.exe -c "from config import Mt5Config, BacktestParams; print('Config OK')"
..\..\.venv\Scripts\python.exe -c "from backend.modules.trading.journal_api import trading_journal_router, ensure_trading_journal_tables; print('Journal OK')"

# Lint rápido
..\..\.venv\Scripts\python.exe -m py_compile api.py
..\..\.venv\Scripts\python.exe -m py_compile backend\modules\trading\journal_api.py
..\..\.venv\Scripts\python.exe -m py_compile config.py
..\..\.venv\Scripts\python.exe -m py_compile main.py
```

## Riesgos frecuentes

| Riesgo | Mitigación |
|--------|-----------|
| Agregar campo a `BacktestRequest` sin actualizar `types.ts` | Buscar siempre en ambos archivos |
| `_state` race condition | Todo acceso a `_state` debe ser dentro de `with _lock:` |
| SSE se queda abierto si el backtest crashea | Verificar que `_state["running"]` se pone en `False` en todos los paths de error |
| `os.startfile()` falla en entornos headless | Está dentro de try/except, solo es conveniencia |
| Monkey-patch de `print` no se restaura | `finally` block obligatorio |

## Checklist de "done"

- [ ] `py_compile` pasa para `api.py`, `config.py`, `main.py`
- [ ] Si se cambió un model Pydantic, `apps/fintech-web/lib/types.ts` coincide
- [ ] Si se cambió el diario de trading, `apps/fintech-web/lib/trading/types.ts` y `apps/fintech-web/lib/trading/api.ts` coinciden con `journal_api.py`
- [ ] Si se cambió un endpoint, verificar que el frontend usa la misma ruta
- [ ] Si se cambió SSE, verificar event names con `apps/fintech-web/lib/api.ts`
- [ ] La API arranca: `python -c "from api import app"`

## Errores conocidos

<!-- Registrar errores aquí con formato ERR-API-NNN -->
<!-- Ejemplo:
### ERR-API-001: Campo nuevo no reflejado en frontend
- **Síntoma**: Frontend ignora campo o manda undefined.
- **Causa raíz**: BacktestRequest tiene campo que types.ts no define.
- **Fix**: Agregar campo a types.ts y DEFAULT_PARAMS.
- **Prevención**: Siempre editar ambos archivos en la misma tarea.
-->

### ERR-API-001: Balance deals duplicados en sincronizaciones repetidas
- **Síntoma**: Cada nueva sync de MT4 o MT5 vuelve a insertar los mismos depósitos/retiros aunque el deal ya exista.
- **Causa raíz**: El dedupe de `trading_cash_flows` solo consultaba fuentes legacy (`mt5-history-upload`, `mt5-history-file`) y dejaba fuera `mt5-sync`, `mt4-sync` y `mt4-html`.
- **Fix**: Unificar dedupe por `account_id + reference` sin depender de `source`, añadir fallback por clave natural cuando no hay `reference`, y crear un índice único parcial para referencias no nulas.
- **Prevención**: Todo importador nuevo de cash flows debe reutilizar `_find_existing_cash_flow()` y no filtrar por `source` al deduplicar movimientos importados.

### ERR-API-002: Dashboard copytrading falla si el esquema no fue inicializado antes
- **Síntoma**: Un smoke test como `from api import app, _load_copy_dashboard` rompe con `sqlite3.OperationalError: no such table: copy_accounts`.
- **Causa raíz**: `_sync_followers_from_csv()` asumía que `_ensure_copytrading_tables()` ya había corrido por el ciclo de vida de FastAPI y usaba `copy_accounts` antes de garantizar el esquema.
- **Fix**: Llamar `_ensure_copytrading_tables()` al inicio de `_sync_followers_from_csv()` para que la carga del dashboard sea autosuficiente fuera del startup HTTP.
- **Prevención**: Toda helper de lectura/escritura que pueda ejecutarse desde scripts, smoke tests o imports directos debe asegurar su esquema antes de tocar tablas nuevas.

### ERR-API-003: Network sync rompe fuera del lifespan con columnas nuevas en SQLite
- **Síntoma**: Un smoke test o `TestClient` sobre `/api/integration/network-reports` o `/api/network-sync/*` falla con `sqlite3.OperationalError: no such column: callback_target_url` o errores similares al tocar `network_sync_batches`.
- **Causa raíz**: El esquema de copytrading/network sync se ampliaba en `_ensure_copytrading_tables()`, pero esas rutas asumían que el `lifespan` de FastAPI ya había corrido. En pruebas o imports directos eso no siempre pasa.
- **Fix**: Llamar `_ensure_copytrading_tables()` al inicio de cada endpoint que use `network_sync_batches` o `network_sync_rows`.
- **Prevención**: Si una ruta depende de tablas SQLite evolutivas, no confíes solo en el startup; garantiza el esquema justo antes de leer o escribir.
