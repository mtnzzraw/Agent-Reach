#!/usr/bin/env node
// Búsqueda en haz (beam search) offline sobre las físicas reales del juego.
//   node beam.js [día] [--width=100] [--hold=10] [--json]
// En cada instante mantiene los mejores estados (más avance) y expande todas las acciones.
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8').split('\n').slice(0, 1091).join('\n');
const CT = new Function('module', src + '\nreturn CT;')({ exports: {} });
const DT = CT.DT;
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? +a.split('=')[1] : d; };
const WIDTH = opt('width', 100), HOLD = opt('hold', 10), KV = opt('k', 1.5), TMAX = opt('tmax', 400), A = opt('a', 10), BR = opt('br', 8), KP = opt('kp', 3);
const day = args.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || CT.dayKey();

const clone = P => Object.assign({}, P, { hits: P.hits.slice(), splits: P.splits.slice(), ev: [] });
const enc = i => ((Math.round(i.steer * 100) + 100) & 255) | (i.brake << 8) | (i.push << 9) | (i.hand << 10);
const ACTS = [];
for (const s of [-1, -0.6, -0.3, -0.1, 0, 0.1, 0.3, 0.6, 1])
  for (const m of [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 0, 1], [0, 0, 1]])
    ACTS.push({ steer: s, push: m[0], brake: m[1], hand: m[2], code: enc({ steer: s, push: m[0], brake: m[1], hand: m[2] }) });

const T = CT.genTrack(day);
function progress(P) {
  const i = P.idx, u = (P.x - T.x[i]) * T.tx[i] + (P.y - T.y[i]) * T.ty[i];
  return Math.max(P.maxIdx, i + Math.max(-1, Math.min(1, u)));
}
// perfil de velocidad segura: límite por curvatura + frenada hacia atrás
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const VS = new Float64Array(T.n + 60).fill(25);
for (let i = 0; i < T.n; i++) { const a = Math.max(0, i - 4), b = Math.min(T.n - 1, i + 4); const k = Math.abs(wrapA(Math.atan2(T.ty[b], T.tx[b]) - Math.atan2(T.ty[a], T.tx[a]))) / Math.max(1, b - a); VS[i] = Math.min(25, Math.sqrt(A / Math.max(k, 1e-4))); }
for (let r = 0; r < 2; r++) for (let i = T.n - 2; i >= 0; i--) VS[i] = Math.min(VS[i], Math.sqrt(VS[i + 1] * VS[i + 1] + 2 * BR));
const score = P => (() => { const v = Math.hypot(P.vx, P.vy), pr = progress(P), vs = VS[Math.min(T.n - 1, Math.round(pr) + 2)]; return pr - 80 * P.falls + KV * Math.min(v, vs) - KP * Math.max(0, v - vs) - (P.state === 'fall' ? 40 : 0); })();

let beam = [{ P: CT.newPlayer(T), codes: [] }];
const t0 = Date.now();
let done = null, slice = 0;
while (!done && slice < TMAX / (HOLD * DT)) {
  const next = [];
  for (const n of beam) {
    for (const a of ACTS) {
      const P = clone(n.P), q = CT.decInp(a.code);
      for (let s = 0; s < HOLD && P.state !== 'done'; s++) { CT.step(T, P, q, DT); P.ev.length = 0; }
      const c = { P, codes: n.codes, a: a.code, hold: HOLD, prev: n };
      if (P.state === 'done') { if (!done || P.t < done.P.t) done = c; }
      c.sc = score(P); next.push(c);
      if (n.P.state === 'fall') break; // en caída las acciones no importan
    }
  }
  // quedarse con los mejores, evitando duplicados casi idénticos
  next.sort((a, b) => b.sc - a.sc);
  const seen = new Set(), kept = [];
  for (const c of next) {
    const k = [Math.round(c.P.x * 2), Math.round(c.P.y * 2), Math.round(c.P.h * 6), Math.round(Math.hypot(c.P.vx, c.P.vy) / 1.5), c.P.air ? 1 : 0].join(',');
    if (seen.has(k)) continue; seen.add(k); kept.push(c); if (kept.length >= WIDTH) break;
  }
  beam = kept; slice++;
  if (slice % 50 === 0) process.stderr.write(`\r t=${(slice * HOLD * DT).toFixed(1)}s prog=${progress(beam[0].P).toFixed(0)}/${T.finish} falls=${beam[0].P.falls}  `);
}
if (!done) { console.log(`k=${KV} w=${WIDTH} h=${HOLD}: a t=${TMAX}s prog=${progress(beam[0].P).toFixed(0)} falls=${beam[0].P.falls}`); process.exit(0); }
const codes = []; for (let n = done; n && n.a != null; n = n.prev) for (let k = 0; k < n.hold; k++) codes.unshift(n.a);
const R = CT.replay(T, codes);
const fmt = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(3).padStart(6, '0');
console.log(`\n${day} ${T.name}: beam tiempo ${fmt(done.P.t)} caídas ${done.P.falls} · replay ${R.done ? fmt(R.t) : 'NO TERMINA'} ${Math.abs(R.t - done.P.t) < 1e-6 ? 'OK' : 'DIFIERE'} · vmax ${R.stats.vmax} km/h · ${((Date.now() - t0) / 1000).toFixed(0)} s cálculo`);
if (args.includes('--json')) { fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', day + '.beam.json'), JSON.stringify({ day, time: R.t, codes: Array.from(codes) })); }
