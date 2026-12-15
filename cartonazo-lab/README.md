# Cartonazo Lab: análisis y simulador offline

Todo corre en local con Node ≥ 18. No hay ninguna llamada al servidor del juego.
`ct-core.js` es una copia literal de las líneas 1-1231 de `https://cartonazo.net/app.js?v=6f180f6f`.
Ese tramo es el núcleo sin DOM, y el propio archivo dice que "se prueba en Node".

## Fase 1: hallazgos (referencias a `app.js`)

| Tema | Dónde | Qué hace |
|---|---|---|
| Motor físico | `CT.step` L443-567 | Motor propio en 2D, sin librerías. El paso fijo es `CT.DT = 1/120` (L600). Three.js solo se usa para dibujar. |
| Constantes | `CT.PH` L408, `CT.PH_EASY` L417 | Se usa `PH_EASY` desde 2026-12-10: `eng 7.2`, `vmax 25`, `brake 11`, `latCap 11.5`, `yawMax 2.8`, `drag 0.0021`, `tipLim 9.5`, `tipV 14`, `tipSteer 0.7`. |
| Entradas | `CT.qInp` L601 | `steer ∈ [-1,1]` cuantizado a 0,01, más `brake`, `push` y `hand` (freno de mano). |
| Dirección | L449-451, 463-466 | `steer` se suaviza a 5-9 por segundo. La velocidad angular objetivo es `steer·min(yawMax, latCap/v)`. |
| Aceleración | L481 | `eng·(1-vf/vmax)`, multiplicado por la tracción `min(1, mu/0.9)`. |
| Frenado | L483 | `brake·min(1, mu/1.1)` = 11 m/s². Si frenas parado, vas marcha atrás. |
| Pendiente | L459-460 | Aceleración `g·slope[i]` a lo largo de la pista. |
| Vuelco | L488-491 | `roll` sube solo si `aLat > tipLim` y además `\|steer\| > tipSteer` y `v > tipV`. Por encima de 14 m/s el límite práctico es `tipSteer·latCap` ≈ 8 m/s². |
| Curvas | `CT.genTrack` L75 | La pista es una polilínea con un punto por metro (`T.x/y/tx/ty/slope/alt`). `analyze.js` calcula la curvatura. |
| Obstáculos | `T.obs` y L518-538 | Círculos con `type` (`hay`, `cone`...). Con `hbOn` (desde 2026-12-16) el choque es contra un cuadrado de 1,24 m. |
| Vallas | L545-554 | Límite lateral `limA[i]`. Chocar a más de `wallCrash` = caída. |
| Checkpoints y meta | L565-566 | Se registra `P.t` al pasar `maxIdx ≥ cps[k]`. El tiempo total es `P.t` en la meta. |
| Tiempo por sector | `P.splits` | Es la diferencia entre `splits` consecutivos. En la etapa de hoy los sectores miden 568, 577 y 541 m. |
| Verificación | `CT.replay` L617 | Repite las entradas a 120 Hz con este mismo `CT.step` y calcula estadísticas de entrada (`odd`, `toggles`, `rate`). |

## Uso

```
node analyze.js [YYYY-MM-DD]      # análisis de pista (curvas, pendientes, obstáculos, sectores)
node compare.js [YYYY-MM-DD]      # compara estrategias → results-*.csv
node optimize.js [dia] [evals] [semilla]   # busca parámetros → best-*.json, optlog-*.csv
node validate.js best-<...>.json [dias…]   # fidelidad vs CT.replay + generalización
```

## Resultados (etapa 2026-12-15, 1686 m)

| Estrategia | Tiempo | Caídas |
|---|---|---|
| conservadora | 113,9 s | 0 |
| centro | 117,4 s | 1 (atascado) |
| cuerda tensa | 105,5 s | 0 |
| agresiva | 102,7 s | 0 |
| optimizada (1500 evaluaciones) | **90,8 s** | 0 |

- La fidelidad es exacta: `simulate()` y `CT.replay()` dan 90,783 s con 0 caídas.
- Los parámetros optimizados se sobreajustan a su etapa. Fuera de ella caen entre 0 y 6 veces según el día. Hay que optimizar cada etapa por separado.

## Límites conocidos

- `planLine` aproxima los obstáculos recortando el lado ocupado. Las etapas con obstáculos en el centro de la pista pueden necesitar un planificador mejor.
- `useHand` (freno de mano) existe como opción, pero el optimizador todavía no la explora.
- Los charcos, el agua, la lava y los géiseres no entran en el planificador.
