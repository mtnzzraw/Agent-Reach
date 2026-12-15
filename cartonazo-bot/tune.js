const { run, CT } = require('./sim.js');
const { DEF } = require('./pilot.js');
const fs = require('fs');
const days = []; let d = CT.dayKey(); for (let i = 0; i < 8; i++) { days.push(d); d = CT.prevDay(d); }
const N = +process.argv[2] || 150;
const score = p => { let s = 0; for (const k of days) { const r = run(k, p, 200); s += (r.done ? r.t : 200) + 15 * r.falls; } return s; };
const rnd = (a, b) => a + Math.random() * (b - a);
let best = Object.assign({}, DEF), bs = score(best); console.log('base', bs.toFixed(1));
for (let it = 0; it < N; it++) {
  const c = Object.assign({}, best);
  const keys = ['look0', 'lookV', 'kp', 'dead', 'latAcc', 'curvLook', 'brakeMargin'];
  for (const k of keys) if (Math.random() < 0.4) c[k] = Math.max(0.01, c[k] * rnd(0.8, 1.25));
  const s = score(c); if (s < bs) { bs = s; best = c; console.log(it, bs.toFixed(1), JSON.stringify(best)); }
}
fs.writeFileSync('best-params.json', JSON.stringify(best, null, 2)); console.log('FIN', bs.toFixed(1));
