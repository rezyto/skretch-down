/* Skretch Down — modelos para projetos novos (Vazio, Divisão com medidas, Estúdio, T1, T2, Moradia).
   As plantas são listas de coordenadas (medidas interiores, em metros) que viram paredes com K.walls,
   tal como a ferramenta Parede. Paredes exteriores de 25 cm para fora do contorno; divisórias de 11 cm.
   Os vãos de porta ficam abertos (troços que param antes). Carregar depois de kernel.js e walls.js. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('../kernel/walls.js') : root.Kernel;
  const EXT_T = 0.25, INT_T = 0.11, FLOOR = '#d9c7a7';

  // áreas úteis: Estúdio ≈ 30 m², T1 = 48 m², T2 = 72 m², Moradia T3 em L = 115 m² (quartos ≥ 10,5 m², RGEU)
  // outline (opcional): contorno interior em L/polígono; sem ele, retângulo w × d
  const PLANS = {
    estudio: {name: 'Estúdio', w: 6, d: 5, rooms: 'Sala-quarto · cozinha · WC', parts: [
      [[4.2, 4.1], [4.2, 3.2], [6, 3.2]],
    ]},
    t1: {name: 'Casa T1', w: 8, d: 6, rooms: 'Quarto · sala · cozinha · WC', parts: [
      [[3.4, 0], [3.4, 2.6]],
      [[0, 3.6], [3.4, 3.6]],
      [[2.0, 4.5], [2.0, 6]],
    ]},
    t2: {name: 'Casa T2', w: 10, d: 7.2, rooms: '2 quartos · sala · cozinha · WC', parts: [
      [[0, 3.6], [2.1, 3.6]],
      [[3, 0], [3, 3.6], [5.1, 3.6]],
      [[6, 0], [6, 3.6]],
      [[0, 4.8], [1.4, 4.8]],
      [[2.2, 4.8], [4.0, 4.8]],
      [[2.4, 4.8], [2.4, 7.2]],
    ]},
    moradia: {name: 'Moradia T3', w: 13, d: 10, rooms: '3 quartos · sala · cozinha · 2 WC', outline: [[0, 0], [13, 0], [13, 7], [8, 7], [8, 10], [0, 10]], parts: [
      [[0, 3.6], [1.8, 3.6]],
      [[2.7, 3.6], [8, 3.6], [8, 0]],
      [[4, 0], [4, 3.6]],
      [[8, 4.4], [8, 7]],
      [[10.5, 0], [10.5, 2.6]],
      [[0, 6.2], [2.4, 6.2]],
      [[3.2, 6.2], [4, 6.2], [4, 10]],
    ]},
  };

  const at = (x, z, ox, oz) => [x - ox, 0, z - oz];

  function paintFloor(m) {
    m.f.forEach(f => { if (f.o.every(i => Math.abs(m.v[i][1]) < 1e-6) && K.faceNormal(m, f)[1] > 0.5) f.c = FLOOR; });
  }

  // divisão retangular: w × d interiores, altura h, espessura t. Centrada na origem.
  function room(w, d, h, t, opts = {}) {
    const m = opts.model || K.create();
    w = +w; d = +d; h = +h; t = t == null ? EXT_T : +t;
    if (!(w >= 0.3 && d >= 0.3 && w <= 200 && d <= 200)) return {ok: false, reason: 'A largura e o comprimento têm de estar entre 0,30 e 200 m.'};
    if (!(h >= 0.3 && h <= 30)) return {ok: false, reason: 'O pé-direito tem de estar entre 0,30 e 30 m.'};
    if (!(t >= 0.02 && t <= 1)) return {ok: false, reason: 'A parede tem de ter entre 0,02 e 1 m.'};
    const ox = w / 2, oz = d / 2;
    const r = K.walls(m, [at(0, 0, ox, oz), at(w, 0, ox, oz), at(w, d, ox, oz), at(0, d, ox, oz)], {thickness: t, height: h, align: 'outside', closed: true});
    if (!r.ok) return r;
    paintFloor(m);
    return {ok: true, model: m};
  }

  // contorno qualquer (medidas interiores), paredes exteriores para fora
  function outline(P, h, t) {
    const m = K.create(), ox = P.w / 2, oz = P.d / 2;
    const r = K.walls(m, P.outline.map(([x, z]) => at(x, z, ox, oz)), {thickness: t, height: h, align: 'outside', closed: true});
    if (!r.ok) return r;
    return {ok: true, model: m};
  }

  function plan(key, h = 2.7) {
    const P = Object.prototype.hasOwnProperty.call(PLANS, key) ? PLANS[key] : null; if (!P) return {ok: false, reason: 'Modelo desconhecido'};
    const base = P.outline ? outline(P, h, EXT_T) : room(P.w, P.d, h, EXT_T); if (!base.ok) return base;
    const m = base.model, ox = P.w / 2, oz = P.d / 2;
    for (const pl of P.parts) {
      const r = K.walls(m, pl.map(([x, z]) => at(x, z, ox, oz)), {thickness: INT_T, height: h, align: 'center', closed: false});
      if (!r.ok) return {ok: false, reason: P.name + ': ' + r.reason};
    }
    paintFloor(m);
    m.meta.settings = Object.assign({}, m.meta.settings, {wallHeight: h});
    return {ok: true, model: m};
  }

  const api = {PLANS, room, plan, EXT_T, INT_T};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SkretchPlans = api;
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this);
