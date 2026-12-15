if (typeof window !== 'undefined') window.CTZ_BUILD='fd758101'; // (Cartonazo Lab: única modificación: protegido con typeof window para poder cargarlo en Node; original: window.CTZ_BUILD='fd758101';)
// ===== Cartonazo · núcleo (pista diaria + físicas). Sin DOM: se prueba en Node. =====
const CT = {};
CT.mulberry32 = function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
CT.hash = function (s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
CT.clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---- Día (hora de Madrid) ----
CT.TZ = 'Europe/Madrid';
CT.dayKey = function (d) {
  d = d || new Date();
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: CT.TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
  catch (e) { return d.toISOString().slice(0, 10); }
};
CT.prevDay = function (k, n) { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (n == null ? 1 : n)); return d.toISOString().slice(0, 10); };
CT.secsLeft = function () {
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: CT.TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const g = t => +p.find(x => x.type === t).value;
    return 86400 - (g('hour') * 3600 + g('minute') * 60 + g('second'));
  } catch (e) { return 0; }
};
CT.EPOCH = '2026-12-08';
CT.V8DAY = '2026-12-10';
// 10/12 (a petición de David): hoy se corre la pista del vídeo, que era la del 11; el 11 usa la semilla del 10 (intercambio)
CT.SWAP = { '2026-12-10': '2026-12-11', '2026-12-11': '2026-12-10' }; // desde este día: etapas largas (1:20-2:30 el más rápido), más horquillas y paso bajo puente
// ---- 13/12 (David): etapas MUY distintas cada día. Desde VARDAY cada día tiene un TIPO, sin repetir en 3 días, y sin la espiral bajo puente.
CT.VARDAY = '2026-12-14';
CT.STAGE_TYPES = {
  revueltas: { name: 'Revueltas', tag: 'CURVAS Y DESNIVELES', d: 'Horquillas y cerradas con subidas, bajadas y rasantes.', themes: ['pradera', 'otono', 'nieve'], places: ['Revueltas del', 'Serpentina del', 'Puerto del', 'Zigzag del'], len: [1150, 1450], mix: { st: 0.12, hp: 0.3, ti: 0.3, ch: 0.12, me: 0.12, fa: 0.04 }, wave: 1.9, crest: 0.6, ramp: 0.25 },
  rapida: { name: 'Rápida', tag: 'CURVAS RÁPIDAS Y CHICANES', d: 'Mucha velocidad: curvas abiertas y chicanes. Frena poco y elige bien la trazada.', themes: ['pradera', 'desierto', 'otono'], places: ['Autopista del', 'Circuito del', 'Recta del', 'Tobogán del'], len: [1500, 1850], hw: [4.4, 5], mix: { st: 0.16, hp: 0.04, ti: 0.06, ch: 0.34, me: 0.2, fa: 0.2 }, wave: 0.8, crest: 0.35, ramp: 0.15 },
  subida: { name: 'Subida', tag: 'ESPECIAL: SUBIDA', d: 'Hoy se sube. Acelera siempre que puedas: si te paras, cuesta arrancar.', themes: ['nieve', 'otono', 'pradera'], places: ['Subida al', 'Escalada al', 'Rampa del', 'Ascenso al'], len: [850, 1050], mix: { st: 0.2, hp: 0.22, ti: 0.26, ch: 0.12, me: 0.14, fa: 0.06 }, wave: 0.6, crest: 0, ramp: 0, up: true },
  inundada: { name: 'Inundada', tag: 'ZONA INUNDADA', d: 'El río se ha desbordado: si metes la caja en el agua profunda, se hunde. Esquívala.', themes: ['pradera', 'otono'], places: ['Riada del', 'Vado del', 'Ribera del', 'Pantano del'], len: [1150, 1450], mix: { st: 0.24, hp: 0.14, ti: 0.2, ch: 0.12, me: 0.2, fa: 0.1 }, wave: 1, crest: 0.3, ramp: 0, haz: 'agua' },
  volcan: { name: 'Volcán', tag: 'VOLCÁN', d: 'Lava a los lados y géiseres que escupen fuego cada pocos segundos. Si te toca, la caja arde.', themes: ['volcan'], places: ['Cráter del', 'Colada del', 'Caldera del', 'Ladera del'], len: [1150, 1450], mix: { st: 0.24, hp: 0.16, ti: 0.22, ch: 0.12, me: 0.18, fa: 0.08 }, wave: 1.2, crest: 0.35, ramp: 0.2, haz: 'lava' },
  ciudad: { name: 'Ciudad', tag: 'CIRCUITO URBANO', d: 'Por dentro de la ciudad: un túnel a oscuras con focos y un puente sobre el río.', themes: ['ciudad'], places: ['Barrio del', 'Avenida del', 'Casco viejo del', 'Puerto del'], len: [1200, 1500], mix: { st: 0.26, hp: 0.12, ti: 0.26, ch: 0.16, me: 0.14, fa: 0.06 }, wave: 0.7, crest: 0.25, ramp: 0.15, city: true }
};
CT._stc = {};
CT.stageType = function (k) {
  if (k === CT.TUTO || k < CT.VARDAY) return null;
  if (CT._stc[k]) return CT._stc[k];
  const ids = Object.keys(CT.STAGE_TYPES), last = [];
  for (let d = CT.VARDAY; d <= k; d = CT.prevDay(d, -1)) {
    let t = CT._stc[d];
    if (!t) { const c = ids.filter(x => last.indexOf(x) < 0); t = c[CT.hash('tipo:' + d) % c.length]; CT._stc[d] = t; }
    last.push(t); if (last.length > 3) last.shift();
  }
  return CT._stc[k];
};
CT.stageNo = function (k) { return Math.round((new Date(k + 'T12:00:00Z') - new Date(CT.EPOCH + 'T12:00:00Z')) / 864e5) + 1; };

// ---- Temas ----
CT.THEMES = {
  pradera: { name: 'Pradera', bg: '#7fb24a', bg2: '#74a543', verge: '#9cc463', road: '#5b5f66', road2: '#8a6a45', line: '#f4f1e6', tree: '#2f6b2f', tree2: '#3f8a3a', fence: '#8a5a32', mu: 1.2, grassMu: 0.55 },
  otono: { name: 'Otoño', bg: '#b9973f', bg2: '#ad8a36', verge: '#cdb067', road: '#585550', road2: '#8b5e3c', line: '#f6efe0', tree: '#b5471f', tree2: '#d27a26', fence: '#6e4527', mu: 1.15, grassMu: 0.5 },
  desierto: { name: 'Desierto', bg: '#e2c48a', bg2: '#d8b97c', verge: '#ecd5a3', road: '#6a6157', road2: '#b98f5e', line: '#fff8e6', tree: '#5d7d3a', tree2: '#7c9b47', fence: '#7a5536', mu: 1.15, grassMu: 0.45 },
  nieve: { name: 'Nieve', bg: '#eef3f7', bg2: '#e3ebf2', verge: '#ffffff', road: '#9fb3c4', road2: '#c2cfda', line: '#ffffff', tree: '#2c5b45', tree2: '#3d7258', fence: '#6b4a30', mu: 0.95, grassMu: 0.4 },
  volcan: { name: 'Volcán', bg: '#3a2f2c', bg2: '#2e2522', verge: '#4a3d38', road: '#3d3a3a', road2: '#5a4038', line: '#f2d27a', tree: '#2a2a2a', tree2: '#3a3a3a', fence: '#2a2420', mu: 1.15, grassMu: 0.5 },
  ciudad: { name: 'Ciudad', bg: '#7a8a6a', bg2: '#6e7d60', verge: '#b9b4a8', road: '#4a4c52', road2: '#6a6c72', line: '#ffffff', tree: '#3f7a3a', tree2: '#4f8f44', fence: '#6a6e78', mu: 1.2, grassMu: 0.55 },
  playa: { name: 'Playa', bg: '#e6cf98', bg2: '#dcc48a', verge: '#efdcaa', road: '#6a6866', road2: '#b9a27a', line: '#f6f2e6', tree: '#7d6e5c', tree2: '#958470', fence: '#cfc6b6', mu: 1.2, grassMu: 0.45, offCrr: 0.22 },
  oficina: { name: 'Oficina', bg: '#8d96a3', bg2: '#838c99', verge: '#7c8794', road: '#5d6b7c', road2: '#5d6b7c', line: '#e8c547', tree: '#5a8a4a', tree2: '#6a9a58', fence: '#b9c0c8', mu: 1.2, grassMu: 1.2, offCrr: 0.022 }
};
CT.OLDTHEMES = ['pradera', 'otono', 'desierto', 'nieve']; // las etapas de antes de VARDAY siguen saliendo igual
const BUGS = ['Escarabajo', 'Grillo', 'Saltamontes', 'Caracol', 'Ciempiés', 'Abejorro', 'Escorpión', 'Mantis', 'Ciervo Volante', 'Zapatero', 'Mosquito', 'Pulgón'];
const PLACES = ['Bajada del', 'Puerto del', 'Barranco del', 'Cuesta del', 'Revuelta del', 'Tobogán del', 'Collado del', 'Despeñadero del'];

