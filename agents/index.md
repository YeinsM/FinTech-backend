# Agent Router — FinTech Withdrawal Simulator

> Lee este archivo siempre. Luego carga **solo** los agentes que apliquen a la tarea.

## Agentes de dominio

| Agente | Cuándo cargarlo |
|--------|----------------|
| [backend-api.md](backend-api.md) | Tocar `services/fintech-local-backend/api.py`, `config.py`, `main.py`, contratos con frontend, endpoints, Pydantic models |
| [mt5-orchestration.md](mt5-orchestration.md) | Tocar `services/fintech-local-backend/orchestrator.py`, `mt5_runner.py`, `agent_log_parser.py`, `ini_builder.py`, lógica de ciclos |
| [reporting-parsers.md](reporting-parsers.md) | Tocar `services/fintech-local-backend/deals_parser.py`, `report_parser.py`, `report_generator.py`, `withdraw_logic.py`, PDF, CSV |
| [frontend-next.md](frontend-next.md) | Tocar `apps/fintech-web/app/**`, `apps/fintech-web/components/**`, `apps/fintech-web/lib/**`, estilos, build Next.js |
| [windows-ops.md](windows-ops.md) | Tocar `.bat`, `.vbs`, `.venv`, puertos 3000/8000, paths de Windows, MT5 terminal |

## Agentes de workflow

| Agente | Cuándo cargarlo |
|--------|----------------|
| [build-validator.md](build-validator.md) | Antes de cerrar cualquier PR o tarea que toque código |
| [code-architect.md](code-architect.md) | Cambios estructurales, nuevos módulos, refactors grandes |
| [code-simplifier.md](code-simplifier.md) | Reducir complejidad, eliminar dead code, simplificar lógica |
| [oncall-guide.md](oncall-guide.md) | Diagnóstico de errores en producción, debugging de MT5, logs |
| [verify-app.md](verify-app.md) | Verificación end-to-end de la app (backend + frontend + MT5) |

## Referencias (carga bajo demanda)

| Archivo | Contenido |
|---------|-----------|
| [references/mt5-tester-ini.md](../references/mt5-tester-ini.md) | Documentación de campos del `tester.ini` de MT5 |
| [references/api-contract.md](../references/api-contract.md) | Contrato completo de la API REST (request/response) |
| [references/known-errors.md](../references/known-errors.md) | Registro histórico de todos los errores documentados |

## Regla de decisión rápida

```
¿Toca archivos .py del backend?     → backend-api.md
¿Toca orquestador o MT5?            → mt5-orchestration.md
¿Toca parsers, reportes o withdraw? → reporting-parsers.md
¿Toca apps/fintech-web/?            → frontend-next.md
¿Toca .bat/.vbs/paths Windows?      → windows-ops.md
¿Es error en producción?            → oncall-guide.md
¿Es refactor o nuevo módulo?        → code-architect.md
¿Se va a entregar/cerrar tarea?     → build-validator.md + verify-app.md
```
