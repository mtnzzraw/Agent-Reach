const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'app.js'),'utf8').split('\n').slice(0,1091).join('\n');
const CT=new Function('module',src+'\nreturn CT;')({exports:{}});
const day='2026-12-14',T=CT.genTrack(day);
for(const f of fs.readdirSync('ghosts').filter(f=>/^\d_/.test(f)).sort()){
  const g=JSON.parse(fs.readFileSync('ghosts/'+f)); const codes=CT.decodeInputs(g.i,120*600);
  const P=CT.newPlayer(T); let hand=0,grass=0,brake=0,air=0,off=[],vsum=0,n=0,tog=0,prev=-1,full=0;
  for(const c of codes){ if(P.state==='done')break; const q=CT.decInp(c); CT.step(T,P,q,CT.DT); P.ev.length=0; if(c!==prev){tog++;prev=c;}
    if(q.hand)hand++; if(q.brake)brake++; if(P.surf==='grass')grass++; if(P.air)air++; vsum+=Math.hypot(P.vx,P.vy);n++;
    const i=P.idx,d=(P.x-T.x[i])*-T.ty[i]+(P.y-T.y[i])*T.tx[i]; off.push(Math.abs(d)); if(Math.abs(q.steer)>0.99)full++; }
  off.sort((a,b)=>a-b);
  console.log(f.padEnd(24),'t',P.t.toFixed(3),'done',P.done,'falls',P.falls,'pasos',codes.length,'| mano',(hand*CT.DT).toFixed(1)+'s','freno',(brake*CT.DT).toFixed(1)+'s','hierba',(grass*CT.DT).toFixed(1)+'s','aire',(air*CT.DT).toFixed(1)+'s','vmedia',(vsum/n).toFixed(1),'|d| med',off[off.length>>1].toFixed(1),'p90',off[Math.floor(off.length*.9)].toFixed(1),'giros',tog,'steer±1',(full*CT.DT).toFixed(0)+'s');
}
console.log('ancho calzada',T.hw.toFixed(1),'valla',(T.hw+T.margin).toFixed(1));