// ---- Generador de pista (determinista por día) ----
CT.TUTO = 'tutorial';
// ===== Etapas v10 (OK de David 14/12; corte 17/12): desde HANDDAY, etapas de autor (CT.STAGES, al final de este archivo) y,
// los días sin etapa de autor, generador por ZONAS (rápida, horquillas, técnica, bajada, subida) y un 35 % más largo (ganador ~1:20-1:30).
// La física (CT.step) no cambia. Servidor y web JUNTOS antes de las 00:00 de HANDDAY.
CT.HANDDAY = '2026-12-15';
CT.STAGES = CT.STAGES || {};
CT.LENX = { subida: 1.9, rapida: 1.3, ciudad: 1.5, revueltas: 1.4, inundada: 1.2, volcan: 1.15 }; // alargue por tipo (calibrado con bots: ganador ~1:20-1:40)
// barreras de las curvas: siguen siendo obstáculos tipo 'hay' para la física (mismo choque); solo cambia el modelo 3D
CT.BARRIER_OF = { pradera: 'hay', otono: 'hay', desierto: 'neumaticos', nieve: 'nieve', volcan: 'rocas', ciudad: 'neumaticos', playa: 'boyas', oficina: 'mampara' };
CT.genTrack = function (key, tryN) {
  const TUT = key === CT.TUTO; // pista de aprendizaje: fija, corta y con una lección por tramo
  const sk = CT.SWAP[key] || key;
  const R = CT.mulberry32(CT.hash('cartonazo:' + sk + (tryN ? ':' + tryN : '')));
  const rr = (a, b) => a + (b - a) * R();
  const pick = a => a[Math.floor(R() * a.length)];
  const themeKeys = CT.OLDTHEMES;
  const Z = !TUT && key >= CT.HANDDAY, HS = Z ? CT.STAGES[key] || null : null;
  const STK = HS ? null : CT.stageType(key), ST = STK ? CT.STAGE_TYPES[STK] : null;
  const themeKey = TUT ? 'pradera' : HS ? HS.theme : ST ? ST.themes[CT.hash(sk + ':t') % ST.themes.length] : themeKeys[CT.hash(sk + ':t') % themeKeys.length];
  const T = { key, themeKey, theme: CT.THEMES[themeKey], hw: rr(3.7, 4.4), margin: rr(2.6, 3.8) };
  T.name = pick(PLACES) + ' ' + pick(BUGS);
  if (ST) { T.type = STK; T.typeName = ST.tag; T.typeD = ST.d; T.name = pick(ST.places) + ' ' + pick(BUGS); if (ST.hw) T.hw = rr(ST.hw[0], ST.hw[1]); }
  if (TUT) { T.name = 'Escuela de Cartón'; T.hw = 4.3; T.margin = 3.4; }
  if (HS) { T.type = 'autor'; T.name = HS.name; T.typeName = HS.tag; T.typeD = HS.d; T.hw = HS.hw || 4.2; T.margin = HS.margin || 3.2; T.decor = HS.decor || {}; T.wallDrag = HS.wallDrag || 0; }
  T.barrier = (HS && HS.barrier) || (Z && CT.BARRIER_OF[themeKey]) || 'hay';
  const lim = T.hw + T.margin;
  const V8 = !TUT && key >= CT.V8DAY;
  const target = Math.round((ST ? rr(ST.len[0], ST.len[1]) : V8 ? rr(1250, 1650) : rr(560, 720)) * (Z && ST ? CT.LENX[STK] || 1.35 : 1));
  const X = [], Y = [], H = [], piece = [];
  let x = 0, y = 0, h = Math.PI / 2;
  const DOWN = Math.PI / 2, MAXDEV = 1.85;
  const sep = 2 * lim + 3;
  // rejilla para comprobar que la pista no se cruza
  const cell = 30, grid = new Map();
  const gk = (gx, gy) => gx + ',' + gy;
  function okPoint(px, py, idx) {
    const gx = Math.floor(px / cell), gy = Math.floor(py / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const L = grid.get(gk(gx + i, gy + j)); if (!L) continue;
      for (const k of L) { if (idx - k < 70) continue; const dx = X[k] - px, dy = Y[k] - py; if (dx * dx + dy * dy < sep * sep) return false; }
    }
    return true;
  }
  function commit(from) { for (let k = from; k < X.length; k++) { const gx = Math.floor(X[k] / cell), gy = Math.floor(Y[k] / cell), K = gk(gx, gy); if (!grid.has(K)) grid.set(K, []); grid.get(K).push(k); } }
  function tryPiece(p) {
    // devuelve puntos sin añadirlos
    const pts = []; let cx = x, cy = y, ch = h;
    const n = Math.max(1, Math.round(p.len));
    for (let i = 0; i < n; i++) { ch += p.k; cx += Math.cos(ch); cy += Math.sin(ch); pts.push([cx, cy, ch]); }
    return pts;
  }
  const pieces = [];
  function add(p) {
    const pts = tryPiece(p); const base = X.length;
    for (let i = 0; i < pts.length; i++) { if (!okPoint(pts[i][0], pts[i][1], base + i)) return false; }
    for (const q of pts) { X.push(q[0]); Y.push(q[1]); H.push(q[2]); piece.push(pieces.length); }
    x = pts[pts.length - 1][0]; y = pts[pts.length - 1][1]; h = pts[pts.length - 1][2];
    pieces.push(Object.assign({ start: base, end: X.length }, p));
    commit(base); return true;
  }
  add({ type: 'start', len: 45, k: 0 });
  let guard = 0;
  // Tramos movidos: horquillas, cerradas, chicanes y alguna abierta. Rectas cortas.
  const curve = (radius, ang, dir, tag) => ({ type: 'curve', len: radius * ang, k: dir / radius, radius, tag });
  const fitDir = (ang, want) => { const dev = h - DOWN; let dir = want || (R() < 0.5 ? -1 : 1); if (dev + dir * ang > MAXDEV || dev + dir * ang < -MAXDEV) dir = -dir; let a = ang; if (dev + dir * a > MAXDEV) a = MAXDEV - dev; if (dev + dir * a < -MAXDEV) a = -MAXDEV - dev; return [dir, Math.abs(a)]; };
  let lastType = 'start';
  // v8: lazo en "alfa" que pasa por debajo de la recta de entrada (puente). Se busca una geometría que solo se toque en el cruce.
  function tryLoop() {
    const dev = h - DOWN, A = 3 * Math.PI / 2;
    for (let t = 0; t < 40; t++) {
      const s = Math.abs(dev) > 0.25 ? Math.sign(dev) : (R() < 0.5 ? -1 : 1);
      if (Math.abs(dev - s * Math.PI / 2) > MAXDEV) return false;
      const r1 = rr(16, 28), r2 = rr(16, 28), a1 = rr(0.5, A - 0.5), m = rr(0, 40), Lp = 70;
      const seq = [{ type: 'straight', len: Lp, k: 0, tag: 'bridge' }, { type: 'curve', len: r1 * a1, k: s / r1, radius: r1, tag: 'loop' }, { type: 'straight', len: m, k: 0, tag: 'loop' }, { type: 'curve', len: r2 * (A - a1), k: s / r2, radius: r2, tag: 'loop' }, { type: 'straight', len: 60, k: 0, tag: 'under' }];
      const P = []; let cx = x, cy = y, ch = h;
      for (let q = 0; q < seq.length; q++) { const n = Math.round(seq[q].len); for (let i = 0; i < n; i++) { ch += seq[q].k; cx += Math.cos(ch); cy += Math.sin(ch); P.push([cx, cy, ch, q]); } }
      const base = X.length; let bad = false, cross = null, mind = 1e9;
      for (let i = 0; i < P.length && !bad; i++) {
        if (!okPoint(P[i][0], P[i][1], base + i)) { bad = true; break; }
        for (let j = 0; j < i - 70; j++) {
          const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d >= sep) continue;
          if (P[i][3] === 4 && P[j][3] === 0) { if (d < mind) { mind = d; cross = [j, i]; } } else { bad = true; break; }
        }
      }
      if (bad || !cross || mind > 1.2 || cross[0] < sep + 5 || cross[0] > Lp - sep - 3) continue;
      let k0 = 0;
      for (let q = 0; q < seq.length; q++) {
        const n = Math.round(seq[q].len), st = X.length;
        for (let i = 0; i < n; i++) { const p = P[k0 + i]; X.push(p[0]); Y.push(p[1]); H.push(p[2]); piece.push(pieces.length); }
        k0 += n; pieces.push(Object.assign({ start: st, end: X.length }, seq[q]));
      }
      commit(base);
      x = X[X.length - 1]; y = Y[Y.length - 1]; h = H[H.length - 1] - s * 2 * Math.PI;
      T.bridge = { a: base + cross[0], b: base + cross[1] };
      return true;
    }
    return false;
  }
  let loopTry = 0;
  if (TUT) { // lecciones: recta (gas) · recta (freno) · curva media (girar) · cerrada (frenar antes) · horquilla (derrape) · rasante (salto) · chicane · conos y charco · curva rápida
    const L = [{ type: 'straight', len: 70, k: 0, tag: 'gas' }, curve(34, 0.85, -1, 'medium'), { type: 'straight', len: 40, k: 0, tag: 'pre' }, curve(13, 1.55, 1, 'tight'), { type: 'straight', len: 30, k: 0 },
      curve(10, 2.7, -1, 'hairpin'), { type: 'straight', len: 85, k: 0, tag: 'crest' }, curve(20, 0.7, 1, 'chicane'), { type: 'straight', len: 6, k: 0 }, curve(20, 0.7, -1, 'chicane'),
      { type: 'straight', len: 70, k: 0, tag: 'obs' }, curve(60, 0.75, 1, 'fast')];
    for (const p of L) if (!add(p)) add({ type: 'straight', len: 20, k: 0 });
    guard = 1e9;
  }
  if (HS) { // etapa de autor: tramos exactos. s = pendiente (0,1 = bajada fuerte; negativa = subida). Curva: r (m), a (grados), d (1 / -1)
    T.bad = null;
    for (let q = 0; q < HS.seq.length; q++) {
      const t = HS.seq[q], p = t.r ? curve(t.r, t.a * Math.PI / 180, t.d, t.tag || (t.r < 14 ? 'hairpin' : t.r < 30 ? 'tight' : t.r < 50 ? 'medium' : 'fast')) : { type: 'straight', len: t.l, k: 0, tag: t.tag };
      Object.assign(p, { s: t.s, crest: t.crest, ramp: t.ramp, haz: t.haz, tunnel: t.tunnel, river: t.river, zone: t.zone, puente: t.puente, w: t.w, m: t.m, door: t.door, room: t.room, b: t.b });
      if (!add(p)) { T.bad = T.bad || ('el tramo ' + q + ' se cruza con otro'); add(Object.assign({}, p, { type: 'straight', len: 10, k: 0 })); }
    }
    guard = 1e9;
  }
  // generador por zonas (desde HANDDAY): cada etapa encadena zonas distintas en vez de repartir curvas al azar
  const ZM = { rapida: { st: 0.15, fa: 0.45, me: 0.3, ch: 0.1 }, horquillas: { hp: 0.62, ti: 0.28, st: 0.1 }, tecnica: { ti: 0.4, ch: 0.35, me: 0.25 }, bajada: { fa: 0.3, me: 0.4, st: 0.2, ch: 0.1 }, subida: { me: 0.5, st: 0.3, fa: 0.2 } };
  let zone = null, zoneEnd = 0, ups = 0; const zones = [];
  while (X.length < target && guard++ < 500) {
    if (Z && ST && X.length >= zoneEnd) {
      const c = Object.keys(ZM).filter(k => k !== zone && (k !== 'subida' || (!ST.up && ups < 1 && X.length > 200 && X.length < target - 250)) && (k !== 'horquillas' || STK !== 'rapida'));
      zone = c[Math.floor(R() * c.length)]; if (zone === 'subida') ups++;
      zoneEnd = X.length + Math.round(zone === 'subida' ? rr(90, 150) : rr(170, 300)); zones.push({ k: zone, a: X.length });
    }
    if (V8 && !ST && !T.bridge && loopTry < 6 && X.length > target * (0.3 + loopTry * 0.07)) { loopTry++; if (tryLoop()) { lastType = 'straight'; continue; } }
    const dev = h - DOWN; let r = R(), seq;
    if (ST) { // reparto propio de cada tipo: st recta · hp horquilla · ti cerrada · ch chicane · me media · fa rápida
      const M = Z ? {} : ST.mix; if (Z) for (const k of ['st', 'hp', 'ti', 'ch', 'me', 'fa']) M[k] = 0.4 * (ST.mix[k] || 0) + 0.6 * (ZM[zone][k] || 0);
      let q = r, kind = 'fa'; for (const k of ['st', 'hp', 'ti', 'ch', 'me', 'fa']) { if (q < M[k]) { kind = k; break; } q -= M[k]; }
      if (kind === 'st' && lastType === 'straight') kind = 'me';
      if (kind === 'hp' && Math.abs(dev) < 0.45) kind = 'ti';
      if (kind === 'st') seq = [{ type: 'straight', len: STK === 'rapida' ? rr(35, 80) : rr(18, 55), k: 0 }];
      else if (kind === 'hp') { const dir = -Math.sign(dev), radius = rr(9, 13), ang = Math.min(Math.abs(dev) + rr(0.9, 1.35), 3.05); seq = [curve(radius, ang, dir, 'hairpin')]; }
      else if (kind === 'ti') { const [dir, a] = fitDir(rr(0.9, 1.9)); seq = [curve(rr(11, 22), a, dir, 'tight')]; }
      else if (kind === 'ch') { const radius = STK === 'rapida' ? rr(24, 40) : rr(16, 26), a = rr(0.45, 0.9), d0 = Math.abs(dev) > 1 ? -Math.sign(dev) : (R() < 0.5 ? -1 : 1); seq = [curve(radius, a, d0, 'chicane'), { type: 'straight', len: rr(3, 8), k: 0 }, curve(radius, a, -d0, 'chicane')]; }
      else if (kind === 'me') { const [dir, a] = fitDir(rr(0.6, 1.4)); seq = [curve(rr(26, 45), a, dir, 'medium')]; }
      else { const [dir, a] = fitDir(rr(0.4, 0.9)); seq = [curve(rr(55, 95), a, dir, 'fast')]; }
    }
    else if (lastType !== 'straight' && r < 0.2) seq = [{ type: 'straight', len: rr(18, 55), k: 0 }];
    else if (Math.abs(dev) > (V8 ? 0.55 : 0.7) && r < (V8 ? 0.5 : 0.42)) { // horquilla: de un lado de la ladera al otro
      const dir = -Math.sign(dev), radius = rr(9, 13), ang = Math.min(Math.abs(dev) + rr(0.9, 1.35), 3.05);
      seq = [curve(radius, ang, dir, 'hairpin')];
    } else if (r < (V8 ? 0.64 : 0.58)) { const [dir, a] = fitDir(rr(0.9, 1.9)); seq = [curve(V8 ? rr(11, 22) : rr(14, 24), a, dir, 'tight')]; }
    else if (r < 0.72) { // chicane: izquierda-derecha seguidas
      const radius = rr(16, 26), a = rr(0.55, 0.95), d0 = Math.abs(dev) > 1 ? -Math.sign(dev) : (R() < 0.5 ? -1 : 1);
      seq = [curve(radius, a, d0, 'chicane'), { type: 'straight', len: rr(4, 9), k: 0 }, curve(radius, a, -d0, 'chicane')];
    } else if (r < 0.88) { const [dir, a] = fitDir(rr(0.6, 1.4)); seq = [curve(rr(26, 45), a, dir, 'medium')]; }
    else { const [dir, a] = fitDir(rr(0.4, 0.9)); seq = [curve(rr(50, 85), a, dir, 'fast')]; }
    let ok = true; const save = X.length;
    for (const p of seq) { if (p.len < 3) continue; if (Z) p.zone = zone; if (!add(p)) { ok = false; break; } lastType = p.type; }
    if (!ok) {
      const ang = Math.min(Math.abs(h - DOWN) + 0.2, 1.4), radius = 30;
      if (!add({ type: 'curve', len: radius * ang, k: -(Math.sign(h - DOWN) || 1) / radius, radius, zone })) add({ type: 'straight', len: 20, k: 0 }) || (guard += 25);
      lastType = 'curve';
    }
    void save;
  }
  add({ type: 'finish', len: 60, k: 0 }) || add({ type: 'finish', len: 60, k: -(Math.sign(h - DOWN) || 1) / 60 });
  const n = X.length; T.n = n;
  T.x = new Float32Array(X); T.y = new Float32Array(Y);
  T.tx = new Float32Array(n); T.ty = new Float32Array(n); T.slope = new Float32Array(n); T.surf = new Uint8Array(n);
  for (let i = 0; i < n; i++) { T.tx[i] = Math.cos(H[i]); T.ty[i] = Math.sin(H[i]); }
  // perfil de altura: tramos + ondulaciones (bajadas, subidas) + rasantes que hacen saltar
  const raw = new Float32Array(n);
  for (const p of pieces) {
    const r = R(); let s = r < 0.2 ? rr(0.1, 0.16) : r < 0.7 ? rr(0.05, 0.1) : rr(0.0, 0.04);
    if (p.type === 'start') s = 0.08; if (p.type === 'finish') s = 0.04; if (p.tag === 'hairpin') s = Math.min(s, 0.05);
    let surf = (p.type === 'straight' || p.type === 'curve') && R() < 0.18 && themeKey !== 'nieve' ? 1 : 0;
    if (ST) { surf = 0; if (ST.up) s = p.type === 'start' ? -0.02 : p.type === 'finish' ? -0.01 : p.tag === 'hairpin' ? -rr(0.01, 0.03) : -rr(0.025, 0.06); else if (STK === 'revueltas') s = R() < 0.3 ? rr(0.11, 0.17) : R() < 0.5 ? rr(-0.04, 0.02) : rr(0.05, 0.11); }
    if (Z && ST && !ST.up) { const zk = p.zone; s = zk === 'bajada' ? rr(0.11, 0.16) : zk === 'subida' ? -rr(0.03, 0.05) : zk === 'rapida' ? rr(0.06, 0.1) : zk === 'tecnica' ? rr(0.05, 0.09) : rr(0.04, 0.08); if (p.tag === 'hairpin') s = Math.min(s, 0.05); if (p.type === 'start') s = 0.08; if (p.type === 'finish') s = 0.04; }
    if (HS) { surf = 0; s = p.type === 'start' ? 0.08 : p.type === 'finish' ? (HS.finS != null ? HS.finS : 0.04) : p.s != null ? p.s : 0.07; }
    if (p.tag === 'bridge' || p.tag === 'under') surf = 0;
    if (TUT) { s = p.tag === 'hairpin' || p.tag === 'tight' ? 0.045 : 0.075; surf = 0; }
    for (let i = p.start; i < p.end; i++) { raw[i] = s; T.surf[i] = surf; }
  }
  const l1 = rr(150, 230), l2 = rr(55, 90), f1 = rr(0, 6.28), f2 = rr(0, 6.28), A1 = rr(0.05, 0.09), A2 = rr(0.03, 0.05);
  const WV = HS ? (HS.wave != null ? HS.wave : 0.5) : ST ? ST.wave : 1; for (let i = 60; i < n - 60; i++) raw[i] += WV * (A1 * Math.sin(i / l1 * 6.283 + f1) + A2 * Math.sin(i / l2 * 6.283 + f2));
  for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let j = i - 12; j <= i + 12; j++) { if (j >= 0 && j < n) { a += raw[j]; c++; } } T.slope[i] = Math.max(-0.09, a / c); }
  // rasantes: pequeña subida y caída brusca (salto natural si vas rápido)
  T.crests = [];
  const cpsTmp = []; for (let i = 1; i <= 5; i++) cpsTmp.push(Math.round(n * i / 6));
  for (const p of pieces) {
    if (HS ? !p.crest : TUT ? p.tag !== 'crest' : (!((p.type === 'straight' && p.len >= 30) || (p.tag === 'fast' && p.len >= 40)) || R() > (ST ? ST.crest : 0.85))) continue;
    const c = Math.round(p.start + p.len * (TUT || HS ? 0.5 : rr(0.4, 0.65)));
    if (!TUT && (c < 90 || c > n - 90 || cpsTmp.some(q => Math.abs(q - c) < 30) || T.crests.some(q => Math.abs(q - c) < 100))) continue;
    if (T.bridge && (Math.abs(c - T.bridge.a) < 70 || Math.abs(c - T.bridge.b) < 70)) continue;
    const up = rr(0.05, 0.1), down = rr(0.24, 0.34);
    const seg = []; for (let i = c - 26; i < c + 34; i++) seg.push(i < c - 12 ? T.slope[i] : i < c ? -up : i < c + 24 ? down : T.slope[i]);
    for (let k = 0; k < seg.length; k++) { let a = 0, m = 0; for (let j = k - 2; j <= k + 2; j++) if (j >= 0 && j < seg.length) { a += seg[j]; m++; } T.slope[c - 26 + k] = a / m; }
    T.crests.push(c);
  }
  T.alt = new Float32Array(n); for (let i = 1; i < n; i++) T.alt[i] = T.alt[i - 1] - T.slope[i];
  if (T.bridge) { // gálibo: la recta de arriba pasa al menos 7,5 m por encima del tramo de abajo
    const { a, b } = T.bridge, gap = T.alt[a] - T.alt[b];
    if (gap < 7.5) { const add = (7.5 - gap) / (b - a); for (let i = a + 1; i <= b; i++) T.slope[i] += add; for (let i = 1; i < n; i++) T.alt[i] = T.alt[i - 1] - T.slope[i]; }
    T.bridge.gap = T.alt[a] - T.alt[b];
  }
  T.pieces = pieces;
  // v10: ancho variable (solo HANDDAY en adelante). T.hwA = media calzada, T.limA = hasta la valla, por índice; transiciones de ~16 m
  if (Z) {
    const hwT = new Float32Array(n).fill(T.hw), mgT = new Float32Array(n).fill(T.margin);
    const setW = (p, w, m) => { for (let i = p.start; i < p.end; i++) { hwT[i] = w; mgT[i] = m; } };
    if (HS) { for (const p of pieces) if (p.w || p.m != null || p.puente) setW(p, p.w || (p.puente ? T.hw + 1.4 : T.hw), p.m != null ? p.m : p.puente ? 0.3 : T.margin); }
    else { // generador: 1-2 cambios por etapa (una curva que se estrecha, un tramo rápido que se abre a todo lo ancho)
      const nar = pieces.filter(p => p.type === 'curve' && p.radius >= 14 && p.radius < 30 && p.start > 120 && p.end < n - 120);
      const wid = pieces.filter(p => (p.type === 'straight' || p.tag === 'fast') && p.len >= 30 && p.start > 120 && p.end < n - 120);
      if (nar.length) setW(nar[Math.floor(R() * nar.length)], Math.max(3.2, T.hw - 0.8), T.margin + 0.4);
      if (wid.length && R() < 0.7) setW(wid[Math.floor(R() * wid.length)], T.hw + 1.3, Math.max(0.8, T.margin - 1.5));
    }
    T.hwA = new Float32Array(n); T.limA = new Float32Array(n);
    for (let i = 0; i < n; i++) { let a = 0, b = 0, c = 0; for (let j = i - 8; j <= i + 8; j++) { const k = Math.max(0, Math.min(n - 1, j)); a += hwT[k]; b += mgT[k]; c++; } T.hwA[i] = a / c; T.limA[i] = (a + b) / c; }
  }
  // checkpoints
  const ncp = 5; T.cps = []; for (let i = 1; i <= ncp; i++) T.cps.push(Math.round(n * i / (ncp + 1)));
  T.finish = n - 35; T.startIdx = 8;
  // objetos
  T.obs = []; T.ramps = []; T.puddles = [];
  const nx = i => -T.ty[i], ny = i => T.tx[i];
  const near = (i, d) => T.cps.some(c => Math.abs(c - i) < d) || i < 70 || i > T.finish - 30 || (T.bridge && (Math.abs(i - T.bridge.a) < 30 || Math.abs(i - T.bridge.b) < 30));
  for (const p of pieces) {
    if (HS) { if (p.ramp) { const i = Math.round(p.start + p.len * 0.55); if (!near(i, 15)) T.ramps.push(i); } }
    if (ST || HS) { if (HS) { if (!HS.noBar && p.type === 'curve' && p.radius < 45 && !p.tunnel && !p.river && !p.puente) { const dir = Math.sign(p.k); for (let i = p.start + 4; i < p.end - 2; i += 5) { const off = -dir * (T.limA[i] - 0.7); T.obs.push({ x: T.x[i] + nx(i) * off, y: T.y[i] + ny(i) * off, r: 1.0, type: 'hay', a: Math.atan2(T.ty[i], T.tx[i]), i }); } } continue; }
      // sin piedras, conos ni charcos puestos al azar: cada tipo trae su propia dificultad
      if (p.type === 'straight' && p.len > 40 && R() < ST.ramp) { const i = Math.round(p.start + p.len * rr(0.45, 0.7)); if (!near(i, 15) && !T.crests.some(c => Math.abs(c - i) < 50)) T.ramps.push(i); }
      if (p.type === 'curve' && p.radius < 45) { const dir = Math.sign(p.k); for (let i = p.start + 4; i < p.end - 2; i += 5) { const off = -dir * ((T.limA ? T.limA[i] : T.hw + T.margin) - 0.7); T.obs.push({ x: T.x[i] + nx(i) * off, y: T.y[i] + ny(i) * off, r: 1.0, type: 'hay', a: Math.atan2(T.ty[i], T.tx[i]), i }); } }
      continue;
    }
    if (p.type === 'straight' && p.len > 40 && R() < 0.45) {
      const i = Math.round(p.start + p.len * rr(0.45, 0.7)); if (!near(i, 15) && !T.crests.some(c => Math.abs(c - i) < 50)) T.ramps.push(i);
    }
    if ((p.type === 'straight' && p.len > 28 && R() < 0.6) || (p.tag === 'medium' && R() < 0.25)) {
      const i = Math.round(p.start + p.len * rr(0.2, 0.4)); if (!near(i, 12)) {
        const k = R(); const side = R() < 0.5 ? -1 : 1;
        if (k < 0.4) { // roca a un lado de la calzada
          const off = side * rr(0.5, T.hw - 1.2);
          T.obs.push({ x: T.x[i] + nx(i) * off, y: T.y[i] + ny(i) * off, r: rr(0.9, 1.5), type: 'rock', seed: R(), i });
        } else if (k < 0.75) { // fila de conos
          const off = side * rr(0, T.hw - 1.5);
          for (let j = 0; j < 4 && i + j * 6 < n; j++) { const ii = i + j * 6; T.obs.push({ x: T.x[ii] + nx(ii) * off, y: T.y[ii] + ny(ii) * off, r: 0.35, type: 'cone', i: ii }); }
        } else { // dos rocas en zig-zag
          T.obs.push({ x: T.x[i] + nx(i) * side * 2, y: T.y[i] + ny(i) * side * 2, r: 1.1, type: 'rock', seed: R(), i });
          const j = Math.min(n - 1, i + 18); T.obs.push({ x: T.x[j] - nx(j) * side * 2, y: T.y[j] - ny(j) * side * 2, r: 1.1, type: 'rock', seed: R(), i: j });
        }
      }
    }
    if (p.type === 'curve' && p.radius < 45) { // pacas en el exterior de la curva cerrada
      const dir = Math.sign(p.k); const off = -dir * (key >= CT.FIXDAY ? T.hw + T.margin - 0.7 : T.hw + T.margin * 0.55);
      for (let i = p.start + 4; i < p.end - 2; i += 5) T.obs.push({ x: T.x[i] + nx(i) * off, y: T.y[i] + ny(i) * off, r: 1.0, type: 'hay', a: Math.atan2(T.ty[i], T.tx[i]), i });
    }
    if ((p.type === 'curve' || p.type === 'straight') && R() < 0.22) {
      const i = Math.round(p.start + p.len * rr(0.3, 0.7)); if (!near(i, 10)) {
        const off = rr(-T.hw * 0.6, T.hw * 0.6);
        T.puddles.push({ x: T.x[i] + nx(i) * off, y: T.y[i] + ny(i) * off, rx: rr(2, 3.5), ry: rr(1.2, 2.2), a: Math.atan2(T.ty[i], T.tx[i]) + rr(-0.3, 0.3), i });
      }
    }
  }
  if (TUT) { // objetos colocados a mano para cada lección
    T.obs = T.obs.filter(o => o.type === 'hay'); T.ramps = []; T.puddles = [];
    const P = tag => pieces.find(p => p.tag === tag);
    const ob = P('obs'), i0 = Math.round(ob.start + 14);
    for (let j = 0; j < 4; j++) { const ii = i0 + j * 6; T.obs.push({ x: T.x[ii] + nx(ii) * -1.6, y: T.y[ii] + ny(ii) * -1.6, r: 0.35, type: 'cone', i: ii }); }
    const ip = Math.round(ob.start + 46); T.puddles.push({ x: T.x[ip] + nx(ip) * 1.4, y: T.y[ip] + ny(ip) * 1.4, rx: 3, ry: 1.8, a: Math.atan2(T.ty[ip], T.tx[ip]), i: ip });
    T.lessons = {}; for (const p of pieces) if (p.tag) T.lessons[p.tag] = T.lessons[p.tag] || p.start; T.lessons.fin = T.finish;
  }
  // peligros del tipo de etapa: zonas de agua / lava que tapan un lado de la calzada (deja siempre un carril de 3 m) y géiseres de lava
  T.haz = [];
  if (ST && ST.haz) {
    let side = R() < 0.5 ? -1 : 1, last = -1e9;
    for (const p of pieces) {
      if (p.len < 28 || p.start < 110 || p.end > T.finish - 60 || p.start - last < 70 || R() > 0.62) continue;
      const a = Math.round(p.start + rr(2, 8)), b = Math.min(p.end - 2, a + Math.round(rr(24, 45)));
      const w = Math.min(2 * T.hw - 3.2, rr(T.hw * 0.7, T.hw * 1.25));
      T.haz.push({ k: ST.haz, a, b, side, w }); last = b; side = -side;
      if (ST.haz === 'lava' && R() < 0.55 && b + 40 < T.finish - 40) { // géiser: escupe 1,3 s de cada 3,2 s
        const gi = b + Math.round(rr(18, 30)), off = rr(-T.hw + 1.8, T.hw - 1.8);
        T.haz.push({ k: 'gey', i: gi, off, x: T.x[gi] + nx(gi) * off, y: T.y[gi] + ny(gi) * off, r: 1.5, per: 3.2, dur: 1.3, ph: Math.round(R() * 32) / 10 });
        last = gi;
      }
    }
    if (ST.haz === 'agua') for (const z of T.haz) { const i = Math.round((z.a + z.b) / 2); const off = -z.side * rr(0.5, 1.5); T.puddles.push({ x: T.x[i] + nx(i) * off, y: T.y[i] + ny(i) * off, rx: rr(2, 3), ry: rr(1.2, 1.8), a: Math.atan2(T.ty[i], T.tx[i]), i }); }
  }
  if (HS) { // peligros, túnel y río marcados a mano en los tramos
    for (const p of pieces) {
      if (p.haz) { const w = Math.min(2 * T.hw - 3.2, p.haz.w || T.hw); T.haz.push({ k: p.haz.k, a: p.start + 2, b: p.end - 2, side: p.haz.side || 1, w }); }
      if (p.tunnel && !T.tunnel) T.tunnel = { a: p.start, b: p.end };
      if (p.river && !T.river) T.river = { a: p.start + 4, b: p.end - 2 };
      if (p.zone === 'islas') { if (!T.isl) T.isl = { a: p.start, b: p.end }; else T.isl.b = p.end; }
      if (p.puente) (T.puentes || (T.puentes = [])).push({ a: p.start, b: p.end });
      if (p.door) (T.doors || (T.doors = [])).push(p.start);
    }
  }
  if (ST && ST.city) { // túnel (solo visual, a oscuras con focos) y puente sobre el río
    const ok = p => p.len >= 30 && p.start > 120 && p.end < T.finish - 80;
    const cand = pieces.filter(p => ok(p) && (p.type === 'straight' || p.tag === 'medium' || p.tag === 'fast'));
    if (cand.length) { const p = cand[Math.floor(cand.length * 0.3)]; T.tunnel = { a: p.start, b: Math.min(p.end, p.start + 110) }; T.obs = T.obs.filter(o => !(o.type === 'hay' && o.i >= T.tunnel.a - 2 && o.i <= T.tunnel.b + 2)); }
    const c2 = cand.filter(p => !T.tunnel || p.start > T.tunnel.b + 120 || p.end < T.tunnel.a - 120);
    if (c2.length) { const p = c2[Math.floor(c2.length * 0.75)]; T.river = { a: p.start + 4, b: Math.min(p.end - 2, p.start + 60) }; }
  }
  // árboles y arbustos fuera de las vallas
  T.trees = [];
  for (let i = 0; i < n; i += 4) {
    for (const sgn of [-1, 1]) {
      if (R() < 0.55) continue;
      const off = sgn * (lim + rr(3, 24));
      const tx = T.x[i] + nx(i) * off, ty = T.y[i] + ny(i) * off;
      // que no caiga sobre otra parte de la pista
      const j = CT.nearestGlobal(T, tx, ty); const dx = tx - T.x[j], dy = ty - T.y[j];
      if (dx * dx + dy * dy < (lim + 2.5) * (lim + 2.5)) continue;
      T.trees.push({ x: tx, y: ty, r: rr(1.6, 3.6), k: R() });
    }
  }
  // sectores tipo F1: 3 tramos cronometrados sin marcas en la pista (los 5 controles de antes solo sirven ya para colocar objetos igual que siempre)
  T.cps = [Math.round(n / 3), Math.round(n * 2 / 3)];
  // v8: si la pista se atasca (corta) o no consiguió el paso bajo puente, se rehace con otra semilla del mismo día
  if (Z && ST) T.zones = zones;
  if (HS && HS.decor && HS.decor.pianos) { // pianos: lado interior de curvas de radio <= 60 (no en puentes); en la física cuentan como asfalto (hasta 0,9 m fuera de la calzada)
    T.kerb = new Int8Array(n); for (const p of pieces) if (p.type === 'curve' && p.radius <= 60 && !p.puente) for (let i = p.start; i < p.end; i++) T.kerb[i] = Math.sign(p.k);
  }
  if (V8 && !HS && (n < target * 0.85 || (!ST && !T.bridge)) && (tryN || 0) < 12) return CT.genTrack(key, (tryN || 0) + 1);
  // estadísticas
  let tight = 0, hair = 0; for (const p of pieces) { if (p.type === 'curve' && p.radius < 30) tight++; if (p.tag === 'hairpin') hair++; }
  T.stats = { type: STK || null, haz: (T.haz || []).length, bridge: !!T.bridge, hairpins: hair, len: n, curves: pieces.filter(p => p.type === 'curve').length, tight, ramps: T.ramps.length, drop: Math.round(Array.from(T.slope).reduce((a, b) => a + b, 0)) };
  return T;
};
CT.nearestGlobal = function (T, x, y) {
  let best = 0, bd = 1e18; for (let i = 0; i < T.n; i += 3) { const dx = T.x[i] - x, dy = T.y[i] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
  const a = Math.max(0, best - 3), b = Math.min(T.n - 1, best + 3);
  for (let i = a; i <= b; i++) { const dx = T.x[i] - x, dy = T.y[i] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
  return best;
};
CT.altAt = function (T, x, y, i) {
  const j = Math.min(T.n - 2, Math.max(0, i)); const u = CT.clamp((x - T.x[j]) * T.tx[j] + (y - T.y[j]) * T.ty[j], -1, 1);
  return u >= 0 ? T.alt[j] + (T.alt[j + 1] - T.alt[j]) * u : T.alt[j] + (T.alt[j] - T.alt[Math.max(0, j - 1)]) * u;
};
CT.nearest = function (T, x, y, hint) {
  let best = hint, bd = 1e18; const a = Math.max(0, hint - 30), b = Math.min(T.n - 1, hint + 45);
  for (let i = a; i <= b; i++) { const dx = T.x[i] - x, dy = T.y[i] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
  return best;
};

// ---- Físicas del bichillo en su caja ----
CT.FALLT = 1.7;
CT.PH = { g: 9.81, tipLim: 8.4, tipGain: 0.75, tipRecover: 1.3, latCap: 11.5, yawMax: 2.8, drag: 0.0021, crash: 10.5, wallCrash: 11.5, boxR: 0.62, brake: 11, eng: 7.2, vmax: 25, rev: 3, revMax: 5, hbGrip: 0.42, hbYaw: 1.75 };
// desde CT.EASYDAY (10/12, David): vuelco solo con giro seco a mucha velocidad; choques y aterrizajes más permisivos
CT.EASYDAY = '2026-12-10';
// desde CT.FIXDAY (11/12 tarde): pacas pegadas a la valla (antes quedaba un hueco donde la caja se encajaba y no salía)
// y si la caja se queda parada 4 s sin avanzar, vuelve sola a la pista. Etapas anteriores, idénticas.
CT.FIXDAY = '2026-12-11';
// desde CT.HBDAY (16/12): la caja choca con su contorno real (cuadrado de 1,24 m girado con la caja) contra vallas y obstáculos; la valla se dibuja justo donde choca
CT.HBDAY = '2026-12-16'; CT.HB = 0.62;
CT.hbOn = T => T.key >= CT.HBDAY && T.key !== CT.TUTO;
CT.PH_EASY = Object.assign({}, CT.PH, { tipLim: 9.5, tipGain: 0.6, tipRecover: 2.2, tipV: 14, tipSteer: 0.7, crash: 13.5, wallCrash: 15, landV: 9, landMis: 0.75 });
CT.newPlayer = function (T) {
  const i = T.startIdx;
  return { x: T.x[i], y: T.y[i], vx: T.tx[i] * 3, vy: T.ty[i] * 3, h: Math.atan2(T.ty[i], T.tx[i]), yaw: 0, steer: 0, roll: 0, rollDir: 1, z: 0, vz: 0, air: false, idx: i, maxIdx: i, cp: 0, t: 0, splits: [], state: 'run', fallT: 0, fallMsg: '', falls: 0, aLat: 0, slide: 0, surf: 0, done: false, hits: [], ev: [] };
};
CT.surfaceAt = function (T, P, d) {
  const th = T.theme;
  if (T.kerb && T.kerb[P.idx] && d * T.kerb[P.idx] > 0 && Math.abs(d) <= T.hwA[P.idx] + 0.9) return { mu: th.mu, crr: 0.022, kind: 'road' }; // piano = asfalto
  if (Math.abs(d) > (T.hwA ? T.hwA[P.idx] : T.hw)) return { mu: th.grassMu, crr: th.offCrr || 0.10, kind: 'grass' }; // offCrr: arena de playa, más lenta (solo temas nuevos)
  for (const q of T.puddles) {
    const dx = P.x - q.x, dy = P.y - q.y; if (dx * dx + dy * dy > 16 || Math.abs(q.i - P.idx) > 60) continue;
    const c = Math.cos(-q.a), s = Math.sin(-q.a); const lx = dx * c - dy * s, ly = dx * s + dy * c;
    if ((lx * lx) / (q.rx * q.rx) + (ly * ly) / (q.ry * q.ry) < 1) return { mu: 0.28, crr: 0.03, kind: 'water' };
  }
  if (T.surf[P.idx]) return { mu: 0.72, crr: 0.045, kind: 'dirt' };
  return { mu: th.mu, crr: 0.018, kind: 'road' };
};
CT.respawn = function (T, P) {
  // vuelves a la pista unos metros antes de donde caíste (ya no hay controles), centrado y despacio
  const i = Math.max(T.startIdx, Math.min(P.maxIdx, T.finish - 2) - 6);
  let off = 0; // si cae en el agua/lava o junto a un géiser, reaparece en el carril libre
  if (T.haz) for (const z of T.haz) { if (z.k === 'gey') { if (Math.abs(z.i - i) < 8) off = z.off > 0 ? z.off - z.r - 1.2 : z.off + z.r + 1.2; } else if (i >= z.a - 15 && i <= z.b) off = -z.side * z.w / 2; }
  P.x = T.x[i] - T.ty[i] * off; P.y = T.y[i] + T.tx[i] * off; P.h = Math.atan2(T.ty[i], T.tx[i]); P.vx = T.tx[i] * 4; P.vy = T.ty[i] * 4;
  P.yaw = 0; P.steer = 0; P.roll = 0; P.z = 0; P.vz = 0; P.air = false; P.idx = i; P.state = 'run'; P.fallT = 0;
};
// inp: {steer:-1..1, brake:0/1}
CT.step = function (T, P, inp, dt) {
  const K = T.key >= CT.EASYDAY ? CT.PH_EASY : CT.PH, g = K.g;
  if (P.state === 'done') return;
  P.t += dt;
  if (P.state === 'fall') { P.fallT += dt; P.vx *= 0.94; P.vy *= 0.94; P.x += P.vx * dt; P.y += P.vy * dt; if (P.fallT > CT.FALLT) CT.respawn(T, P); return; }
  // dirección (suavizada: el bicho se inclina, no gira en seco)
  const ts = CT.clamp(inp.steer || 0, -1, 1);
  const rate = Math.abs(ts) > Math.abs(P.steer) && Math.sign(ts) === Math.sign(P.steer || ts) ? 5 : 9;
  P.steer += CT.clamp(ts - P.steer, -dt * rate, dt * rate);
  const i = P.idx = CT.nearest(T, P.x, P.y, P.idx);
  if (i > P.maxIdx && i < P.maxIdx + 40) P.maxIdx = i;
  const nxv = -T.ty[i], nyv = T.tx[i];
  const d = (P.x - T.x[i]) * nxv + (P.y - T.y[i]) * nyv;
  const S = CT.surfaceAt(T, P, d); P.surf = S.kind;
  let v = Math.hypot(P.vx, P.vy);
  // gravedad cuesta abajo
  const sl = T.slope[i];
  P.vx += T.tx[i] * g * sl * dt; P.vy += T.ty[i] * g * sl * dt;
  const hb = !!inp.hand; P.hand = hb;
  if (!P.air) {
    const wmax = Math.min(K.yawMax, K.latCap / Math.max(v, 1.5)) * (hb && v > 4 ? K.hbYaw : 1);
    const yawT = P.steer * wmax;
    P.yaw += (yawT - P.yaw) * Math.min(1, dt * (hb ? 6 : 10));
    P.h += P.yaw * dt;
  }
  const fx = Math.cos(P.h), fy = Math.sin(P.h);
  let vf = P.vx * fx + P.vy * fy, vl = -P.vx * fy + P.vy * fx;
  P.aLat = 0;
  if (!P.air) {
    const grip = S.mu * (hb ? K.hbGrip : 1);
    const maxDv = grip * g * dt;
    const want = -vl * Math.min(1, dt * (hb ? 5 : 14));
    const dv = CT.clamp(want, -maxDv, maxDv);
    vl += dv; P.aLat = Math.abs(dv) / dt;
    P.slide = hb && v > 5 ? Math.min(1, 0.4 + Math.abs(vl) / 5) : Math.abs(want) > maxDv * 0.98 ? Math.min(1, Math.abs(vl) / 6) : P.slide * 0.9;
    // motor: empuja más cuanto más lejos de la velocidad punta; marcha atrás si frenas parado
    const tr = Math.min(1, S.mu / 0.9);
    P.thr = inp.push ? 1 : 0;
    if (inp.push && vf > -1) vf += K.eng * Math.max(0, 1 - Math.max(0, vf) / K.vmax) * dt * tr * (hb ? 0.6 : 1);
    let brk = 0;
    if (inp.brake) { if (vf > 0.6) brk = K.brake * Math.min(1, S.mu / 1.1); else if (vf > -K.revMax) vf -= K.rev * dt * tr; }
    if (hb) brk = Math.max(brk, 2.2);
    const dec = S.crr * g + brk + K.drag * vf * vf;
    const dvf = Math.min(Math.abs(vf), dec * dt); vf -= Math.sign(vf) * dvf;
    // vuelco: aceleración lateral sostenida por encima del límite
    const vgate = K.tipV ? (Math.abs(P.steer) > K.tipSteer ? CT.clamp((v - K.tipV) / 5, 0, 1) : 0) : CT.clamp((v - 5) / 6, 0, 1);
    if (P.aLat > K.tipLim && vgate > 0) { P.roll += (P.aLat - K.tipLim) * dt * K.tipGain * vgate; P.rollDir = Math.sign(dv) || 1; }
    else P.roll = Math.max(0, P.roll - dt * K.tipRecover);
    if (P.roll >= 1) return CT.fall(P, '¡Volcado!');
  } else {
    vf -= Math.sign(vf) * K.drag * vf * vf * dt;
  }
  P.vx = vf * fx - vl * fy; P.vy = vf * fy + vl * fx;
  P.x += P.vx * dt; P.y += P.vy * dt;
  v = Math.hypot(P.vx, P.vy);
  // saltos
  if (P.air) {
    const ni = CT.nearest(T, P.x, P.y, P.idx); P.z += T.alt[P.idx] - T.alt[ni];
    P.z += P.vz * dt; P.vz -= g * dt;
    if (P.z <= 0) {
      P.z = 0; P.air = false; P.airT = 0; P.ev.push('land');
      const mis = Math.abs(-P.vx * Math.sin(P.h) + P.vy * Math.cos(P.h)) / Math.max(v, 1);
      if (v > (K.landV || 6) && mis > (K.landMis || 0.6)) return CT.fall(P, '¡Mal aterrizaje!');
    }
  } else {
    const ia = Math.max(0, P.idx - 1), ib = Math.min(T.n - 1, P.idx + 2);
    const kv = (T.slope[ib] - T.slope[ia]) / 3; // curvatura vertical (1/m), >0 = el suelo cae
    if (v > 7 && v * v * kv > g * 0.95 && Math.abs(d) < (T.limA ? T.limA[i] : T.hw + T.margin)) { P.air = true; P.vz = 0.3; P.z = 0.02; P.ev.push('crest'); }
    for (const ri of T.ramps) {
      if (P.idx >= ri && P.idx <= ri + 2 && P.lastRamp !== ri && Math.abs(d) < (T.hwA ? T.hwA[i] : T.hw) && v > 5) {
        P.lastRamp = ri; P.air = true; P.vz = Math.min(7, v * 0.24); P.z = 0.01; P.ev.push('jump');
      }
    }
  }
  // obstáculos
  if (!P.air || P.z < 0.4) for (let k = 0; k < T.obs.length; k++) {
    const o = T.obs[k]; if (P.hits[k] || Math.abs(o.i - i) > 60) continue;
    let dx = P.x - o.x, dy = P.y - o.y, rr = o.r + K.boxR, nx, ny, hbP = null; const dd = dx * dx + dy * dy;
    if (CT.hbOn(T)) { // caja (cuadrado girado) contra obstáculo redondo: punto de la caja más cercano al centro del obstáculo
      if (dd > (o.r + CT.HB * 1.42) ** 2) continue;
      const c = Math.cos(P.h), s = Math.sin(P.h), lx = -dx * c - dy * s, ly = dx * s - dy * c, qx = CT.clamp(lx, -CT.HB, CT.HB), qy = CT.clamp(ly, -CT.HB, CT.HB), ex = lx - qx, ey = ly - qy, de = Math.hypot(ex, ey);
      if (de >= o.r) continue;
      const wx = qx * c - qy * s + P.x, wy = qx * s + qy * c + P.y; let gx = o.x - wx, gy = o.y - wy, gl = Math.hypot(gx, gy); if (gl < 1e-4) { gx = -dx; gy = -dy; gl = Math.hypot(gx, gy) || 1; }
      nx = -gx / gl; ny = -gy / gl; hbP = o.r - de;
    } else { if (dd > rr * rr) continue; const dist = Math.sqrt(dd) || 0.01; nx = dx / dist; ny = dy / dist; }
    const vn = -(P.vx * nx + P.vy * ny);
    if (o.type === 'cone') { P.hits[k] = { t: P.t, vx: P.vx * 0.8 + nx * -2, vy: P.vy * 0.8 + ny * -2 }; P.vx *= 0.9; P.vy *= 0.9; P.ev.push('cone'); continue; }
    if (vn > K.crash * (o.type === 'hay' ? 1.25 : 1)) return CT.fall(P, o.type === 'hay' ? '¡Contra las pacas!' : '¡Castañazo!');
    if (vn > 0) {
      const e = o.type === 'hay' ? 0.15 : 0.4;
      P.vx += nx * vn * (1 + e); P.vy += ny * vn * (1 + e);
      P.yaw += ((P.vx * ny - P.vy * nx) > 0 ? 1 : -1) * vn * 0.25;
      P.ev.push(vn > 4 ? 'hit' : 'bump'); P.lastHit = vn;
    }
    if (hbP != null) { P.x += nx * hbP; P.y += ny * hbP; } else { P.x = o.x + nx * rr; P.y = o.y + ny * rr; }
  }
  // peligros: agua profunda / lava / géiser (volando alto se pasan por encima)
  if (T.haz && T.haz.length && (!P.air || P.z < 0.5)) for (const z of T.haz) {
    if (z.k === 'gey') { if (Math.abs(z.i - i) > 6 || (P.t + z.ph) % z.per >= z.dur) continue; const dx = P.x - z.x, dy = P.y - z.y; if (dx * dx + dy * dy < (z.r + 0.45) * (z.r + 0.45)) return CT.fall(P, '¡Caja quemada!'); continue; }
    if (i >= z.a && i <= z.b && d * z.side > (T.hwA ? T.hwA[i] : T.hw) - z.w) return CT.fall(P, z.k === 'lava' ? '¡Caja quemada!' : '¡Al agua!');
  }
  // vallas
  let lim = T.limA ? T.limA[i] : T.hw + T.margin;
  if (CT.hbOn(T)) { const a = P.h - Math.atan2(T.ty[i], T.tx[i]); lim += CT.HB - CT.HB * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))); } // la valla está en lim + HB: choca la esquina de la caja, no el centro
  const d2 = (P.x - T.x[i]) * nxv + (P.y - T.y[i]) * nyv;
  if (Math.abs(d2) > lim) {
    const sg = Math.sign(d2), wx = nxv * sg, wy = nyv * sg;
    const vn = P.vx * wx + P.vy * wy;
    if (vn > K.wallCrash) return CT.fall(P, T.wallDrag ? '¡Contra la pared!' : '¡Contra la valla!');
    if (vn > 0) { P.vx -= wx * vn * 1.3; P.vy -= wy * vn * 1.3; P.vx *= 0.985; P.vy *= 0.985; if (vn > 3) { P.ev.push('hit'); P.lastHit = vn; } else P.ev.push('scrape'); }
    P.x -= wx * (Math.abs(d2) - lim); P.y -= wy * (Math.abs(d2) - lim);
  }
  if (T.wallDrag && Math.abs(d2) > lim - 0.15) { // etapas de interior: ir pegado a la pared frena (sin wall-riding). Solo etapas con wallDrag
    const f = Math.max(0, 1 - T.wallDrag * dt); P.vx *= f; P.vy *= f;
  }
  // atasco: parada sin avanzar 4 s → de vuelta a la pista (solo desde FIXDAY)
  if (T.key >= CT.FIXDAY && T.key !== CT.TUTO) {
    if (P.maxIdx !== P.mxI) { P.mxI = P.maxIdx; P.mxT = P.t; } // última vez que avanzó
    if (v < 1.2 && P.t > 3) P.stk = (P.stk || 0) + dt; else P.stk = 0;
    if (P.stk > 4 || P.t - (P.mxT || 0) > 8) { P.stk = 0; P.mxT = P.t; return CT.fall(P, '¡Atascado!'); }
  }
  // checkpoints y meta
  if (P.cp < T.cps.length && P.maxIdx >= T.cps[P.cp]) { P.splits.push(P.t); P.cp++; P.ev.push('cp'); }
  if (P.cp >= T.cps.length && P.maxIdx >= T.finish) { P.state = 'done'; P.done = true; P.ev.push('finish'); }
};
CT.fall = function (P, msg) { P.state = 'fall'; P.fallT = 0; P.fallMsg = msg; P.falls++; P.ev.push('crash'); P.air = false; P.z = 0; };

