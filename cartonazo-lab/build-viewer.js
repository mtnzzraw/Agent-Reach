// Genera viewer-<día>.html: página AUTÓNOMA (sin red, CSP cerrada) que reproduce los inputs con el CT.replay original y dibuja la bajada.
const fs = require('fs'); const key = process.argv[2] || '2026-12-15';
const J = JSON.parse(fs.readFileSync(`inputs-${key}.json`)), core = fs.readFileSync('ct-core.js', 'utf8');
if (/<\/script/i.test(core)) throw new Error('ct-core contiene </script');
const pairs = J.segmentos.map(s => [s.code, s.steps]);
const CTb = require('./ct-core.js'), Tb = CTb.genTrack(key), tel = []; { // telemetría a 10 Hz: [v·10, steer·100, freno, gas]
  const P = CTb.newPlayer(Tb); let n = 0;
  for (const [c, k] of pairs) for (let i = 0; i < k; i++) { if (n % 12 === 0) { const d = CTb.decInp(c); tel.push([Math.round(Math.hypot(P.vx, P.vy) * 10), Math.round(d.steer * 100), d.brake, d.push]); } CTb.step(Tb, P, CTb.decInp(c), CTb.DT); P.ev.length = 0; n++; } }
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
<title>Cartonazo Lab · visor local ${key}</title>
<style>body{font:15px/1.45 -apple-system,system-ui,sans-serif;margin:0;padding:14px;background:#f4ead8;color:#2a1a0c}h1{font-size:18px;margin:0 0 6px}
.ok{color:#1d6b2f;font-weight:700}.bad{color:#a8281a;font-weight:700}pre{background:#fffdf8;border:1px solid #c8a77a;border-radius:8px;padding:8px;overflow:auto;font-size:12px}
canvas{width:100%;background:#fffdf8;border:1px solid #c8a77a;border-radius:8px;touch-action:none}button{font:inherit;font-weight:600;padding:9px 14px;border:0;border-radius:8px;background:#a8281a;color:#fff;margin:6px 6px 6px 0}
table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #c8a77a;padding:3px 6px}small{color:#6b5535}</style></head><body>
<h1>Cartonazo Lab · reproducción local · ${key}</h1>
<small>Sin red: esta página no puede conectarse a nada. Usa el CT.replay original del juego.</small>
<div id="st">Calculando…</div><canvas id="c" width="700" height="700"></canvas>
<div id="hud" style="font-weight:700;margin:4px 0">—</div><canvas id="g2" width="700" height="240" style="height:auto"></canvas>
<small>Trazada: verde = rápido, rojo = lento · puntos azules = inicio de frenada · gráfica: velocidad (negro), dirección (naranja), zonas de freno (azul)</small>
<div><button id="pl">▶ Reproducir</button><button id="sp">Velocidad ×1</button> <span id="clk"></span></div>
<h2 style="font-size:15px">Primeros segmentos decodificados (CT.decInp)</h2><div id="tb"></div><h2 style="font-size:15px">Detalle</h2><pre id="log"></pre>
<script>${core}</script>
<script>
var LAB={key:${JSON.stringify(key)},expectT:${+J.verificacion_CT_replay.t.toFixed(3)},expectFalls:${J.verificacion_CT_replay.falls},steps:${J.formato.pasos},pairs:${JSON.stringify(pairs)},tel:${JSON.stringify(tel)}};
(function(){
 var st=document.getElementById('st'),log=document.getElementById('log');
 try{
  var codes=[],i,k;for(i=0;i<LAB.pairs.length;i++){var p=LAB.pairs[i];if((p[0]&255)>200||p[0]>2047)throw new Error('código inválido en par '+i);for(k=0;k<p[1];k++)codes.push(p[0]);}
  var T=CT.genTrack(LAB.key),sig=CT.trackSig(T),r=CT.replay(T,codes);
  var okSteps=codes.length===LAB.steps,okT=Math.abs(r.t-LAB.expectT)<0.002&&r.done&&r.falls===LAB.expectFalls;
  st.innerHTML='<p>Pasos decodificados: <b>'+codes.length+'</b> '+(okSteps?'<span class=ok>✔</span>':'<span class=bad>✘ esperado '+LAB.steps+'</span>')+'<br>CT.replay: <b>'+r.t.toFixed(3)+' s</b> · hecho '+r.done+' · caídas '+r.falls+' '+(okT?'<span class=ok>✔ coincide con '+LAB.expectT+' s</span>':'<span class=bad>✘ NO coincide con '+LAB.expectT+' s</span>')+'<br>Firma de pista: '+sig+'</p>';
  log.textContent='Sectores (acumulado): '+r.splits.map(function(x){return x.toFixed(3)}).join(' | ')+'\\nFotogramas de trayectoria (10 Hz): '+r.frames.length;
  var h='<table><tr><th>n</th><th>pasos</th><th>steer</th><th>push</th><th>brake</th><th>hand</th></tr>';
  for(i=0;i<12&&i<LAB.pairs.length;i++){var d=CT.decInp(LAB.pairs[i][0]);h+='<tr><td>'+i+'</td><td>'+LAB.pairs[i][1]+'</td><td>'+d.steer.toFixed(2)+'</td><td>'+d.push+'</td><td>'+d.brake+'</td><td>'+d.hand+'</td></tr>';}
  document.getElementById('tb').innerHTML=h+'</table>';
  var cv=document.getElementById('c'),g=cv.getContext('2d'),mnx=1e9,mxx=-1e9,mny=1e9,mxy=-1e9;
  for(i=0;i<T.n;i++){mnx=Math.min(mnx,T.x[i]);mxx=Math.max(mxx,T.x[i]);mny=Math.min(mny,T.y[i]);mxy=Math.max(mxy,T.y[i]);}
  var sc=Math.min(660/(mxx-mnx||1),660/(mxy-mny||1)),X=function(x){return 20+(x-mnx)*sc},Y=function(y){return 680-(y-mny)*sc};
  function base(){g.clearRect(0,0,700,700);g.lineWidth=2;g.strokeStyle='#c8a77a';g.beginPath();for(var j=0;j<T.n;j++){j?g.lineTo(X(T.x[j]),Y(T.y[j])):g.moveTo(X(T.x[j]),Y(T.y[j]));}g.stroke();
   g.fillStyle='#2a1a0c';for(var q=0;q<T.cps.length;q++){g.fillRect(X(T.x[T.cps[q]])-3,Y(T.y[T.cps[q]])-3,6,6);}g.fillStyle='#1d6b2f';g.fillRect(X(T.x[T.finish])-4,Y(T.y[T.finish])-4,8,8);}
  function col(v){var u=Math.max(0,Math.min(1,v/25));return 'hsl('+Math.round(u*120)+',80%,42%)';}
  function path(upto){g.lineWidth=3;for(var j=1;j<=upto&&j<r.frames.length;j++){var a=r.frames[j-1],f=r.frames[j],tl=LAB.tel[j]||[0,0,0,0],pl=LAB.tel[j-1]||[0,0,0,0];g.strokeStyle=col(tl[0]/10);g.beginPath();g.moveTo(X(a[0]),Y(a[1]));g.lineTo(X(f[0]),Y(f[1]));g.stroke();
   if(tl[2]&&!pl[2]){g.fillStyle='#1f5fd0';g.beginPath();g.arc(X(f[0]),Y(f[1]),4,0,6.2832);g.fill();}}}
  var c2=document.getElementById('g2'),h2=c2.getContext('2d'),NT=LAB.tel.length;
  function chart(cur){var W=700,H=240,m=28;h2.clearRect(0,0,W,H);h2.fillStyle='#fffdf8';h2.fillRect(0,0,W,H);var gx=function(j){return m+(W-m-6)*j/(NT-1)},gy=function(v){return H-18-(H-30)*v/26};
   h2.fillStyle='rgba(31,95,208,.25)';for(var j=0;j<NT;j++){if(LAB.tel[j][2])h2.fillRect(gx(j),6,Math.max(1,(W-m)/NT),H-24);}
   h2.strokeStyle='#e0cfa8';h2.lineWidth=1;for(var v=0;v<=25;v+=5){h2.beginPath();h2.moveTo(m,gy(v));h2.lineTo(W-6,gy(v));h2.stroke();h2.fillStyle='#6b5535';h2.font='10px sans-serif';h2.fillText(v,2,gy(v)+3);}
   h2.strokeStyle='#e8860c';h2.lineWidth=1;h2.beginPath();for(j=0;j<NT;j++){var sy=(H-18)-(H-30)*(0.5+LAB.tel[j][1]/200)/1.04;j?h2.lineTo(gx(j),sy):h2.moveTo(gx(j),sy);}h2.stroke();
   h2.strokeStyle='#111';h2.lineWidth=1.6;h2.beginPath();for(j=0;j<NT;j++){j?h2.lineTo(gx(j),gy(LAB.tel[j][0]/10)):h2.moveTo(gx(j),gy(LAB.tel[j][0]/10));}h2.stroke();
   if(cur!=null){h2.strokeStyle='#a8281a';h2.lineWidth=2;h2.beginPath();h2.moveTo(gx(cur),4);h2.lineTo(gx(cur),H-16);h2.stroke();}
   h2.fillStyle='#6b5535';h2.fillText('0 s',m,H-4);h2.fillText((NT/10).toFixed(0)+' s',W-34,H-4);h2.fillText('m/s',2,10);}
  function hud(j){var tl=LAB.tel[j]||[0,0,0,0];document.getElementById('hud').textContent=(tl[0]/10*3.6).toFixed(0)+' km/h · dirección '+(tl[1]>0?'→ ':tl[1]<0?'← ':'· ')+Math.abs(tl[1])+'% · '+(tl[2]?'FRENO':tl[3]?'GAS':'—');}
  base();path(r.frames.length);chart(null);hud(0);
  var anim=null,mult=1,t0=0,btn=document.getElementById('pl'),clk=document.getElementById('clk');
  document.getElementById('sp').onclick=function(){mult=mult===1?4:mult===4?10:1;this.textContent='Velocidad ×'+mult;};
  btn.onclick=function(){if(anim){cancelAnimationFrame(anim);anim=null;btn.textContent='▶ Reproducir';return;}btn.textContent='⏸ Pausa';var s=null;
   (function tick(ts){if(s===null)s=ts;var tt=(ts-s)/1000*mult,idx=Math.min(r.frames.length-1,Math.floor(tt*10));base();path(idx);chart(idx);hud(idx);var f=r.frames[idx];g.fillStyle='#a8281a';g.beginPath();g.arc(X(f[0]),Y(f[1]),6,0,6.2832);g.fill();clk.textContent=tt.toFixed(1)+' s';
    if(idx<r.frames.length-1){anim=requestAnimationFrame(tick);}else{anim=null;btn.textContent='▶ Reproducir';}})(performance.now());};
 }catch(e){st.innerHTML='<p class=bad>Error: '+String(e&&e.message||e)+'</p>';log.textContent=String(e&&e.stack||e);}
})();
</script></body></html>`;
fs.writeFileSync(`viewer-${key}.html`, html); console.log('viewer-' + key + '.html', html.length, 'bytes');
