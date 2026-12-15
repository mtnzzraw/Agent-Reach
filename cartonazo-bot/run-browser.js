// Uso: node run-browser.js http://localhost:8080 [best-params.json]
// Requiere tu copia local del juego sirviéndose en localhost (el gancho __bot solo existe ahí).
const { chromium } = require('playwright');
const fs = require('fs');
const url = process.argv[2] || 'http://localhost:8080';
const params = fs.existsSync(process.argv[3] || 'best-params.json') ? JSON.parse(fs.readFileSync(process.argv[3] || 'best-params.json')) : {};
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1000, height: 640 } });
  await pg.addInitScript(fs.readFileSync(__dirname + '/pilot.js', 'utf8'));
  await pg.addInitScript(p => { window.__bot = (T, P) => window.CTZ_PILOT.makePilot(p)(T, P); }, params);
  // makePilot guarda estado (histéresis); creamos una sola instancia por carga
  await pg.addInitScript(p => { const f = window.CTZ_PILOT.makePilot(p); window.__bot = (T, P) => f(T, P); }, params);
  pg.on('pageerror', e => console.log('pageerror', e.message));
  await pg.goto(url); await pg.waitForTimeout(2000);
  await pg.keyboard.press('Enter');          // empieza la bajada del día
  await pg.waitForFunction(() => document.querySelector('#result') && !document.querySelector('#result').classList.contains('hide'), null, { timeout: 300000 });
  console.log('Resultado:', (await pg.locator('#result').innerText()).replace(/\s+/g, ' ').slice(0, 200));
  await pg.screenshot({ path: 'resultado.png' }); await b.close();
})();
