// Informe del mejor genoma: re-simula, verifica con CT.replay y compara con el objetivo.
// Uso: node report.js [YYYY-MM-DD] [objetivo_s=81.487]
const fs = require('fs');
const { CT, simulate } = require('./lab.js'), { createSpace } = require('./driver.js');
const key = process.argv[2] || CT.dayKey(), target = +(process.argv[3] || 81.487);
const T = CT.genTrack(key), baseP = JSON.parse(fs.readFileSync(`best-${key}.json`)).params, sp = createSpace(T, baseP);
const g = JSON.parse(fs.readFileSync(`es-best-${key}.json`)), x = Float64Array.from(g.x);
const r = simulate(T, sp.controller(x), { record: true }), rp = CT.replay(T, r.inputs);
const mmss = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`;
console.log(`Etapa ${key} · ${T.typeName} · ${T.finish - T.startIdx} m`);
console.log(`Simulación local : ${mmss(r.t)}  (${r.t}s)  caídas ${r.falls}  hecho ${r.done}`);
console.log(`Verificación CT.replay: ${mmss(rp.t)}  caídas ${rp.falls}  hecho ${rp.done}  → ${Math.abs(rp.t - r.t) < 0.01 && rp.done && rp.falls === 0 ? 'COINCIDE' : 'NO COINCIDE'}`);
console.log(`Sectores: ${r.sectors.join(' | ')}`);
console.log(`Objetivo ${mmss(target)} (${target}s) → diferencia ${(r.t - target >= 0 ? '+' : '') + (r.t - target).toFixed(3)} s ${r.t <= target ? '✔ conseguido en simulación' : '✘ no alcanzado'}`);
const p = sp.decode(x); const keep = {}; for (const k of ['ld0', 'ld1', 'steerGain', 'overspeed', 'pushOver', 'rollMax', 'brakeUse', 'gripUse', 'tipMargin', 'rampV']) keep[k] = +p[k].toFixed(4);
fs.writeFileSync(`mejor-${key}.json`, JSON.stringify({ key, tiempo_s: r.t, caidas: r.falls, sectores: r.sectors, objetivo_s: target, alcanzado: r.t <= target, replayCoincide: Math.abs(rp.t - r.t) < 0.01 && rp.done, globales: keep, genoma: g.x }, null, 1));
console.log(`→ mejor-${key}.json`);
