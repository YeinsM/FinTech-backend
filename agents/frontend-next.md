# Agent: Frontend Next.js

## Alcance

Usar este agente cuando la tarea toque:
- `apps/fintech-web/app/**` — pages y layouts de Next.js (App Router)
- `apps/fintech-web/components/**` — componentes React
- `apps/fintech-web/components/trading/**` — UI del diario multi-cuenta
- `apps/fintech-web/lib/**` — API client, tipos compartidos
- `apps/fintech-web/lib/trading/**` — cliente, tipos y filtros del diario de trading
- Estilos (Tailwind CSS 4, `globals.css`)
- Build/lint de Next.js

## Archivos que debo abrir primero

1. `apps/fintech-web/lib/types.ts` — tipos compartidos (`BacktestRequest`, `CycleResult`, `DEFAULT_PARAMS`)
2. `apps/fintech-web/lib/api.ts` — cliente API (`startBacktest`, `subscribeToStream`, `checkHealth`)
3. `apps/fintech-web/app/page.tsx` — página principal (state machine: idle → running → done/error)
4. `apps/fintech-web/components/BacktestForm.tsx` — formulario de parámetros
5. `apps/fintech-web/components/ProgressLog.tsx` — log de progreso SSE
6. `apps/fintech-web/components/ResultsPanel.tsx` — tabla de resultados
7. `apps/fintech-web/lib/trading/types.ts` — contratos TS del diario de trading
8. `apps/fintech-web/lib/trading/api.ts` — cliente REST del diario
9. `apps/fintech-web/components/trading/TradingJournalWorkspace.tsx` — workspace del diario

## Arquitectura actual

```
apps/fintech-web/
├── app/
│   ├── layout.tsx       — layout root (metadata, fonts)
│   ├── page.tsx         — página principal (Home)
│   └── globals.css      — estilos globales + Tailwind
├── components/
│   ├── BacktestForm.tsx — form con defaults de DEFAULT_PARAMS
│   ├── ProgressLog.tsx  — scroll automático de logs SSE
│   ├── ResultsPanel.tsx — tabla de ciclos + resumen
│   └── trading/         — diario, charts y tablas multi-cuenta
└── lib/
  ├── api.ts           — fetch + EventSource hacia backend :8000
  ├── types.ts         — interfaces TS que espejean Pydantic models
  └── trading/         — cliente y tipos del diario
```

### Stack

| Tecnología | Versión |
|-----------|---------|
| Next.js | 16 (App Router) |
| React | 19 |
| TypeScript | 5.9 |
| Tailwind CSS | 4 (vía `@tailwindcss/postcss`) |
| Node.js | 20+ (requerido por Next 16) |

### Comunicación con backend

```
Frontend (localhost:3000)
  → POST /api/backtest          (inicia backtest)
  → GET  /api/backtest/stream   (SSE: progress, cycle_result, done, error)
  → GET  /api/backtest/result   (resultado final)
  → GET  /api/health            (health check cada 10s)
  → GET  /api/trading-journal/dashboard
  → POST /api/trading-journal/accounts
  → PUT  /api/trading-journal/accounts/{id}
  → DELETE /api/trading-journal/accounts/{id}
  → POST /api/trading-journal/cash-flows
  → POST /api/trading-journal/trades
  → POST /api/trading-journal/import/history-content
  → POST /api/trading-journal/import/history-file
```

`NEXT_PUBLIC_API_URL` controla la base URL. Default: `""` (mismo host, requiere proxy o CORS).

## Reglas no negociables

1. **`"use client"` en page.tsx**: toda la página es client-side por el uso de hooks (useState, useEffect, useCallback).
2. **SSE events**: el frontend escucha exactamente: `progress`, `cycle_result`, `done`, `error`. Nombres cambiados en backend → rompe frontend.
3. **`types.ts` debe espejear `api.py`**: `BacktestRequest` (TS) ↔ `BacktestRequest` (Pydantic). `CycleResult` (TS) ↔ `_serialize_cycle()` output.
4. **`DEFAULT_PARAMS`**: es la fuente de verdad para valores iniciales del formulario. NO hardcodear defaults en componentes.
5. **Health check**: se hace cada 10 segundos. El indicador visual de "API Online" depende de esto.
6. **No SSR para la vista principal**: todo el estado es client-side.
7. **Tailwind 4**: usa `@import "tailwindcss"` en globals.css, no `@tailwind base/components/utilities`.
8. **`npm run build` debe pasar sin errores** antes de considerar la tarea completa.

## Comandos de validación

```powershell
cd C:\Users\Home\Desktop\TechBrains\FinTech\apps\fintech-web

# Instalar dependencias si faltan
npm install

# Build completo (detecta errores TS y de Next.js)
npm run build

# Lint
npm run lint

# Dev mode (para probar en vivo)
npm run dev
```

## Riesgos frecuentes

