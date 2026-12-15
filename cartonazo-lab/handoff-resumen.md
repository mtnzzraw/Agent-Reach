# TRASPASO · Cartonazo Lab (para pegar en otra IA)

## Contexto
Proyecto de investigación técnica: analizar el juego web Cartonazo.net (contrarreloj diaria en 3D, caja de cartón cuesta abajo) y construir un simulador offline con un controlador de conducción configurable. Todo corre en local con Node >= 18 y NO se conecta al servidor del juego. Las normas del sitio (cartonazo.net/legal) prohíben programas, macros o mandos automáticos y dicen que el servidor repite cada bajada con sus mandos; por eso el proyecto es solo un simulador independiente y no envía entradas al juego real.

## Qué se ha hecho (cambios)
1. Se descargaron config.js y app.js (776 KB, 6917 líneas, versión ?v=6f180f6f). Las líneas 1-1231 de app.js son el núcleo físico sin DOM (exporta CT con module.exports) y se guardan como ct-core.js.
2. Carpeta nueva cartonazo-lab/ (rama git claude/stoic-darwin-eyex37, sin PR) con: lab.js (simulador + planificador de línea + perfil de velocidad + controlador), analyze.js (análisis de pista), compare.js (compara estrategias), optimize.js (búsqueda aleatoria + refinamiento local con semilla), validate.js (fidelidad y generalización), README.md y setup-cartonazo-lab.sh (crea todo de una vez).
3. Corrección 1: el controlador volcaba en las curvas rápidas. Causa: con steer saturado la aceleración lateral se sostiene en latCap (11,5) > tipLim (9,5). Solución: perfil de velocidad en dos regímenes (por debajo de tipV=14 m/s todo el agarre; por encima, |steer| <= tipSteer=0,7) y límite de steer en el controlador.
4. Corrección 2: el simulador no cuantizaba la dirección como el juego (CT.qInp, pasos de 0,01), así que CT.replay del juego divergía (3 caídas). Ahora simulate() avanza con CT.decInp(CT.qInp(...).code). Con eso, simulate() y CT.replay() coinciden (90,783 s, 0 caídas).
5. Corrección 3: en el README la fila "centro" decía 108,2 s con 0 caídas; era un dato previo a la corrección 2. Valor actual: 117,4 s con 1 caída (atascado).

## Hallazgos de la Fase 1 (referencias a app.js)
- Motor propio 2D, sin librerías: CT.step (L443-567), paso fijo CT.DT = 1/120 (L600). Three.js solo dibuja.
- Constantes: CT.PH (L408) y CT.PH_EASY (L417, activa desde 2026-12-10): eng 7.2, vmax 25, brake 11, latCap 11.5, yawMax 2.8, drag 0.0021, tipLim 9.5, tipV 14, tipSteer 0.7, crash 13.5, wallCrash 15.
- Entradas (CT.qInp, L601): steer en [-1,1] cuantizado a 0,01, brake, push, hand (freno de mano).
- Dirección suavizada a 5-9 por segundo; velocidad angular objetivo = steer * min(yawMax, latCap/v) (L449-466).
- Aceleración: eng*(1-vf/vmax)*tracción (L481). Frenado: brake*min(1, mu/1.1) = 11 m/s2 (L483). Pendiente: g*slope[i] (L459).
- Vuelco (L488-491): roll solo sube si aLat > tipLim y además |steer| > tipSteer y v > tipV. Por encima de 14 m/s el límite práctico en curva es tipSteer*latCap, unos 8 m/s2.
- Pista: polilínea con un punto por metro (T.x, T.y, T.tx, T.ty, T.slope, T.alt) de CT.genTrack (L75). Obstáculos: círculos T.obs; vallas T.limA; rampas T.ramps; crestas T.crests.
- Checkpoints y meta (L565-566): se guarda P.t al pasar maxIdx >= cps[k]; el tiempo de un sector es la diferencia entre P.splits consecutivos; el total es P.t en la meta.
- CT.replay (L617) repite las entradas a 120 Hz con el mismo CT.step y calcula estadísticas de entrada (odd, toggles, rate).
- Etapa 2026-12-15 (nº 8, "Costa e islotes", tema Playa, mu 1,2): 1686 m, checkpoints idx 576 y 1153, meta idx 1694, sectores 568/577/541 m, 18 curvas (tres horquillas de 177° con radio ~11 m), 77 pacas a +-6,6 m del eje, 1 rampa (idx 1529), 2 crestas (idx 155 y 724), 82 m de desnivel.

## Resultados (etapa 2026-12-15)
- conservadora 113,9 s / 0 caídas
- centro 117,4 s / 1 caída (atascado)
- cuerda tensa 105,5 s / 0
- agresiva 102,7 s / 0
- optimizada (1500 evaluaciones, dos semillas): 90,8 s y 91,0 s / 0 caídas, con parámetros distintos (meseta real)
- Generalización: los parámetros optimizados se sobreajustan a su etapa; en otras 7 etapas dieron entre 0 y 6 caídas. Hay que optimizar cada etapa por separado.

## Límites conocidos / siguiente paso
- planLine recorta el lado ocupado por obstáculos; falla con obstáculos en mitad de la pista. No modela agua, lava, géiseres ni charcos.
- useHand (freno de mano) existe pero el optimizador no lo explora.
- Ideas: optimizar offsets por tramos de la línea para mejorar la generalización; planificador de obstáculos central.

## Cómo usarlo
Pega el script de abajo en una terminal (Node >= 18, curl, sed). Crea cartonazo-lab/ con todos los archivos. Luego: node analyze.js ; node compare.js ; node optimize.js 2026-12-15 1500 1 ; node validate.js best-2026-12-15.json

## SCRIPT COMPLETO (crea todos los archivos)
