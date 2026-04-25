# API Contract — FinTech API

## Base URL

- Desarrollo: `http://localhost:8000`
- Frontend proxy: `NEXT_PUBLIC_API_URL` (default: `""`)

## Endpoints

### GET /api/health

Health check.

**Response 200:**
```json
{
  "status": "ok",
  "running": false
}
```

---

### POST /api/backtest

Lanza un backtest asíncrono.

**Request body:**
```json
{
  "from_date": "2024-08-19",
  "to_date": "2025-03-14",
  "deposit": 100.0,
  "withdraw_amount": 30.0,
  "lots": 0.01,
  "max_cycles": 100,
  "daily_mode": false,
  "terminal_path": "C:\\Program Files\\EBC Financial Group Cayman MT5 Terminal\\terminal64.exe",
  "jobs_root": "C:\\mt5_jobs",
  "expert": "Market\\Quantum Queen MT5.ex5",
  "symbol": "XAUUSD",
  "timeframe": "M15",
  "leverage": 500,
  "model": 4
}
```

**Response 200:**
```json
{
  "job_id": "a1b2c3d4",
  "message": "Backtest iniciado."
}
```

**Response 409:** Ya hay un backtest corriendo.
**Response 400:** Fecha inválida o rango incorrecto.

---

### GET /api/backtest/stream

SSE (Server-Sent Events) stream de progreso en tiempo real.

**Events:**

1. `progress` — mensaje de log
```json
{"time": "2025-03-14T10:30:00", "message": "Backtest iniciado..."}
```

2. `cycle_result` — resultado parcial de un ciclo
```json
{
  "cycle_number": 1,
  "cycle_start": "2024-08-19T00:00:00",
  "cycle_end": "2025-03-14T23:59:59",
  "hit": true,
  "hit_time": "2024-09-02T14:30:00",
  "trades_used": 15,
  "profit_at_hit": 31.50,
  "job_dir": "C:\\mt5_jobs\\cycle_001",
  "deals_count": 15
}
```

3. `done` — backtest terminado
```json
{
  "results": [...],
  "pdf_path": "C:\\path\\to\\withdrawal_report.pdf"
}
```

4. `error` — error durante el backtest
```json
{"error": "MT5 falló en ciclo 3..."}
```

---

### GET /api/backtest/result

Resultado final del último backtest.

