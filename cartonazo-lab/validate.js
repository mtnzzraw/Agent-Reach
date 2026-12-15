// Valida (1) fidelidad: simulate() == CT.replay() con las mismas entradas; (2) generalización a otras etapas.
// Uso: node validate.js best-2026-12-15.json [dias...]
const { CT, simulate, makeController, STRATEGIES } = require('./lab.js');
const best = JSON.parse(require('fs').readFileSync(process.argv[2]));
const T0 = CT.genTrack(best.key), r0 = simulate(T0, makeController(T0, best.params), { record: true });
const rp = CT.replay(T0, r0.inputs);
console.log(`Fidelidad ${best.key}: sim=${r0.t}s  CT.replay=${rp.t.toFixed(3)}s  hecho=${rp.done}  caídas=${rp.falls}  |Δ|=${Math.abs(rp.t - r0.t).toFixed(4)}s  pasos=${r0.steps}`);
const days = process.argv.slice(3); if (!days.length) for (let d = 1; d <= 7; d++) days.push(CT.prevDay(best.key, d));
const rows = [];
for (const k of days) { const T = CT.genTrack(k);
  const a = simulate(T, makeController(T, STRATEGIES.cuerda)), b = simulate(T, makeController(T, best.params));
  rows.push({ dia: k, tipo: T.type, m: T.finish - T.startIdx, cuerda_t: a.t, cuerda_caidas: a.falls, optim_t: b.t, optim_caidas: b.falls, hecho: b.done }); }
console.table(rows);
