// Espacio de búsqueda por tramos para la etapa: ajustes globales + offset lateral y multiplicador de velocidad cada SEG metros.
// Genoma en [0,1]^N (lo que optimiza es.js). decode() lo convierte en parámetros del controlador de lab.js.
const { CT, planLine, makeController, DEFAULTS } = require('./lab.js');
const SEG = 25;
const GLOBALS = [['ld0', 1, 10], ['ld1', 0.1, 1.5], ['steerGain', 0.8, 3], ['overspeed', 0, 4], ['pushOver', -1, 3], ['rollMax', 0, 0.85], ['brakeUse', 0.5, 1.2], ['gripUse', 0.7, 1.6], ['tipMargin', 0.9, 1.0], ['rampV', 10, 25]];
const DLO = -3, DHI = 3, MLO = 0.7, MHI = 1.8;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

function crInterp(vals, start, n) { // Catmull-Rom con paso SEG; fuera del rango, valor de los extremos
  const K = vals.length, out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const u = clamp((i - start) / SEG, 0, K - 1), k = Math.min(K - 2, Math.floor(u)), t = u - k;
    const p0 = vals[Math.max(0, k - 1)], p1 = vals[k], p2 = vals[k + 1], p3 = vals[Math.min(K - 1, k + 2)];
    out[i] = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  }
  return out;
}

function createSpace(T, baseP0) {
  const baseP = Object.assign({}, DEFAULTS, baseP0);
  const base = planLine(T, baseP), K = Math.ceil((T.finish - T.startIdx) / SEG) + 1, G = GLOBALS.length, N = G + 2 * K, n = T.n;
  const decode = x => {
    const p = Object.assign({}, baseP);
    for (let g = 0; g < G; g++) { const [k, a, b] = GLOBALS[g]; p[k] = a + clamp(x[g], 0, 1) * (b - a); }
    const dOff = new Float64Array(K), mul = new Float64Array(K);
    for (let k = 0; k < K; k++) { dOff[k] = DLO + clamp(x[G + k], 0, 1) * (DHI - DLO); mul[k] = MLO + clamp(x[G + K + k], 0, 1) * (MHI - MLO); }
    const di = crInterp(dOff, T.startIdx, n), mi = crInterp(mul, T.startIdx, n);
    const X = new Float64Array(n), Y = new Float64Array(n), off = new Float64Array(n), vmul = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      off[i] = clamp(base.off[i] + di[i], base.lo[i], base.hi[i]); vmul[i] = Math.max(0.3, mi[i]);
      X[i] = T.x[i] - T.ty[i] * off[i]; Y[i] = T.y[i] + T.tx[i] * off[i];
    }
    p.lineOverride = { off, X, Y, lo: base.lo, hi: base.hi }; p.vmul = vmul;
    return p;
  };
  const x0 = baseVals => { // genoma que reproduce baseVals (sin retoques de línea ni de velocidad)
    const x = new Float64Array(N);
    for (let g = 0; g < G; g++) { const [k, a, b] = GLOBALS[g]; const v = baseVals[k] != null ? baseVals[k] : { pushOver: -0.2, rollMax: 0 }[k]; x[g] = clamp((v - a) / (b - a), 0, 1); }
    for (let k = 0; k < K; k++) { x[G + k] = (0 - DLO) / (DHI - DLO); x[G + K + k] = (1 - MLO) / (MHI - MLO); }
    return x;
  };
  return { N, K, G, decode, x0, controller: x => makeController(T, decode(x)) };
}
module.exports = { createSpace, SEG, GLOBALS };
