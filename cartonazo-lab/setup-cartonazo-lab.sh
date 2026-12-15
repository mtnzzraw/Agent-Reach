#!/usr/bin/env bash
# Crea el proyecto cartonazo-lab completo. Requiere Node >= 18, curl y sed.
set -e; mkdir -p cartonazo-lab && cd cartonazo-lab
curl -sS -o app.js "https://cartonazo.net/app.js?v=6f180f6f" && sed -n "1,1231p" app.js > ct-core.js && rm app.js
cat > lab.js <<'CTZ_EOF'
// Cartonazo Lab · simulador offline + planificador de línea + controlador configurable.
// Usa el núcleo físico real (ct-core.js = líneas 1-1231 de app.js) en Node. No habla con ningún servidor.
const CT = require('./ct-core.js');
const clamp = CT.clamp;
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ---------- Simulación ----------
// ctrl(P, T, dt) -> {steer,brake,push,hand}. Devuelve tiempo, sectores, caídas y (opcional) traza.
function simulate(T, ctrl, opt = {}) {
  const P = CT.newPlayer(T), maxT = opt.maxT || 400, trace = opt.trace ? [] : null, inputs = opt.record ? [] : null;
  const events = [];
  let steps = 0;
  while (P.state !== 'done' && P.t < maxT) {
    const q = CT.qInp(ctrl(P, T, CT.DT) || {});   // misma cuantización que CT.replay (steer a 0,01) → el sim es reproducible bit a bit
    CT.step(T, P, CT.decInp(q.code), CT.DT); steps++;
    if (inputs) inputs.push(q.code);
    if (P.ev.length) { for (const e of P.ev) if (e === 'crash') events.push({ t: +P.t.toFixed(2), idx: P.idx, msg: P.fallMsg }); P.ev.length = 0; }
    if (trace && steps % 12 === 0) trace.push([P.t, P.x, P.y, Math.hypot(P.vx, P.vy), P.idx]);
  }
  const sectors = []; let prev = 0; for (const s of P.splits) { sectors.push(+(s - prev).toFixed(3)); prev = s; } if (P.done) sectors.push(+(P.t - prev).toFixed(3));
  return { done: P.done, t: +P.t.toFixed(3), falls: P.falls, sectors, crashes: events, trace, inputs, steps };
}

// ---------- Planificador de línea ----------
// off[i] = desplazamiento lateral (m, + = izquierda, igual que respawn) respecto al eje de la pista.
function planLine(T, p) {
  const n = T.n, lo = new Float64Array(n), hi = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const hw = (T.hwA ? T.hwA[i] : T.hw) - p.edge; // quedarse dentro del asfalto/arena buena, con margen
    lo[i] = -hw; hi[i] = hw;
  }
  // obstáculos: cerrar el lado ocupado (aproximación: el obstáculo recorta el lado en el que está)
  for (const o of T.obs) {
    if (o.type === 'cone' && !p.avoidCones) continue;
    const i = o.i != null ? o.i : CT.nearestGlobal(T, o.x, o.y);
    const lat = (o.x - T.x[i]) * -T.ty[i] + (o.y - T.y[i]) * T.tx[i];
    const R = o.r + CT.HB + p.obsClear;
    for (let j = Math.max(0, i - 4); j <= Math.min(n - 1, i + 4); j++) { if (lat >= 0) hi[j] = Math.min(hi[j], lat - R); else lo[j] = Math.max(lo[j], lat + R); }
  }
  for (let i = 0; i < n; i++) if (lo[i] > hi[i]) { const m = (lo[i] + hi[i]) / 2; lo[i] = hi[i] = m; }
  // cuerda tensa (taut string) por relajación: cada punto tiende al punto medio de sus vecinos a ±s
  const off = new Float64Array(n), s = p.relaxStep;
  const px = i => T.x[i] - T.ty[i] * off[i], py = i => T.y[i] + T.tx[i] * off[i];
  for (let it = 0; it < p.relaxIters; it++) {
    for (let i = s; i < n - s; i++) {
      const mx = (px(i - s) + px(i + s)) / 2, my = (py(i - s) + py(i + s)) / 2;
      const o = (mx - T.x[i]) * -T.ty[i] + (my - T.y[i]) * T.tx[i];
      off[i] = clamp(off[i] + 0.5 * (o - off[i]), lo[i], hi[i]);
    }
  }
  // mezcla centro↔cuerda y retoques manuales (nudges: [{i,len,off}] sumados con ventana suave)
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = off[i] * p.lineBlend;
  if (p.nudges) for (const g of p.nudges) for (let j = Math.max(0, g.i - g.len); j <= Math.min(n - 1, g.i + g.len); j++) out[j] += g.off * 0.5 * (1 + Math.cos(Math.PI * (j - g.i) / g.len));
  for (let i = 0; i < n; i++) out[i] = clamp(out[i], lo[i], hi[i]);
  const X = new Float64Array(n), Y = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = T.x[i] - T.ty[i] * out[i]; Y[i] = T.y[i] + T.tx[i] * out[i]; }
  return { off: out, X, Y };
}

