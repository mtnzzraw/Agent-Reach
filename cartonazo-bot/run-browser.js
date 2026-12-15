// Uso: node run-browser.js http://localhost:8080 [best-params.json]
// Requiere tu copia local del juego sirviéndose en localhost (el gancho __bot solo existe ahí).
const { chromium } = require('playwright');
const fs = require('fs');
const url = process.argv[2] || 'http://localhost:8080';
const params = fs.existsSync('best-params.json') ? JSON.parse(fs.readFileSync('best-params.json')) : {};
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
if (fs.existsSync(`lines/${day}.json`)) Object.assign(params, (({ line, vs, hs }) => ({ line, vs, hs }))(JSON.parse(fs.readFileSync(`lines/${day}.json`)))); // trazada, velocidad y freno de mano del día
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1000, height: 640 } });
  await pg.addInitScript(fs.readFileSync(__dirname + '/pilot.js', 'utf8'));
  await pg.addInitScript(p => { const f = window.CTZ_PILOT.makePilot(p); window.__bot = (T, P) => f(T, P); }, params);
  pg.on('pageerror', e => console.log('pageerror', e.message));
  await pg.goto(url); await pg.waitForTimeout(2000);
  await pg.keyboard.press('Enter');          // empieza la bajada del día
  await pg.waitForFunction(() => document.querySelector('#result') && !document.querySelector('#result').classList.contains('hide'), null, { timeout: 300000 });
  console.log('Resultado:', (await pg.locator('#result').innerText()).replace(/\s+/g, ' ').slice(0, 200));
  await pg.screenshot({ path: 'resultado.png' }); await b.close();
})();
