// Exporta el mapa de una etapa (curvas, vallas, calzada, obstáculos, checkpoints...) a JSON + SVG, usando CT.genTrack original.
// Uso: node export-map.js [YYYY-MM-DD ...]   → mapa-<día>.json, mapa-<día>.svg
const fs = require('fs'); const CT = require('./ct-core.js');
const days = process.argv.slice(2).length ? process.argv.slice(2) : ['2026-12-15'];
const r = (a, d = 2) => Array.from(a, v => +v.toFixed(d));
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
for (const day of days) {
  const T = CT.genTrack(day), S = CT.STAGES[day] || {}, n = T.n, HB = CT.hbOn(T) ? CT.HB : 0;
  const hd = i => Math.atan2(T.ty[i], T.tx[i]);
  // tramos del generador (T.pieces): tipo, rango de índices, radio/ángulo y giro REAL medido (+ = izquierda, − = derecha)
  const tramos = T.pieces.map((p, k) => { const a = hd(Math.max(0, p.start)), b = hd(Math.min(n - 1, p.end)), giro = wrapA(b - a) * 180 / Math.PI;
    const o = { n: k, tipo: p.type, desde: p.start, hasta: p.end, largo_m: p.len, radio_m: p.radius != null ? +(+p.radius).toFixed(1) : null, giro_grados: +giro.toFixed(1), sentido: Math.abs(giro) < 3 ? 'recto' : giro > 0 ? 'izq' : 'der', pendiente: p.s != null ? p.s : null };
    for (const f of ['zone', 'puente', 'tunnel', 'river', 'crest', 'ramp']) if (p[f]) o[f] = p[f]; return o; });
  const curvas = tramos.filter(t => t.tipo === 'curve').map((t, k) => ({ curva: k + 1, ...t }));
  const edge = (arr, sg, extra = 0) => Array.from({ length: n }, (_, i) => [+(T.x[i] - T.ty[i] * sg * (arr[i] + extra)).toFixed(2), +(T.y[i] + T.tx[i] * sg * (arr[i] + extra)).toFixed(2)]);
  const out = { key: day, nombre: S.name || null, tag: S.tag || null, descripcion: S.d || null, tipo: T.type, tema: T.theme.name, build: 'fd758101', trackSig: CT.trackSig(T),
    n, inicio: T.startIdx, meta: T.finish, checkpoints: T.cps, rampas: T.ramps, crestas: T.crests, semiancho_hw: T.hw, margen: T.margin, hbOn: CT.hbOn(T), wallDrag: T.wallDrag || 0,
    nota: 'Un punto por metro. Izquierda = normal (-ty, tx). calzada = |d| <= hwA; valla física = |d| <= limA (+HB si hbOn: la valla se dibuja en limA+HB). giro_grados: + izquierda, − derecha.',
    curvas, tramos, x: r(T.x), y: r(T.y), alt: r(T.alt), slope: r(T.slope, 4), hwA: r(T.hwA), limA: r(T.limA),
    calzada_izq: edge(T.hwA, 1), calzada_der: edge(T.hwA, -1), valla_izq: edge(T.limA, 1, HB), valla_der: edge(T.limA, -1, HB),
    obstaculos: T.obs.map(q => ({ i: q.i, type: q.type, x: +q.x.toFixed(2), y: +q.y.toFixed(2), r: q.r })), puentes: T.puentes || [], charcos: (T.puddles || []).length, peligros: T.haz || [], piano_curvas: (() => { const o = []; let s = null; for (let i = 0; i < n; i++) { const v = T.kerb ? T.kerb[i] : 0; if (v && s == null) s = [i, v]; if ((!v || v !== (s && s[1])) && s) { o.push({ desde: s[0], hasta: i - 1, lado: s[1] > 0 ? 'izq' : 'der' }); s = v ? [i, v] : null; } } return o; })() };
  fs.writeFileSync(`mapa-${day}.json`, JSON.stringify(out));
  // SVG
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9; for (const e of [...out.valla_izq, ...out.valla_der]) { mnx = Math.min(mnx, e[0]); mxx = Math.max(mxx, e[0]); mny = Math.min(mny, e[1]); mxy = Math.max(mxy, e[1]); }
  const W = 1000, sc = (W - 60) / Math.max(mxx - mnx, mxy - mny), X = x => 30 + (x - mnx) * sc, Y = y => 30 + (mxy - y) * sc, H = Math.ceil(30 + (mxy - mny) * sc + 30);
  const pl = (pts, col, w, dash) => `<polyline fill="none" stroke="${col}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''} points="${pts.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}"/>`;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fffdf8"/>`;
  svg += pl(out.valla_izq, '#a8281a', 1.6) + pl(out.valla_der, '#a8281a', 1.6) + pl(out.calzada_izq, '#c8a77a', 1) + pl(out.calzada_der, '#c8a77a', 1) + pl(Array.from({ length: n }, (_, i) => [T.x[i], T.y[i]]), '#8a6d3b', 1, '4 4');
  for (const o of out.obstaculos) svg += `<circle cx="${X(o.x).toFixed(1)}" cy="${Y(o.y).toFixed(1)}" r="${Math.max(1.5, o.r * sc).toFixed(1)}" fill="#e8b84a" stroke="#8a6d3b" stroke-width=".5"/>`;
  for (const c of curvas) { const i = Math.round((c.desde + c.hasta) / 2), off = (c.sentido === 'izq' ? -1 : 1) * 0; svg += `<text x="${(X(T.x[i]) + 6).toFixed(1)}" y="${(Y(T.y[i]) - 6).toFixed(1)}" font-size="11" font-family="sans-serif" fill="#1f5fd0">C${c.curva}${c.sentido === 'izq' ? '↰' : '↱'}${Math.abs(Math.round(c.giro_grados))}°/R${c.radio_m}</text>`; }
  for (const [k, c] of T.cps.entries()) svg += `<rect x="${X(T.x[c]) - 5}" y="${Y(T.y[c]) - 5}" width="10" height="10" fill="#111"/><text x="${X(T.x[c]) + 8}" y="${Y(T.y[c]) + 4}" font-size="12" font-family="sans-serif">CP${k + 1}</text>`;
  svg += `<rect x="${X(T.x[T.startIdx]) - 5}" y="${Y(T.y[T.startIdx]) - 5}" width="10" height="10" fill="#1d6b2f"/><text x="${X(T.x[T.startIdx]) + 8}" y="${Y(T.y[T.startIdx]) + 4}" font-size="12" font-family="sans-serif" fill="#1d6b2f">SALIDA</text>`;
  svg += `<rect x="${X(T.x[T.finish]) - 5}" y="${Y(T.y[T.finish]) - 5}" width="10" height="10" fill="#a8281a"/><text x="${X(T.x[T.finish]) + 8}" y="${Y(T.y[T.finish]) + 4}" font-size="12" font-family="sans-serif" fill="#a8281a">META</text>`;
  svg += `<text x="12" y="16" font-size="13" font-family="sans-serif" fill="#2a1a0c">${day} · ${out.nombre} · rojo = vallas · beige = calzada · amarillo = obstáculos · azul = curvas</text></svg>`;
  fs.writeFileSync(`mapa-${day}.svg`, svg);
  console.log(`${day} · ${out.nombre} · curvas ${curvas.length} · tramos ${tramos.length} · obstáculos ${out.obstaculos.length} · piano ${out.piano_curvas.length} · json ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
}
