# Bot de pruebas para Cartonazo (juego propio)
- `node sim.js [días…]` — simula el piloto en Node con la física real (`core.js` = líneas 1–1091 de app.js).
- `node tune.js 120` — sintoniza parámetros (guarda `best-params.json`).
- `node run-browser.js http://localhost:8080` — corre el piloto en el navegador usando el gancho `window.__bot` (solo localhost/file://).
Entradas discretas (-1/0/1) como un jugador real de teclado.
