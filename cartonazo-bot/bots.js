// ===== Cartonazo · Rivales IA (500). Deterministas: mismo resultado en cliente y servidor. =====
// Son rivales IA declarados (se muestran con 🤖 y la etiqueta "IA"). No se hacen pasar por personas.
const BOTS = (function () {
  const CTm = (typeof CT !== 'undefined') ? CT : require('./core.js');
  const B = { N: 500, TOP: 0.90, VER: 2, SHOW: false }; // SHOW: los rivales IA ya no salen en clasificaciones (solo sirven de referencia interna: tiempo de referencia y misiones)
  // --- conductor automático (evita obstáculos, frena antes de curvas) ---
  B.drive = function (T, P, o) {
    const i = P.idx, j = Math.min(T.n - 1, i + o.look);
    let off = 0; const nx = -T.ty[j], ny = T.tx[j];
    for (const ob of T.obs) {
      if (ob.type === 'hay' || Math.abs(ob.i - i) > 60) continue; const dx = ob.x - T.x[i], dy = ob.y - T.y[i]; const along = dx * T.tx[i] + dy * T.ty[i]; if (along < 0 || along > 28) continue;
      const k = Math.min(T.n - 1, i + Math.round(along)); const lo = (ob.x - T.x[k]) * (-T.ty[k]) + (ob.y - T.y[k]) * T.tx[k]; const want = lo > 0 ? lo - ob.r - 1.6 : lo + ob.r + 1.6; if (Math.abs(want) < T.hw + 2) off = want;
    }
    if (T.haz) for (const z of T.haz) { // peligros: ir por el carril libre / rodear el géiser
      if (z.k === 'gey') { if (z.i - i < 0 || z.i - i > 34) continue; off = z.off > 0 ? z.off - z.r - 1.8 : z.off + z.r + 1.8; continue; }
      if (z.b < i || z.a > i + 34) continue; off = -z.side * z.w / 2;
    }
    off += o.lane || 0;
    const tx = T.x[j] + nx * off, ty = T.y[j] + ny * off; let a = Math.atan2(ty - P.y, tx - P.x) - P.h; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    if (!T._dh) { T._dh = new Float32Array(T.n); for (let k = 0; k < T.n - 1; k++) { const h1 = Math.atan2(T.ty[k], T.tx[k]), h2 = Math.atan2(T.ty[k + 1], T.tx[k + 1]); let dh = h2 - h1; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; T._dh[k] = Math.abs(dh); } }
    let maxk = 0; for (let k = i; k < Math.min(T.n - 2, i + 45); k++) if (T._dh[k] > maxk) maxk = T._dh[k];
    const vsafe = Math.sqrt(o.K / Math.max(maxk, 0.004)), v = Math.hypot(P.vx, P.vy);
    const brake = v > vsafe + 0.3 ? 1 : 0;
    const K = CTm.PH, wm = Math.min(K.yawMax, K.latCap / Math.max(v, 1.5)), cap = Math.min(1, o.K * 1.08 / Math.max(0.1, v * wm));
    return { steer: Math.max(-cap, Math.min(cap, a * 2.5 - (P.roll > 0.4 ? Math.sign(a) * 0.5 : 0))), brake, push: !brake && v < Math.min(o.pv, vsafe) ? 1 : 0, hand: 0 };
  };
  B.sim = function (T, o, rec) {
    const P = CTm.newPlayer(T), fr = []; o = Object.assign({}, o); let f0 = 0;
    for (let s = 0; s < 120 * 400 && P.state !== 'done'; s++) {
      CTm.step(T, P, B.drive(T, P, o), 1 / 120);
      if (P.falls > f0) { f0 = P.falls; o.K *= 0.88; o.pv *= 0.9; } // aprende: tras caerse va más prudente
      if (rec) while (P.t >= fr.length / CTm.GHZ) fr.push([P.x, P.y, P.h, P.state === 'fall' ? 1 : P.air ? 2 : 0]);
      P.ev.length = 0;
    }
    return { done: P.state === 'done', t: P.t, falls: P.falls, frames: fr };
  };
  B.ARCH = [{ look: 9, K: 4.5, pv: 11 }, { look: 9, K: 5.5, pv: 14 }, { look: 9, K: 6.5, pv: 17 }, { look: 10, K: 7.2, pv: 21 }, { look: 10, K: 7.8, pv: 25 }, { look: 11, K: 8.4, pv: 40 }];
  // tiempo de referencia del día (conductor medio-alto). Cacheado.
  const trefCache = {};
  B.tref = function (day, T) {
    if (trefCache[day]) return trefCache[day];
    T = T || CTm.genTrack(day);
    let best = Infinity;
    for (const o of [B.ARCH[4], B.ARCH[3], B.ARCH[2]]) { const r = B.sim(T, o); if (r.done && r.falls === 0) { best = r.t; break; } if (r.done) best = Math.min(best, r.t); }
    if (!isFinite(best)) best = 90;
    return (trefCache[day] = Math.round(best * 1000) / 1000);
  };
  // --- nombres realistas (generados) ---
  const NOM = 'Lucía,Hugo,Martina,Mateo,Sofía,Leo,Julia,Daniel,Paula,Pablo,Valeria,Álvaro,Emma,Manuel,Carla,Adrián,Sara,Mario,Noa,Diego,Alba,Javier,Carmen,Marcos,Lola,Sergio,Irene,Raúl,Elena,Iván,Laura,Rubén,Claudia,Óscar,Marta,Jorge,Ana,Alejandro,Nerea,David,Andrea,Carlos,Patricia,Héctor,Rocío,Gonzalo,Cristina,Fernando,Inés,Íker,Aitana,Unai,Ane,Pau,Jana,Arnau,Núria,Xabier,Uxía,Brais,Antía,Miguel,Bea,Toni,Pili,Juanjo,Merche,Quique,Charo,Paco,Rafa,Nacho,Luis,Vera,Gael,Bruno,Olivia,Nico,Abril,Thiago,Camila,Santi,Valentina,Joaquín,Renata,Matías,Ximena,Emilio,Pilar,Tomás,Lorena,Ismael,Silvia,Ángel,Eva,Samuel,Nora,Víctor,Ainhoa,Rodrigo,Celia,Alonso,Gabriela,Esteban,Natalia'.split(',');
  const APE = 'García,Martínez,López,Sánchez,Pérez,Gómez,Martín,Jiménez,Ruiz,Hernández,Díaz,Moreno,Muñoz,Álvarez,Romero,Alonso,Gutiérrez,Navarro,Torres,Domínguez,Vázquez,Ramos,Gil,Ramírez,Serrano,Blanco,Molina,Morales,Suárez,Ortega,Delgado,Castro,Ortiz,Rubio,Marín,Sanz,Núñez,Iglesias,Medina,Garrido,Cortés,Castillo,Santos,Lozano,Guerrero,Cano,Prieto,Méndez,Cruz,Calvo,Gallego,Vidal,León,Márquez,Herrera,Peña,Flores,Cabrera,Campos,Vega,Fuentes,Carrasco,Diez,Caballero,Reyes,Nieto,Aguilar,Pascual,Santana,Herrero,Lorenzo,Montero,Hidalgo,Giménez,Ibáñez,Ferrer,Durán,Santiago,Benítez,Mora,Vicente,Vargas,Arias,Carmona,Crespo,Román,Pastor,Soto,Sáez,Velasco,Moya,Soler,Parra,Esteban,Bravo,Gallardo,Rojas,Pardo,Merino,Franco,Espinosa,Izquierdo,Lara,Rivas,Silva,Rivera,Casado,Arroyo,Redondo,Camacho,Rey,Vera,Otero,Luque,Galán,Montes,Ríos,Sierra,Segura,Carrillo,Marcos,Marti,Soriano,Mendoza,Robles,Bernal,Vila,Valero,Palacios,Pereira,Benito,Varela,Andrés,Bermúdez,Mateo,Salazar,Quintero'.split(',');
  const TAG = 'Rueda,Cartón,Bigote,Turbo,Cuesta,Freno,Caja,Bólido,Derrape,Rampa,Celo,Pedal,Rayo,Trueno,Gamba,Torta,Choque,Charco,Piedra,Pino,Curva,Meta,Rasante,Bache,Polvo,Barro,Nieve,Otoño,Monte,Puerto'.split(',');
  const ADJ = 'Veloz,Feroz,Tranqui,Salvaje,Ninja,Pro,Rey,Jefe,Pirata,Fantasma,Total,XL,Turbo,Max,Bestia,Crack,Top,Express,Libre,Sur'.split(',');
  const strip = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  let roster = null;
  B.roster = function () {
    if (roster) return roster;
    const R = CTm.mulberry32(CTm.hash('cartonazo:bots:v1')), pick = a => a[Math.floor(R() * a.length)], seen = new Set(); roster = [];
    const SK = ['clasico', 'clasico', 'clasico', 'salchicha', 'bombero', 'oro'];
    while (roster.length < B.N) {
      const n = pick(NOM), a = pick(APE), st = R(); let nick;
      if (st < 0.26) nick = n + ' ' + a[0] + '.';
      else if (st < 0.42) nick = n + ' ' + a;
      else if (st < 0.56) nick = strip(n).toLowerCase() + '_' + strip(a).toLowerCase().slice(0, 4 + Math.floor(R() * 3)) + (R() < 0.5 ? Math.floor(R() * 99) : '');
      else if (st < 0.7) nick = pick(TAG) + pick(ADJ) + (R() < 0.4 ? Math.floor(70 + R() * 40) % 100 : '');
      else if (st < 0.82) nick = strip(n) + pick(TAG) + (R() < 0.6 ? Math.floor(R() * 999) : '');
      else if (st < 0.92) nick = strip(n).toLowerCase() + '.' + strip(pick(TAG)).toLowerCase();
      else nick = strip(n).toUpperCase().slice(0, 3) + strip(a).toUpperCase().slice(0, 3) + Math.floor(R() * 99);
      nick = nick.slice(0, 16); if (seen.has(nick.toLowerCase())) continue; seen.add(nick.toLowerCase());
      // habilidad: pocos muy buenos, la mayoría en la media, cola de lentos
      const u = R(), skill = Math.pow(u, 0.55);
      const factor = B.TOP + (1 - skill) * 0.62 + Math.pow(1 - skill, 3) * 0.35;
      const k = roster.length;
      roster.push({ id: 'ia' + String(k).padStart(3, '0'), nick, bot: true, skin: pick(SK), factor: Math.round(factor * 1e4) / 1e4, act: 0.38 + R() * 0.57, cons: 0.012 + R() * 0.035, risk: 0.03 + R() * 0.09, lane: (R() - 0.5) * 1.6 });
    }
    return roster;
  };
  B.byId = id => B.roster().find(r => r.id === id);
  // resultado de cada rival en un día (o null si ese día no corrió)
  // upto: segundos del día (hora de Madrid) hasta los que mostrar; cada rival "baja" a su hora
  B.dayResults = function (day, tref, upto) {
    const out = [];
    for (const r of B.roster()) {
      const R = CTm.mulberry32(CTm.hash(day + ':' + r.id));
      if (R() > r.act) continue;
      const h = R(), at = Math.floor((h < 0.1 ? h / 0.1 * 7 : h < 0.25 ? 7 + (h - 0.1) / 0.15 * 7 : h < 0.52 ? 14 + (h - 0.25) / 0.27 * 4 : 18 + (h - 0.52) / 0.48 * 5.95) * 3600);
      if (upto != null && at > upto) continue;
      const g = (R() + R() + R() - 1.5) * 0.8; // ~normal
      let f = r.factor * (1 + g * r.cons);
      if (R() < r.risk) f += 0.05 + R() * 0.22; // día malo: caída o choque
      out.push({ id: r.id, nick: r.nick, skin: r.skin, bot: true, t: Math.round(tref * f * 1000) / 1000 });
    }
    return out;
  };
  // fantasma de un rival: se simula el arquetipo más parecido y se ajusta al tiempo exacto
  const archCache = {};
  B.ghost = function (day, id, t, T) {
    const r = B.byId(id); if (!r) return null; T = T || CTm.genTrack(day);
    const sims = archCache[day] || (archCache[day] = B.ARCH.map(o => B.sim(T, o, true)).filter(s => s.done));
    if (!sims.length) return null;
    let best = sims[0]; for (const s of sims) if (Math.abs(s.t / t - 1) < Math.abs(best.t / t - 1)) best = s;
    const sc = best.t / t, out = [], n = Math.ceil(t * CTm.GHZ) + 1;
    for (let k = 0; k < n; k++) { const g = CTm.ghostAt(best.frames, k / CTm.GHZ * sc); const off = r.lane * Math.min(1, k / 30); out.push([g.x - Math.sin(g.h) * off, g.y + Math.cos(g.h) * off, g.h, g.flag]); }
    return out;
  };
  return B;
})();
if (typeof module !== 'undefined') module.exports = BOTS;
