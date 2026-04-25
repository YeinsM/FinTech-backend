# Agent: Reporting & Parsers

## Alcance

Usar este agente cuando la tarea toque:
- `deals_parser.py` — parsing de CSV exportado manualmente desde MT5
- `report_parser.py` — parsing de HTML/XML generado por MT5 Strategy Tester
- `report_generator.py` — generación del PDF de resultados
- `withdraw_logic.py` — lógica de detección de hit de retiro
- `deals.csv` — archivo CSV de ejemplo/prueba

## Archivos que debo abrir primero

1. `withdraw_logic.py` — `find_withdraw_hit()`, `HitResult`, `next_from_date()`
2. `deals_parser.py` — `Deal` dataclass (usada en todo el sistema), `parse_deals_csv()`
3. `report_generator.py` — `CycleData`, `generate_report_from_cycles()`
4. `report_parser.py` — `parse_mt5_report()` (alternativa al CSV)

## Arquitectura actual

```
deals_parser.py
├── Deal (dataclass frozen) — time, profit, commission, swap, direction, deal_type
├── parse_deals_csv() — lee CSV de MT5 (sección "Deals")
├── _clean_number() — normaliza "1 307.64", "- 0.06"
└── _parse_datetime_flexible() — soporta múltiples formatos

report_parser.py
├── _MT5ReportHTMLParser — HTMLParser custom para reportes .htm
└── parse_mt5_report() — devuelve list[Deal] desde HTML

withdraw_logic.py
├── HitResult (dataclass) — hit, hit_time, profit_at_hit, trades_used
├── find_withdraw_hit() — recorre deals, detecta balance >= target
└── next_from_date() — avanza 1 segundo post-hit

report_generator.py
├── CycleData — datos mínimos por ciclo para el PDF
├── _ReportPDF (FPDF) — PDF con header/footer custom
└── generate_report_from_cycles() — genera PDF completo
```

### El dataclass `Deal` es central

```python
@dataclass(frozen=True)
class Deal:
    time: datetime
    profit: float
    commission: float = 0.0
    swap: float = 0.0
    direction: str = "out"
    deal_type: str = ""
```

Se usa en: `deals_parser.py`, `report_parser.py`, `agent_log_parser.py`, `withdraw_logic.py`, `orchestrator.py`, `report_generator.py`.

## Reglas no negociables

1. **`Deal` es frozen**: nunca modificar un Deal después de crearlo. Crear uno nuevo si necesitas cambiar datos.
2. **Solo deals con `direction="out"` cuentan para el PnL**: los deals "in" son aperturas.
3. **Inversión de tipo**: Buy+out = Sell, Sell+out = Buy (MT5 reporta el tipo de la orden contraria al cierre).
4. **Commission uniforme**: se toma del primer deal "in" con commission ≠ 0 y se aplica a todos los "out".
5. **`_clean_number()`** debe manejar: espacios como separadores de miles, signo negativo separado ("- 0.06"), comas.
6. **`find_withdraw_hit()` calcula net = profit - commission - swap**: no usar solo `profit`.
7. **PDF usa `fpdf2`**: no fpdf legacy. Import es `from fpdf import FPDF`.
8. **El PDF recibe `CycleData`**, no `CycleResult`: son clases diferentes (report_generator no importa orchestrator).
9. **Deals sinéticos del Agent log**: cuando MT5 reporta "N trades closed", se crean N-1 deals con profit=0 + 1 deal con todo el delta. El conteo de `trades_used` es aproximado.

## Formatos de fecha que MT5 puede producir

```
2024.12.20 20:48:00     (Agent log, tester.ini)
2024-12-20 20:48:00     (CSV estándar)
2024-12-20T20:48:00     (ISO)
2024.12.20 20:48        (sin segundos)
2024-12-20 20:48        (sin segundos)
```

`_parse_datetime_flexible()` soporta todos. Si aparece un formato nuevo, agregarlo ahí.

## Comandos de validación

```powershell
cd C:\Users\Home\Desktop\TechBrains\FinTech

# Compilación
.venv\Scripts\python.exe -m py_compile deals_parser.py
.venv\Scripts\python.exe -m py_compile report_parser.py
.venv\Scripts\python.exe -m py_compile report_generator.py
.venv\Scripts\python.exe -m py_compile withdraw_logic.py

# Test rápido de withdraw_logic
.venv\Scripts\python.exe -c "
from datetime import datetime
from deals_parser import Deal
from withdraw_logic import find_withdraw_hit
deals = [Deal(time=datetime(2024,1,1,10,0), profit=15.0), Deal(time=datetime(2024,1,1,11,0), profit=20.0)]
r = find_withdraw_hit(deals, deposit=100, withdraw_amount=30)
print(f'Hit={r.hit}, trades={r.trades_used}, profit={r.profit_at_hit}')
"
```

## Riesgos frecuentes

| Riesgo | Mitigación |
|--------|-----------|
| CSV tiene encoding UTF-8-BOM y parser falla | Abrir con `encoding="utf-8-sig"` |
| HTML de MT5 tiene múltiples tablas y el parser toma la equivocada | Se valida que el header tenga "time" Y "profit" |
| `_clean_number("- 0.06")` devuelve positivo | El regex normaliza el signo; verificar con negativos |
| PDF corta deals en el borde de página | `set_auto_page_break(auto=True, margin=14)` |
| Cambio en `Deal` rompe imports en 6+ archivos | Buscar todos los usos antes de modificar |

## Checklist de "done"

- [ ] `py_compile` pasa para los 4 archivos
- [ ] Si se cambió `Deal`, verificar que `agent_log_parser.py` y `report_parser.py` siguen conformes
- [ ] Si se cambió `find_withdraw_hit()`, verificar con deals negativos, sin deals, y caso hit exacto
- [ ] Si se cambió el PDF, revisar que columnas y anchos sigan alineados (`col_w = [38, 20, 22, 22, 25, 70]`)
- [ ] Si se cambió un parser, probar con un archivo real de MT5

## Errores conocidos

<!-- Registrar errores aquí con formato ERR-RPT-NNN -->
<!-- Ejemplo:
### ERR-RPT-001: Balance negativo en PDF por commission no descontada
- **Síntoma**: Balance en tabla de deals no coincide con resumen.
- **Causa raíz**: Se usaba solo profit sin restar commission y swap.
- **Fix**: Cambiar a net = profit - commission - swap en el cálculo.
- **Prevención**: Siempre usar la fórmula net completa.
-->
