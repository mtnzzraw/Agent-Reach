// EXTRACTO de las físicas de Cartonazo (líneas 390-568 de ct-core.js = app.js real, sin modificar).
// Depende de la pista T (CT.genTrack) y de CT.clamp/CT.hbOn/CT.EASYDAY, definidos en ct-core.js. Para ejecutarlo usa ct-core.js completo.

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
