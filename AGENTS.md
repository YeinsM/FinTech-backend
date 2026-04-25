# Workspace Rules — FinTech Withdrawal Simulator

## Flujo obligatorio por cada prompt

Antes de trabajar en cualquier tarea:

1. **Leer** `/agents/index.md`.
2. **Identificar** las áreas afectadas por la tarea.
3. **Leer todos** los `/agents/*.md` que correspondan a esas áreas antes de planificar o editar.
4. **Ignorar** estas rutas salvo que la tarea lo exija explícitamente:
   - `apps/fintech-web/node_modules`
   - `apps/fintech-web/.next`
   - `apps/trading-journal-mobile/.dart_tool`
   - `apps/trading-journal-mobile/build`
   - `.venv`
   - `__pycache__`
   - `.git`
5. **Revisar** primero los archivos fuente afectados (leer antes de editar).
6. **Ejecutar** las validaciones indicadas por los agentes cargados antes de cerrar la tarea.
7. Si la tarea produjo un error nuevo, **registrarlo** en el agente correspondiente (sección "Errores conocidos") para que no se repita.

## Convenciones globales

| Aspecto | Valor |
|---------|-------|
| Backend | `services/fintech-local-backend` con Python 3.12+, FastAPI, uvicorn, puerto `8000` |
| Frontend | `apps/fintech-web` con Next.js 16, React 19, Tailwind 4, puerto `3000` |
| Mobile | `apps/trading-journal-mobile` con Flutter |
| Relay remoto | `services/trading-journal-mobile-relay` |
| Plataforma | Windows 10/11 exclusivo (MT5, `.bat`, `.vbs`) |
| Entorno Python | `.venv` en raíz del repo |
| Gestión de estado | `_state` dict global en `services/fintech-local-backend/api.py` con `threading.Lock` |
| Formato de fechas | `YYYY-MM-DD` en API, `YYYY.MM.DD` en MT5/ini |
| Encoding archivos MT5 | Probar: UTF-16 → UTF-8-BOM → UTF-8 → Latin-1 |
| EA por defecto | `Market\Quantum Queen MT5.ex5` en XAUUSD M15 |

## Política de errores

Cada error que aparezca durante el desarrollo y no sea trivial debe quedar documentado en la sección **"Errores conocidos"** del agente de dominio correspondiente. Formato:

```
### ERR-XXX: Descripción corta
- **Síntoma**: qué se ve.
- **Causa raíz**: por qué pasa.
- **Fix**: qué se hizo.
- **Prevención**: qué revisar antes de que vuelva a ocurrir.
```
