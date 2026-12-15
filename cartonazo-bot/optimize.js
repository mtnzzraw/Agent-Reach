#!/usr/bin/env node
// Mejora local de una bajada (inputs por paso de 1/120 s) sobre las físicas reales.
//   node optimize.js ghosts/0_GLOS.json [--secs=300] [--seed=1] [--out=out/opt.json]
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8').split('\n').slice(0, 1091).join('\n');
const CT = new Function('module', src + '\nreturn CT;')({ exports: {} });
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--'));
const opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const DT = CT.DT, day = opt('day', '2026-12-14'), T = CT.genTrack(day);
const BIG = +opt('big', 0), SECS = +opt('secs', 300); let seed = +opt('seed', 1) * 7919 + 13;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const OUT = opt('out', path.join(__dirname, 'out', 'opt' + opt('seed', 1) + '.json'));
let codes = fs.existsSync(OUT) && args.includes('--resume') ? JSON.parse(fs.readFileSync(OUT)).codes : Array.from(CT.decodeInputs(JSON.parse(fs.readFileSync(file)).i, 120 * 600));
const clone = P => Object.assign({}, P, { hits: P.hits.slice(), splits: P.splits.slice(), ev: [] });
const CK = 60;
function rollout(cs, from /* {P,k} */) {
  const P = clone(from.P); let k = from.k;
  for (; k < cs.length && P.state !== 'done'; k++) { CT.step(T, P, CT.decInp(cs[k]), DT); P.ev.length = 0; if (P.falls) return { J: 1e9 }; }
  if (P.state === 'done') return { J: P.t, P };
  const i = P.idx, prog = i + (P.x - T.x[i]) * T.tx[i] + (P.y - T.y[i]) * T.ty[i] - 0; // aprox.
  return { J: P.t + Math.max(0, T.finish - prog) / Math.max(5, Math.hypot(P.vx, P.vy)) + 5 };
}
function checkpoints(cs, upto) { // estados cada CK pasos
  const cp = [{ P: CT.newPlayer(T), k: 0 }]; const P = clone(cp[0].P);
  for (let k = 0; k < Math.min(cs.length, upto); k++) { if (P.state === 'done') break; CT.step(T, P, CT.decInp(cs[k]), DT); P.ev.length = 0; if ((k + 1) % CK === 0) cp.push({ P: clone(P), k: k + 1 }); }
  return cp;
}
let cp = checkpoints(codes, 1e9), best = rollout(codes, cp[0]).J;
console.log('inicio', best.toFixed(3), 'pasos', codes.length);
const t0 = Date.now(); let it = 0, acc = 0, lastSave = 0;
const clampS = s => Math.max(-100, Math.min(100, s));
const mk = (steer, c) => ((clampS(steer) + 100) & 255) | (c & ~255);
while ((Date.now() - t0) / 1000 < SECS) {
  it++;
  const n = codes.length, s = Math.floor(rnd() * (n - 2)), L = 4 + Math.floor(rnd() * (rnd() < 0.7 ? 60 : 300) * (BIG ? 3 : 1)), e = Math.min(n, s + L);
  const nc = codes.slice(); const m = rnd();
  if (m < 0.35) { const d = Math.round((rnd() - 0.5) * (BIG ? 160 : 60)); for (let k = s; k < e; k++) nc[k] = mk(((nc[k] & 255) - 100) + d, nc[k]); }                 // desplazar giro
  else if (m < 0.55) { const v = Math.round((rnd() < 0.5 ? -100 : rnd() < 0.5 ? 100 : (rnd() - 0.5) * 200)); for (let k = s; k < e; k++) nc[k] = mk(v, nc[k]); }  // giro constante
  else if (m < 0.70) { nc.splice(s, 0, nc[s]); }                                                                                                      // insertar un paso (retrasa el resto)
  else if (m < 0.85) { nc.splice(s, 1); }                                                                                                             // quitar un paso (adelanta el resto)
  else if (m < 0.93) { const b = rnd() < 0.5; for (let k = s; k < Math.min(e, s + 30); k++) nc[k] = b ? (nc[k] | 256) & ~512 : (nc[k] & ~256) | 512; }   // freno/gas
  else { const sh = Math.floor((rnd() - 0.5) * 6); for (let k = s; k < e; k++) { const j = Math.max(0, Math.min(n - 1, k + sh)); nc[k] = codes[j]; } } // desfase temporal local
  const ci = Math.min(cp.length - 1, Math.floor(s / CK)); const r = rollout(nc, cp[ci]);
  if (r.J <= best + 1e-9) { if (r.J < best - 1e-9) acc++; best = r.J; codes = nc; cp = checkpoints(codes, 1e9); }
  if ((Date.now() - t0) / 1000 - lastSave > 20) { lastSave = (Date.now() - t0) / 1000; const R = CT.replay(T, codes); fs.mkdirSync(path.dirname(OUT), { recursive: true }); if (R.done && !R.falls) fs.writeFileSync(OUT, JSON.stringify({ day, time: R.t, codes })); process.stdout.write(`\r it=${it} mejoras=${acc} J=${best.toFixed(3)}  `); }
}
const R = CT.replay(T, codes); if (R.done && !R.falls) fs.writeFileSync(OUT, JSON.stringify({ day, time: R.t, codes }));
console.log(`\nseed ${opt('seed', 1)}: ${R.t.toFixed(3)} s caídas ${R.falls} (inicio ${best.toFixed ? '' : ''}) it=${it}`);
