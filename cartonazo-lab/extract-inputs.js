// Extrae los inputs de conducción del mejor genoma (ejecutando el controlador real) y los decodifica con CT.qInp / CT.decInp.
// Uso: node extract-inputs.js [YYYY-MM-DD]   → inputs-<día>.json
const fs = require('fs');
const { CT } = require('./lab.js'), { createSpace } = require('./driver.js');
const key = process.argv[2] || '2026-12-15';
const T = CT.genTrack(key), baseP = JSON.parse(fs.readFileSync(`best-${key}.json`)).params, sp = createSpace(T, baseP);
const g = JSON.parse(fs.readFileSync(`es-best-${key}.json`)), ctrl = sp.controller(Float64Array.from(g.x));
// Bucle idéntico a simulate(): controlador → CT.qInp (cuantiza a 0,01) → CT.decInp → CT.step a 1/120 s
const P = CT.newPlayer(T), codes = [], st = [];
while (P.state !== 'done' && P.t < 400) {
  st.push([P.idx, Math.hypot(P.vx, P.vy), P.t]);
  const q = CT.qInp(ctrl(P, T, CT.DT) || {}); codes.push(q.code);
  CT.step(T, P, CT.decInp(q.code), CT.DT); P.ev.length = 0;
}
// Verificación con la función original del juego
const rp = CT.replay(T, codes);
if (!(rp.done && rp.falls === 0 && Math.abs(rp.t - P.t) < 1e-6)) throw new Error('CT.replay no reproduce la bajada');
// RLE por código (mismo criterio que CT.encodeInputs, pero sin base64)
const seg = [];
for (let i = 0; i < codes.length;) {
  let j = i; while (j < codes.length && codes[j] === codes[i]) j++;
  const d = CT.decInp(codes[i]);
  seg.push({ n: seg.length, code: codes[i], steer: d.steer, dir: d.steer < 0 ? 'izq' : d.steer > 0 ? 'der' : 'recto', brake: d.brake, push: d.push, hand: d.hand,
    step0: i, steps: j - i, t0: +(i * CT.DT).toFixed(4), dur_s: +((j - i) * CT.DT).toFixed(4), idx0: st[i][0], idx1: st[Math.min(j, st.length - 1)][0], v0_ms: +st[i][1].toFixed(2) });
  i = j;
}
const out = { key, genoma: { t: g.t, falls: g.falls, seed: g.seed, gen: g.gen, valores: g.x.length },
  formato: { codigo: '(round(steer*100)+100) | brake<<8 | push<<9 | hand<<10', dt_s: CT.DT, pasos: codes.length, nota: 'steer en [-1,1] (neg=izquierda, pos=derecha); un paso = 1/120 s; orden = array segmentos (n ascendente)' },
  verificacion_CT_replay: { done: rp.done, t: rp.t, falls: rp.falls, sectores: rp.splits.map(s => +s.toFixed(3)) },
  resumen: { segmentos: seg.length, pasos_con_push: codes.filter(c => (c >> 9) & 1).length, pasos_con_freno: codes.filter(c => (c >> 8) & 1).length, pasos_con_mano: codes.filter(c => (c >> 10) & 1).length },
  segmentos: seg };
fs.writeFileSync(`inputs-${key}.json`, JSON.stringify(out, null, 1));
console.log(`pasos ${codes.length} · segmentos ${seg.length} · t=${rp.t.toFixed(3)}s · falls=${rp.falls} · done=${rp.done}`); console.log(JSON.stringify(out.resumen));
console.table(seg.slice(0, 8).map(s => ({ n: s.n, step0: s.step0, steps: s.steps, t0: s.t0, dir: s.dir, steer: s.steer, push: s.push, brake: s.brake, idx0: s.idx0 })));