// ---- Fantasmas: 10 muestras/s, Int16 -> base64 ----
CT.GHZ = 10;
CT.encodeGhost = function (frames) { // frames: [x,y,h,flag]
  const a = new Int16Array(frames.length * 4);
  frames.forEach((f, k) => { a[k * 4] = Math.round(f[0] * 5); a[k * 4 + 1] = Math.round(f[1] * 5); a[k * 4 + 2] = Math.round(Math.atan2(Math.sin(f[2]), Math.cos(f[2])) * 1000); a[k * 4 + 3] = f[3]; });
  const b = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'));
};
CT.decodeGhost = function (str) {
  const s = typeof atob === 'function' ? atob(str) : Buffer.from(str, 'base64').toString('binary');
  const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const a = new Int16Array(b.buffer); const out = [];
  for (let k = 0; k + 3 < a.length; k += 4) out.push([a[k] / 5, a[k + 1] / 5, a[k + 2] / 1000, a[k + 3]]);
  return out;
};
CT.ghostAt = function (G, t) {
  const f = t * CT.GHZ, i = Math.floor(f); if (!G || !G.length) return null;
  if (i >= G.length - 1) { const l = G[G.length - 1]; return { x: l[0], y: l[1], h: l[2], flag: l[3], end: true }; }
  const a = G[i], b = G[i + 1], u = f - i; let dh = b[2] - a[2]; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
  return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, h: a[2] + dh * u, flag: a[3] };
};


