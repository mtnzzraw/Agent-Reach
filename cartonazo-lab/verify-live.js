// Verifica que la pista usada en el simulador == la que construye la web real hoy (sin jugar ni enviar nada).
const { chromium } = require('playwright'); const fs = require('fs');
const CT = require('./ct-core.js');
const FN = `(T)=>{const f=a=>{let h=2166136261>>>0;for(let i=0;i<a.length;i++){const s=String(Math.round(a[i]*1e4));for(let k=0;k<s.length;k++){h^=s.charCodeAt(k);h=Math.imul(h,16777619)}h^=59;h=Math.imul(h,16777619)}return (h>>>0).toString(16)};
return {n:T.n,start:T.startIdx,finish:T.finish,cps:T.cps,ramps:T.ramps,crests:T.crests,type:T.type,typeName:T.typeName,theme:T.theme.name,hw:T.hw,margin:T.margin,
 x:f(T.x),y:f(T.y),alt:f(T.alt),slope:f(T.slope),limA:f(T.limA),hwA:f(T.hwA),surf:f(T.surf),
 obs:f(T.obs.flatMap(o=>[o.x,o.y,o.r,o.i??-1])),nobs:T.obs.length,types:[...new Set(T.obs.map(o=>o.type))],haz:(T.haz||[]).length,puddles:T.puddles.length,sig:CT.trackSig(T)}}`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const calls = [];
  p.on('response', async r => { const u = r.url(); if (/supabase\.co/.test(u)) { let body = ''; try { body = (await r.text()).slice(0, 600); } catch (e) {} calls.push({ m: r.request().method(), u: u.replace(/\?.*/, m => m.slice(0, 60)), s: r.status(), body }); } });
  await p.goto('https://cartonazo.net/', { waitUntil: 'networkidle', timeout: 60000 }).catch(e => console.log('goto', e.message));
  await p.waitForTimeout(4000);
  const live = await p.evaluate(`(()=>{const day=CT.dayKey(); const T=track(day); const out=(${FN})(T); out.day=day; out.Gday=G.day; out.name=(CT.STAGES[day]||{}).name||null; out.tag=(CT.STAGES[day]||{}).tag||null; return out;})()`);
  const T = CT.genTrack(live.day); const local = eval(FN)(T); local.day = live.day;
  const keys = Object.keys(local).filter(k => !['day'].includes(k)); const diffs = [];
  for (const k of keys) if (JSON.stringify(local[k]) !== JSON.stringify(live[k])) diffs.push(k);
  console.log('Día que usa la web (CT.dayKey, Madrid):', live.day, '· G.day:', live.Gday, '· etapa de autor:', live.name, '/', live.tag);
  console.table(keys.map(k => ({ campo: k, web_real: JSON.stringify(live[k]).slice(0, 60), mi_simulador: JSON.stringify(local[k]).slice(0, 60), igual: JSON.stringify(local[k]) === JSON.stringify(live[k]) })));
  console.log(diffs.length ? 'DIFERENCIAS: ' + diffs.join(', ') : 'SIN DIFERENCIAS en ' + keys.length + ' campos');
  console.log('\nLlamadas de la propia página al servidor (solo carga, sin jugar):'); console.table(calls.map(c => ({ m: c.m, url: c.u.slice(-70), s: c.s })));
  fs.writeFileSync('verify-live.json', JSON.stringify({ live, local, diffs, calls }, null, 1));
  await b.close();
})();