| Riesgo | Mitigación |
|--------|-----------|
| `types.ts` desincronizado con `api.py` | Comparar interfaces lado a lado al cambiar endpoints |
| SSE se queda abierta al desmontar componente | `unsubRef.current()` se llama en cleanup y en reset |
| `npm run build` falla por tipo faltante | Siempre correr build después de cambios en types |
| Tailwind class no funciona | Verificar que el archivo está en `content` paths de Tailwind |
| `NEXT_PUBLIC_API_URL` no apunta al backend | En dev, backend debe correr en :8000 y frontend en :3000 |
| `cycle_number` duplicado en results | El frontend ya deduplica en `setResults` con `.find()` |

## Checklist de "done"

- [ ] `npm run build` pasa sin errores
- [ ] `npm run lint` pasa (si está configurado)
- [ ] Si se cambió `types.ts`, verificar que `BacktestRequest` y `CycleResult` coinciden con `api.py`
- [ ] Si se cambió `apps/fintech-web/lib/trading/*`, verificar que coincide con `services/fintech-local-backend/backend/modules/trading/journal_api.py`
- [ ] Si se cambió un componente, verificar render en `npm run dev`
- [ ] Si se cambió SSE, verificar los 4 event types con backend corriendo

## Errores conocidos

### ERR-FE-001: `npm run lint` falla con Next.js 16
- **Síntoma**: el script termina con `Invalid project directory provided ...\apps\fintech-web\lint`.
- **Causa raíz**: `package.json` mantiene `next lint`, pero en este setup de Next 16 ese comando ya no resuelve como lint runner válido.
- **Fix**: usar `npm run build` como validación activa hasta migrar a `eslint` directo o reconfigurar el script.
- **Prevención**: no asumir que `next lint` sigue soportado tras upgrades de Next; validar el script después de cambiar de major.

### ERR-FE-002: el frontend publicado por tunnel intenta llamar a `localhost`
- **Síntoma**: la UI carga por `https://...-3000.use2.devtunnels.ms`, pero el dashboard/API aparece offline o falla desde equipos externos.
- **Causa raíz**: `NEXT_PUBLIC_API_URL=http://localhost:8000` queda embebido en el bundle y el navegador remoto intenta resolver su propio `localhost`; además, un rewrite hacia el tunnel público del backend puede caer en la pantalla de advertencia de Dev Tunnels.
- **Fix**: ignorar `NEXT_PUBLIC_API_URL` cuando el navegador no está en `localhost` y hacer proxy del frontend a `http://127.0.0.1:8000` desde `next.config.ts`.
- **Prevención**: para compartir la app, exponer el frontend y dejar que Next proxyee al backend local; no hardcodear el tunnel público del backend en el frontend.

### ERR-FE-003: el refactor del módulo `trading` deja contratos TS duplicados
- **Síntoma**: `npm run build` falla con errores de export duplicado o implementaciones duplicadas en `apps/fintech-web/lib/trading/types.ts`.
- **Causa raíz**: el módulo `apps/fintech-web/lib/trading/*` tenía un esqueleto legacy sin backend; al injertar el diario encima con parches parciales, quedaron dos contratos coexistiendo.
- **Fix**: recrear `apps/fintech-web/lib/trading/types.ts` desde cero y mantener un solo conjunto de exports para el diario.
- **Prevención**: cuando un módulo placeholder se reutiliza para una feature real, revisar el archivo completo antes de editar y preferir reemplazo limpio sobre parches incrementales.

### ERR-FE-004: `useSearchParams()` rompe el build si la página raíz no está envuelta en `Suspense`
- **Síntoma**: `npm run build` falla con `useSearchParams() should be wrapped in a suspense boundary at page "/"` durante el prerender de la home.
- **Causa raíz**: en Next 16, usar `useSearchParams()` en un client component renderizado desde `app/page.tsx` provoca bailout de CSR y requiere una `Suspense` boundary explícita.
- **Fix**: envolver el workspace raíz en `<Suspense>` y mover la lógica que usa `useSearchParams()` a un componente hijo dentro de esa boundary.
- **Prevención**: cada vez que se introduzcan `useSearchParams()`, `usePathname()` o `useRouter()` en la página raíz, validar si necesitan quedar detrás de `Suspense` antes de correr build.

<!-- Registrar errores aquí con formato ERR-FE-NNN -->
<!-- Ejemplo:
### ERR-FE-001: Build falla por campo model con default 0 en types.ts vs 4 en api.py
- **Síntoma**: npm run build pasa pero backtest usa modelo incorrecto.
- **Causa raíz**: DEFAULT_PARAMS.model era 0, api.py espera 4.
- **Fix**: Sincronizar DEFAULT_PARAMS.model = 4.
- **Prevención**: Revisar DEFAULT_PARAMS cuando se cambien defaults en api.py.
-->