// ---- Firma de la pista (15/12): el cliente la manda en /run y el servidor la compara con la suya; si no coincide, el cliente tiene código viejo y debe recargar
CT.trackSig = function (T) {
  if (T._sig) return T._sig; let x = 2166136261 >>> 0; const mix = v => { const s = String(Math.round(v * 100)); for (let k = 0; k < s.length; k++) { x ^= s.charCodeAt(k); x = Math.imul(x, 16777619); } x ^= 59; x = Math.imul(x, 16777619); };
  mix(T.n); for (let i = 0; i < T.n; i += 3) { mix(T.x[i]); mix(T.y[i]); mix(T.alt[i]); if (T.limA) mix(T.limA[i]); } for (const o of T.obs) { mix(o.x); mix(o.y); mix(o.r); } for (const r of T.ramps) mix(r); for (const c of T.crests) mix(c); mix(T.wallDrag || 0); mix(T.finish);
  return (T._sig = (x >>> 0).toString(36));
};
// ---- Entradas grabadas (para que el servidor repita la bajada y verifique el tiempo) ----
CT.DT = 1 / 120;
CT.qInp = function (inp) { const s = Math.round(CT.clamp(inp.steer || 0, -1, 1) * 100); return { steer: s / 100, brake: inp.brake ? 1 : 0, push: inp.push ? 1 : 0, hand: inp.hand ? 1 : 0, code: (s + 100) | (inp.brake ? 256 : 0) | (inp.push ? 512 : 0) | (inp.hand ? 1024 : 0) }; };
CT.decInp = function (c) { return { steer: ((c & 255) - 100) / 100, brake: (c >> 8) & 1, push: (c >> 9) & 1, hand: (c >> 10) & 1 }; };
CT.encodeInputs = function (codes) { // RLE: [código, repeticiones] en Uint16
  const o = []; for (let i = 0; i < codes.length;) { let j = i; while (j < codes.length && codes[j] === codes[i] && j - i < 65535) j++; o.push(codes[i], j - i); i = j; }
  const b = new Uint8Array(new Uint16Array(o).buffer); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64');
};
CT.decodeInputs = function (str, max) {
  const s = typeof atob === 'function' ? atob(str) : Buffer.from(str, 'base64').toString('binary');
  if (s.length % 4) throw new Error('inputs');
  const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const a = new Uint16Array(b.buffer), out = [];
  for (let k = 0; k + 1 < a.length; k += 2) { if ((a[k] & 255) > 200 || a[k] > 2047) throw new Error('inputs'); for (let r = 0; r < a[k + 1]; r++) { out.push(a[k]); if (out.length > max) throw new Error('inputs'); } }
  return out;
};
// repite una bajada a partir de sus entradas: devuelve tiempo real y fantasma
CT.replay = function (T, codes) {
  const P = CT.newPlayer(T), fr = [];
  // estadísticas de la bajada (misiones, logros y antitrampas)
  const S = { vmax: 0, wallN: 0, cones: 0, air: 0, airMax: 0, hand: 0, toggles: 0, odd: 0, crashes: [] };
  let wallOff = 99, airT = 0, prev = -1;
  for (let s = 0; s < codes.length && P.state !== 'done'; s++) {
    const c = codes[s]; if (c !== prev) { S.toggles++; prev = c; }
    const st = (c & 255) - 100; if (st !== 0 && st !== 100 && st !== -100) S.odd++;
    const inp = CT.decInp(c);
    CT.step(T, P, inp, CT.DT);
    while (P.t >= fr.length / CT.GHZ) fr.push([P.x, P.y, P.h, P.state === 'fall' ? 1 : P.air ? 2 : 0]);
    const v = Math.hypot(P.vx, P.vy); if (P.state === 'run' && v > S.vmax) S.vmax = v;
    if (P.air) { airT += CT.DT; S.air += CT.DT; if (airT > S.airMax) S.airMax = airT; } else airT = 0;
    if (inp.hand && v > 5 && P.state === 'run') S.hand += CT.DT;
    let w = false;
    for (const e of P.ev) { if (e === 'scrape' || e === 'hit') w = true; if (e === 'cone') S.cones++; if (e === 'crash') S.crashes.push(P.cp); }
    if (w) { if (wallOff > 0.3) S.wallN++; wallOff = 0; } else wallOff += CT.DT;
    P.ev.length = 0;
  }
  S.vmax = Math.round(S.vmax * 3.6 * 10) / 10; S.air = Math.round(S.air * 100) / 100; S.airMax = Math.round(S.airMax * 100) / 100; S.hand = Math.round(S.hand * 100) / 100;
  S.rate = P.t > 0 ? Math.round(S.toggles / P.t * 10) / 10 : 0;
  return { done: P.state === 'done', t: P.t, falls: P.falls, frames: fr, steps: codes.length, splits: P.splits.slice(), stats: S };
};

// ---- Puntos del día ----
CT.POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
CT.pointsFor = pos => pos < CT.POINTS.length ? CT.POINTS[pos] : 1;

