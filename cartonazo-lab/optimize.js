// Fase 2/3: busca parámetros de conducción que minimicen el tiempo simulado.
// Uso: node optimize.js [YYYY-MM-DD] [evals=600] [seed=1]
const fs = require('fs');
const { CT, simulate, makeController, DEFAULTS, STRATEGIES } = require('./lab.js');
const key = process.argv[2] || CT.dayKey(), EV = +(process.argv[3] || 600), seed = +(process.argv[4] || 1);
const T = CT.genTrack(key), rnd = CT.mulberry32(seed);
const SPACE = { lineBlend: [0.5, 1], gripUse: [0.7, 1.4], tipMargin: [0.9, 1.0], brakeUse: [0.6, 1.1], ld0: [2, 14], ld1: [0.1, 1.2], overspeed: [0, 3.5], kSmooth: [1, 8, 1], edge: [0.6, 2.5], relaxStep: [3, 12, 1], steerGain: [0.8, 2.2], rampV: [10, 25] };
const rand = () => { const p = {}; for (const [k, [a, b, st]] of Object.entries(SPACE)) { let v = a + rnd() * (b - a); if (st) v = Math.round(v); p[k] = v; } return p; };
const fit = r => r.t + 40 * r.falls + (r.done ? 0 : 1000);
const log = []; let best = { f: 1e9 };
function evalP(p, tag) { const r = simulate(T, makeController(T, p)); const f = fit(r); log.push({ tag, f, t: r.t, falls: r.falls, ...p }); if (f < best.f) best = { f, r, p: { ...p } }; return f; }
evalP(STRATEGIES.agresiva, 'base'); const base = best.f;
for (let i = 0; i < EV * 0.4; i++) evalP(rand(), 'random');
let sig = 0.25;
for (let i = 0; i < EV * 0.6; i++) { // refinamiento local (gaussiano, escala decreciente)
  const p = { ...best.p }; for (const [k, [a, b, st]] of Object.entries(SPACE)) if (rnd() < 0.4) { let v = p[k] + (rnd() + rnd() + rnd() - 1.5) * (b - a) * sig; v = Math.min(b, Math.max(a, v)); p[k] = st ? Math.round(v) : v; }
  evalP(p, 'local'); sig = Math.max(0.03, sig * 0.995);
}
console.log(`Etapa ${key}: base agresiva ${base.toFixed(2)} s → mejor ${best.r.t} s (caídas ${best.r.falls}) en ${log.length} evaluaciones`);
console.log('Sectores:', best.r.sectors.join(' | ')); console.log('Parámetros:', JSON.stringify(best.p, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
fs.writeFileSync(`best-${key}.json`, JSON.stringify({ key, tiempo: best.r.t, sectores: best.r.sectors, params: best.p }, null, 1));
const cols = ['tag', 'f', 't', 'falls', ...Object.keys(SPACE)];
fs.writeFileSync(`optlog-${key}.csv`, cols.join(',') + '\n' + log.map(l => cols.map(c => typeof l[c] === 'number' ? +l[c].toFixed(4) : l[c]).join(',')).join('\n') + '\n');
