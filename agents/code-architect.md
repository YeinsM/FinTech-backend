# Agent: Code Architect

## Alcance

Usar este agente cuando la tarea implique:
- Crear un módulo nuevo
- Refactorizar la estructura del proyecto
- Mover lógica entre archivos
- Agregar una dependencia nueva
- Cambiar patrones arquitectónicos (ej: de threads a async)

## Cuándo usarlo

- "Necesitamos un nuevo endpoint que haga X"
- "Vamos a separar la lógica de Y en otro archivo"
- "Hay que agregar soporte para Z"
- Cualquier cambio que toque 3+ archivos

## Archivos que debo abrir primero

1. `agents/index.md` — para entender qué agentes de dominio cargar
2. Los agentes de dominio afectados por el cambio
3. Los archivos fuente que se van a modificar

## Mapa de dependencias actual

```
services/fintech-local-backend/api.py
  ├── config.py (Mt5Config, BacktestParams)
  ├── orchestrator.py (run_withdraw_cycles, CycleResult)
  └── report_generator.py (CycleData, generate_report_from_cycles)

services/fintech-local-backend/orchestrator.py
  ├── config.py (Mt5Config, BacktestParams)
  ├── agent_log_parser.py (parse_last_mt5_run_from_agent_log)
  ├── deals_parser.py (Deal) — via agent_log_parser
  ├── ini_builder.py (TesterIniSpec, build_tester_ini, write_ini)
  ├── mt5_runner.py (run_mt5_backtest)
  └── withdraw_logic.py (find_withdraw_hit, next_from_date)

services/fintech-local-backend/mt5_runner.py
  ├── agent_log_parser.py (parse_last_mt5_run_from_agent_log)
  └── withdraw_logic.py (find_withdraw_hit)

services/fintech-local-backend/agent_log_parser.py
  └── deals_parser.py (Deal)

services/fintech-local-backend/report_parser.py
  └── deals_parser.py (Deal, _parse_datetime_flexible, _clean_number)

services/fintech-local-backend/report_generator.py
  └── deals_parser.py (Deal) — vía TYPE_CHECKING

services/fintech-local-backend/withdraw_logic.py
  └── deals_parser.py (Deal)

services/fintech-local-backend/main.py
  ├── config.py
  ├── orchestrator.py
  └── report_generator.py

apps/fintech-web/lib/api.ts → backend endpoints
apps/fintech-web/lib/types.ts → mirrors api.py Pydantic models
apps/fintech-web/app/page.tsx → uses api.ts + types.ts
apps/fintech-web/components/* → uses types.ts
```

## Reglas no negociables

1. **`deals_parser.py:Deal` es el tipo de dato central**. Si lo cambias, revisa los 6+ archivos que lo usan.
2. **No crear imports circulares**: el grafo actual es un DAG limpio. `api.py` → `orchestrator.py` → `mt5_runner.py` → `agent_log_parser.py` → `deals_parser.py`. No invertir.
3. **`config.py` no importa nada del proyecto**: es leaf node. Mantenerlo así.
4. **Si agregas un archivo .py nuevo**, actualizar el agente de dominio correspondiente y `build-validator.md`.
5. **Si agregas una dependencia Python**, agregarla a `requirements.txt` (o crearla si no existe).
6. **Si agregas una dependencia npm**, usar `npm install --save` en `apps/fintech-web/`.
7. **Preferir composición sobre herencia**: el proyecto usa dataclasses frozen y funciones puras. Mantener ese estilo.
8. **No meter lógica de MT5 en api.py**: la API es solo un puente. La lógica vive en `orchestrator.py` y sus dependencias.

## Proceso para cambios estructurales

1. Dibujar el mapa de dependencias afectado (actualizar el de arriba si cambia)
2. Identificar todos los archivos que necesitan cambiar
3. Cargar los agentes de dominio correspondientes
4. Hacer los cambios de dentro hacia fuera (leaf → root)
5. Correr `build-validator.md` completo

## Checklist de "done"

- [ ] No se crearon imports circulares
- [ ] El mapa de dependencias sigue siendo un DAG
- [ ] Si se creó archivo nuevo, se documentó en el agente correspondiente
- [ ] Si se agregó dependencia, se documentó
- [ ] `build-validator.md` pasa completo

## Errores conocidos

<!-- Registrar errores aquí con formato ERR-ARCH-NNN -->