// ---- Garaje: TODAS las piezas son estéticas (decidido con David): nadie corre más por pagar o por jugar más ----
// rareza: c común · r rara · e épica · l legendaria
CT.RAR = { c: { name: 'común', col: '#7d8b6a', price: 150, dup: 30, p: 0.62 }, r: { name: 'rara', col: '#2f6fd6', price: 400, dup: 80, p: 0.27 }, e: { name: 'épica', col: '#8e3fd0', price: 900, dup: 200, p: 0.09 }, l: { name: 'legendaria', col: '#d4a017', price: 2000, dup: 500, p: 0.02 } };
CT.SLOTS = [['skin', 'Corredor'], ['box', 'Caja'], ['wheel', 'Ruedas'], ['engine', 'Motor'], ['helmet', 'Casco'], ['sticker', 'Pegatina'], ['trail', 'Estela'], ['flag', 'Banderín']];
CT.PARTS = {
  skin: {
    clasico: { name: 'Bigotes', rar: 'c', base: true, skin: '#f2b48a', shirt: '#2f6fd6', pants: '#33415c', hair: '#3b2414', stache: '#3b2414' },
    abuelo: { name: 'El Abuelo', rar: 'c', skin: '#f0c3a0', shirt: '#7b8f6a', pants: '#6b5d4f', hair: '#e8e8e8', stache: '#f4f4f4' },
    chef: { name: 'Chef', rar: 'c', skin: '#f2b48a', shirt: '#f7f7f2', pants: '#2b2b2b', hair: '#3b2414', stache: '#3b2414', hat: { col: '#ffffff', kind: 'chef' } },
    ciclista: { name: 'Ciclista', rar: 'r', skin: '#e9a77f', shirt: '#f2c200', pants: '#1f1f1f', hair: '#5a3a1a', stache: '#5a3a1a', hat: { col: '#d2321f', kind: 'cap' } },
    salchicha: { name: 'Salchicha', rar: 'r', skin: '#d9735a', shirt: '#d9735a', pants: '#c45f48', hair: null, stache: '#5a2a1a' },
    punk: { name: 'Punki', rar: 'r', skin: '#f2c4a0', shirt: '#1d1d1d', pants: '#3a3a8a', hair: '#ff3fa4', hairKind: 'cresta', stache: '#ff3fa4' },
    bombero: { name: 'Bombero', rar: 'e', skin: '#e9a77f', shirt: '#d62f2f', pants: '#2b2b2b', hair: '#222', stache: '#222', hat: { col: '#f2c200', kind: 'cyl' } },
    pirata: { name: 'Pirata', rar: 'e', skin: '#e0a27a', shirt: '#b3261e', pants: '#2b2b2b', hair: '#1a1a1a', stache: '#1a1a1a', hat: { col: '#1a1a1a', kind: 'tri' } },
    luchador: { name: 'Enmascarado', rar: 'e', skin: '#d6324a', shirt: '#2f6fd6', pants: '#d6324a', hair: null, stache: '#f2c200', mask: '#f2c200' },
    oro: { name: 'Dorado', rar: 'l', skin: '#e8c15a', shirt: '#d4a017', pants: '#8a6a10', hair: '#fff0a8', stache: '#fff0a8' },
    robot: { name: 'Robot de lata', rar: 'l', skin: '#b8c0c8', shirt: '#8a949e', pants: '#5b636b', hair: null, stache: '#3a3f45', hat: { col: '#d2321f', kind: 'antena' } },
    // tanda 2 (v2: solo cuando el servidor también las conoce)
    granjero: { v2: 1, name: 'Granjero', rar: 'c', skin: '#e9a77f', shirt: '#4f7fbf', pants: '#5a4a32', hair: '#5a3a1a', stache: '#5a3a1a', hat: { col: '#e6c46a', kind: 'sombrero' } },
    surfista: { v2: 1, name: 'Surfista', rar: 'c', skin: '#d99a6c', shirt: '#2fb3c8', pants: '#f2a03a', hair: '#f2d27a', stache: '#f2d27a' },
    abuela: { v2: 1, name: 'La Abuela', rar: 'c', skin: '#f0c3a0', shirt: '#b04a7a', pants: '#4a3a5a', hair: '#dcdcdc', stache: '#e8e8e8', hat: { col: '#dcdcdc', kind: 'mono' } },
    policia: { v2: 1, name: 'Agente', rar: 'r', skin: '#e9a77f', shirt: '#2a3f7a', pants: '#1d2440', hair: '#222', stache: '#222', hat: { col: '#1d2440', kind: 'cap' } },
    esquiador: { v2: 1, name: 'Esquiador', rar: 'r', skin: '#f2b48a', shirt: '#e8402b', pants: '#1d1d1d', hair: '#3b2414', stache: '#3b2414', hat: { col: '#2f6fd6', kind: 'gorro' } },
    zombi: { v2: 1, name: 'Zombi', rar: 'r', skin: '#8fb07a', shirt: '#6a5a4a', pants: '#3a4a5a', hair: '#2a2a1a', stache: '#2a2a1a' },
    payaso: { v2: 1, name: 'Payaso', rar: 'e', skin: '#fbe3d0', shirt: '#f2c200', pants: '#2f6fd6', hair: '#e8402b', hairKind: 'cresta', stache: '#e8402b' },
    ninja: { v2: 1, name: 'Ninja', rar: 'e', skin: '#1d1d1d', shirt: '#1d1d1d', pants: '#1d1d1d', hair: null, stache: '#1d1d1d', mask: '#d2321f' },
    mariachi: { v2: 1, name: 'Mariachi', rar: 'e', skin: '#d99a6c', shirt: '#1d1d1d', pants: '#1d1d1d', hair: '#1a1a1a', stache: '#1a1a1a', hat: { col: '#d4a017', kind: 'sombrero' } },
    astronauta: { v2: 1, name: 'Astronauta', rar: 'l', skin: '#f2b48a', shirt: '#f2f2f2', pants: '#d8dde3', hair: '#3b2414', stache: '#3b2414', hat: { col: '#f2f2f2', kind: 'escafandra' } },
    diamante: { v2: 1, name: 'De diamante', rar: 'l', skin: '#a8e6f8', shirt: '#6cc8ec', pants: '#3a8fb8', hair: '#e8fbff', stache: '#e8fbff' }
  },
  box: {
    kraft: { name: 'Cartón de siempre', rar: 'c', base: true, box: '#c99a5b', box2: '#a87a41', tape: '#d9c08a' },
    blanca: { name: 'Caja blanca', rar: 'c', box: '#ece7dc', box2: '#cfc8b8', tape: '#c9b48a' },
    mudanza: { name: 'De mudanza', rar: 'c', box: '#b5834a', box2: '#8f6334', tape: '#3a3a3a' },
    pizza: { name: 'Caja de pizza', rar: 'r', box: '#efe0c0', box2: '#d9c79f', tape: '#d2321f' },
    negra: { name: 'Caja negra', rar: 'r', box: '#2d2d2d', box2: '#1a1a1a', tape: '#f2c200' },
    roja: { name: 'Roja de carreras', rar: 'e', box: '#c8322a', box2: '#8e1f19', tape: '#f2f2f2' },
    camuflaje: { name: 'Camuflaje', rar: 'e', box: '#5d6b3a', box2: '#3e4a25', tape: '#a39a6a' },
    oro: { name: 'Caja de oro', rar: 'l', box: '#e2b53a', box2: '#a8801c', tape: '#fff3b0' },
    leche: { v2: 1, name: 'Brik de leche', rar: 'c', box: '#f4f6f8', box2: '#2f6fd6', tape: '#2f6fd6' },
    cereales: { v2: 1, name: 'De cereales', rar: 'c', box: '#f2c200', box2: '#d2321f', tape: '#ffffff' },
    madera: { v2: 1, name: 'Cajón de fruta', rar: 'c', box: '#b98a52', box2: '#7a5a30', tape: '#5d7d3a' },
    regalo: { v2: 1, name: 'Regalo', rar: 'r', box: '#d2321f', box2: '#9e1f17', tape: '#f2c200' },
    menta: { v2: 1, name: 'Menta', rar: 'r', box: '#9fe0c8', box2: '#5fb79a', tape: '#ffffff' },
    hielo: { v2: 1, name: 'Bloque de hielo', rar: 'e', box: '#c8ecff', box2: '#8ccbe8', tape: '#ffffff' },
    neon: { v2: 1, name: 'Neón rosa', rar: 'e', box: '#ff3fa4', box2: '#b0207a', tape: '#3ff2ff' },
    galaxia: { v2: 1, name: 'Galaxia', rar: 'l', box: '#3a2a7a', box2: '#1a1240', tape: '#f2e6ff' }
  },
  wheel: {
    estandar: { name: 'Ruedas de serie', rar: 'c', base: true, r: 0.18, w: 0.12, tire: '#1d1d1d', hub: '#c9c9c9' },
    botones: { name: 'Botones gordos', rar: 'c', r: 0.17, w: 0.1, tire: '#c33b2f', hub: '#f2f2f2' },
    tapon: { name: 'Tapones de garrafa', rar: 'c', r: 0.18, w: 0.12, tire: '#2a6fd6', hub: '#f2f2f2' },
    carrete: { name: 'Carretes de hilo', rar: 'r', r: 0.19, w: 0.16, tire: '#b5471f', hub: '#e8c15a' },
    cd: { name: 'CDs viejos', rar: 'r', r: 0.21, w: 0.04, tire: '#d8dde3', hub: '#9fb4c8' },
    donut: { name: 'Donuts', rar: 'e', r: 0.2, w: 0.15, tire: '#f19ac0', hub: '#7a4a2a' },
    oro: { name: 'Llantas de oro', rar: 'l', r: 0.19, w: 0.13, tire: '#2a2a2a', hub: '#e2b53a' },
    galletas: { v2: 1, name: 'Galletas', rar: 'c', r: 0.19, w: 0.08, tire: '#b5793a', hub: '#e9c48a' },
    naranjas: { v2: 1, name: 'Rodajas de naranja', rar: 'c', r: 0.19, w: 0.07, tire: '#ff8a00', hub: '#ffd07a' },
    monedas: { v2: 1, name: 'Monedas', rar: 'r', r: 0.18, w: 0.04, tire: '#c9a227', hub: '#f2d36a' },
    pizza2: { v2: 1, name: 'Pizzas', rar: 'e', r: 0.21, w: 0.05, tire: '#e8b04a', hub: '#d2321f' },
    neon: { v2: 1, name: 'Neón azul', rar: 'l', r: 0.19, w: 0.12, tire: '#101828', hub: '#3ff2ff' }
  },
  engine: {
    estandar: { name: 'Motor de serie', rar: 'c', base: true, col: '#3a3d44', col2: '#d2321f' },
    batidora: { name: 'Motor de batidora', rar: 'c', col: '#e9e4d8', col2: '#2f6fd6' },
    tostadora: { name: 'Tostadora', rar: 'r', col: '#c0c4c8', col2: '#1d1d1d' },
    v8: { name: 'V8 de juguete', rar: 'e', col: '#d2321f', col2: '#c0c4c8', big: true },
    cohete: { name: 'Cohete', rar: 'e', col: '#f2f2f2', col2: '#d2321f', rocket: true },
    dorado: { name: 'Motor dorado', rar: 'l', col: '#d4a017', col2: '#7a5a10', big: true },
    secador: { v2: 1, name: 'Secador de pelo', rar: 'c', col: '#f19ac0', col2: '#ffffff' },
    lavadora: { v2: 1, name: 'Lavadora', rar: 'r', col: '#f4f6f8', col2: '#2f6fd6' },
    turbo: { v2: 1, name: 'Turbo de cartón', rar: 'e', col: '#1d1d1d', col2: '#ff8a00', big: true },
    nave: { v2: 1, name: 'Propulsor espacial', rar: 'l', col: '#3a2a7a', col2: '#3ff2ff', rocket: true }
  },
  helmet: {
    ninguno: { name: 'Sin casco', rar: 'c', base: true },
    cubo: { name: 'Cubo de playa', rar: 'c', col: '#2f8fe0' },
    olla: { name: 'Olla de la abuela', rar: 'c', col: '#aeb4ba' },
    cono: { name: 'Cono de obra', rar: 'r', col: '#ff6a1a' },
    moto: { name: 'Casco de moto', rar: 'r', col: '#d2321f' },
    vikingo: { name: 'Vikingo', rar: 'e', col: '#8a8f96' },
    corona: { name: 'Corona', rar: 'l', col: '#e2b53a' },
    sarten: { v2: 1, name: 'Sartén', rar: 'c', kind: 'olla', col: '#3a3d44' },
    cuborojo: { v2: 1, name: 'Cubo rojo', rar: 'c', kind: 'cubo', col: '#d2321f' },
    vaquero: { v2: 1, name: 'Sombrero vaquero', rar: 'r', kind: 'sombrero', col: '#8a5a32' },
    lana: { v2: 1, name: 'Gorro de lana', rar: 'r', kind: 'gorro', col: '#3fae5a' },
    carreras: { v2: 1, name: 'Casco de carreras', rar: 'e', kind: 'moto', col: '#f2f2f2' },
    escafandra: { v2: 1, name: 'Escafandra', rar: 'e', kind: 'escafandra', col: '#d8dde3' },
    oromoto: { v2: 1, name: 'Casco de oro', rar: 'l', kind: 'moto', col: '#e2b53a' }
  },
  sticker: {
    ninguna: { name: 'Sin pegatina', rar: 'c', base: true },
    fragil: { name: 'FRÁGIL', rar: 'c' },
    numero: { name: 'Dorsal 07', rar: 'c' },
    rayo: { name: 'Rayo', rar: 'r' },
    llamas: { name: 'Llamas', rar: 'r' },
    calavera: { name: 'Calavera', rar: 'e' },
    estrella: { name: 'Estrella', rar: 'l' },
    corazon: { v2: 1, name: 'Corazón', rar: 'c' },
    sonrisa: { v2: 1, name: 'Sonrisa', rar: 'c' },
    cuadros: { v2: 1, name: 'Bandera a cuadros', rar: 'r' },
    diana: { v2: 1, name: 'Diana', rar: 'r' },
    ojo: { v2: 1, name: 'Ojo que todo lo ve', rar: 'e' },
    corona2: { v2: 1, name: 'Corona dorada', rar: 'l' }
  },
  trail: {
    polvo: { name: 'Humo normal', rar: 'c', base: true, cols: ['#7a7a7a'] },
    humo: { name: 'Humo negro', rar: 'c', cols: ['#2a2a2a'] },
    burbujas: { name: 'Burbujas', rar: 'c', cols: ['#9fd8ff', '#e8f7ff'] },
    chispas: { name: 'Chispas', rar: 'r', cols: ['#ffd54a', '#ff8a00'] },
    fuego: { name: 'Fuego', rar: 'e', cols: ['#ff5a1f', '#ffd54a', '#d2321f'] },
    confeti: { name: 'Confeti', rar: 'e', cols: ['#e8402b', '#ffd54a', '#2f6fd6', '#3fae5a', '#ffffff'] },
    arcoiris: { name: 'Arcoíris', rar: 'l', cols: ['#e8402b', '#ff8a00', '#ffd54a', '#3fae5a', '#2f6fd6', '#8e3fd0'] },
    nieve: { v2: 1, name: 'Copos de nieve', rar: 'c', cols: ['#ffffff', '#e3f2ff'] },
    hojas: { v2: 1, name: 'Hojas secas', rar: 'c', cols: ['#c2481f', '#dd7a22', '#e3a32b'] },
    menta: { v2: 1, name: 'Menta', rar: 'r', cols: ['#9fe0c8', '#ffffff'] },
    corazones: { v2: 1, name: 'Corazones', rar: 'e', cols: ['#ff3fa4', '#e8402b', '#ffd0e6'] },
    oro: { v2: 1, name: 'Polvo de oro', rar: 'l', cols: ['#e2b53a', '#fff3b0', '#d4a017'] },
    galaxia: { v2: 1, name: 'Galaxia', rar: 'l', cols: ['#3a2a7a', '#8e3fd0', '#3ff2ff', '#ffffff'] }
  }
};
// ---- Tags: solo para cosas especiales (no todo el mundo tiene). man = los pone David desde el panel ----
CT.TAGS = {
  dev: { t: 'DEV', bg: '#111317', fg: '#3ff2ff', d: 'Desarrollador de Cartonazo', man: 1 },
  mod: { t: 'MOD', bg: '#2f6fd6', fg: '#ffffff', d: 'Moderador', man: 1 },
  og: { t: 'OG', bg: '#d4a017', fg: '#1d1d1d', d: 'Ticket OG: uno de los 500 primeros pilotos con cuenta' },
  leyenda: { t: 'LEYENDA', bg: '#8e3fd0', fg: '#ffffff', d: 'Ha ganado 10 etapas diarias' },
  campeon: { t: 'CAMPEÓN', bg: '#d2321f', fg: '#ffffff', d: 'Ha ganado al menos una etapa diaria' },
  creador: { t: 'CREADOR', bg: '#ff3fa4', fg: '#ffffff', d: 'Creador de contenido de Cartonazo', man: 1 },
  vip: { t: 'VIP', bg: '#1d1d1d', fg: '#e2b53a', d: 'Invitado especial', man: 1 },
  racha30: { t: '🔥30', bg: '#ff8a00', fg: '#1d1d1d', d: 'Racha de 30 días seguidos' },
  coleccion: { t: 'COLECCIONISTA', bg: '#3fae5a', fg: '#ffffff', d: 'Tiene todas las piezas del garaje' }
};
// VICTORIA ×N: clave 'vicN' (N = etapas ganadas). De 10 en adelante, morado (sustituye a LEYENDA). 'campeon'/'leyenda' quedan solo por compatibilidad.
CT.TAGS.vic = { t: 'VICTORIA', bg: '#d2321f', fg: '#ffffff', d: 'Ha ganado una etapa diaria' };
CT.TAG_ORDER = ['dev', 'mod', 'vic', 'leyenda', 'campeon', 'og', 'creador', 'vip', 'racha30', 'coleccion'];
CT.tagKey = k => /^vic\d+$/.test(k) ? 'vic' : k;
CT.tagInfo = k => {
  const m = /^vic(\d+)$/.exec(k);
  if (!m) return CT.TAGS[k] || null;
  const n = +m[1];
  return { t: n > 1 ? 'VICTORIA ×' + n : 'VICTORIA', bg: n >= 10 ? '#8e3fd0' : '#d2321f', fg: '#ffffff', d: n > 1 ? 'Ha ganado ' + n + ' etapas diarias' : 'Ha ganado una etapa diaria' };
};
CT.tagSort = tg => (Array.isArray(tg) ? tg : []).filter(k => CT.tagInfo(k)).sort((a, b) => CT.TAG_ORDER.indexOf(CT.tagKey(a)) - CT.TAG_ORDER.indexOf(CT.tagKey(b)));

