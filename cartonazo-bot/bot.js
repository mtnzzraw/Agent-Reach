#!/usr/bin/env node
// Bot de pruebas para Cartonazo (offline, no toca el servidor ni el ranking).
// Usa el mismo núcleo de físicas del juego (app.js líneas 1..1091) y busca los inputs
// con control predictivo (MPC): en cada decisión simula varias acciones y elige la mejor.
//
//   curl -sL https://cartonazo.net/app.js -o app.js     # núcleo del juego
//   node bot.js [YYYY-MM-DD ...] [--horizon=2.6] [--json]
//
// Salida: tiempo, caídas y sectores por etapa. Con --json guarda out/<día>.json
// con los inputs (formato CT.encodeInputs) por si quieres reproducirlos.
'use strict';
const fs = require('fs'), path = require('path');

// ---- cargar el núcleo (sin DOM) ----
const src = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8').split('\n');
const coreSrc = src.slice(0, 1091).join('\n');
const CT = new Function('module', coreSrc + '\nreturn CT;')({ exports: {} });
const DT = CT.DT;

// ---- opciones ----
const args = process.argv.slice(2);
const opt = k => { const a = args.find(x => x.startsWith('--' + k)); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
const HORIZON = +(opt('horizon') || 2.6);
const days = args.filter(a => /^\d{4}-\d{2}-\d{2}$/.test(a));
if (!days.length) days.push(CT.dayKey());

// ---- utilidades ----
const clone = P => Object.assign({}, P, { hits: P.hits.slice(), splits: P.splits.slice(), ev: [] });
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// Política de seguimiento de la línea central (para el resto del rollout)
function pursuit(T, P) {
  const v = Math.hypot(P.vx, P.vy);
  const la = Math.min(T.n - 1, P.idx + Math.max(4, Math.round(v * 0.55)));
  const dx = T.x[la] - P.x, dy = T.y[la] - P.y;
  const err = wrap(Math.atan2(dy, dx) - P.h);
  const steer = Math.max(-1, Math.min(1, err * 2.2));
  // freno si vamos demasiado rápido para la curva que viene
  const a = Math.min(T.n - 1, P.idx + 3), b = Math.min(T.n - 1, P.idx + 3 + Math.round(v * 0.9));
  const turn = Math.abs(wrap(Math.atan2(T.ty[b], T.tx[b]) - Math.atan2(T.ty[a], T.tx[a])));
  const brake = turn > 0.5 && v > 13 ? 1 : 0;
  return { steer, push: brake ? 0 : 1, brake, hand: 0 };
}

const STEERS = [-1, -0.5, 0, 0.5, 1];
const MODES = [
  { push: 1, brake: 0, hand: 0 },
  { push: 0, brake: 0, hand: 0 },
  { push: 0, brake: 1, hand: 0 },
  { push: 1, brake: 0, hand: 1 },
  { push: 0, brake: 0, hand: 1 },
];
const CANDS = [];
for (const s of STEERS) for (const m of MODES) CANDS.push(Object.assign({ steer: s }, m));

const QUICK = Math.round(0.25 / DT);   // cuánto dura la primera acción candidata
const DECIDE = 5;                       // pasos de sim entre decisiones (~42 ms)

function evaluate(T, P0, cand, steps) {
  const P = clone(P0);
  const falls0 = P.falls, idx0 = P.maxIdx;
  for (let s = 0; s < steps && P.state !== 'done'; s++) {
    const inp = s < QUICK ? cand : pursuit(T, P);
    CT.step(T, P, inp, DT);
    P.ev.length = 0;
  }
  const dFalls = P.falls - falls0;
  let score = (P.maxIdx - idx0) - dFalls * 60;
  if (P.state === 'done') score += 200 + (steps * DT - 0) * 0; // terminar es lo mejor
  return score;
}

function runStage(key) {
  const T = CT.genTrack(key);
  const P = CT.newPlayer(T);
  const codes = [];
  const steps = Math.round(HORIZON / DT);
  let cur = null, left = 0, guard = Math.round(240 / DT);
  while (P.state !== 'done' && guard-- > 0) {
    if (P.state === 'run' && left <= 0) {
      let best = -1e18;
      for (const c of CANDS) { const sc = evaluate(T, P, c, steps); if (sc > best) { best = sc; cur = c; } }
      left = DECIDE;
    } else if (P.state !== 'run') { cur = { steer: 0, push: 0, brake: 0, hand: 0 }; left = 1; }
    const code = encode(cur);
    codes.push(code);
    CT.step(T, P, CT.decInp(code), DT);
    P.ev.length = 0; left--;
  }
  return { T, P, codes };
}

// código de input: steer*100+100 en bits 0-7, brake bit 8, push bit 9, hand bit 10
function encode(i) {
  const s = Math.round(Math.max(-1, Math.min(1, i.steer || 0)) * 100) + 100;
  return (s & 255) | ((i.brake ? 1 : 0) << 8) | ((i.push ? 1 : 0) << 9) | ((i.hand ? 1 : 0) << 10);
}

const fmt = t => { const m = Math.floor(t / 60); return (m ? m + ':' : '') + (t - m * 60).toFixed(3).padStart(m ? 6 : 0, '0'); };

for (const day of days) {
  const t0 = Date.now();
  const { T, P, codes } = runStage(day);
  // comprobación: reproducir los inputs con CT.replay (lo mismo que haría el servidor)
  const R = CT.replay(T, codes);
  const ok = R.done && Math.abs(R.t - P.t) < 1e-6;
  if (!P.done) { console.log(`${day} · ${T.name} NO TERMINÓ (se atasca en el punto ${P.maxIdx}/${T.finish}; las etapas anteriores al 11/12 tienen el fallo de caja encajada)`); continue; }
  console.log(`${day} · ${T.name || ''} (${T.typeName || T.type})  tiempo ${fmt(P.t)}  caídas ${P.falls}  sectores ${P.splits.map(x => x.toFixed(2)).join(' / ')}  vmax ${R.stats.vmax} km/h  replay ${ok ? 'OK' : 'DIFIERE ' + fmt(R.t)}  (${((Date.now() - t0) / 1000).toFixed(1)} s de cálculo)`);
  if (opt('json')) {
    fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
    fs.writeFileSync(path.join(__dirname, 'out', day + '.json'), JSON.stringify({ day, time: P.t, falls: P.falls, inputs: CT.encodeInputs(codes) }));
  }
}
