# Agent: Build Validator

## Alcance

Usar este agente **antes de cerrar cualquier tarea** que haya tocado código. Es el gate final de calidad.

## Cuándo usarlo

- Al terminar cualquier PR o tarea que modifique `.py`, `.ts`, `.tsx`, `.dart`, `.bat`
- Después de un refactor
- Antes de hacer commit

## Validaciones obligatorias

### 1. Python — Compilación

```powershell
cd C:\Users\Home\Desktop\TechBrains\FinTech\services\fintech-local-backend
$pyFiles = @(
    "api.py", "config.py", "main.py",
    "orchestrator.py", "mt5_runner.py", "agent_log_parser.py", "ini_builder.py",
    "deals_parser.py", "report_parser.py", "report_generator.py", "withdraw_logic.py",
    "backend\\modules\\trading\\journal_api.py"
)
foreach ($f in $pyFiles) {
    ..\..\.venv\Scripts\python.exe -m py_compile $f
    if ($LASTEXITCODE -ne 0) { Write-Error "FAIL: $f" }
}
```

### 2. Python — Imports cruzados

```powershell
cd C:\Users\Home\Desktop\TechBrains\FinTech\services\fintech-local-backend
..\..\.venv\Scripts\python.exe -c "from api import app; print('api OK')"
..\..\.venv\Scripts\python.exe -c "from backend.modules.trading.journal_api import trading_journal_router; print('journal OK')"
..\..\.venv\Scripts\python.exe -c "from orchestrator import run_withdraw_cycles; print('orchestrator OK')"
..\..\.venv\Scripts\python.exe -c "from report_generator import generate_report_from_cycles; print('report OK')"
```

### 3. Frontend — Build

```powershell
cd C:\Users\Home\Desktop\TechBrains\FinTech\apps\fintech-web
npm run build
```

### 4. Frontend — Lint (si está configurado)

```powershell
npm run lint
```

### 5. Mobile Flutter — Analyze

```powershell
cd C:\Users\Home\Desktop\TechBrains\FinTech\apps\trading-journal-mobile
flutter pub get
flutter analyze
```

### 6. Consistencia de tipos

Verificar manualmente:
- `BacktestRequest` en `api.py` ↔ `BacktestRequest` en `types.ts`
- `_serialize_cycle()` en `api.py` ↔ `CycleResult` en `types.ts`
- `DEFAULT_PARAMS` en `types.ts` ↔ defaults en `BacktestRequest` Pydantic
- `TradingJournal*` en `backend/modules/trading/journal_api.py` ↔ `apps/fintech-web/lib/trading/types.ts`
- Rutas de `apps/fintech-web/lib/trading/api.ts` ↔ endpoints `/api/trading-journal/*`

### 7. SSE event names

Verificar que estos 4 nombres coinciden entre `api.py` y `api.ts`:
- `progress`
- `cycle_result`
- `done`
- `error`

## Reglas no negociables

1. **Nunca cerrar una tarea sin correr py_compile en TODOS los .py modificados.**
2. **Nunca cerrar una tarea que toque frontend sin `npm run build`.**
3. **Nunca cerrar una tarea que toque `apps/trading-journal-mobile/` sin `flutter analyze`.**
4. Si un error de compilación aparece, resolverlo antes de cerrar.
5. Si se modificó un contrato (endpoint, modelo, tipo), verificar ambos lados.

## Checklist de "done"

- [ ] Todos los `py_compile` pasan
- [ ] `from api import app` no falla
- [ ] `npm run build` pasa (si se tocó frontend)
- [ ] `flutter analyze` pasa (si se tocó `apps/trading-journal-mobile/`)
- [ ] Tipos TS coinciden con Pydantic models (si se tocaron contratos)
- [ ] No hay errores de import circular

## Errores conocidos

### ERR-BLD-001: refactor parcial del journal deja exports TS duplicados
- **Síntoma**: `npm run build` falla con `Cannot redeclare exported variable` o `Duplicate function implementation` en `apps/fintech-web/lib/trading/types.ts`.
- **Causa raíz**: se mezclan contratos nuevos del diario con el esqueleto legacy del módulo `trading` en el mismo archivo durante un refactor incremental.
- **Fix**: recrear `apps/fintech-web/lib/trading/types.ts` desde cero con un solo contrato fuente y luego correr build completo.
- **Prevención**: cuando se repurpose el módulo `apps/fintech-web/lib/trading/*`, preferir reemplazo completo del archivo en vez de parches acumulativos.

### ERR-BLD-002: la validación de backend usa el Python global y falla por dependencias faltantes
- **Síntoma**: `python -c "from api import app"` falla con `ModuleNotFoundError: No module named 'fastapi'` aunque el proyecto sí arranca con la `.venv` local.
- **Causa raíz**: el intérprete global de Windows no comparte las dependencias instaladas en `C:\Users\Home\Desktop\TechBrains\FinTech\.venv`.
- **Fix**: ejecutar validaciones backend con `\.venv\Scripts\python.exe` desde la raíz del repo.
- **Prevención**: no asumir que el Python activo del sistema coincide con el entorno del proyecto; para este workspace, usar siempre la `.venv` local en comandos de compilación e import.

### ERR-BLD-003: un patch multiarchivo puede contaminar `lib/main.dart` del modulo Flutter
- **Síntoma**: `flutter analyze` falla con cientos de errores `expected_executable`, `expected_token` o referencias a cadenas como `*** Add File:` dentro de `apps/trading-journal-mobile/lib/main.dart`.
- **Causa raíz**: una edición grande que mezcla actualizaciones y altas de archivos Dart puede dejar bloques enteros concatenados dentro del entrypoint en vez de materializarlos como archivos separados.
- **Fix**: reemplazar `lib/main.dart` por su version minima correcta, recrear los archivos faltantes de forma explicita y volver a correr `flutter analyze`.
- **Prevención**: despues de un patch grande sobre el modulo Flutter, leer el entrypoint y ejecutar `flutter analyze` antes de continuar con mas cambios.

<!-- Registrar errores aquí con formato ERR-BLD-NNN -->
