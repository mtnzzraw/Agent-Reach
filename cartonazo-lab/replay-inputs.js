// Reproduce LOCALMENTE un inputs-<día>.json con CT.replay (sin red). Uso: node replay-inputs.js [inputs-2026-12-15.json]
const fs = require('fs'); const CT = require('./ct-core.js');
const f = process.argv[2] || 'inputs-2026-12-15.json', J = JSON.parse(fs.readFileSync(f)), T = CT.genTrack(J.key);
const codes = []; for (const s of J.segmentos) { const c = CT.qInp({ steer: s.steer, brake: s.brake, push: s.push, hand: s.hand }).code; if (c !== s.code) throw new Error('código distinto en segmento ' + s.n); for (let k = 0; k < s.steps; k++) codes.push(c); }
const r = CT.replay(T, codes);
console.log(`${f}: pasos ${codes.length} · t=${r.t.toFixed(3)}s · hecho=${r.done} · caídas=${r.falls} · sectores ${r.splits.map(x => x.toFixed(3)).join(' | ')}`);
