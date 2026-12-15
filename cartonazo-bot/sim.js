const CT = require('./core.js');
const { makePilot, DEF } = require('./pilot.js');
function run(key, params, maxT = 400) {
  const T = CT.genTrack(key), P = CT.newPlayer(T), pil = makePilot(params), codes = [];
  while (P.state !== 'done' && P.t < maxT) {
    const q = CT.qInp(pil(T, P)); codes.push(q.code); CT.step(T, P, q, CT.DT); P.ev.length = 0;
  }
  return { key, type: T.type || T.themeKey, done: P.state === 'done', t: +P.t.toFixed(2), falls: P.falls, codes };
}
module.exports = { run, CT };
if (require.main === module) {
  const days = process.argv.slice(2); const keys = days.length ? days : [CT.dayKey()];
  for (const k of keys) { const r = run(k); console.log(k, r.type, r.done ? 'META' : 'NO', r.t + 's', 'caídas', r.falls); }
}
