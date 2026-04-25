# Known Errors Registry — FinTech

> Este archivo contiene el historial completo de errores documentados.
> Cada agente de dominio tiene su propia sección "Errores conocidos" para acceso rápido.
> Este archivo sirve como índice global y registro histórico.

## Formato

```
### ERR-{DOMAIN}-{NNN}: Descripción corta
- **Fecha**: YYYY-MM-DD
- **Agente**: nombre del agente de dominio
- **Síntoma**: qué se ve.
- **Causa raíz**: por qué pasa.
- **Fix**: qué se hizo.
- **Prevención**: qué revisar antes de que vuelva a ocurrir.
```

## Dominios

| Prefijo | Agente |
|---------|--------|
| ERR-API | backend-api.md |
| ERR-MT5 | mt5-orchestration.md |
| ERR-RPT | reporting-parsers.md |
| ERR-FE | frontend-next.md |
| ERR-WIN | windows-ops.md |
| ERR-BLD | build-validator.md |
| ERR-ARCH | code-architect.md |
| ERR-SIMP | code-simplifier.md |
| ERR-OPS | oncall-guide.md |
| ERR-VFY | verify-app.md |

---

## Registro de errores

<!-- Agregar errores cronológicamente aquí -->
<!-- Copiar también al agente de dominio correspondiente -->

### ERR-FE-001: `npm run lint` falla con Next.js 16
- **Fecha**: 2026-04-02
- **Agente**: frontend-next.md
- **Síntoma**: el script termina con `Invalid project directory provided ...\frontend\lint`.
- **Causa raíz**: `package.json` mantiene `next lint`, pero en este setup de Next 16 ese comando ya no resuelve como lint runner válido.
- **Fix**: usar `npm run build` como validación activa hasta migrar a `eslint` directo o reconfigurar el script.
- **Prevención**: no asumir que `next lint` sigue soportado tras upgrades de Next; validar el script después de cambiar de major.

### ERR-FE-002: el frontend publicado por tunnel intenta llamar a `localhost`
- **Fecha**: 2026-04-02
- **Agente**: frontend-next.md
- **Síntoma**: la UI carga por `https://...-3000.use2.devtunnels.ms`, pero el dashboard/API aparece offline o falla desde equipos externos.
- **Causa raíz**: `NEXT_PUBLIC_API_URL=http://localhost:8000` queda embebido en el bundle y el navegador remoto intenta resolver su propio `localhost`; además, un rewrite hacia el tunnel público del backend puede caer en la pantalla de advertencia de Dev Tunnels.
- **Fix**: ignorar `NEXT_PUBLIC_API_URL` cuando el navegador no está en `localhost` y hacer proxy del frontend a `http://127.0.0.1:8000` desde `next.config.ts`.
- **Prevención**: para compartir la app, exponer el frontend y dejar que Next proxyee al backend local; no hardcodear el tunnel público del backend en el frontend.

### ERR-FE-003: el refactor del módulo `trading` deja contratos TS duplicados
- **Fecha**: 2026-04-02
- **Agente**: frontend-next.md
- **Síntoma**: `npm run build` falla con errores de export duplicado o implementaciones duplicadas en `frontend/lib/trading/types.ts`.
- **Causa raíz**: el módulo `frontend/lib/trading/*` tenía un esqueleto legacy sin backend; al injertar el diario encima con parches parciales, quedaron dos contratos coexistiendo.
- **Fix**: recrear `frontend/lib/trading/types.ts` desde cero y mantener un solo conjunto de exports para el diario.
- **Prevención**: cuando un módulo placeholder se reutiliza para una feature real, revisar el archivo completo antes de editar y preferir reemplazo limpio sobre parches incrementales.

### ERR-BLD-001: refactor parcial del journal deja exports TS duplicados
- **Fecha**: 2026-04-02
- **Agente**: build-validator.md
- **Síntoma**: `npm run build` falla con `Cannot redeclare exported variable` o `Duplicate function implementation` en `frontend/lib/trading/types.ts`.
- **Causa raíz**: se mezclan contratos nuevos del diario con el esqueleto legacy del módulo `trading` en el mismo archivo durante un refactor incremental.
- **Fix**: recrear `frontend/lib/trading/types.ts` desde cero con un solo contrato fuente y luego correr build completo.
- **Prevención**: cuando se repurpose el módulo `frontend/lib/trading/*`, preferir reemplazo completo del archivo en vez de parches acumulativos.

### ERR-WIN-002: MT4 abierto con otra cuenta provoca timeout del trigger del sync
- **Fecha**: 2026-04-10
- **Agente**: windows-ops.md
- **Síntoma**: El backend crea `fintech_export_trigger_<cuenta>.txt`, pero nunca aparece `fintech_export_done_<cuenta>.txt` y el sync termina con `Timeout (...) esperando la exportación de MT4`.
- **Causa raíz**: `terminal.exe` ya estaba abierto con otra cuenta. El EA sigue usando `AccountNumber()` de esa sesión y por eso ignora el trigger generado para la cuenta solicitada.
- **Fix**: Detectar la cuenta activa desde los logs del terminal antes del fetch; si no coincide, cerrar esa instancia y relanzarla con la cuenta pedida antes de esperar el trigger.
- **Prevención**: Ante un timeout MT4, revisar primero la cuenta activa en `MQL4\\Logs` y `logs` del data directory y compararla contra la cuenta configurada en el sync.

### ERR-BLD-003: un patch multiarchivo puede contaminar `lib/main.dart` del modulo Flutter
- **Fecha**: 2026-04-24
- **Agente**: build-validator.md
- **Síntoma**: `flutter analyze` falla con cientos de errores `expected_executable`, `expected_token` o cadenas `*** Add File:` dentro de `mobile/trading_journal_mobile/lib/main.dart`.
- **Causa raíz**: una edición grande que mezcla updates y altas de archivos Dart puede dejar bloques concatenados dentro del entrypoint en vez de crear cada archivo por separado.
- **Fix**: reemplazar `lib/main.dart` por la version minima correcta, recrear los archivos faltantes de forma explicita y validar otra vez con `flutter analyze`.
- **Prevención**: despues de un patch grande sobre el modulo Flutter, revisar el entrypoint y correr `flutter analyze` antes de seguir editando.

### ERR-VFY-001: Flutter lanza `LocaleDataException` al abrir Analytics en movil
- **Fecha**: 2026-04-24
- **Agente**: verify-app.md
- **Síntoma**: la app Android arranca, pero la pantalla principal falla al renderizar fechas con `Locale data has not been initialized, call initializeDateFormatting(<locale>)`.
- **Causa raíz**: `main()` no inicializa los datos locales de `intl` antes de construir widgets que llaman `DateFormat(..., 'es_DO')`.
- **Fix**: importar `package:intl/date_symbol_data_local.dart`, ejecutar `await initializeDateFormatting('es_DO')` y fijar `Intl.defaultLocale = 'es_DO'` durante el arranque.
- **Prevención**: cuando se agreguen formatos de fecha con locale explícito en Flutter, hacer un smoke test con `flutter run` además de `flutter analyze`.
