// Fase 1: análisis de pista. Uso: node analyze.js [YYYY-MM-DD]
const CT = require('./ct-core.js');
const key = process.argv[2] || CT.dayKey();
const T = CT.genTrack(key);
const K = key >= CT.EASYDAY ? CT.PH_EASY : CT.PH;

// Curvatura firmada (1/m) por punto: cambio de rumbo entre tangentes consecutivas (paso = 1 m)
const kappa = new Float64Array(T.n);
for (let i = 1; i < T.n - 1; i++) {
  const a0 = Math.atan2(T.ty[i - 1], T.tx[i - 1]), a1 = Math.atan2(T.ty[i + 1], T.tx[i + 1]);
  let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  kappa[i] = da / 2;
}
console.log(`=== Etapa ${key} · nº ${CT.stageNo(key)} · tipo ${T.type} (${T.typeName}) · tema ${T.theme.name} ===`);
console.log('Constantes físicas activas:', JSON.stringify(K));
console.log('Superficies (tema):', JSON.stringify({ mu: T.theme.mu, grassMu: T.theme.grassMu, offCrr: T.theme.offCrr }));
console.log(`Longitud pista: ${T.finish - T.startIdx} m · inicio idx ${T.startIdx} · meta idx ${T.finish}`);
console.log('Checkpoints (idx):', T.cps.join(', '), '· sectores (m):', [T.cps[0] - T.startIdx, ...T.cps.slice(1).map((c, j) => c - T.cps[j]), T.finish - T.cps[T.cps.length - 1]].join(' / '));
console.log(`Ancho útil medio: ${(T.hwA ? T.hwA.reduce((a, b) => a + b, 0) / T.n : T.hw).toFixed(2)} m (semi) · valla limA min/max: ${Math.min(...T.limA).toFixed(2)} / ${Math.max(...T.limA).toFixed(2)}`);
console.log(`Obstáculos: ${T.obs.length} · tipos:`, JSON.stringify(T.obs.reduce((m, o) => (m[o.type] = (m[o.type] || 0) + 1, m), {})));
console.log('Rampas (idx):', T.ramps.join(', ') || '-', '· crestas (idx):', (T.crests || []).join(', ') || '-', '· peligros haz:', (T.haz || []).length, '· charcos:', T.puddles.length);

// Curvas: tramos donde |kappa| suavizada > umbral
const W = 8, sm = new Float64Array(T.n);
for (let i = 0; i < T.n; i++) { let s = 0, c = 0; for (let j = Math.max(0, i - W); j <= Math.min(T.n - 1, i + W); j++) { s += kappa[j]; c++; } sm[i] = s / c; }
const TH = 0.02, curves = [];
for (let i = T.startIdx; i < T.finish;) {
  if (Math.abs(sm[i]) > TH) {
    let j = i, pk = 0, ang = 0; const sg = Math.sign(sm[i]);
    while (j < T.finish && Math.abs(sm[j]) > TH * 0.6 && Math.sign(sm[j]) === sg) { pk = Math.max(pk, Math.abs(sm[j])); ang += kappa[j]; j++; }
    curves.push({ from: i, to: j, dir: sg > 0 ? 'izq' : 'der', radioMin: +(1 / pk).toFixed(1), giroGrados: +(ang * 180 / Math.PI).toFixed(0),
      vMaxGrip: +Math.sqrt(Math.min(K.latCap, T.theme.mu * K.g) / pk).toFixed(1) });
    i = j;
  } else i++;
}
console.log(`\nCurvas detectadas (|κ|>${TH}): ${curves.length}`);
console.table(curves.filter(c => c.giroGrados !== 0));
// Pendiente
const sl = Array.from(T.slope).slice(T.startIdx, T.finish);
console.log('\nPendiente (sl, g*sl = aceleración cuesta abajo): min', Math.min(...sl).toFixed(3), 'media', (sl.reduce((a, b) => a + b, 0) / sl.length).toFixed(3), 'max', Math.max(...sl).toFixed(3));
console.log('Desnivel total (alt):', (T.alt[T.startIdx] - T.alt[T.finish]).toFixed(1), 'm');
// Obstáculos por carril
const lane = o => { const i = o.i != null ? o.i : CT.nearestGlobal(T, o.x, o.y); const d = (o.x - T.x[i]) * -T.ty[i] + (o.y - T.y[i]) * T.tx[i]; return d; };
const ob = T.obs.slice(0, 12).map(o => ({ i: o.i, type: o.type, r: o.r, lateral: +lane(o).toFixed(2) }));
console.log('\nPrimeros obstáculos:'); console.table(ob);
require('fs').writeFileSync(`track-${key}.json`, JSON.stringify({ key, n: T.n, start: T.startIdx, finish: T.finish, cps: T.cps, curves, obs: T.obs.map(o => ({ i: o.i, type: o.type, r: o.r, lat: +lane(o).toFixed(2) })), ramps: T.ramps, crests: T.crests }, null, 1));
console.log(`\n→ guardado track-${key}.json`);
