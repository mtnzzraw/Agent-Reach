# Bot de pruebas de Cartonazo

Bot **offline**: usa el mismo núcleo de físicas del juego (`app.js`, líneas 1–1091, sin DOM)
y busca los inputs con control predictivo. No se conecta al servidor ni toca el ranking.

    curl -sL https://cartonazo.net/app.js -o app.js
    node bot.js                         # etapa de hoy
    node bot.js 2026-12-12 2026-12-13   # varias etapas
    node bot.js 2026-12-14 --json       # guarda out/<día>.json (inputs en formato CT.encodeInputs)
    node bot.js --horizon=2.6           # segundos que simula por delante (2.6 por defecto)

Tras cada bajada reproduce los inputs con `CT.replay` (lo que haría el servidor) y avisa si el tiempo no coincide.
Las etapas anteriores al 11/12 (antes del arreglo de la caja encajada) no las termina.

## Jugar en la web real (play.js)

    npm i playwright && npx playwright install chromium
    node play.js          # ventana visible: inicia sesión, pulsa Enter en la terminal y dale a JUGAR
    node play.js --test   # headless, sin red hacia el servidor (no envía nada)

Inyecta `window.__bot` (el gancho del propio juego) con el control predictivo, usando el `CT`/`G` reales de la página.

## Mejor bajada (replays/)

`replays/2026-12-14.json`: 63.517 s, 0 caídas, obtenida con `optimize.js` partiendo del fantasma del 1.º del día
(descargado con las llamadas públicas `/board` y `/ghost` del propio juego) y mejorándolo por búsqueda local.

    node play.js --test --replay=replays/2026-12-14.json   # comprueba en la web real SIN enviar nada
    node play.js --replay=replays/2026-12-14.json          # con tu sesión: se envía al ranking

Solo vale para el día 2026-12-14 (la etapa cambia a medianoche, hora de Madrid).
`analyze.js` reproduce fantasmas y muestra su técnica; `optimize.js` mejora una bajada.