// curvatura firmada de la línea por puntos (radio de circunferencia por 3 puntos separados k)
function lineCurvature(L, n, k = 3) {
  const K = new Float64Array(n);
  for (let i = k; i < n - k; i++) {
    const ax = L.X[i - k], ay = L.Y[i - k], bx = L.X[i], by = L.Y[i], cx = L.X[i + k], cy = L.Y[i + k];
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    const ab = Math.hypot(bx - ax, by - ay), bc = Math.hypot(cx - bx, cy - by), ac = Math.hypot(cx - ax, cy - ay);
    K[i] = 2 * cross / Math.max(1e-6, ab * bc * ac);
  }
  return K;
}

// perfil de velocidad: límite por curvatura + pase hacia atrás (frenada) + límite de motor
function speedProfile(T, L, p) {
  const n = T.n, K = lineCurvature(L, n), mu = T.theme.mu;
  const PHk = T.key >= CT.EASYDAY ? CT.PH_EASY : CT.PH;
  // Dos regímenes (de CT.step): por debajo de tipV se puede usar todo el agarre; por encima, |steer| debe quedar ≤ tipSteer
  // (si no, el balanceo acumula y vuelca) → aceleración lateral máx. = tipSteer·latCap.
  const aLow = Math.min(PHk.latCap, mu * PHk.g) * p.gripUse;
  const tipV = PHk.tipV || 0, tipS = PHk.tipSteer || 1, aHigh = Math.min(aLow, tipS * PHk.latCap * p.tipMargin);
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let kk = 0; for (let j = Math.max(0, i - p.kSmooth); j <= Math.min(n - 1, i + p.kSmooth); j++) kk = Math.max(kk, Math.abs(K[j]));
    kk = Math.max(kk, 1e-4);
    const vl = Math.sqrt(aLow / kk);
    v[i] = Math.min(PHk.vmax * 1.2, vl <= tipV ? vl : Math.max(tipV, Math.sqrt(aHigh / kk)));
  }
  for (const r of T.ramps) for (let j = Math.max(0, r - 6); j <= r; j++) v[j] = Math.min(v[j], p.rampV); // aterrizar recto y no pasarse
  const ds = 1, aB = PHk.brake * p.brakeUse;
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * aB * ds));
  return { v, K };
}

// ---------- Controlador ----------
const DEFAULTS = { lineBlend: 1, edge: 1.4, obsClear: 0.5, relaxStep: 6, relaxIters: 400, avoidCones: true,
  gripUse: 0.8, tipMargin: 0.97, brakeUse: 0.8, kSmooth: 4, rampV: 18, ld0: 4, ld1: 0.35, brakeLead: 0, overspeed: 0.6, useHand: false, steerGain: 1, steerQuant: 0 };

