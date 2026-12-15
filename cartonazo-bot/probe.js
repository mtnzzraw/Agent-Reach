const CT = require('./core.js');
const key = process.argv[2] || CT.dayKey();
const T = CT.genTrack(key);
const ds = Math.hypot(T.x[1]-T.x[0], T.y[1]-T.y[0]);
console.log({key, n:T.n, finish:T.finish, ds, hw:T.hw, type:T.type, theme:T.themeKey, cps:T.cps, haz:(T.haz||[]).length, ramps:T.ramps.length, obs:T.obs.length, hwA:!!T.hwA});
