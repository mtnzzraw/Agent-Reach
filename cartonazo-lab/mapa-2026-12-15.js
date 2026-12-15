// MAPA DE HOY · 2026-12-15 · Cala de los Islotes (COSTA E ISLOTES)
// Copia sin modificar de ct-core.js (= app.js real, v=6f180f6f): definición de la etapa (L1086-1108) y su asignación al día (L1227).
// 'seq' = tramos del autor: l = recta (m) · r = radio (m) · a = ángulo (grados) · d = sentido (1/-1) · s = pendiente · crest/ramp/puente/zone = elementos.
// CT.genTrack (generador-pista.js) convierte esta lista en la pista de 1729 puntos, con obstáculos, vallas y checkpoints.

CT.STAGE_DRAFTS = {
  islotes: { name: 'Cala de los Islotes', theme: 'playa', tag: 'COSTA E ISLOTES', d: 'Bajas el acantilado, cruzas los islotes por puentes de piedra y terminas en la playa.', hw: 4.3, margin: 3.0, barrier: 'neumaticos', wave: 0,
    decor: { pianos: true, gradas: [0.5], banistas: [0.82, 0.975] },
    seq: [
      // acantilado: salida rápida con rasante y tres horquillas pegadas a la roca
      { l: 50, s: 0.1 }, { r: 60, a: 35, d: 1, s: 0.11 }, { l: 45, s: 0.12, crest: true }, { r: 45, a: 60, d: -1, s: 0.09 }, { l: 30, s: 0.06 },
      { r: 11, a: 175, d: 1, s: 0.045 }, { l: 32, s: 0.09 }, { r: 11, a: 175, d: -1, s: 0.045 }, { l: 32, s: 0.09 }, { r: 11, a: 175, d: 1, s: 0.045 },
      // ladera: chicane y curva que se estrecha
      { r: 80, a: 35, d: -1, s: 0.1 }, { l: 45, s: 0.11 }, { r: 24, a: 45, d: -1, s: 0.08 }, { l: 4, s: 0.08 }, { r: 24, a: 45, d: 1, s: 0.08 }, { l: 35, s: 0.1 },
      { r: 18, a: 95, d: -1, s: 0.06, w: 3.3, m: 3.4 }, { l: 25, s: 0.1 }, { r: 55, a: 50, d: 1, s: 0.1 },
      // bajada a la costa con rasante
      { l: 60, s: 0.12, crest: true }, { r: 60, a: 45, d: 1, s: 0.09 }, { r: 50, a: 50, d: -1, s: 0.06 }, { l: 25, s: 0.04 },
      // islotes: casi llano, agua a ~5 m de cada lado, puentes de piedra
      { r: 38, a: 45, d: 1, s: 0.004, zone: 'islas' }, { l: 30, s: 0.003, zone: 'islas', puente: true },
      { r: 28, a: 60, d: -1, s: 0.004, zone: 'islas' }, { l: 8, s: 0.004, zone: 'islas' }, { r: 24, a: 45, d: 1, s: 0.004, zone: 'islas' }, { l: 4, s: 0, zone: 'islas' }, { r: 24, a: 45, d: -1, s: 0.004, zone: 'islas' },
      { l: 36, s: 0.003, zone: 'islas', puente: true }, { r: 40, a: 70, d: 1, s: 0.004, zone: 'islas' }, { l: 15, s: 0.004, zone: 'islas' }, { r: 20, a: 80, d: -1, s: 0.004, zone: 'islas' },
      { l: 28, s: 0.003, zone: 'islas', puente: true }, { r: 45, a: 45, d: 1, s: 0.004, zone: 'islas' }, { l: 15, s: 0.004, zone: 'islas' }, { r: 18, a: 100, d: -1, s: 0.004, zone: 'islas' }, { l: 34, s: 0.003, zone: 'islas', puente: true }, { r: 40, a: 50, d: 1, s: 0.004, zone: 'islas' },
      // subida corta al cabo
      { l: 40, s: -0.06 }, { r: 38, a: 60, d: -1, s: -0.04 }, { l: 25, s: -0.03 },
      // bajada final por la playa: curvas rápidas y salto en la rampa
      { l: 35, s: 0.04 }, { r: 70, a: 40, d: 1, s: 0.03 }, { l: 45, s: 0.02, ramp: true }, { r: 55, a: 50, d: -1, s: 0.01 }, { r: 60, a: 40, d: 1, s: 0 }, { l: 30, s: 0 }
    ] }
};

CT.STAGES['2026-12-15'] = CT.STAGE_DRAFTS.islotes; // adelantada del 17/12 al 15/12 (David 14/12 23:00)