function makeController(T, params = {}) {
  const p = Object.assign({}, DEFAULTS, params);
  const L = planLine(T, p), S = speedProfile(T, L, p), n = T.n;
  const PHk = T.key >= CT.EASYDAY ? CT.PH_EASY : CT.PH;
  const ctrl = function (P) {
    if (P.state !== 'run') return { steer: 0, push: 0 };
    const v = Math.hypot(P.vx, P.vy), i = P.idx;
    // dirección: pure-pursuit hacia un punto de la línea a distancia dependiente de la velocidad
    const Ld = p.ld0 + p.ld1 * v, j = Math.min(n - 1, i + Math.round(Ld)), tx = L.X[j] - P.x, ty = L.Y[j] - P.y;
    const e = wrap(Math.atan2(ty, tx) - P.h), dist = Math.max(1, Math.hypot(tx, ty));
    const wDes = v * 2 * Math.sin(e) / dist * p.steerGain;             // velocidad angular deseada
    const wmax = Math.min(PHk.yawMax, PHk.latCap / Math.max(v, 1.5));  // la misma ley que CT.step
    let steer = clamp(wDes / wmax, -1, 1);
    if (PHk.tipV && v > PHk.tipV - 0.5) steer = clamp(steer, -PHk.tipSteer * p.tipMargin, PHk.tipSteer * p.tipMargin); // no cruzar el umbral de vuelco
    if (p.steerQuant) steer = Math.round(steer * p.steerQuant) / p.steerQuant;
    // velocidad: objetivo = perfil en el punto de frenada previsto
    const jb = Math.min(n - 1, i + Math.round(p.brakeLead + v * 0.15));
    const vt = S.v[jb];
    const brake = v > vt + p.overspeed ? 1 : 0, push = v < vt - 0.2 && !brake ? 1 : 0;
    return { steer, brake, push, hand: p.useHand && brake && Math.abs(steer) > 0.9 && v > 7 ? 1 : 0 };
  };
  ctrl.params = p; ctrl.line = L; ctrl.profile = S;
  return ctrl;
}

// ---------- Estrategias predefinidas ----------
const STRATEGIES = {
  centro:      { lineBlend: 0, gripUse: 0.7, brakeUse: 0.7 },
  cuerda:      { lineBlend: 1, gripUse: 0.75, brakeUse: 0.75 },
  agresiva:    { lineBlend: 1, gripUse: 0.95, brakeUse: 0.9, overspeed: 0.3, ld0: 3.5 },
  conservadora:{ lineBlend: 0.7, gripUse: 0.55, brakeUse: 0.6, edge: 2 },
};

module.exports = { CT, simulate, planLine, speedProfile, lineCurvature, makeController, DEFAULTS, STRATEGIES };
CTZ_EOF
cat > analyze.js <<'CTZ_EOF'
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
CTZ_EOF
cat > compare.js <<'CTZ_EOF'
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
CTZ_EOF
cat > optimize.js <<'CTZ_EOF'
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
CTZ_EOF
cat > validate.js <<'CTZ_EOF'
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
CTZ_EOF
cat > README.md <<'CTZ_EOF'
# Cartonazo Lab: análisis y simulador offline

Todo corre en local con Node ≥ 18. No hay ninguna llamada al servidor del juego.
`ct-core.js` es una copia literal de las líneas 1-1231 de `https://cartonazo.net/app.js?v=6f180f6f`.
Ese tramo es el núcleo sin DOM, y el propio archivo dice que "se prueba en Node".

## Fase 1: hallazgos (referencias a `app.js`)

