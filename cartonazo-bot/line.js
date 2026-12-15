// Optimiza la trazada de un día con la física exacta (escalada de colinas sobre desplazamientos laterales).
const fs = require('fs');
const { run, CT } = require('./sim.js');
const base = require('./best-params.json');
const day = process.argv[2] || CT.dayKey(), iters = +process.argv[3] || 600;
const T = CT.genTrack(day), knot = base.knot || 12, nk = Math.ceil(T.n / knot) + 2;
const lim = k => { const i = Math.min(T.n - 1, k * knot); return Math.max(0.3, (T.hwA ? T.hwA[i] : T.hw) - 1.4); };
const score = line => { const r = run(day, Object.assign({}, base, { line }), 200); return (r.done ? r.t : 1000) + 12 * r.falls; };
let line = new Array(nk).fill(0), best = score(line); const t0 = Date.now();
console.log(day, 'inicio', best.toFixed(2));
for (let it = 0; it < iters; it++) {
  const c = line.slice(), k = Math.floor(Math.random() * nk), w = 1 + Math.floor(Math.random() * 4), d = (Math.random() - 0.5) * 2.4;
  for (let q = -w; q <= w; q++) { const kk = k + q; if (kk < 0 || kk >= nk) continue; c[kk] = Math.round(Math.max(-lim(kk), Math.min(lim(kk), c[kk] + d * (1 - Math.abs(q) / (w + 1)))) * 100) / 100; }
  const s = score(c); if (s < best) { best = s; line = c; }
  if (it % 100 === 0) console.log(it, best.toFixed(2), ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
fs.mkdirSync('lines', { recursive: true });
fs.writeFileSync(`lines/${day}.json`, JSON.stringify({ day, time: best, knot, line: line.map(x => +x.toFixed(2)) }));
console.log('FIN', day, best.toFixed(2));