// ---- tanda 3 (muestra): solo cuando el servidor también las conozca (CT.ITEMS3) ----
CT.PARTS.flag = { ninguno: { name: 'Sin banderín', rar: 'c', base: true } };
Object.assign(CT.PARTS.flag, {
  chile: { v3: 1, name: 'Chile', rar: 'r', fl: 'chile' }, argentina: { v3: 1, name: 'Argentina', rar: 'r', fl: 'argentina' }, mexico: { v3: 1, name: 'México', rar: 'r', fl: 'mexico' }, cuadros: { v3: 1, name: 'Bandera de meta', rar: 'e', fl: 'cuadros' }
});
Object.assign(CT.PARTS.skin, {
  noel: { v3: 1, name: 'Papá Noel', rar: 'l', skin: '#f2c4a0', shirt: '#c8202a', pants: '#c8202a', hair: '#f4f4f4', stache: '#ffffff', beard: '#ffffff', belt: '#1d1d1d', hat: { col: '#c8202a', kind: 'noel' } },
  elfo: { v3: 1, name: 'Elfo', rar: 'e', skin: '#f2c4a0', shirt: '#2f8f3a', pants: '#d2321f', hair: '#d98a2b', stache: '#d98a2b', hat: { col: '#2f8f3a', kind: 'elfo' } },
  rana: { v3: 1, name: 'Disfraz de rana', rar: 'r', skin: '#f2b48a', shirt: '#5aa832', pants: '#4a8f2a', hair: null, stache: '#3b2414', hat: { col: '#6cbf3a', kind: 'rana' } },
  rockero: { v3: 1, name: 'Rockero', rar: 'r', skin: '#d99a6c', shirt: '#1d1d1d', pants: '#2a3a6a', hair: '#2a1a10', hairKind: 'afro', stache: '#2a1a10', glasses: '#111111' }
});
Object.assign(CT.PARTS.box, {
  regalonav: { v3: 1, name: 'Regalo de Navidad', rar: 'e', box: '#c8202a', box2: '#a01820', tape: '#f2f2f2', print: 'rayas', pc: '#f4efe2', bow: '#f2c200' },
  lunares: { v3: 1, name: 'Lunares', rar: 'c', box: '#2f6fd6', box2: '#1f4fa6', tape: '#ffffff', print: 'lunares', pc: '#ffffff' },
  zapatos: { v3: 1, name: 'Caja de zapatillas', rar: 'r', box: '#e8e2d6', box2: '#c94a2a', tape: '#c94a2a', print: 'zapatos', pc: '#c94a2a' }
});
CT.PARTS.helmet.patito = { v3: 1, name: 'Flotador con patito', rar: 'e', kind: 'patito', col: '#ffd54a' };
CT.PARTS.helmet.gorronoel = { v3: 1, name: 'Gorro de Papá Noel', rar: 'r', kind: 'noel', col: '#c8202a' };
CT.PARTS.sticker.atope = { v3: 1, name: '¡A tope!', rar: 'c' };
CT.PARTS.sticker.copo = { v3: 1, name: 'Copo de nieve', rar: 'c' };
CT.PARTS.wheel.radios = { v3: 1, name: 'Llantas de radios', rar: 'r', r: 0.2, w: 0.07, tire: '#1d1d1d', hub: '#d8dde3', spokes: true };
// ---- tanda 3 completa (v3): ~120 piezas más. Mismo cupo de rarezas: c ~40 %, r ~30 %, e ~20 %, l ~10 % ----
(function () {
  const A = (slot, o) => { for (const k in o) CT.PARTS[slot][k] = Object.assign({ v3: 1 }, o[k]); };
  // banderines: países (franjas) y especiales. fl = clave propia o especificación {h|v: colores, ...}
  A('flag', {
    espana: { name: 'España', rar: 'r', fl: { h: ['#c60b1e', '#ffc400', '#ffc400', '#c60b1e'] } },
    colombia: { name: 'Colombia', rar: 'r', fl: { h: ['#fcd116', '#fcd116', '#003893', '#ce1126'] } },
    peru: { name: 'Perú', rar: 'r', fl: { v: ['#d91023', '#ffffff', '#d91023'] } },
    uruguay: { name: 'Uruguay', rar: 'r', fl: { h: ['#ffffff', '#0038a8', '#ffffff', '#0038a8', '#ffffff', '#0038a8', '#ffffff', '#0038a8', '#ffffff'], box: '#ffffff', sun: 1 } },
    venezuela: { name: 'Venezuela', rar: 'r', fl: { h: ['#ffcc00', '#00247d', '#cf142b'], arc: '#ffffff' } },
    ecuador: { name: 'Ecuador', rar: 'r', fl: { h: ['#ffdd00', '#ffdd00', '#034ea2', '#ed1c24'], dot: '#8a6a2a' } },
    bolivia: { name: 'Bolivia', rar: 'r', fl: { h: ['#d52b1e', '#f9e300', '#007934'] } },
    paraguay: { name: 'Paraguay', rar: 'r', fl: { h: ['#d52b1e', '#ffffff', '#0038a8'], dot: '#ffffff', ring: '#2e8b3a' } },
    brasil: { name: 'Brasil', rar: 'r', fl: { h: ['#009c3b'], rhomb: '#ffdf00', dot: '#002776' } },
    eeuu: { name: 'Estados Unidos', rar: 'r', fl: { h: ['#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234'], canton: '#3c3b6e' } },
    francia: { name: 'Francia', rar: 'c', fl: { v: ['#002395', '#ffffff', '#ed2939'] } },
    italia: { name: 'Italia', rar: 'c', fl: { v: ['#009246', '#ffffff', '#ce2b37'] } },
    portugal: { name: 'Portugal', rar: 'c', fl: { v: ['#006600', '#ff0000', '#ff0000'], dot: '#ffcc00' } },
    alemania: { name: 'Alemania', rar: 'c', fl: { h: ['#000000', '#dd0000', '#ffce00'] } },
    pirata: { name: 'Bandera pirata', rar: 'e', fl: 'pirata' },
    arcoiris: { name: 'Arcoíris', rar: 'e', fl: { h: ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'] } },
    cartonazo: { name: 'Banderín Cartonazo', rar: 'l', fl: 'cartonazo' },
    dorado: { name: 'Banderín dorado', rar: 'l', fl: 'dorado' }
  });
  // corredores
  A('skin', {
    futbolista: { name: 'Futbolista', rar: 'c', skin: '#e0a27a', shirt: '#2f8f3a', pants: '#f4f4f4', hair: '#2a1a10', stache: '#2a1a10', belt: '#2f8f3a' },
    arbitro: { name: 'Árbitro', rar: 'c', skin: '#f2b48a', shirt: '#1d1d1d', pants: '#1d1d1d', hair: '#3b2414', stache: '#3b2414', belt: '#1d1d1d' },
    cartero: { name: 'Cartero', rar: 'c', skin: '#e9a77f', shirt: '#f2c200', pants: '#2a3f7a', hair: '#5a3a1a', stache: '#5a3a1a', hat: { col: '#2a3f7a', kind: 'cap' } },
    obrero: { name: 'Obrero', rar: 'c', skin: '#d99a6c', shirt: '#ff7a1a', pants: '#3a4a6a', hair: '#2a1a10', stache: '#2a1a10', hat: { col: '#f2c200', kind: 'obra' } },
    tenista: { name: 'Tenista', rar: 'c', skin: '#f2c4a0', shirt: '#ffffff', pants: '#ffffff', hair: '#d9a54a', stache: '#d9a54a', hat: { col: '#3fae5a', kind: 'cinta' } },
    pescador: { name: 'Pescador', rar: 'c', skin: '#e0a27a', shirt: '#f2c200', pants: '#2f5a3a', hair: '#8a8a8a', stache: '#bdbdbd', beard: '#bdbdbd', hat: { col: '#f2c200', kind: 'pesca' } },
    hippie: { name: 'Hippie', rar: 'c', skin: '#f2c4a0', shirt: '#ff8ac0', pants: '#4f7fbf', hair: '#8a5a2a', hairKind: 'coleta', stache: '#8a5a2a', glasses: '#ff8a00', hat: { col: '#ff3fa4', kind: 'cinta' } },
    cientifico: { name: 'Científico loco', rar: 'r', skin: '#f2c4a0', shirt: '#f4f4f4', pants: '#3a3a3a', hair: '#f4f4f4', hairKind: 'afro', stache: '#f4f4f4', glasses: '#2a2a2a' },
    detective: { name: 'Detective', rar: 'r', skin: '#f0c3a0', shirt: '#b8915a', pants: '#5a4a3a', hair: '#3b2414', stache: '#3b2414', belt: '#7a5a32', hat: { col: '#5a4a3a', kind: 'bombin' } },
    boxeador: { name: 'Boxeador', rar: 'r', skin: '#c98a62', shirt: '#c98a62', pants: '#d2321f', hair: '#1a1a1a', stache: '#1a1a1a', belt: '#f2f2f2', gloves: '#d2321f' },
    buzo: { name: 'Buzo', rar: 'r', skin: '#f2b48a', shirt: '#1d1d1d', pants: '#1d1d1d', hair: null, stache: '#3b2414', glasses: '#3ab0e0', belt: '#f2c200' },
    aviador: { name: 'Aviador', rar: 'r', skin: '#f2b48a', shirt: '#7a5232', pants: '#4a3a2a', hair: null, stache: '#5a3a1a', hat: { col: '#7a5232', kind: 'aviador' } },
    dj: { name: 'DJ', rar: 'r', skin: '#c98a62', shirt: '#8e3fd0', pants: '#1d1d1d', hair: '#1a1a1a', stache: '#1a1a1a', glasses: '#1d1d1d', hat: { col: '#3ff2ff', kind: 'cascos' } },
    gnomo: { name: 'Gnomo de jardín', rar: 'r', skin: '#f2c4a0', shirt: '#2f6fd6', pants: '#5a3a1a', hair: null, stache: '#ffffff', beard: '#ffffff', hat: { col: '#d2321f', kind: 'gnomo' } },
    vampiro: { name: 'Vampiro', rar: 'e', skin: '#e8e4ec', shirt: '#1d1d1d', pants: '#1d1d1d', hair: '#111111', stache: '#111111', cape: '#b3101e' },
    mago: { name: 'Mago', rar: 'e', skin: '#f2c4a0', shirt: '#4a2a8a', pants: '#3a1f6a', hair: '#dcdcdc', stache: '#f4f4f4', beard: '#f4f4f4', cape: '#4a2a8a', hat: { col: '#4a2a8a', kind: 'mago' } },
    momia: { name: 'Momia', rar: 'e', skin: '#e8dcc0', shirt: '#e8dcc0', pants: '#d8ccb0', hair: null, stache: '#c8bca0', wrap: '#bfae8a' },
    caballero: { name: 'Caballero', rar: 'e', skin: '#f2b48a', shirt: '#9aa3ad', pants: '#7a838d', hair: null, stache: '#3b2414', cape: '#2f6fd6', hat: { col: '#9aa3ad', kind: 'yelmo' } },
    oso: { name: 'Disfraz de oso', rar: 'e', skin: '#f2b48a', shirt: '#7a5232', pants: '#6a4528', hair: null, stache: '#3b2414', hat: { col: '#7a5232', kind: 'oso' } },
    tiburon: { name: 'Disfraz de tiburón', rar: 'e', skin: '#f2b48a', shirt: '#7a8fa8', pants: '#5a6f88', hair: null, stache: '#3b2414', hat: { col: '#7a8fa8', kind: 'tiburon' } },
    rey: { name: 'El Rey', rar: 'l', skin: '#f0c3a0', shirt: '#b3101e', pants: '#f4f4f4', hair: '#f4f4f4', stache: '#ffffff', beard: '#ffffff', cape: '#7a0a14', hat: { col: '#e2b53a', kind: 'coronarey' } },
    dinosaurio: { name: 'Disfraz de dinosaurio', rar: 'l', skin: '#f2b48a', shirt: '#3fae5a', pants: '#2f8f3a', hair: null, stache: '#3b2414', hat: { col: '#3fae5a', kind: 'dino' } },
    lava: { name: 'Hombre de lava', rar: 'l', skin: '#2a1a14', shirt: '#3a2018', pants: '#2a1a14', hair: '#ff5a1f', hairKind: 'cresta', stache: '#ff8a00', glow: '#ff5a1f' }
  });
  // cajas: colores y estampados
  A('box', {
    rayasaz: { name: 'Marinera', rar: 'c', box: '#f4f6f8', box2: '#1f4fa6', tape: '#d2321f', print: 'franjas', pc: '#1f4fa6' },
    verde: { name: 'Verde bosque', rar: 'c', box: '#4f7a3a', box2: '#35552a', tape: '#e6c46a' },
    lila: { name: 'Lila', rar: 'c', box: '#b79ad8', box2: '#8e6fb8', tape: '#ffffff' },
    naranja: { name: 'Naranja', rar: 'c', box: '#ff8a2a', box2: '#d0661a', tape: '#1d1d1d' },
    reciclada: { name: 'Reciclada', rar: 'c', box: '#9b8a6a', box2: '#7a6a4a', tape: '#3fae5a', print: 'reciclar', pc: '#3a6a2a' },
    periodico: { name: 'Papel de periódico', rar: 'c', box: '#e8e4da', box2: '#bdb8aa', tape: '#1d1d1d', print: 'periodico', pc: '#2a2a2a' },
    cuadros: { name: 'A cuadros', rar: 'r', box: '#f4f4f4', box2: '#1d1d1d', tape: '#d2321f', print: 'cuadros', pc: '#1d1d1d' },
    tartan: { name: 'Escocesa', rar: 'r', box: '#b3261e', box2: '#7a1a14', tape: '#f2c200', print: 'tartan', pc: '#1f3a6a' },
    sandia: { name: 'Sandía', rar: 'r', box: '#e8405a', box2: '#3fae5a', tape: '#1d1d1d', print: 'sandia', pc: '#1d1d1d' },
    estrellas: { name: 'Noche estrellada', rar: 'r', box: '#1f2a5a', box2: '#121a3a', tape: '#f2c200', print: 'estrellas', pc: '#ffe27a' },
    corazones: { name: 'San Valentín', rar: 'r', box: '#ffc0d8', box2: '#e88ab0', tape: '#e8405a', print: 'corazones', pc: '#e8405a' },
    camion: { name: 'Caja de reparto', rar: 'r', box: '#c99a5b', box2: '#a87a41', tape: '#2f6fd6', print: 'flechas', pc: '#2a2a2a' },
    llamas: { name: 'Con llamas', rar: 'e', box: '#1d1d1d', box2: '#111111', tape: '#ff8a00', print: 'llamas', pc: '#ff5a1f' },
    tigre: { name: 'Tigre', rar: 'e', box: '#ff9a2a', box2: '#c8701a', tape: '#1d1d1d', print: 'tigre', pc: '#1d1d1d' },
    graffiti: { name: 'Grafiti', rar: 'e', box: '#d8d8d8', box2: '#9a9a9a', tape: '#ff3fa4', print: 'graffiti', pc: '#ff3fa4' },
    vaca: { name: 'Vaca', rar: 'e', box: '#f4f4f4', box2: '#bdbdbd', tape: '#ff9ac0', print: 'vaca', pc: '#1d1d1d' },
    cromo: { name: 'Cromada', rar: 'l', box: '#c8d0d8', box2: '#8a949e', tape: '#3a3d44', print: 'cromo', pc: '#ffffff' },
    lava: { name: 'Caja de lava', rar: 'l', box: '#2a1a14', box2: '#1a100c', tape: '#ff8a00', print: 'lava', pc: '#ff5a1f' }
  });
  // ruedas
  A('wheel', {
    blancas: { name: 'Banda blanca', rar: 'c', r: 0.18, w: 0.12, tire: '#1d1d1d', hub: '#d2321f', wall: '#f4f4f4' },
    skate: { name: 'Ruedas de patinete', rar: 'c', r: 0.14, w: 0.1, tire: '#3ff2c0', hub: '#f4f4f4', flat: true },
    limon: { name: 'Rodajas de limón', rar: 'c', r: 0.19, w: 0.07, tire: '#f2e030', hub: '#fff6a8' },
    botones2: { name: 'Botones de abrigo', rar: 'c', r: 0.17, w: 0.06, tire: '#7a5232', hub: '#3a2414', holes: 1 },
    tractor: { name: 'De tractor', rar: 'r', r: 0.23, w: 0.16, tire: '#1d1d1d', hub: '#f2c200', tread: '#0e0e0e' },
    bici: { name: 'Ruedas de bici', rar: 'r', r: 0.22, w: 0.05, tire: '#1d1d1d', hub: '#c0c4c8', spokes: true },
    sandia2: { name: 'Sandías', rar: 'r', r: 0.2, w: 0.08, tire: '#2f8f3a', hub: '#e8405a', seeds: 1 },
    vinilo: { name: 'Discos de vinilo', rar: 'e', r: 0.21, w: 0.035, tire: '#141414', hub: '#d2321f', flat: true },
    rosquilla: { name: 'Rosquillas de chocolate', rar: 'e', r: 0.2, w: 0.15, tire: '#5a3220', hub: '#e9c48a', sprink: 1 },
    gominola: { name: 'Gominolas', rar: 'e', r: 0.19, w: 0.13, tire: '#ff4a6a', hub: '#ffd0da', flat: true, glass: 1 },
    platino: { name: 'Radios de platino', rar: 'l', r: 0.21, w: 0.07, tire: '#1d1d1d', hub: '#eef3f8', spokes: true, glow: '#bfe6ff' },
    lava: { name: 'Ruedas de lava', rar: 'l', r: 0.19, w: 0.12, tire: '#2a1a14', hub: '#ff5a1f', glow: '#ff5a1f' }
  });
  // motores
  A('engine', {
    ventilador: { name: 'Ventilador de mesa', rar: 'c', col: '#e8e4da', col2: '#3ab0e0', fanBig: 1 },
    microondas: { name: 'Microondas', rar: 'c', col: '#f4f4f4', col2: '#2a2a2a', door: 1 },
    bateria: { name: 'Pila gigante', rar: 'c', col: '#1d1d1d', col2: '#f2c200', battery: 1 },
    cafetera: { name: 'Cafetera', rar: 'r', col: '#b8c0c8', col2: '#1d1d1d', moka: 1 },
    vapor: { name: 'Máquina de vapor', rar: 'r', col: '#2a2a2a', col2: '#b8860b', chimney: 1 },
    hamster: { name: 'Rueda de hámster', rar: 'e', col: '#f4f4f4', col2: '#ff8a00', hamster: 1 },
    jet: { name: 'Reactor de avión', rar: 'e', col: '#c0c4c8', col2: '#3a3d44', rocket: true },
    bombillas: { name: 'Motor de feria', rar: 'e', col: '#d2321f', col2: '#f2c200', big: true, bulbs: 1 },
    reactor: { name: 'Reactor nuclear', rar: 'l', col: '#2a3a2a', col2: '#7aff4a', big: true, glow: '#7aff4a' },
    dragon: { name: 'Corazón de dragón', rar: 'l', col: '#5a1010', col2: '#ff5a1f', rocket: true, glow: '#ff8a00' }
  });
  // cascos y gorros
  A('helmet', {
    chistera: { name: 'Chistera', rar: 'c', kind: 'chistera', col: '#1d1d1d' },
    gorrofiesta: { name: 'Gorro de fiesta', rar: 'c', kind: 'fiesta', col: '#ff3fa4' },
    obra: { name: 'Casco de obra', rar: 'c', kind: 'obra', col: '#f2c200' },
    boina: { name: 'Boina', rar: 'c', kind: 'boina', col: '#1d1d1d' },
    gorra: { name: 'Gorra al revés', rar: 'c', kind: 'gorra', col: '#2f6fd6' },
    bombin: { name: 'Bombín', rar: 'r', kind: 'bombin', col: '#2a2a2a' },
    gato: { name: 'Orejas de gato', rar: 'r', kind: 'gato', col: '#1d1d1d' },
    cascos: { name: 'Cascos de música', rar: 'r', kind: 'cascos', col: '#d2321f' },
    calabaza: { name: 'Calabaza', rar: 'r', kind: 'calabaza', col: '#ff8a1a' },
    romano: { name: 'Casco romano', rar: 'e', kind: 'romano', col: '#d4a017' },
    cuernos: { name: 'Cuernos de diablo', rar: 'e', kind: 'cuernos', col: '#d2321f' },
    mago: { name: 'Sombrero de mago', rar: 'e', kind: 'mago', col: '#2a3f9a' },
    aureola: { name: 'Aureola', rar: 'l', kind: 'aureola', col: '#ffe27a' },
    dino: { name: 'Capucha de dinosaurio', rar: 'l', kind: 'dino', col: '#3fae5a' }
  });
  // pegatinas
  A('sticker', {
    pulgar: { name: 'Pulgar arriba', rar: 'c' }, luna: { name: 'Luna', rar: 'c' }, sol: { name: 'Sol', rar: 'c' }, nota: { name: 'Nota musical', rar: 'c' }, flecha: { name: 'Flecha', rar: 'c' }, gota: { name: 'Gota', rar: 'c' },
    fantasma: { name: 'Fantasma', rar: 'r' }, seta: { name: 'Seta', rar: 'r' }, dado: { name: 'Dado', rar: 'r' }, bomba: { name: 'Bomba', rar: 'r' },
    cohete: { name: 'Cohete', rar: 'e' }, alien: { name: 'Marciano', rar: 'e' }, trofeo: { name: 'Trofeo', rar: 'l' }, logo: { name: 'Logo Cartonazo', rar: 'l' }
  });
  // estelas
  A('trail', {
    tierra: { name: 'Tierra', rar: 'c', cols: ['#7a5232', '#9a7048'] }, chicle: { name: 'Chicle', rar: 'c', cols: ['#ff9ac0', '#ffd0e0'] }, ceniza: { name: 'Ceniza', rar: 'c', cols: ['#bdbdbd', '#8a8a8a', '#e8e8e8'] },
    cafe: { name: 'Café', rar: 'c', cols: ['#5a3220', '#c8a07a'] }, cesped: { name: 'Césped', rar: 'c', cols: ['#3fae5a', '#7ad04a'] },
    oceano: { name: 'Océano', rar: 'r', cols: ['#1f6fd6', '#3ab0e0', '#e8f7ff'] }, sakura: { name: 'Flor de cerezo', rar: 'r', cols: ['#ffc0d8', '#ffe8f0', '#ff9ac0'] }, toxico: { name: 'Tóxico', rar: 'r', cols: ['#7aff4a', '#3a8f1a', '#d8ff7a'] },
    rayos: { name: 'Electricidad', rar: 'e', cols: ['#3ff2ff', '#ffffff', '#2f6fd6'] }, purpurina: { name: 'Purpurina', rar: 'e', cols: ['#ff3fa4', '#ffd54a', '#3ff2ff', '#ffffff', '#8e3fd0'] },
    lava: { name: 'Lava', rar: 'l', cols: ['#ff5a1f', '#ff8a00', '#2a1a14', '#ffd54a'] }, aurora: { name: 'Aurora boreal', rar: 'l', cols: ['#3fffb0', '#3ff2ff', '#8e3fd0', '#2f6fd6'] }
  });
})();
// ===== tanda 4 (13/12): hueco Derrape, rareza MÍTICA (animadas) y ~130 piezas más. Solo con CT.ITEMS4 (servidor nuevo) =====
CT.RAR.m = { name: 'mítica', col: '#ff2e88', price: 4000, dup: 1000, p: 0.001 };
// David 13/12: legendarias muy difíciles, míticas casi imposibles (1 de cada 1.000 cajas)
CT.RAR.c.p = 0.65; CT.RAR.r.p = 0.265; CT.RAR.e.p = 0.076; CT.RAR.l.p = 0.008;
CT.SLOTS.push(['drift', 'Derrape']);
CT.PARTS.drift = { normal: { name: 'Humo normal', rar: 'c', base: true, smoke: ['#9a9a9a'], mark: '#000000' } };
(function () {
  const A = (slot, o) => { for (const k in o) CT.PARTS[slot][k] = Object.assign({ v4: 1 }, o[k]); };
  // derrape: color del humo y de las marcas en el asfalto; fx = efecto especial (las míticas van animadas)
  A('drift', {
    blanco: { name: 'Humo blanco', rar: 'c', smoke: ['#f4f4f4'], mark: '#1d1d1d' }, rojo: { name: 'Humo rojo', rar: 'c', smoke: ['#e8402b'], mark: '#7a1a10' },
    azul: { name: 'Humo azul', rar: 'c', smoke: ['#2f8fe0'], mark: '#103a6a' }, verde: { name: 'Humo verde', rar: 'c', smoke: ['#3fc85a'], mark: '#1a5a2a' },
    amarillo: { name: 'Humo amarillo', rar: 'c', smoke: ['#ffd54a'], mark: '#6a5a10' }, rosa: { name: 'Humo rosa', rar: 'r', smoke: ['#ff7ac0'], mark: '#7a2a5a' },
    morado: { name: 'Humo morado', rar: 'r', smoke: ['#9a5ae0'], mark: '#3a1a6a' }, negro: { name: 'Humo negro', rar: 'r', smoke: ['#2a2a2a', '#4a4a4a'], mark: '#000000' },
    hielo: { name: 'Escarcha', rar: 'r', smoke: ['#dff8ff', '#9fe0ff'], mark: '#7fd8f2', glowMark: true, fx: 'hielo' },
    arcoiris: { name: 'Arcoíris', rar: 'e', smoke: ['#e8402b', '#ff8a00', '#ffd54a', '#3fae5a', '#2f8fe0', '#8e3fd0'], mark: 'rainbow', glowMark: true },
    fuego: { name: 'Fuego', rar: 'e', smoke: ['#ff5a1f', '#ffb03a', '#3a2a2a'], mark: '#ff5a1f', glowMark: true, fx: 'fuego' },
    neon: { name: 'Neón', rar: 'e', smoke: ['#ff3fa4', '#3ff2ff'], mark: '#3ff2ff', glowMark: true },
    toxico: { name: 'Tóxico', rar: 'e', smoke: ['#7ed957', '#c8ff3a'], mark: '#7ed957', glowMark: true, fx: 'burbujas' },
    lava: { name: 'Lava', rar: 'l', smoke: ['#3a2a2a', '#5a3a2a', '#ff5a1f'], mark: '#ff4a10', glowMark: true, fx: 'lava' },
    rayos: { name: 'Rayos', rar: 'l', smoke: ['#bfe8ff', '#ffffff'], mark: '#7fd0ff', glowMark: true, fx: 'rayos' },
    oro: { name: 'Polvo de oro', rar: 'l', smoke: ['#ffe27a', '#e2b53a'], mark: '#e2b53a', glowMark: true, fx: 'chispas' },
    galaxia: { name: 'Agujero negro', rar: 'm', smoke: ['#2a1a6a', '#8e3fd0', '#3ff2ff', '#ff2e88'], mark: 'galaxy', glowMark: true, fx: 'galaxia', anim: true }
  });
  A('skin', {
    camarero: { name: 'Camarero', rar: 'c', skin: '#f2c4a0', shirt: '#ffffff', pants: '#1d1d1d', hair: '#1d1d1d', stache: '#1d1d1d', belt: '#1d1d1d', hat: { col: '#1d1d1d', kind: 'bombin' } },
    jardinero: { name: 'Jardinero', rar: 'c', skin: '#e0a27a', shirt: '#6a9a3a', pants: '#5a4a2a', hair: '#8a5a2a', stache: '#8a5a2a', hat: { col: '#d9b46a', kind: 'sombrero' } },
    medico: { name: 'Médica', rar: 'c', skin: '#f2c4a0', shirt: '#e8f2f6', pants: '#7fb3c9', hair: '#3b2414', hairKind: 'coleta', stache: '#3b2414', glasses: '#2a2a2a' },
    panadero: { name: 'Panadero', rar: 'c', skin: '#f2b48a', shirt: '#f4efe2', pants: '#8a6a4a', hair: '#d9d9d9', stache: '#d9d9d9', hat: { col: '#ffffff', kind: 'chef' } },
    pijama: { name: 'En pijama', rar: 'c', skin: '#f2c4a0', shirt: '#7fa8e0', pants: '#7fa8e0', hair: '#5a3a1a', stache: '#5a3a1a', shoe: '#e86a8a', hat: { col: '#7fa8e0', kind: 'gorro' } },
    turista: { name: 'Turista', rar: 'c', skin: '#ffb08a', shirt: '#ff7a3a', pants: '#e8dcc0', hair: '#d9a54a', stache: '#d9a54a', glasses: '#1d1d1d', hat: { col: '#f4efe2', kind: 'pesca' } },
    karateca: { name: 'Karateca', rar: 'r', skin: '#e9a77f', shirt: '#ffffff', pants: '#ffffff', hair: '#1d1d1d', stache: '#1d1d1d', belt: '#1d1d1d', hat: { col: '#d2321f', kind: 'cinta' } },
    piloto: { name: 'Piloto de carreras', rar: 'r', skin: '#f2c4a0', shirt: '#d2321f', pants: '#d2321f', hair: '#3b2414', stache: '#3b2414', gloves: '#1d1d1d', belt: '#f2f2f2', hat: { col: '#d2321f', kind: 'f1' } },
    bailarina: { name: 'Bailaora', rar: 'r', skin: '#e0a27a', shirt: '#c8202a', pants: '#1d1d1d', hair: '#1d1d1d', hairKind: 'coleta', stache: '#1d1d1d' },
    estudiante: { name: 'Recién graduado', rar: 'r', skin: '#d99a6c', shirt: '#1d1d1d', pants: '#1d1d1d', hair: '#2a1a10', stache: '#2a1a10', hat: { col: '#1d1d1d', kind: 'birrete' } },
    gamer: { name: 'Gamer', rar: 'r', skin: '#f2c4a0', shirt: '#2a2a3a', pants: '#3a3a5a', hair: '#8e3fd0', stache: '#5a2a7a', hat: { col: '#2a2a2a', kind: 'auriculares' } },
    princesa: { name: 'Princesa', rar: 'r', skin: '#f2c4a0', shirt: '#ff9ec8', pants: '#ff9ec8', hair: '#f2d27a', hairKind: 'coleta', stache: '#d9a54a', hat: { col: '#f2c200', kind: 'tiara' } },
    hippie2: { name: 'Niño de la hélice', rar: 'r', skin: '#ffc9a3', shirt: '#3fae5a', pants: '#2f6fd6', hair: '#d98a2b', stache: '#d98a2b', hat: { col: '#d2321f', kind: 'helice' } },
    pulpo: { name: 'Capitán Pulpo', rar: 'e', skin: '#f2b48a', shirt: '#1f3a6a', pants: '#1f3a6a', hair: null, stache: '#3b2414', beard: '#3b2414', hat: { col: '#e8586a', kind: 'pulpo' } },
    alien2: { name: 'Marciano', rar: 'e', skin: '#7ed957', shirt: '#c0c4c8', pants: '#8a8f96', hair: null, stache: '#3a7a2a', hat: { col: '#c0c4c8', kind: 'antena' } },
    cactus2: { name: 'Señor Cactus', rar: 'e', skin: '#5f8a3a', shirt: '#6f9b44', pants: '#c4874a', hair: null, stache: '#2f4a1a', hat: { col: '#ff6aa0', kind: 'cactus' } },
    pollito: { name: 'Pollito', rar: 'e', skin: '#ffd54a', shirt: '#ffd54a', pants: '#ff9a1a', hair: null, stache: '#ff9a1a', shoe: '#ff9a1a', hat: { col: '#f4efe2', kind: 'huevo' } },
    samurai: { name: 'Samurái', rar: 'l', skin: '#e9a77f', shirt: '#7a1a1a', pants: '#1d1d1d', hair: '#1d1d1d', hairKind: 'coleta', stache: '#1d1d1d', beard: '#1d1d1d', belt: '#e2b53a' },
    faraon: { name: 'Faraón', rar: 'l', skin: '#c9874f', shirt: '#f4efe2', pants: '#f4efe2', hair: null, stache: '#1d1d1d', belt: '#e2b53a', glasses: '#1f5fa8', hat: { col: '#e2b53a', kind: 'coronarey' } },
    holograma: { name: 'Holograma', rar: 'm', anim: true, skin: '#7ff6ff', shirt: '#3fd8ff', pants: '#2fa8ff', hair: '#bff8ff', stache: '#bff8ff', shoe: '#2fa8ff', glow: '#3ff2ff' }
  });
  A('box', {
    cebra: { name: 'Cebra', rar: 'c', box: '#f4f4f4', box2: '#1d1d1d', tape: '#1d1d1d', print: 'cebra', pc: '#1d1d1d' },
    camuflaje: { name: 'Camuflaje', rar: 'c', box: '#5a6a3a', box2: '#3a4a2a', tape: '#2a3a1a', print: 'camuflaje', pc: '#3a4a2a' },
    pixel: { name: 'Píxeles', rar: 'c', box: '#2f6fd6', box2: '#1f4fa6', tape: '#ffd54a', print: 'pixel', pc: '#ffd54a' },
    rosa: { name: 'Rayas rosas', rar: 'c', box: '#ffb3d1', box2: '#e86a9a', tape: '#ffffff', print: 'rayas', pc: '#ffffff' },
    menta: { name: 'Menta con chocolate', rar: 'c', box: '#9fe0c8', box2: '#5a3a1a', tape: '#5a3a1a', print: 'lunares', pc: '#5a3a1a' },
    circuito: { name: 'Placa base', rar: 'r', box: '#1f6a3a', box2: '#0f4a2a', tape: '#e2b53a', print: 'circuito', pc: '#e2b53a' },
    tartan2: { name: 'Escocés azul', rar: 'r', box: '#1f3a6a', box2: '#0f2a4a', tape: '#d2321f', print: 'tartan', pc: '#d2321f' },
    noche: { name: 'Noche estrellada', rar: 'r', box: '#1a1f4a', box2: '#0f1230', tape: '#ffd54a', print: 'estrellas', pc: '#ffd54a' },
    sandia2: { name: 'Melón', rar: 'r', box: '#c8e07a', box2: '#8ab04a', tape: '#f2a65a', print: 'sandia', pc: '#f2a65a' },
    graffiti2: { name: 'Grafiti neón', rar: 'e', box: '#1d1d1d', box2: '#0f0f0f', tape: '#3ff2ff', print: 'graffiti', pc: '#ff3fa4' },
    llamas2: { name: 'Llamas azules', rar: 'e', box: '#1a2a5a', box2: '#0f1a3a', tape: '#3ff2ff', print: 'llamas', pc: '#3ff2ff' },
    oro2: { name: 'Lingote', rar: 'l', box: '#e2b53a', box2: '#b8860b', tape: '#fff3b0', print: 'oro', pc: '#fff3b0' },
    diamante: { name: 'Caja de diamante', rar: 'm', anim: true, box: '#bff3ff', box2: '#7fd8f2', tape: '#ffffff', print: 'diamante', pc: '#ffffff', bow: '#ff2e88' }
  });
  A('wheel', {
    blancas: { name: 'Banda blanca', rar: 'c', r: 0.2, w: 0.08, tire: '#1d1d1d', hub: '#c0c4c8', wall: '#f4f4f4' },
    rojas: { name: 'Llantas rojas', rar: 'c', r: 0.2, w: 0.08, tire: '#1d1d1d', hub: '#d2321f' },
    finas: { name: 'De carreras', rar: 'c', r: 0.22, w: 0.05, tire: '#1d1d1d', hub: '#e8e8e8', spokes: true },
    tractor: { name: 'De tractor', rar: 'r', r: 0.26, w: 0.12, tire: '#2a2a2a', hub: '#f2c200', tread: '#111111' },
    caramelo: { name: 'Caramelo', rar: 'r', r: 0.2, w: 0.08, tire: '#ff9ec8', hub: '#ffffff', sprink: true },
    galleta: { name: 'Galleta', rar: 'r', r: 0.2, w: 0.07, tire: '#c48a4a', hub: '#5a3a1a', holes: true },
    cristal2: { name: 'Cristal azul', rar: 'e', r: 0.2, w: 0.08, tire: '#7fd8f2', hub: '#ffffff', glass: true },
    neon2: { name: 'Neón rosa', rar: 'e', r: 0.2, w: 0.08, tire: '#1d1d1d', hub: '#ff3fa4', glow: '#ff3fa4' },
    oro2: { name: 'Bañadas en oro', rar: 'l', r: 0.21, w: 0.08, tire: '#1d1d1d', hub: '#e2b53a', wall: '#e2b53a', spokes: true },
    fuego: { name: 'Ruedas de fuego', rar: 'm', anim: true, r: 0.21, w: 0.08, tire: '#ff5a1f', hub: '#ffd54a', glow: '#ff7a1a' }
  });
  A('engine', {
    ventilador: { name: 'Ventilador de pie', rar: 'c', col: '#e8e8e8', col2: '#2f6fd6', fanBig: true },
    microondas: { name: 'Microondas', rar: 'c', col: '#e8e2d6', col2: '#3a3a3a', door: true },
    pila2: { name: 'Pila gorda', rar: 'c', col: '#1d1d1d', col2: '#d2321f', battery: true },
    cafetera2: { name: 'Cafetera roja', rar: 'r', col: '#d2321f', col2: '#1d1d1d', moka: true },
    vapor: { name: 'Locomotora', rar: 'r', col: '#2a2a2a', col2: '#c0a040', chimney: true, big: true },
    feria: { name: 'Feria', rar: 'e', col: '#d2321f', col2: '#ffd54a', bulbs: true, big: true },
    cohete2: { name: 'Cohete espacial', rar: 'l', col: '#f4f4f4', col2: '#d2321f', rocket: true, glow: '#ffb03a' },
    reactor: { name: 'Reactor de fusión', rar: 'm', anim: true, col: '#2a3a4a', col2: '#3ff2ff', rocket: true, glow: '#3ff2ff' }
  });
  A('helmet', {
    helice: { name: 'Gorra con hélice', rar: 'c', kind: 'helice', col: '#d2321f' }, auriculares: { name: 'Auriculares', rar: 'c', kind: 'auriculares', col: '#2a2a2a' },
    birrete: { name: 'Birrete', rar: 'c', kind: 'birrete', col: '#1d1d1d' }, gorra2: { name: 'Gorra azul', rar: 'c', kind: 'gorra', col: '#2f6fd6' },
    f1: { name: 'Casco integral', rar: 'r', kind: 'f1', col: '#f2f2f2' }, tiara: { name: 'Tiara', rar: 'r', kind: 'tiara', col: '#e2b53a' },
    huevo: { name: 'Cáscara de huevo', rar: 'r', kind: 'huevo', col: '#f4efe2' }, cactus: { name: 'Cactus con flor', rar: 'r', kind: 'cactus', col: '#ff6aa0' },
    pulpo: { name: 'Pulpo', rar: 'e', kind: 'pulpo', col: '#e8586a' }, f1oro: { name: 'Casco campeón', rar: 'e', kind: 'f1', col: '#e2b53a' },
    chistera2: { name: 'Chistera violeta', rar: 'e', kind: 'chistera', col: '#6a2a9a' }, coronarayos: { name: 'Aureola de fuego', rar: 'm', anim: true, kind: 'aureola', col: '#ff5a1f' }
  });
  A('sticker', {
    vamos: { name: '¡VAMOS!', rar: 'c', txt: '¡VAMOS!', bg: '#d2321f', fg: '#ffffff' }, gg: { name: 'GG', rar: 'c', txt: 'GG', bg: '#1d1d1d', fg: '#3fae5a' },
    pro: { name: 'PRO', rar: 'c', txt: 'PRO', bg: '#2f6fd6', fg: '#ffffff' }, novato: { name: 'NOVATO', rar: 'c', txt: 'NOVATO', bg: '#f2c200', fg: '#1d1d1d' },
    turbo: { name: 'TURBO', rar: 'r', txt: 'TURBO', bg: '#ff7a1a', fg: '#1d1d1d' }, uno: { name: '#1', rar: 'r', txt: '#1', bg: '#e2b53a', fg: '#1d1d1d' },
    pizza: { name: 'Pizza', rar: 'r', dr: 'pizza' }, gato: { name: 'Gatito', rar: 'r', dr: 'gato' }, dona: { name: 'Dónut', rar: 'r', dr: 'dona' },
    planeta: { name: 'Planeta', rar: 'e', dr: 'planeta' }, huella: { name: 'Huella', rar: 'e', dr: 'huella' }, frenos: { name: 'SIN FRENOS', rar: 'e', txt: 'SIN FRENOS', bg: '#1d1d1d', fg: '#ff3a2a' },
    leyenda: { name: 'LEYENDA', rar: 'l', txt: 'LEYENDA', bg: '#e2b53a', fg: '#5a3a00' }, galaxia: { name: 'Galaxia', rar: 'm', dr: 'galaxia', anim: true }
  });
  A('trail', {
    menta2: { name: 'Algodón de azúcar', rar: 'c', cols: ['#ffb3d1', '#b3e0ff', '#ffffff'] }, arena: { name: 'Arena', rar: 'c', cols: ['#e0c08a', '#c4a06a'] },
    lila: { name: 'Lavanda', rar: 'c', cols: ['#b48ee0', '#e0d0f6'] }, limon: { name: 'Limonada', rar: 'r', cols: ['#f6f06a', '#ffffff', '#a8e05a'] },
    toxico: { name: 'Tóxico', rar: 'r', cols: ['#7ed957', '#c8ff3a', '#3a7a2a'] }, hielo: { name: 'Escarcha', rar: 'r', cols: ['#bff3ff', '#ffffff', '#7fd8f2'] },
    noche: { name: 'Noche', rar: 'e', cols: ['#1a1f4a', '#8e3fd0', '#ffd54a'] }, neon: { name: 'Neón', rar: 'e', cols: ['#ff3fa4', '#3ff2ff', '#c8ff3a'] },
    espana: { name: 'Rojigualda', rar: 'l', cols: ['#c60b1e', '#ffc400'] }, galaxia: { name: 'Galaxia', rar: 'm', anim: true, cols: ['#2a1a6a', '#8e3fd0', '#3ff2ff', '#ffffff', '#ff2e88'] }
  });
  A('flag', {
    japon: { name: 'Japón', rar: 'c', fl: { h: ['#ffffff'], dot: '#bc002d' } }, holanda: { name: 'Países Bajos', rar: 'c', fl: { h: ['#ae1c28', '#ffffff', '#21468b'] } },
    belgica: { name: 'Bélgica', rar: 'c', fl: { v: ['#000000', '#fdda24', '#ef3340'] } }, irlanda: { name: 'Irlanda', rar: 'c', fl: { v: ['#169b62', '#ffffff', '#ff883e'] } },
    polonia: { name: 'Polonia', rar: 'c', fl: { h: ['#ffffff', '#dc143c'] } }, ucrania: { name: 'Ucrania', rar: 'c', fl: { h: ['#0057b7', '#ffd700'] } },
    costarica: { name: 'Costa Rica', rar: 'r', fl: { h: ['#002b7f', '#ffffff', '#ce1126', '#ce1126', '#ffffff', '#002b7f'] } }, guatemala: { name: 'Guatemala', rar: 'r', fl: { v: ['#4997d0', '#ffffff', '#4997d0'] } },
    honduras: { name: 'Honduras', rar: 'r', fl: { h: ['#0073cf', '#ffffff', '#0073cf'], dot: '#0073cf' } }, elsalvador: { name: 'El Salvador', rar: 'r', fl: { h: ['#0047ab', '#ffffff', '#0047ab'] } },
    nicaragua: { name: 'Nicaragua', rar: 'r', fl: { h: ['#0067c6', '#ffffff', '#0067c6'], dot: '#c9a43a' } }, rdominicana: { name: 'República Dominicana', rar: 'r', fl: { h: ['#002d62', '#ce1126'], canton: '#ffffff' } },
    cuba: { name: 'Cuba', rar: 'r', fl: { h: ['#002a8f', '#ffffff', '#002a8f', '#ffffff', '#002a8f'], canton: '#cf142b' } }, panama: { name: 'Panamá', rar: 'r', fl: { h: ['#ffffff', '#d21034'], canton: '#005293' } },
    calavera: { name: 'Calavera rosa', rar: 'e', fl: 'pirata' }, meta2: { name: 'Meta dorada', rar: 'l', fl: 'dorado' }
  });
})();
// ===== Pack Supporter (propuesta 14/12): piezas EXCLUSIVAS de pago, solo estéticas. sup:1 = no salen nunca en tienda de cartones, cajas ni bots
// (CT.items las excluye). Hoy nadie las tiene: solo se ven como escaparate en la tienda hasta que exista el pago.
Object.assign(CT.PARTS.skin, { sup_fundador: { sup: 1, name: 'Fundador', rar: 'l', skin: '#f2b48a', shirt: '#d2321f', pants: '#2b1d12', hair: '#2b1d12', stache: '#2b1d12', cape: '#b07a43', hat: { col: '#2b1d12', kind: 'chistera' } } });
Object.assign(CT.PARTS.box, { sup_sello: { sup: 1, name: 'Caja Sello Rojo', rar: 'l', box: '#b98548', box2: '#94622f', tape: '#d2321f', print: 'sello', pc: '#d2321f' } });
Object.assign(CT.PARTS.trail, { sup_carton: { sup: 1, name: 'Estela Supporter', rar: 'l', cols: ['#d2321f', '#c8955a', '#fff3d6'] } });
Object.assign(CT.PARTS.flag, { sup_flag: { sup: 1, name: 'Banderín Supporter', rar: 'l', fl: 'dorado' } });
CT.SUP_LOOK = { skin: 'sup_fundador', box: 'sup_sello', trail: 'sup_carton', flag: 'sup_flag' };
CT.TAGS.sup = { t: 'SUPPORTER', bg: '#d2321f', fg: '#fff3d6', d: 'Apoya el desarrollo de Cartonazo', man: 1 };
CT.TAGS.fund = { t: 'FUNDADOR 2026', bg: '#1d1d1d', fg: '#e2b53a', d: 'Apoyó Cartonazo en su primer mes', man: 1 }; // solo compras de diciembre de 2026 (por fecha, nunca por azar)
CT.TAG_ORDER.splice(CT.TAG_ORDER.indexOf('og') + 1, 0, 'sup');
CT.V9DAY = '2026-12-15'; // tienda v9 (2 destacadas + 6 del día). Se pone la fecha al publicar: servidor y web ANTES de las 00:00 de ese día
CT.ITEMS4 = false; // tanda 4: el cliente la activa si /config devuelve items ≥ 4
CT.V4DAY = '2026-12-14';
CT.V3DAY = '2026-12-13'; // la tienda empieza a ofrecer piezas de la tanda 3 desde este día (las cajas, desde que se active ITEMS3)
CT.ITEMS3 = false;
CT.SKINS = CT.PARTS.skin; // compatibilidad
CT.DEFAULT_LOADOUT = { skin: 'clasico', box: 'kraft', wheel: 'estandar', engine: 'estandar', helmet: 'ninguno', sticker: 'ninguna', trail: 'polvo', flag: 'ninguno', drift: 'normal' };
// loadout: objeto {slot: clave} o una clave de corredor (formato antiguo)
CT.lookOf = function (lo) { if (typeof lo === 'string') lo = { skin: lo }; const L = Object.assign({}, CT.DEFAULT_LOADOUT); if (lo && typeof lo === 'object') for (const k in CT.DEFAULT_LOADOUT) if (typeof lo[k] === 'string' && CT.PARTS[k][lo[k]]) L[k] = lo[k]; return L; };
CT.partsOf = function (lo) { const L = CT.lookOf(lo), o = {}; for (const k in CT.PARTS) o[k] = CT.PARTS[k][L[k]]; return o; };
CT.ITEMS2 = false; // piezas de la tanda 2: solo cuando el servidor también las conoce (lo dice /config)
CT.items = function () { const out = []; for (const [slot] of CT.SLOTS) for (const key in CT.PARTS[slot]) { const p = CT.PARTS[slot][key]; if (p.v2 && !CT.ITEMS2) continue; if (p.v3 && !CT.ITEMS3) continue; if (p.v4 && !CT.ITEMS4) continue; if (p.sup) continue; out.push({ id: slot + ':' + key, slot, key, name: p.name, rar: p.rar, base: !!p.base }); } return out; };

// ===== ETAPAS DE AUTOR (desde CT.HANDDAY). Cada una se revisa con David antes de publicarla. =====
// Tramo recto: { l: metros, s: pendiente }. Curva: { r: radio, a: grados, d: 1 / -1, s }. Extras: crest (rasante), ramp, haz, tunnel, river,
// zone: 'islas' (tramo sobre islotes: decorado de mar a los lados), puente: true (puente de piedra sobre el agua; la calzada ocupa todo el puente),
// w / m: media calzada y arcén propios del tramo (estrechar una curva o abrir una recta; usar poco). s: 0,1 = bajada fuerte; negativo = subida.
CT.STAGE_DRAFTS = {
  islotes: { name: 'Cala de los Islotes', theme: 'playa', tag: 'COSTA E ISLOTES', d: 'Bajas el acantilado, cruzas los islotes por puentes de piedra y terminas en la playa.', hw: 4.3, margin: 3.0, barrier: 'neumaticos', wave: 0,
    decor: { pianos: true, gradas: [0.5], banistas: [0.82, 0.975] },
    seq: [
      // acantilado: salida rápida con rasante y tres horquillas pegadas a la roca
      { l: 50, s: 0.1 }, { r: 60, a: 35, d: 1, s: 0.11 }, { l: 45, s: 0.12, crest: true }, { r: 45, a: 60, d: -1, s: 0.09 }, { l: 30, s: 0.06 },
      { r: 11, a: 175, d: 1, s: 0.045 }, { l: 32, s: 0.09 }, { r: 11, a: 175, d: -1, s: 0.045 }, { l: 32, s: 0.09 }, { r: 11, a: 175, d: 1, s: 0.045 },
      // ladera: chicane y curva que se estrecha
      { r: 80, a: 35, d: -1, s: 0.1 }, { l: 45, s: 0.11 }, { r: 24, a: 45, d: -1, s: 0.08 }, { l: 4, s: 0.08 }, { r: 24, a: 45, d: 1, s: 0.08 }, { l: 35, s: 0.1 },
      { r: 18, a: 95, d: -1, s: 0.06, w: 3.3, m: 3.4 }, { l: 25, s: 0.1 }, { r: 55, a: 50, d: 1, s: 0.1 },
      // bajada a la costa con rasante
      { l: 60, s: 0.12, crest: true }, { r: 60, a: 45, d: 1, s: 0.09 }, { r: 50, a: 50, d: -1, s: 0.06 }, { l: 25, s: 0.04 },
      // islotes: casi llano, agua a ~5 m de cada lado, puentes de piedra
      { r: 38, a: 45, d: 1, s: 0.004, zone: 'islas' }, { l: 30, s: 0.003, zone: 'islas', puente: true },
      { r: 28, a: 60, d: -1, s: 0.004, zone: 'islas' }, { l: 8, s: 0.004, zone: 'islas' }, { r: 24, a: 45, d: 1, s: 0.004, zone: 'islas' }, { l: 4, s: 0, zone: 'islas' }, { r: 24, a: 45, d: -1, s: 0.004, zone: 'islas' },
      { l: 36, s: 0.003, zone: 'islas', puente: true }, { r: 40, a: 70, d: 1, s: 0.004, zone: 'islas' }, { l: 15, s: 0.004, zone: 'islas' }, { r: 20, a: 80, d: -1, s: 0.004, zone: 'islas' },
      { l: 28, s: 0.003, zone: 'islas', puente: true }, { r: 45, a: 45, d: 1, s: 0.004, zone: 'islas' }, { l: 15, s: 0.004, zone: 'islas' }, { r: 18, a: 100, d: -1, s: 0.004, zone: 'islas' }, { l: 34, s: 0.003, zone: 'islas', puente: true }, { r: 40, a: 50, d: 1, s: 0.004, zone: 'islas' },
      // subida corta al cabo
      { l: 40, s: -0.06 }, { r: 38, a: 60, d: -1, s: -0.04 }, { l: 25, s: -0.03 },
      // bajada final por la playa: curvas rápidas y salto en la rampa
      { l: 35, s: 0.04 }, { r: 70, a: 40, d: 1, s: 0.03 }, { l: 45, s: 0.02, ramp: true }, { r: 55, a: 50, d: -1, s: 0.01 }, { r: 60, a: 40, d: 1, s: 0 }, { l: 30, s: 0 }
    ] }
};
CT.STAGE_DRAFTS.oficinas = { name: 'Oficinas Cartón Corp.', theme: 'oficina', tag: 'OFICINAS', d: 'Bajas por dentro de la sede de Cartón Corp.: despachos, salas de reuniones, el open space, la cafetería… y un atajo por los baños. Pegarse a la pared frena.', hw: 3.3, margin: 0.5, barrier: 'mampara', finS: 0, wave: 0, noBar: true, wallDrag: 0.9,
  decor: { oficina: 2 },
  // zone = planta (p3 dirección y salas, p2 open space, p1 cafetería y recepción) o rampa entre plantas. door: puerta al empezar el tramo
  seq: [
    { l: 20, s: 0, zone: 'p3', b: 'cristal' },
    { r: 9, a: 90, d: 1, s: 0, zone: 'p3', b: ['gente', 'cristal'] },
    { l: 40, s: 0, zone: 'p3', door: 'cajas', b: ['cajas', 'cubiculo'] },
    { r: 9, a: 90, d: -1, s: 0, zone: 'p3', b: 'gente' },
    { l: 14, s: 0, zone: 'p3', b: ['archivo', 'plantas'] },
    { r: 7, a: 180, d: 1, s: 0, zone: 'p3', room: 'juntas' },
    { l: 32, s: 0, zone: 'p3', b: ['impresoras', 'cristal'] },
    { r: 7, a: 180, d: -1, s: 0, zone: 'p3', room: 'jefe' },
    { l: 32, s: 0, zone: 'p3', b: ['cubiculo', 'gente'] },
    { r: 9, a: 90, d: 1, s: 0, zone: 'p3', b: 'gente' },
    { l: 20, s: 0, zone: 'p3', door: 'impresoras', b: ['plantas', 'cajas'] },
    { r: 9, a: 90, d: -1, s: 0, zone: 'p3', b: 'gente' },
    { l: 20, s: 0, zone: 'p3', b: 'cristal' },
    { l: 48, s: 0.12, zone: 'rampa' },
    { l: 12, s: 0, zone: 'p2', door: 'gente', b: 'gente' },
    { r: 9, a: 90, d: 1, s: 0, zone: 'p2', b: ['cubiculo', 'gente'] },
    { l: 32, s: 0, zone: 'p2', b: ['cubiculo', 'impresoras'] },
    { r: 9, a: 90, d: -1, s: 0, zone: 'p2', b: 'gente' },
    { l: 34, s: 0, zone: 'p2', door: 'cajas', b: ['cajas', 'cubiculo'] },
    { r: 9, a: 90, d: -1, s: 0, zone: 'p2', b: 'gente' },
    { l: 32, s: 0, zone: 'p2', b: ['archivo', 'cubiculo'] },
    { r: 9, a: 90, d: 1, s: 0, zone: 'p2', b: 'gente' },
    { l: 22, s: 0, zone: 'p2', b: 'cubiculo' },
    { r: 16, a: 45, d: 1, s: 0, zone: 'p2', b: ['impresoras', 'gente'] },
    { l: 5, s: 0, zone: 'p2', b: 'gente' },
    { r: 16, a: 45, d: -1, s: 0, zone: 'p2', b: ['gente', 'cajas'] },
    { l: 20, s: 0, zone: 'p2', b: 'cubiculo' },
    { r: 7, a: 180, d: 1, s: 0, zone: 'p2', room: 'copias' },
    { l: 30, s: 0, zone: 'p2', b: ['cubiculo', 'archivo'] },
    { r: 7, a: 180, d: -1, s: 0, zone: 'p2', room: 'almacen' },
    { l: 30, s: 0, zone: 'p2', b: ['gente', 'cubiculo'] },
    { l: 48, s: 0.12, zone: 'rampa' },
    { l: 12, s: 0, zone: 'p1', door: 'impresoras', b: 'gente' },
    { r: 10, a: 90, d: -1, s: 0, zone: 'p1', b: ['cafe', 'gente'] },
    { l: 30, s: 0, zone: 'p1', b: ['cafe', 'plantas'] },
    { r: 10, a: 90, d: 1, s: 0, zone: 'p1', b: 'gente' },
    { l: 20, s: 0, zone: 'p1', b: ['cajas', 'cafe'] },
    { r: 14, a: 90, d: 1, s: 0, zone: 'p1', b: 'gente' },
    { l: 26, s: 0, zone: 'p1', door: 'gente', b: ['plantas', 'cafe'] },
    { r: 10, a: 90, d: -1, s: 0, zone: 'p1', b: 'gente' },
    { l: 30, s: 0, zone: 'p1', b: ['cafe', 'cajas'] },
    { r: 8, a: 180, d: -1, s: 0, zone: 'p1', room: 'cocina' },
    { l: 12, s: 0, zone: 'p1', b: ['gente', 'archivo'] },
    { r: 8, a: 180, d: 1, s: 0, zone: 'p1', room: 'sala' },
    { l: 18, s: 0, zone: 'p1', b: 'gente' },
    { l: 14, s: 0, zone: 'p1', room: 'banos' },
    { l: 12, s: 0, zone: 'p1', w: 2.6, m: 0.35, room: 'cabina' },
    { l: 18, s: 0, zone: 'p1', room: 'trasera', b: 'cajas' },
    { r: 12, a: 90, d: -1, s: 0, zone: 'p1', b: 'gente' },
    { l: 45, s: 0, zone: 'p1', b: 'gente' }
  ] };
CT.STAGE_DRAFTS.esqui = { name: 'Pistas de Valcartón', theme: 'nieve', tag: 'ESTACIÓN DE ESQUÍ', d: 'Bajas por las pistas de la estación: saltos en las rasantes, un slalom, el túnel de avalanchas, el bosque y la llegada a pie de pistas.', hw: 4.6, margin: 3.0, barrier: 'redes', wave: 0,
  decor: { dia: true, village: true, telesilla: [0.02, 0.4], slalom: true, esquiadores: [0.88, 0.99] },
  seq: [
    // cumbre: salida rápida con rasante y salto
    { l: 45, s: 0.1 }, { l: 40, s: 0.13, crest: true }, { r: 80, a: 40, d: 1, s: 0.11 }, { l: 15, s: 0.08 }, { r: 70, a: 50, d: -1, s: 0.08 }, { l: 45, s: 0.09 },
    // slalom: chicanes abiertas con banderas
    { r: 38, a: 45, d: 1, s: 0.11, zone: 'slalom' }, { l: 6, s: 0.11, zone: 'slalom' }, { r: 38, a: 45, d: -1, s: 0.11, zone: 'slalom' }, { l: 6, s: 0.11, zone: 'slalom' }, { r: 38, a: 45, d: 1, s: 0.11, zone: 'slalom' }, { l: 6, s: 0.11, zone: 'slalom' }, { r: 38, a: 45, d: -1, s: 0.11, zone: 'slalom' },
    // estación intermedia
    { l: 40, s: 0.07 }, { r: 22, a: 120, d: 1, s: 0.06 }, { l: 30, s: 0.1 }, { r: 18, a: 100, d: -1, s: 0.05 }, { l: 35, s: 0.09 }, { r: 40, a: 60, d: 1, s: 0.09 }, { l: 30, s: 0.1 },
    // túnel de avalanchas
    { l: 75, s: 0.07, tunnel: true }, { r: 75, a: 45, d: -1, s: 0.07 }, { l: 20, s: 0.06 },
    // bosque: más estrecho y revirado
    { r: 40, a: 60, d: -1, s: 0.06, w: 3.8, m: 2.4 }, { l: 25, s: 0.07, w: 3.8, m: 2.4 }, { r: 32, a: 85, d: 1, s: 0.05, w: 3.8, m: 2.4 }, { l: 20, s: 0.07, w: 3.8, m: 2.4 }, { r: 42, a: 70, d: -1, s: 0.04, w: 3.8, m: 2.4 },
    // travesía con subida corta
    { l: 45, s: -0.04 }, { r: 45, a: 50, d: 1, s: -0.02 }, { l: 20, s: 0.02 },
    // segundo slalom, más cerrado
    { r: 22, a: 60, d: -1, s: 0.09, zone: 'slalom' }, { l: 5, s: 0.09, zone: 'slalom' }, { r: 22, a: 60, d: 1, s: 0.09, zone: 'slalom' }, { l: 5, s: 0.09, zone: 'slalom' }, { r: 22, a: 60, d: -1, s: 0.09, zone: 'slalom' }, { l: 5, s: 0.09, zone: 'slalom' }, { r: 22, a: 60, d: 1, s: 0.09, zone: 'slalom' }, { l: 30, s: 0.08 },
    { r: 16, a: 110, d: -1, s: 0.05 }, { l: 40, s: 0.09 }, { r: 50, a: 50, d: 1, s: 0.09 },
    { r: 25, a: 90, d: 1, s: 0.06 }, { l: 30, s: 0.08 }, { r: 25, a: 90, d: -1, s: 0.06 }, { l: 35, s: 0.09 }, { r: 60, a: 55, d: 1, s: 0.09 }, { l: 20, s: 0.06 },
    // muro final: rasante, salto y llegada a pie de pistas
    { l: 60, s: 0.13, crest: true }, { l: 20, s: 0.08 }, { r: 90, a: 35, d: -1, s: 0.08 }, { l: 45, s: 0.07, ramp: true }, { l: 35, s: 0.04 }, { r: 50, a: 70, d: 1, s: 0.04 }, { l: 55, s: 0.02 }
  ] };
// calendario de etapas de autor (OK de David 14/12)
CT.STAGE_DRAFTS.fabrica = { name: 'Fábrica Cartonazo', theme: 'ciudad', tag: 'FÁBRICA', d: 'Borrador', hw: 4.2, margin: 1.5,
  seq: [
    { l: 44, s: 0.08, zone: 'patio' },
    { r: 45, a: 50, d: 1, s: 0.07, zone: 'patio' },
    { l: 36, s: 0.08, zone: 'patio' },
    { r: 35, a: 70, d: -1, s: 0.06, zone: 'patio' },
    { l: 29, s: 0.07, zone: 'patio' },
    { r: 40, a: 40, d: 1, s: 0.06, zone: 'patio' },
    { l: 44, s: 0.05, zone: 'patio' },
    { l: 29, s: 0.03, zone: 'nave', door: 'abierta' },
    { r: 14, a: 90, d: 1, s: 0.03, zone: 'nave' },
    { l: 131, s: 0.04, zone: 'nave' },
    { r: 12, a: 60, d: -1, s: 0.03, zone: 'nave' },
    { r: 12, a: 60, d: 1, s: 0.03, zone: 'nave' },
    { l: 36, s: 0.03, zone: 'nave' },
    { r: 14, a: 90, d: 1, s: 0.03, zone: 'nave' },
    { l: 22, s: 0.02, zone: 'cinta' },
    { l: 102, s: 0.05, zone: 'cinta' },
    { r: 30, a: 45, d: -1, s: 0.04, zone: 'cinta' },
    { l: 58, s: 0.06, zone: 'cinta', ramp: true },
    { l: 29, s: 0.03, zone: 'imprenta' },
    { r: 9, a: 180, d: -1, s: 0.02, zone: 'imprenta' },
    { l: 51, s: 0.03, zone: 'imprenta' },
    { r: 9, a: 180, d: 1, s: 0.02, zone: 'imprenta' },
    { l: 51, s: 0.03, zone: 'imprenta' },
    { r: 12, a: 90, d: -1, s: 0.03, zone: 'imprenta' },
    { l: 44, s: 0.03, zone: 'almacen', door: 'abierta' },
    { r: 10, a: 90, d: 1, s: 0.02, zone: 'almacen' },
    { l: 41, s: 0.03, zone: 'almacen' },
    { r: 10, a: 90, d: -1, s: 0.02, zone: 'almacen' },
    { l: 32, s: 0.03, zone: 'almacen' },
    { r: 10, a: 90, d: -1, s: 0.02, zone: 'almacen' },
    { l: 41, s: 0.03, zone: 'almacen' },
    { r: 10, a: 90, d: 1, s: 0.02, zone: 'almacen' },
    { l: 58, s: 0.03, zone: 'almacen' },
    { r: 20, a: 60, d: 1, s: 0.04, zone: 'muelle' },
    { l: 44, s: 0.03, zone: 'muelle', door: 'abierta' },
    { r: 25, a: 60, d: -1, s: 0.03, zone: 'muelle' },
    { l: 65, s: 0.02, zone: 'muelle' }
  ] };
CT.STAGES['2026-12-15'] = CT.STAGE_DRAFTS.islotes; // adelantada del 17/12 al 15/12 (David 14/12 23:00)
CT.STAGES['2026-12-16'] = CT.STAGE_DRAFTS.oficinas; // Oficinas v2: OK David 15/12 17:01 («podemos publicarlo» tras arreglar lo que se atraviesa)
// esquí: David 15/12 16:34 lo deja el último de los tres (fecha por decidir). Fábrica (borrador): 17/12 cuando esté modelada

if (typeof module !== 'undefined') module.exports = CT;