| Tema | Dónde | Qué hace |
|---|---|---|
| Motor físico | `CT.step` L443-567 | Motor propio en 2D, sin librerías. El paso fijo es `CT.DT = 1/120` (L600). Three.js solo se usa para dibujar. |
| Constantes | `CT.PH` L408, `CT.PH_EASY` L417 | Se usa `PH_EASY` desde 2026-12-10: `eng 7.2`, `vmax 25`, `brake 11`, `latCap 11.5`, `yawMax 2.8`, `drag 0.0021`, `tipLim 9.5`, `tipV 14`, `tipSteer 0.7`. |
| Entradas | `CT.qInp` L601 | `steer ∈ [-1,1]` cuantizado a 0,01, más `brake`, `push` y `hand` (freno de mano). |
| Dirección | L449-451, 463-466 | `steer` se suaviza a 5-9 por segundo. La velocidad angular objetivo es `steer·min(yawMax, latCap/v)`. |
| Aceleración | L481 | `eng·(1-vf/vmax)`, multiplicado por la tracción `min(1, mu/0.9)`. |
| Frenado | L483 | `brake·min(1, mu/1.1)` = 11 m/s². Si frenas parado, vas marcha atrás. |
| Pendiente | L459-460 | Aceleración `g·slope[i]` a lo largo de la pista. |
| Vuelco | L488-491 | `roll` sube solo si `aLat > tipLim` y además `\|steer\| > tipSteer` y `v > tipV`. Por encima de 14 m/s el límite práctico es `tipSteer·latCap` ≈ 8 m/s². |
| Curvas | `CT.genTrack` L75 | La pista es una polilínea con un punto por metro (`T.x/y/tx/ty/slope/alt`). `analyze.js` calcula la curvatura. |
| Obstáculos | `T.obs` y L518-538 | Círculos con `type` (`hay`, `cone`...). Con `hbOn` (desde 2026-12-16) el choque es contra un cuadrado de 1,24 m. |
| Vallas | L545-554 | Límite lateral `limA[i]`. Chocar a más de `wallCrash` = caída. |
| Checkpoints y meta | L565-566 | Se registra `P.t` al pasar `maxIdx ≥ cps[k]`. El tiempo total es `P.t` en la meta. |
| Tiempo por sector | `P.splits` | Es la diferencia entre `splits` consecutivos. En la etapa de hoy los sectores miden 568, 577 y 541 m. |
| Verificación | `CT.replay` L617 | Repite las entradas a 120 Hz con este mismo `CT.step` y calcula estadísticas de entrada (`odd`, `toggles`, `rate`). |

## Uso

```
node analyze.js [YYYY-MM-DD]      # análisis de pista (curvas, pendientes, obstáculos, sectores)
node compare.js [YYYY-MM-DD]      # compara estrategias → results-*.csv
node optimize.js [dia] [evals] [semilla]   # busca parámetros → best-*.json, optlog-*.csv
node validate.js best-<...>.json [dias…]   # fidelidad vs CT.replay + generalización
```

## Resultados (etapa 2026-12-15, 1686 m)

| Estrategia | Tiempo | Caídas |
|---|---|---|
| conservadora | 113,9 s | 0 |
| centro | 117,4 s | 1 (atascado) |
| cuerda tensa | 105,5 s | 0 |
| agresiva | 102,7 s | 0 |
| optimizada (1500 evaluaciones) | **90,8 s** | 0 |

- La fidelidad es exacta: `simulate()` y `CT.replay()` dan 90,783 s con 0 caídas.
- Los parámetros optimizados se sobreajustan a su etapa. Fuera de ella caen entre 0 y 6 veces según el día. Hay que optimizar cada etapa por separado.

## Límites conocidos

- `planLine` aproxima los obstáculos recortando el lado ocupado. Las etapas con obstáculos en el centro de la pista pueden necesitar un planificador mejor.
- `useHand` (freno de mano) existe como opción, pero el optimizador todavía no la explora.
- Los charcos, el agua, la lava y los géiseres no entran en el planificador.
CTZ_EOF
echo "Listo. Prueba:  node analyze.js && node compare.js && node optimize.js"