**Response 200:**
```json
{
  "running": false,
  "job_id": "a1b2c3d4",
  "progress": [...],
  "results": [...],
  "error": null,
  "params_used": {...}
}

---

### POST /api/copytrading/followers/import

Importa una lista de seguidores desde una tabla externa del navegador. El endpoint acepta `application/json` y tambien `text/plain` con un JSON serializado para poder usarse desde DevTools con `fetch(..., { mode: "no-cors" })`.

**Request body:**
```json
{
  "followers": [
    {
      "follower_account_ref": "6524164 / MT5 / EBCFinancialGroupKY-Live01",
      "net_equity": 465.12,
      "strategy_option": "Volumen fijo",
      "fund_type": null,
      "volume_multiplier": "0.01",
      "threshold_amount_usd": 0,
      "realized_pnl": 50.12,
      "plan": "Free Offer",
      "performance_fee_income": 0,
      "management_fee_income": 0,
      "follower_created_at": "2026-03-29T23:12:29",
      "follow_duration_days": 11,
      "network_contact_name": null,
      "notes": null
    }
  ],
  "source_page_url": "https://origen-ejemplo/followers"
}
```

**Response 200:**
```json
{
  "received_count": 120,
  "imported_count": 118,
  "skipped_duplicates": 2,
  "source_page_url": "https://origen-ejemplo/followers"
}
```

Notas:
- El upsert se hace por `follower_account_ref`.
- `net_equity` puede ser negativo si el follower esta en perdida flotante; el import no lo descarta por ese motivo.
- Si el follower ya tiene `network_contact_name` o `notes` cargados manualmente, el import no los sobrescribe.

---

### POST /api/copytrading/followers/updates/import

Importa el segundo flujo de actualizaciones para followers ya registrados. Este endpoint es idempotente: guarda cada evento procesado con una clave estable y no vuelve a sumar el mismo update si el script se ejecuta otra vez con la misma fila.

**Request body:**
```json
{
  "copy_account_ref": "principal",
  "updates": [
    {
      "follower_account_ref": "1432490 / MT5 / EBCFinancialGroupKY-Live01",
      "realized_pnl": 63.95,
      "plan": "Free Offer",
      "performance_fee_income": 0,
      "management_fee_income": 0,
      "follower_created_at": "2026-03-10T21:36:35",
      "cancellation_at": "2026-04-08T18:28:10",
      "follow_duration_days": 30
    }
  ],
  "source_page_url": "https://origen-ejemplo/followers/history",
  "scan_is_complete": true,
  "scan_session_id": "scan-9ab3f2",
  "page_number": 3,
  "total_pages": 3,
  "visited_pages": [1, 2, 3]
}
```

**Response 200:**
```json
{
  "received_count": 120,
  "inserted_count": 34,
  "corrected_count": 1,
  "already_processed_count": 82,
  "missing_followers_count": 3,
  "skipped_payload_duplicates": 0,
  "source_page_url": "https://origen-ejemplo/followers/history",
  "scan_is_complete": true,
  "scan_session_id": "scan-9ab3f2",
  "page_number": 3,
  "total_pages": 3,
  "visited_pages": [1, 2, 3]
}
```

Notas:
- Solo actualiza followers ya existentes en `copy_followers`; no crea cuentas nuevas.
- Las cantidades importadas en este segundo flujo se acumulan por separado y luego se suman al mostrar el follower en el dashboard.
- Si una fila ya fue procesada antes con los mismos datos, se cuenta como `already_processed_count` y no vuelve a afectar los totales.
- Si una fila ya existia pero llega corregida con otros importes, el sistema aplica solo la diferencia y la cuenta como `corrected_count`.
- El script puede barrer varias paginas usando la misma `scan_session_id`; mientras `scan_is_complete` sea `false`, el backend acepta paginas parciales sin cambiar la logica idempotente.
- En la ultima pagina conviene reenviar el acumulado completo con `scan_is_complete: true` para dejar trazabilidad de `visited_pages` y del cierre del barrido.
- El dashboard mantiene visibles como datos actuales el plan, estrategia y demas campos del primer script; solo mezcla P&L y comisiones del segundo script cuando el toggle de historial esta activado en la UI.

---

### POST /api/integration/network-reports

Recibe un batch empujado desde DeltaForex, intenta localizar cada `cuenta` dentro de `copy_followers`, sincroniza `network_contact_name` con `nombre_usuario` cuando hay match y, si `NETWORK_SYNC_RESULT_URL_TEMPLATE` esta configurado, despacha automaticamente el callback de resultado hacia DeltaForex.

Headers:
- `x-deltaforex-sync-secret: <NETWORK_SYNC_SHARED_SECRET>` si el backend tiene configurado `NETWORK_SYNC_SHARED_SECRET`

Variables de entorno:
- `NETWORK_SYNC_SHARED_SECRET`: secreto compartido para validar la entrada y firmar el callback saliente.
- `NETWORK_SYNC_RESULT_URL_TEMPLATE`: URL plantilla para el callback final, por ejemplo `https://deltaforex.example.com/integration/network-reports/{batch_id}/result`.

Configuracion local en este workspace Windows:
- FinTech corre localmente y hoy estas variables se fijan en `start_app.bat` antes de levantar uvicorn.
- Se definio `DELTAFOREX_BASE_URL=https://deltaforex.org`.
- Se definio `NETWORK_SYNC_RESULT_URL_TEMPLATE=%DELTAFOREX_BASE_URL%/api/integration/network-reports/{batch_id}/result`.
- Se definio `NETWORK_SYNC_SHARED_SECRET` en `start_app.bat` y DeltaForex debe usar exactamente el mismo valor en su env.
- Si expones FinTech con Dev Tunnels, el túnel debe quedar en modo anónimo/público. Si el túnel responde `302` hacia `global.rel.tunnels.api.visualstudio.com/auth/...` o `401` con `WWW-Authenticate: tunnel`, DeltaForex nunca llegará a FastAPI y verás un `401` genérico en el lote.

