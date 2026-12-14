#!/usr/bin/env node
// Juega la etapa del día EN cartonazo.net con el bot (control predictivo dentro de la página).
//   node play.js            -> abre Chromium visible; inicia sesión tú, pulsa Enter aquí y dale a JUGAR.
//   node play.js --test     -> headless, SIN red hacia el servidor (no envía nada): solo prueba la conducción.
// Requiere: npm i playwright  (o el que ya viene instalado).
const readline = require('readline');
const { chromium } = require('playwright');
const TEST = process.argv.includes('--test');
const RP = (process.argv.find(a => a.startsWith('--replay=')) || '').slice(9);
const REPLAY = RP ? JSON.parse(require('fs').readFileSync(RP, 'utf8')).codes : null;

// Reproduce inputs precalculados paso a paso (exacto: sustituye CT.qInp, que es lo que el juego graba y envía)
function installReplay(codes) {
  const orig = CT.qInp; let used = 0;
  CT.qInp = function (inp) {
    if (typeof G === 'undefined' || G.mode !== 'run' || !G.P || G.tuto) return orig(inp);
    const k = G.codes.length, c = k < codes.length ? codes[k] : codes[codes.length - 1];
    used++; const d = CT.decInp(c); d.code = c; return d;
  };
}

// Se ejecuta dentro de la página: usa el CT, G y T reales del juego.
function makeBot() {
  const DT = CT.DT, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const clone = P => Object.assign({}, P, { hits: P.hits.slice(), splits: P.splits.slice(), ev: [] });
  const MODES = [{ push: 1, brake: 0, hand: 0 }, { push: 0, brake: 0, hand: 0 }, { push: 0, brake: 1, hand: 0 }, { push: 1, brake: 0, hand: 1 }, { push: 0, brake: 0, hand: 1 }];
  const CANDS = []; for (const s of [-1, -0.5, 0, 0.5, 1]) for (const m of MODES) CANDS.push(Object.assign({ steer: s }, m));
  const pursuit = (T, P) => {
    const v = Math.hypot(P.vx, P.vy), la = Math.min(T.n - 1, P.idx + Math.max(4, Math.round(v * 0.55)));
    const err = wrap(Math.atan2(T.y[la] - P.y, T.x[la] - P.x) - P.h), steer = Math.max(-1, Math.min(1, err * 2.2));
    const a = Math.min(T.n - 1, P.idx + 3), b = Math.min(T.n - 1, P.idx + 3 + Math.round(v * 0.9));
    const turn = Math.abs(wrap(Math.atan2(T.ty[b], T.tx[b]) - Math.atan2(T.ty[a], T.tx[a])));
    const brake = turn > 0.5 && v > 13 ? 1 : 0;
    return { steer, push: brake ? 0 : 1, brake, hand: 0 };
  };
  const QUICK = Math.round(0.25 / DT), STEPS = Math.round(2.0 / DT);
  const evalC = (T, P0, c) => {
    const P = clone(P0), f0 = P.falls, i0 = P.maxIdx;
    for (let s = 0; s < STEPS && P.state !== 'done'; s++) { CT.step(T, P, s < QUICK ? c : pursuit(T, P), DT); P.ev.length = 0; }
    return (P.maxIdx - i0) - (P.falls - f0) * 60 + (P.state === 'done' ? 200 : 0);
  };
  let cur = { steer: 0, push: 0, brake: 0, hand: 0 }, age = 99, lastP = null;
  return (T, P) => {
    if (P !== lastP) { lastP = P; age = 99; }
    if (P.state !== 'run' || (G.mode !== 'run')) return { steer: 0, push: G.mode === 'run' ? 0 : 0, brake: 0, hand: 0 };
    if (++age >= 2) { age = 0; let best = -1e18; for (const c of CANDS) { const sc = evalC(T, P, c); if (sc > best) { best = sc; cur = c; } } }
    return cur;
  };
}

(async () => {
  const browser = await chromium.launch({ headless: TEST, args: ['--no-sandbox'], proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
  const page = await ctx.newPage();
  if (TEST) await page.route(/supabase\.co|googletagmanager|googlesyndication|doubleclick/, r => r.abort());
  page.on('pageerror', e => console.log('pageerror:', e.message));
  await page.goto('https://cartonazo.net', { waitUntil: 'domcontentloaded' });
  await page.evaluate(`window.__makeBot = ${makeBot.toString()}; window.__installReplay = ${installReplay.toString()};`);

  if (TEST) {
    await page.waitForFunction(() => typeof startRun === 'function' && typeof G !== 'undefined');
    await page.evaluate(() => { localStorage.setItem('ctz_tuto', '1'); NET.me.nick = 'bot'; });
    if (REPLAY) await page.evaluate(c => window.__installReplay(c), REPLAY); else await page.evaluate(() => { window.__bot = window.__makeBot(); });
    await page.evaluate(() => { sessionStorage.setItem('ctzNoAcct', '1'); startRun(true); });
    const t0 = Date.now();
    while (Date.now() - t0 < 240000) {
      const s = await page.evaluate(() => ({ m: G.mode, t: G.P && G.P.t, f: G.P && G.P.falls, i: G.P && G.P.maxIdx, fin: G.T && G.T.finish, day: G.play }));
      process.stdout.write(`\r${s.day} modo=${s.m} t=${(s.t || 0).toFixed(1)} caídas=${s.f} idx=${s.i}/${s.fin}   `);
      if (s.m === 'done') { console.log('\nTERMINADO en', s.t.toFixed(3), 's'); break; }
      await new Promise(r => setTimeout(r, 1000));
    }
    await browser.close(); return;
  }

  console.log('1) Inicia sesión en la ventana (código por correo).\n2) Cuando veas el menú, pulsa Enter aquí.\n3) Dale a JUGAR en la etapa de hoy: el bot conduce solo.\n   (Ctrl+C para parar)');
  await new Promise(r => readline.createInterface({ input: process.stdin }).once('line', r));
  if (REPLAY) await page.evaluate(c => window.__installReplay(c), REPLAY); else await page.evaluate(() => { window.__bot = window.__makeBot(); });
  console.log('Bot activo. Para quitarlo: recarga la página.');
})();
