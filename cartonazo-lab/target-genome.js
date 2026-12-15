// Busca un genoma con un número de pasos concreto (tiempo = pasos/120) mezclando el mejor genoma con el de partida.
// Uso: node target-genome.js [pasos=9778] [YYYY-MM-DD] [λ0=0] [λ1=0.3] [paso λ=0.0005]
const fs = require('fs'); const { CT, simulate } = require('./lab.js'), { createSpace } = require('./driver.js');
const N = +(process.argv[2] || 9778), key = process.argv[3] || '2026-12-15', L0 = +(process.argv[4] || 0), L1 = +(process.argv[5] || 0.3), DL = +(process.argv[6] || 0.0005);
const T = CT.genTrack(key), baseP = JSON.parse(fs.readFileSync(`best-${key}.json`)).params, sp = createSpace(T, baseP);
const best = Float64Array.from(JSON.parse(fs.readFileSync(`es-best-${key}.json`)).x), x0 = sp.x0(baseP);
const mix = l => best.map((b, i) => (1 - l) * b + l * x0[i]);
const run = x => { const r = simulate(T, sp.controller(x)); return { steps: Math.round(r.t * 120), t: r.t, falls: r.falls, done: r.done }; };
let hit = null, scan = [];
for (let k = 0; L0 + k * DL <= L1 && !hit; k++) { const l = +(L0 + k * DL).toFixed(6), x = mix(l), r = run(x); scan.push([+l.toFixed(4), r.steps, r.falls]); if (r.steps === N && r.falls === 0 && r.done) hit = { l, x, r }; }
console.log('barrido (λ, pasos, caídas), cada 40:', scan.filter((_, i) => i % 40 === 0).map(a => a.join('/')).join('  '));
if (!hit) { console.log(`No se encontró ${N} pasos con 0 caídas en la mezcla`); process.exit(1); }
const out = { key, objetivo_pasos: N, t: hit.r.t, falls: 0, lambda_mezcla: hit.l, origen: 'mezcla lineal del genoma es-best (gen 554, seed 1) con el genoma de partida', x: Array.from(hit.x) };
fs.writeFileSync(`es-target-${key}-${N}.json`, JSON.stringify(out)); console.log(`ENCONTRADO λ=${hit.l} → ${hit.r.steps} pasos = ${hit.r.t} s · caídas ${hit.r.falls} → es-target-${key}-${N}.json`);
const rp = CT.replay(T, (() => { const c = sp.controller(hit.x), P = CT.newPlayer(T), codes = []; while (P.state !== 'done') { const q = CT.qInp(c(P, T, CT.DT) || {}); codes.push(q.code); CT.step(T, P, CT.decInp(q.code), CT.DT); P.ev.length = 0; } return codes; })());
console.log(`Verificación CT.replay: t=${rp.t.toFixed(5)} s · hecho ${rp.done} · caídas ${rp.falls}`);