**Request body:**
```json
{
  "batch_id": "4fc7f7c9-9b0f-4e7c-9c8c-2b807e2cba9f",
  "submitted_at": "2026-04-22T19:12:00.000Z",
  "submitted_by": {
    "user_id": "f5c8d2c0-3f9a-4c33-b565-7a85bb884901",
    "name": "Usuario IB",
    "email": "ib@deltaforex.com",
    "role": "user"
  },
  "rows": [
    {
      "row_id": "26f8fb49-e96c-42fb-a4af-746f12db286d",
      "nombre_usuario": "usuario_01",
      "cuenta": "123456",
      "software": "mt5",
      "tipo_cuenta": "pro00",
      "cuenta_copy": "si"
    }
  ]
}
```

**Response 202:**
```json
{
  "batch_id": "4fc7f7c9-9b0f-4e7c-9c8c-2b807e2cba9f",
  "status": "accepted",
  "external_job_id": "fintech-network-20260422191203-a1b2c3d4",
  "received_rows": 1,
  "received_at": "2026-04-22T19:12:03",
  "message": "Batch accepted"
}
```

**Response 409:**
```json
{
  "detail": "El lote ya fue recibido previamente y no contiene cambios nuevos."
}
```

Notas:
- El matching local usa `copy_followers.follower_account_number` y, si hace falta, `follower_account_ref`.
- Si encuentra la cuenta en una o varias listas activas, actualiza `network_contact_name` con el `nombre_usuario` recibido.
- Si un batch repetido trae cambios en las filas o en la metadata de envio, FinTech reutiliza el mismo `batch_id`, actualiza solo lo necesario y reprocesa el lote.
- Si el batch repetido es identico al ya guardado, responde `409` para evitar un reproceso vacio.
- El resultado queda almacenado y se puede inspeccionar despues.
- `lotaje_actual` del callback se calcula desde `copy_followers.volume_multiplier` de las coincidencias encontradas para esa cuenta.
- Si el callback automatico falla, el batch sigue aceptado localmente y `callback_status` queda actualizado para permitir reintento manual con `POST /api/integration/network-reports/{batch_id}/dispatch`.

---

### GET /api/integration/network-reports/{batch_id}

Devuelve el batch procesado con todas sus filas, el estado del matching local y el estado del callback.

Headers:
- `x-deltaforex-sync-secret: <NETWORK_SYNC_SHARED_SECRET>` si el backend tiene configurado `NETWORK_SYNC_SHARED_SECRET`

---

### GET /api/network-sync/batches?limit=25

Lista los lotes recientes de integracion para monitoreo operativo desde la UI local de FinTech.

Response 200:

```json
[
  {
    "batch_id": "4fc7f7c9-9b0f-4e7c-9c8c-2b807e2cba9f",
    "external_job_id": "fintech-network-20260422191203-a1b2c3d4",
    "submitted_at": "2026-04-22T19:12:00",
    "source_user_name": "Usuario IB",
    "source_user_email": "ib@deltaforex.com",
    "status": "partial",
    "callback_status": "failed",
    "callback_target_url": "https://deltaforex.org/api/integration/network-reports/4fc7f7c9-9b0f-4e7c-9c8c-2b807e2cba9f/result",
    "callback_response_status_code": 401,
    "callback_message": "Token de autenticación requerido"
  }
]
```

Notas:
- No requiere el header secreto porque esta pensado para la consola operativa local de FinTech.
- Devuelve metadatos suficientes para saber quien envio el lote, cuando entro a FinTech y como fue la salida hacia DeltaForex.

---

### GET /api/network-sync/batches/{batch_id}

Devuelve el detalle completo de un lote de integracion, incluyendo filas procesadas y metadata del callback hacia DeltaForex.

---

### POST /api/network-sync/batches/{batch_id}/retry

Reintenta manualmente el callback de un lote hacia DeltaForex usando `NETWORK_SYNC_RESULT_URL_TEMPLATE`.

Response 200:

```json
{
  "batch_id": "4fc7f7c9-9b0f-4e7c-9c8c-2b807e2cba9f",
  "status": "partial",
  "callback_status": "sent",
  "target_url": "https://deltaforex.org/api/integration/network-reports/4fc7f7c9-9b0f-4e7c-9c8c-2b807e2cba9f/result",
  "dispatched_at": "2026-04-22T19:17:00",
  "response_status_code": 200,
  "callback_message": "{\"success\":true}"
}
```

Notas:
- Este endpoint esta pensado para el operador de FinTech cuando el callback automatico no llega o queda en `failed`.
- El endpoint secreto `POST /api/integration/network-reports/{batch_id}/dispatch` sigue disponible para integraciones externas o debugging firmado.

