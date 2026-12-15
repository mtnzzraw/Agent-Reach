// Piloto de Cartonazo: persecución de punto + límite de velocidad por curvatura.
// Se usa en el simulador (Node) y, copiado a window.__bot, en el navegador local.
(function (root) {
  const DEF = { look0: 5, lookV: 0.55, kp: 2.2, dead: 0.12, latAcc: 8.5, curvLook: 60, decel: 8, brakeMargin: 1.04, offGain: 0.0, discrete: 1, knot: 12 };
  function makePilot(params) {
    const p = Object.assign({}, DEF, params || {});
    let st = 0; // última orden discreta (histéresis)
    return function pilot(T, P) {
      const n = T.n, i = P.idx, v = Math.hypot(P.vx, P.vy);
      const L = Math.max(3, Math.round(p.look0 + p.lookV * v));
      const j = Math.min(n - 1, i + L);
      let tx = T.x[j], ty = T.y[j];
      if (p.line) { // trazada: desplazamiento lateral interpolado entre nudos
        const f = j / p.knot, a = Math.min(p.line.length - 1, Math.floor(f)), b = Math.min(p.line.length - 1, a + 1), u = f - a;
        const off = p.line[a] * (1 - u) + p.line[b] * u; tx += -T.ty[j] * off; ty += T.tx[j] * off;
      }
      let err = Math.atan2(ty - P.y, tx - P.x) - P.h;
      while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
      let s = Math.max(-1, Math.min(1, p.kp * err));
      if (p.discrete) { const a = Math.abs(s); if (a > p.dead * (st ? 0.5 : 1)) st = Math.sign(s); else st = 0; s = st; }
      // perfil de frenada: v permitida en cada punto por delante = sqrt(vCurva^2 + 2*a*dist)
      let vlim = 99;
      for (let k = i; k < Math.min(n - 2, i + p.curvLook); k += 2) {
        let dh = Math.atan2(T.ty[k + 2], T.tx[k + 2]) - Math.atan2(T.ty[k], T.tx[k]);
        while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
        const c = Math.abs(dh) / 2; if (c < 1e-4) continue;
        const vc = Math.sqrt(p.latAcc / c), vk = Math.sqrt(vc * vc + 2 * p.decel * (k - i));
        if (vk < vlim) vlim = vk;
      }
      const fk = Math.min(n - 1, i) / p.knot, ka = Math.floor(fk), kb = ka + 1, ku = fk - ka;
      const vs = p.vs ? (p.vs[Math.min(p.vs.length - 1, ka)] * (1 - ku) + p.vs[Math.min(p.vs.length - 1, kb)] * ku) : 1;
      const hand = p.hs && p.hs[Math.min(p.hs.length - 1, ka)] ? 1 : 0;
      const vT = vlim * vs;
      const brake = v > vT * p.brakeMargin ? 1 : 0;
      return { steer: s, brake, push: brake ? 0 : (v < vT ? 1 : 0), hand: hand };
    };
  }
  root.CTZ_PILOT = { makePilot, DEF };
  if (typeof module !== 'undefined') module.exports = { makePilot, DEF };
})(typeof window !== 'undefined' ? window : globalThis);
