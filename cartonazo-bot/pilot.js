// Piloto de Cartonazo: persecución de punto + límite de velocidad por curvatura.
// Se usa en el simulador (Node) y, copiado a window.__bot, en el navegador local.
(function (root) {
  const DEF = { look0: 5, lookV: 0.55, kp: 2.2, dead: 0.12, latAcc: 8.5, curvLook: 28, brakeMargin: 1.04, offGain: 0.0, discrete: 1 };
  function makePilot(params) {
    const p = Object.assign({}, DEF, params || {});
    let st = 0; // última orden discreta (histéresis)
    return function pilot(T, P) {
      const n = T.n, i = P.idx, v = Math.hypot(P.vx, P.vy);
      const L = Math.max(3, Math.round(p.look0 + p.lookV * v));
      const j = Math.min(n - 1, i + L);
      const tx = T.x[j], ty = T.y[j];
      let err = Math.atan2(ty - P.y, tx - P.x) - P.h;
      while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
      let s = Math.max(-1, Math.min(1, p.kp * err));
      if (p.discrete) { const a = Math.abs(s); if (a > p.dead * (st ? 0.5 : 1)) st = Math.sign(s); else st = 0; s = st; }
      // curvatura por delante
      let kmax = 0;
      for (let k = i; k < Math.min(n - 2, i + p.curvLook); k += 2) {
        let dh = Math.atan2(T.ty[k + 2], T.tx[k + 2]) - Math.atan2(T.ty[k], T.tx[k]);
        while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
        const c = Math.abs(dh) / 2; if (c > kmax) kmax = c;
      }
      const vT = kmax > 1e-4 ? Math.sqrt(p.latAcc / kmax) : 99;
      const brake = v > vT * p.brakeMargin ? 1 : 0;
      return { steer: s, brake, push: brake ? 0 : (v < vT ? 1 : 0), hand: 0 };
    };
  }
  root.CTZ_PILOT = { makePilot, DEF };
  if (typeof module !== 'undefined') module.exports = { makePilot, DEF };
})(typeof window !== 'undefined' ? window : globalThis);
