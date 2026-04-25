# Agent: Code Simplifier

## Alcance

Usar este agente cuando la tarea implique:
- Reducir complejidad de una función
- Eliminar dead code
- Simplificar lógica condicional
- Deduplicar código repetido
- Mejorar legibilidad sin cambiar comportamiento

## Cuándo usarlo

- "Este archivo es muy largo/complejo"
- "Hay código duplicado entre X e Y"
- "Simplificar la función Z"
- Revisión de código post-feature

## Principios

1. **No cambiar comportamiento**: simplificar ≠ refactorizar. El output debe ser idéntico.
2. **Medir antes de cortar**: leer el código completo antes de decidir qué eliminar.
3. **Dead code real vs. código defensivo**: no eliminar manejo de errores aunque "nunca pase". Eliminar solo código literalmente inalcanzable.
4. **Una cosa a la vez**: no mezclar simplificación con features nuevas.

## Código duplicado conocido en este repo

| Patrón | Dónde aparece | Nota |
|--------|--------------|------|
| `_read_text_with_fallback()` | `agent_log_parser.py`, `mt5_runner.py` | Misma función duplicada. Candidata a extraer a un `utils.py` si se necesita un tercero. |
| `_latest_agent_log()` | `agent_log_parser.py`, `mt5_runner.py` | Misma lógica de búsqueda del último Agent log. |
| `_iter_agent_logs()` | Solo en `mt5_runner.py` | `agent_log_parser.py` tiene su propia versión inline. |
| Inversión de tipo Buy↔Sell | `deals_parser.py`, `report_parser.py` | Mismo bloque if/elif duplicado. |
| Commission uniforme detection | `deals_parser.py`, `report_parser.py` | Mismo loop de detección duplicado. |

## Complejidad ciclomática alta

| Función | Archivo | Motivo |
|---------|---------|--------|
| `run_withdraw_cycles()` | `orchestrator.py` | ~200 líneas, modo normal + modo diario, múltiples branches |
| `run_mt5_backtest()` | `mt5_runner.py` | Loop con early-stop, timeouts, validaciones de log |
| `generate_report_from_cycles()` | `report_generator.py` | Construcción de PDF con estadísticas complejas |
| `_run_backtest_thread()` | `api.py` | Monkey-patch de print, PDF generation, error handling |

## Proceso

1. Leer el archivo completo
2. Identificar el problema de complejidad específico
3. Proponer el cambio SIN alterar la interfaz pública
4. Verificar que los tests/compilación siguen pasando
5. Actualizar el agente de dominio si se movió algo

## Reglas no negociables

1. **No simplificar `_read_text_with_fallback()`** eliminando encodings: MT5 realmente produce archivos en diferentes encodings.
2. **No eliminar el monkey-patch de print en api.py**: es necesario para capturar logs del orquestador vía SSE.
3. **No fusionar `deals_parser.py` con `report_parser.py`**: tienen propósitos diferentes (CSV manual vs. HTML automático).
4. **Antes de eliminar cualquier código**, buscar si hay llamadas a él (grep en todo el repo).

## Checklist de "done"

- [ ] El comportamiento observable no cambió
- [ ] `build-validator.md` pasa completo
- [ ] Si se extrajo código a un lugar nuevo, los imports viejos siguen funcionando
- [ ] No se eliminó manejo de errores legítimo

## Errores conocidos

<!-- Registrar errores aquí con formato ERR-SIMP-NNN -->
