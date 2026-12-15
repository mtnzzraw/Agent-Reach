// Optimizador sep-CMA-ES en paralelo (worker_threads). Minimiza el tiempo simulado de una etapa.
// Uso: node es.js [YYYY-MM-DD] [generaciones=400] [semilla=1] [lambda=48] [inicio.json]
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), os = require('os');
if (!isMainThread) { // ---- worker ----
  const { CT, simulate } = require('./lab.js'), { createSpace } = require('./driver.js');
  const T = CT.genTrack(workerData.key), sp = createSpace(T, workerData.baseP);
  parentPort.on('message', ({ id, x }) => {
    const r = simulate(T, sp.controller(x)); parentPort.postMessage({ id, t: r.t, falls: r.falls, done: r.done, f: r.t + 30 * r.falls + (r.done ? 0 : 1000) });
  });
  return;
}
const { CT, simulate } = require('./lab.js'), { createSpace } = require('./driver.js');
const key = process.argv[2] || CT.dayKey(), GEN = +(process.argv[3] || 400), seed = +(process.argv[4] || 1), LAM = +(process.argv[5] || 48), start = process.argv[6];
const T = CT.genTrack(key), rnd = CT.mulberry32(seed);
const baseP = JSON.parse(fs.readFileSync(`best-${key}.json`)).params; // línea y ajustes de partida (de optimize.js)
const sp = createSpace(T, baseP), N = sp.N;
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
let m = start ? Float64Array.from(JSON.parse(fs.readFileSync(start)).x) : sp.x0(baseP);
const W = Math.max(1, Math.min(os.cpus().length, 8));
const pool = Array.from({ length: W }, () => new Worker(__filename, { workerData: { key, baseP } }));
function evalBatch(xs) {
  return new Promise(res => {
    const out = new Array(xs.length); let next = 0, done = 0;
    const feed = w => { if (next >= xs.length) return; const id = next++; w.once('message', r => { out[r.id] = r; done++; if (done === xs.length) res(out); else feed(w); }); w.postMessage({ id, x: xs[id] }); };
    pool.forEach(feed);
  });
}
(async () => {
  const mu = Math.floor(LAM / 2), w = Array.from({ length: mu }, (_, i) => Math.log(mu + 0.5) - Math.log(i + 1)), sw = w.reduce((a, b) => a + b, 0); for (let i = 0; i < mu; i++) w[i] /= sw;
  const mueff = 1 / w.reduce((a, b) => a + b * b, 0);
  const cs = (mueff + 2) / (N + mueff + 5), ds = 1 + 2 * Math.max(0, Math.sqrt((mueff - 1) / (N + 1)) - 1) + cs, cc = (4 + mueff / N) / (N + 4 + 2 * mueff / N);
  const c1 = 2 / ((N + 1.3) ** 2 + mueff) * (N + 2) / 3, cmu = Math.min(1 - c1, 2 * (mueff - 2 + 1 / mueff) / ((N + 2) ** 2 + mueff) * (N + 2) / 3), chiN = Math.sqrt(N) * (1 - 1 / (4 * N) + 1 / (21 * N * N));
  let sigma = 0.08, ps = new Float64Array(N), pc = new Float64Array(N), C = new Float64Array(N).fill(1);
  let best = { f: 1e9 }; const t0 = Date.now(), hist = [];
  const base = await evalBatch([m]); console.log(`Etapa ${key} · N=${N} dims · λ=${LAM} · ${W} workers · inicio ${base[0].t}s (${base[0].falls} caídas)`);
  best = { f: base[0].f, t: base[0].t, falls: base[0].falls, x: Array.from(m) };
  for (let g = 0; g < GEN; g++) {
    const xs = [], ys = [];
    for (let k = 0; k < LAM; k++) { const x = new Float64Array(N), y = new Float64Array(N); for (let i = 0; i < N; i++) { const xi = Math.min(1, Math.max(0, m[i] + sigma * Math.sqrt(C[i]) * gauss())); x[i] = xi; y[i] = (xi - m[i]) / sigma; } xs.push(x); ys.push(y); }
    const rs = await evalBatch(xs), idx = rs.map((_, i) => i).sort((a, b) => rs[a].f - rs[b].f);
    const yw = new Float64Array(N), y2 = new Float64Array(N);
    for (let j = 0; j < mu; j++) { const y = ys[idx[j]]; for (let i = 0; i < N; i++) { yw[i] += w[j] * y[i]; y2[i] += w[j] * y[i] * y[i]; } }
    for (let i = 0; i < N; i++) m[i] = Math.min(1, Math.max(0, m[i] + sigma * yw[i]));
    let pn = 0; for (let i = 0; i < N; i++) { ps[i] = (1 - cs) * ps[i] + Math.sqrt(cs * (2 - cs) * mueff) * yw[i] / Math.sqrt(C[i]); pn += ps[i] * ps[i]; }
    for (let i = 0; i < N; i++) { pc[i] = (1 - cc) * pc[i] + Math.sqrt(cc * (2 - cc) * mueff) * yw[i]; C[i] = Math.max(1e-6, (1 - c1 - cmu) * C[i] + c1 * pc[i] * pc[i] + cmu * y2[i]); }
    sigma = Math.min(0.5, sigma * Math.exp(cs / ds * (Math.sqrt(pn) / chiN - 1)));
    const b = rs[idx[0]]; if (b.f < best.f) { best = { f: b.f, t: b.t, falls: b.falls, x: Array.from(xs[idx[0]]) }; fs.writeFileSync(`es-best-${key}.json`, JSON.stringify({ key, t: best.t, falls: best.falls, seed, gen: g, x: best.x })); }
    hist.push([g, b.t, b.falls, best.t]);
    if (g % 10 === 0 || g === GEN - 1) console.log(`gen ${String(g).padStart(4)} · mejor ${best.t.toFixed(3)}s (caídas ${best.falls}) · gen ${b.t.toFixed(2)}s · σ=${sigma.toFixed(3)} · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  fs.writeFileSync(`es-log-${key}-s${seed}.csv`, 'gen,mejor_gen,caidas,mejor_global\n' + hist.map(h => h.join(',')).join('\n') + '\n');
  console.log(`FIN · mejor ${best.t}s caídas ${best.falls} → es-best-${key}.json`); pool.forEach(w => w.terminate());
})();
