const fs = require('fs');
const core = fs.readFileSync('core.js', 'utf8').replace(/<\/script/gi, '<\\/script');
const pilot = fs.readFileSync('pilot.js', 'utf8');
const params = JSON.parse(fs.readFileSync('best-params.json'));
const days = {}; for (const f of fs.readdirSync('lines')) { const d = JSON.parse(fs.readFileSync('lines/' + f)); days[d.day] = { line: d.line, vs: d.vs || [], hs: d.hs || [], time: d.time }; }
let h = fs.readFileSync('page.template.html', 'utf8');
h = h.replace('/*CORE*/', () => core).replace('/*PILOT*/', () => pilot).replace('/*SAVED*/', () => JSON.stringify({ params, days }));
fs.writeFileSync('safari.html', h); console.log('safari.html', (h.length / 1024).toFixed(0) + ' KB');