---

### POST /api/integration/network-reports/{batch_id}/dispatch

Ejecuta o reintenta manualmente la accion de salida hacia DeltaForex usando el payload esperado por `POST /integration/network-reports/:batchId/result`.

Headers:
- `x-deltaforex-sync-secret: <NETWORK_SYNC_SHARED_SECRET>` si el backend tiene configurado `NETWORK_SYNC_SHARED_SECRET`

**Request body opcional:**
```json
{
  "callback_url_template": "https://deltaforex.example.com/integration/network-reports/{batch_id}/result",
  "dry_run": false
}
```

**Response 200:**
```json
{
  "batch_id": "4fc7f7c9-9b0f-4e7c-9c8c-2b807e2cba9f",
  "status": "partial",
  "callback_status": "sent",
  "target_url": "https://deltaforex.example.com/integration/network-reports/4fc7f7c9-9b0f-4e7c-9c8c-2b807e2cba9f/result",
  "dispatched_at": "2026-04-22T19:17:00",
  "response_status_code": 200,
  "callback_message": "{\"success\":true}",
  "payload": {
    "external_job_id": "fintech-network-20260422191203-a1b2c3d4",
    "processed_at": "2026-04-22T19:17:00",
    "summary": {
      "total_rows": 2,
      "matched_rows": 1,
      "unmatched_rows": 1,
      "status": "partial",
      "message": null
    },
    "rows": [
      {
        "row_id": "26f8fb49-e96c-42fb-a4af-746f12db286d",
        "nombre_usuario": "usuario_01",
        "cuenta": "123456",
        "software": "mt5",
        "tipo_cuenta": "pro00",
        "cuenta_copy": "si",
        "dias_siguiendo": 21,
        "beneficios_obtenidos": 650.75,
        "apalancamiento": null,
        "lotaje_actual": 0.01,
        "sync_status": "matched",
        "sync_message": "Cuenta encontrada en 1 lista(s): principal."
      }
    ]
  }
}
```

Notas:
- Con `dry_run=true` no envia el callback; solo devuelve el `payload` y la `target_url` calculada.
- Si `NETWORK_SYNC_RESULT_URL_TEMPLATE` no existe, se puede enviar `callback_url_template` solo para esa ejecucion.

---

### GET /api/trading-journal/dashboard

Devuelve el resumen consolidado del diario. Permite filtrar por cuentas con `?account_ids=id1,id2`.

**Response 200:**
```json
{
  "summary": {
    "total_accounts": 2,
    "selected_accounts": 1,
    "current_balance": 12450.5,
    "total_deposits": 5000,
    "total_withdrawals": 1200,
    "realized_net_pnl": 3650.5,
    "total_trades": 42,
    "win_rate": 57.14,
    "average_trade_net": 86.92,
    "best_month": "2026-02",
    "best_month_net": 1220.4,
    "worst_month": "2026-01",
    "worst_month_net": -340.2
  },
  "selected_account_ids": ["acc-1"],
  "accounts": [...],
  "recent_cash_flows": [...],
  "recent_trades": [...],
  "monthly_stats": [...],
  "balance_series": [...],
  "forecast": [...],
  "automation": {
    "mt5_python_api_available": false,
    "recommended_mode": "local-history-file",
    "note": "Se detectaron historiales MT5 locales.",
    "discovered_history_files": [...]
  }
}
```

---

### POST /api/trading-journal/accounts

Crea una cuenta manual para el diario.

**Request body:**
```json
{
  "account_name": "Cuenta Principal",
  "broker_account_number": "1234567",
  "broker": "Broker Demo",
  "server_name": "Broker-Real 1",
  "platform": "mt5",
  "account_type": "real",
  "currency": "USD",
  "initial_balance": 1000,
  "status": "active",
  "start_date": "2026-01-01",
  "notes": "Cuenta operativa"
}
```

**Response 200:** `TradingJournalAccount`

---

### PUT /api/trading-journal/accounts/{account_id}

Actualiza una cuenta existente del diario, incluyendo su nombre visible.

**Request body:**
```json
{
  "account_name": "Cuenta Principal Renombrada",
  "broker_account_number": "1234567",
  "broker": "Broker Demo",
  "server_name": "Broker-Real 1",
  "platform": "mt5",
  "account_type": "real",
  "currency": "USD",
  "initial_balance": 1000,
  "status": "active",
  "start_date": "2026-01-01",
  "notes": "Cuenta operativa"
}
```

