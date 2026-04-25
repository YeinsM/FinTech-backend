# FinTech Project Map

## Root

La raiz ya no contiene proyectos de producto mezclados. Aqui solo quedan:

- `AGENTS.md`, `agents/`, `references/`, `design-system/` — documentacion y workflow.
- `start_app.bat`, `stop_app.bat`, `create_shortcut.bat`, `FinTech.vbs` — launchers Windows.
- `.venv/` — entorno Python compartido del workspace.

## Projects

### `services/fintech-local-backend`

Backend local principal de FinTech.

Debe contener:

- `api.py`, `config.py`, `main.py`
- `backend/` — routers, journal, sync accounts, providers
- `agent_log_parser.py`, `deals_parser.py`, `ini_builder.py`, `mt5_runner.py`, `orchestrator.py`, `report_generator.py`, `report_parser.py`, `withdraw_logic.py`
- `alembic/`, `data/`, `tests/`, `mt5_jobs_local/`
- CSV locales que alimentan el backend (`deals.csv`, `seguidores_copytrading.csv`)

Responsabilidad:

- Backtest y orquestacion MT5/MT4
- API FastAPI local del producto
- Trading Journal y sync local
- Push LAN al movil y mirror al relay remoto

### `services/trading-journal-mobile-relay`

Servicio remoto minimo para snapshots del movil.

Debe contener:

- `app.py`
- `requirements.txt`
- `README.md`

Responsabilidad:

- Recibir snapshots remotos desde FinTech
- Guardar el ultimo snapshot por `installation_id`
- Entregar snapshots al movil cuando vuelva internet

### `apps/fintech-web`

Aplicacion web Next.js.

Debe contener:

- `app/`, `components/`, `lib/`
- `package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`

Responsabilidad:

- UI web del simulador y del Trading Journal

### `apps/trading-journal-mobile`

Aplicacion Flutter.

Debe contener:

- `lib/`, `android/`, `ios/`, `test/`
- `pubspec.yaml`, `analysis_options.yaml`, `README.md`

Responsabilidad:

- UI movil
- Backend local embebido en Flutter
- Cache local del snapshot
- Pull automatico desde el relay remoto