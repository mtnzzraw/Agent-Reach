// Fase 3: compara estrategias en una etapa. Uso: node compare.js [YYYY-MM-DD]
const fs = require('fs');
const { CT, simulate, makeController, STRATEGIES } = require('./lab.js');
const key = process.argv[2] || CT.dayKey();
const T = CT.genTrack(key);
const rows = [];
for (const [name, prm] of Object.entries(STRATEGIES)) {
  const t0 = Date.now(), r = simulate(T, makeController(T, prm));
  rows.push({ estrategia: name, hecho: r.done, tiempo_s: r.t, caidas: r.falls, sectores: r.sectors.join(' | '), cpu_ms: Date.now() - t0, primerFallo: r.crashes[0] ? `${r.crashes[0].msg}@${r.crashes[0].idx}` : '' });
}
console.log(`Etapa ${key} (${T.typeName}) · ${T.finish - T.startIdx} m`);
console.table(rows);
fs.writeFileSync(`results-${key}.csv`, 'estrategia,hecho,tiempo_s,caidas,sectores\n' + rows.map(r => [r.estrategia, r.hecho, r.tiempo_s, r.caidas, `"${r.sectores}"`].join(',')).join('\n') + '\n');
