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
  return { off: out, X, Y, lo, hi };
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
    if (p.vmul) v[i] *= p.vmul[i]; // multiplicador de velocidad objetivo por tramo (lo optimiza es.js)
  }
  for (const r of T.ramps) for (let j = Math.max(0, r - 6); j <= r; j++) v[j] = Math.min(v[j], p.rampV); // aterrizar recto y no pasarse
  const ds = 1, aB = PHk.brake * p.brakeUse;
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * aB * ds));
  return { v, K };
}

// ---------- Controlador ----------
const DEFAULTS = { lineBlend: 1, edge: 1.4, obsClear: 0.5, relaxStep: 6, relaxIters: 400, avoidCones: true,
  gripUse: 0.8, tipMargin: 0.97, brakeUse: 0.8, kSmooth: 4, rampV: 18, ld0: 4, ld1: 0.35, brakeLead: 0, overspeed: 0.6, pushOver: -0.2, rollMax: 0, useHand: false, steerGain: 1, steerQuant: 0 };

function makeController(T, params = {}) {
  const p = Object.assign({}, DEFAULTS, params);
  const L = p.lineOverride || planLine(T, p), S = speedProfile(T, L, p), n = T.n;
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
    if (PHk.tipV && v > PHk.tipV - 0.5) { // umbral de vuelco: solo se supera mientras el balanceo (roll) quede bajo rollMax
      const lim = p.rollMax > 0 && P.roll < p.rollMax ? 1 : PHk.tipSteer * p.tipMargin; steer = clamp(steer, -lim, lim);
    }
    if (p.steerQuant) steer = Math.round(steer * p.steerQuant) / p.steerQuant;
    // velocidad: objetivo = perfil en el punto de frenada previsto
    const jb = Math.min(n - 1, i + Math.round(p.brakeLead + v * 0.15));
    const vt = S.v[jb];
    const brake = v > vt + p.overspeed ? 1 : 0, push = v < vt + p.pushOver && !brake ? 1 : 0;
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