**Response 200:** `TradingJournalAccount`

---

### DELETE /api/trading-journal/accounts/{account_id}

Elimina una cuenta del diario y todos sus trades y movimientos asociados por cascada.

**Response 200:**
```json
{
  "account_id": "acc-1",
  "account_name": "Cuenta Principal",
  "deleted_cash_flows": 12,
  "deleted_trades": 48,
  "deleted": true
}
```

---

### POST /api/trading-journal/cash-flows

Registra deposito, retiro o ajuste manual.

**Request body:**
```json
{
  "account_id": "acc-1",
  "movement_date": "2026-02-15",
  "movement_type": "deposit",
  "direction": "inflow",
  "amount": 250,
  "description": "Aporte mensual",
  "reference": "wire-001",
  "notes": null
}
```

**Response 200:** `TradingJournalCashFlow`

---

### POST /api/trading-journal/trades

Registra una operacion cerrada manual.

**Request body:**
```json
{
  "account_id": "acc-1",
  "external_id": "987654",
  "symbol": "XAUUSD",
  "side": "buy",
  "volume": 0.1,
  "open_time": "2026-02-15T09:30",
  "open_price": 2890.25,
  "stop_loss": 2878.0,
  "take_profit": 2910.0,
  "close_time": "2026-02-15T14:05",
  "close_price": 2904.6,
  "commission": -1.2,
  "swap": 0,
  "profit": 143.5,
  "notes": "Ruptura NY"
}
```

**Response 200:** `TradingJournalTrade`

---

### POST /api/trading-journal/import/history-content

Importa un historial MT5 desde contenido CSV subido por el frontend.

**Request body:**
```json
{
  "account_id": null,
  "file_name": "history.csv",
  "content": "Account:,1234567 (USD, Server, Real)\n..."
}
```

**Response 200:**
```json
{
  "account": {...},
  "imported_trades": 25,
  "updated_trades": 0,
  "skipped_trades": 8,
  "imported_cash_flows": 3,
  "updated_cash_flows": 0,
  "skipped_cash_flows": 1,
  "source": "mt5-history-upload",
  "detected_account_number": "1234567",
  "detected_server_name": "Broker-Server"
}
```

Las filas del bloque `Deals` con `Type = balance` se importan como movimientos de caja:
- `Profit > 0` → `deposit` / `inflow`
- `Profit < 0` → `withdrawal` / `outflow`

Si el CSV trae operaciones o movimientos que ya fueron importados antes para esa misma cuenta, se omiten y se reportan en `skipped_trades` y `skipped_cash_flows`.

---

### POST /api/trading-journal/import/history-file

Importa un historial MT5 desde un archivo local del host Windows.

**Request body:**
```json
{
  "account_id": null,
  "file_path": "C:\\Users\\Home\\AppData\\Roaming\\MetaQuotes\\Terminal\\...\\history.csv"
}
```

**Response 200:** `TradingJournalImportResult`
```

## CORS

Origins permitidos:
- `http://localhost:3000`
- `http://127.0.0.1:3000`

## Mapeo de tipos: Python ↔ TypeScript

| Python (api.py) | TypeScript (types.ts) |
|-----------------|----------------------|
| `BacktestRequest` (Pydantic) | `BacktestRequest` (interface) |
| `_serialize_cycle()` output | `CycleResult` (interface) |
| `_state["progress"]` items | `ProgressMessage` (interface) |
| `StatusResponse` (Pydantic) | `StatusResponse` (interface) |

### Trading Journal: Python ↔ TypeScript

| Python (journal_api.py) | TypeScript (frontend/lib/trading/types.ts) |
|-------------------------|--------------------------------------------|
| `TradingJournalAccount` | `TradingJournalAccount` |
| `TradingJournalCashFlow` | `TradingJournalCashFlow` |
| `TradingJournalTrade` | `TradingJournalTrade` |
| `TradingJournalMonthlyStat` | `TradingJournalMonthlyStat` |
| `TradingJournalDashboardResponse` | `TradingJournalDashboardResponse` |
| `TradingJournalImportResult` | `TradingJournalImportResult` |
| `TradingJournalAccountDeleteResult` | `TradingJournalAccountDeleteResult` |
