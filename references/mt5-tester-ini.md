# MT5 Strategy Tester — Referencia del tester.ini

## Campos del [Tester]

| Campo | Tipo | Ejemplo | Descripción |
|-------|------|---------|-------------|
| `Expert` | string | `Market\Quantum Queen MT5.ex5` | Ruta relativa al EA desde `MQL5/Experts/` |
| `Symbol` | string | `XAUUSD` | Símbolo para el backtest |
| `Period` | string | `M15` | Timeframe: `M1`, `M5`, `M15`, `M30`, `H1`, `H4`, `D1`, `W1`, `MN1` |
| `Model` | int | `4` | Modelo de ticks: 0=Every tick, 1=1 min OHLC, 2=Open only, 3=Math calc, 4=Every tick real |
| `FromDate` | date | `2024.01.01` | Fecha inicio (formato `YYYY.MM.DD`) |
| `ToDate` | date | `2024.12.31` | Fecha fin (formato `YYYY.MM.DD`) |
| `Deposit` | float | `100.0` | Depósito inicial en USD |
| `Leverage` | int | `500` | Apalancamiento (ej: 500 = 1:500) |
| `ForwardMode` | int | `0` | 0=disabled, 1=1/2, 2=1/3, 3=1/4, 4=custom |
| `Optimization` | int | `0` | 0=disabled, 1=slow complete, 2=fast genetic |
| `Delay` | int | `78` | Delay simulado en milisegundos |
| `ShutdownTerminal` | int | `1` | **OBLIGATORIO en 1**: MT5 se cierra solo al terminar |

## Campos del [TesterInputs]

| Campo | Tipo | Ejemplo | Descripción |
|-------|------|---------|-------------|
| `Lots` | float | `0.01` | Tamaño de lote |

## Ejemplo completo

```ini
[Tester]
Expert=Market\Quantum Queen MT5.ex5
Symbol=XAUUSD
Period=M15
Model=4
FromDate=2024.08.19
ToDate=2025.03.14
Deposit=100.0
Leverage=500
ForwardMode=0
Optimization=0
Delay=78
ShutdownTerminal=1

[TesterInputs]
Lots=0.01
```

## Notas importantes

- **Formato de fechas**: MT5 usa `YYYY.MM.DD` (puntos), no `YYYY-MM-DD` (guiones).
- **`ShutdownTerminal=1`**: sin esto MT5 se queda abierto indefinidamente después del backtest.
- **Model 4 (Every tick real)**: es el más preciso pero el más lento. Requiere datos de ticks reales descargados.
- **El EA debe existir** en la ruta indicada dentro de la instalación de MT5. Si es del Market, debe estar descargado.
- **La ruta del EA** es relativa a `MQL5/Experts/` dentro del directorio de datos de MT5.
