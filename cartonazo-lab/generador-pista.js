// GENERADOR DE PISTA de Cartonazo (L68-390 de ct-core.js = app.js real, build fd758101, sin modificar). Convierte CT.STAGES[día] en la pista.
// Depende de CT (hash, mulberry32, clamp...) y de las constantes de ct-core.js; para ejecutarlo usa ct-core.js completo.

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
