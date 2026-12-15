// Mejora el tiempo del bot en la etapa de hoy (solo simulación local): trazada + velocidad por tramo + freno de mano.
// Uso: node mejorar-hoy.js [iteraciones] [día]
const fs = require('fs');
const { run, CT } = require('./sim.js');
const base = require('./best-params.json');
const iters = +process.argv[2] || 3000, day = process.argv[3] || CT.dayKey();
const T = CT.genTrack(day), knot = base.knot || 12, nk = Math.ceil(T.n / knot) + 2;
const lim = k => Math.max(0.3, (T.hwA ? T.hwA[Math.min(T.n - 1, k * knot)] : T.hw) - 1.4);
const r2 = x => Math.round(x * 100) / 100;
const file = `lines/${day}.json`;
let S = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
let line = S.line || new Array(nk).fill(0), vs = S.vs || new Array(nk).fill(1), hs = S.hs || new Array(nk).fill(0);
const score = (l, v, h) => { const r = run(day, Object.assign({}, base, { line: l, vs: v, hs: h }), 200); return (r.done ? r.t : 1000) + 12 * r.falls; };
let best = score(line, vs, hs); console.log(day, 'inicio', best.toFixed(2)); const t0 = Date.now();
for (let it = 0; it < iters; it++) {
  let l = line, v = vs, h = hs; const m = Math.random(), k = Math.floor(Math.random() * nk), w = 1 + Math.floor(Math.random() * 4);
  if (m < 0.5) { l = line.slice(); const d = (Math.random() - 0.5) * 2.4; for (let q = -w; q <= w; q++) { const kk = k + q; if (kk >= 0 && kk < nk) l[kk] = r2(Math.max(-lim(kk), Math.min(lim(kk), l[kk] + d * (1 - Math.abs(q) / (w + 1))))); } }
  else if (m < 0.9) { v = vs.slice(); const d = (Math.random() - 0.4) * 0.25; for (let q = -w; q <= w; q++) { const kk = k + q; if (kk >= 0 && kk < nk) v[kk] = r2(Math.max(0.5, Math.min(2, v[kk] + d * (1 - Math.abs(q) / (w + 1))))); } }
  else { h = hs.slice(); for (let q = 0; q < w; q++) if (k + q < nk) h[k + q] = h[k + q] ? 0 : 1; }
  const s = score(l, v, h); if (s < best) { best = s; line = l; vs = v; hs = h; }
  if (it % 250 === 0) { console.log(it, best.toFixed(2), ((Date.now() - t0) / 1000).toFixed(0) + 's'); fs.writeFileSync(file, JSON.stringify({ day, time: best, knot, line, vs, hs })); }
}
fs.writeFileSync(file, JSON.stringify({ day, time: best, knot, line, vs, hs }));
const r = run(day, Object.assign({}, base, { line, vs, hs })), rp = CT.replay(T, r.codes);
console.log('FIN', best.toFixed(2), '| replay', rp.t.toFixed(2), 'caídas', rp.falls, 'hecho', rp.done, 'odd', rp.stats.odd, 'rate', rp.stats.rate);
