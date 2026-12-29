/* Skretch Down — modelos para projetos novos (Vazio, Divisão com medidas, Estúdio, T1, T2, Moradia).
   As plantas são listas de coordenadas (medidas interiores, em metros) que viram paredes inteligentes
   (K.sw.addPath), tal como a ferramenta Parede. Paredes exteriores de 25 cm para fora do contorno; divisórias de 11 cm.
   Cada divisória é contínua e as portas e janelas são objetos da Biblioteca, por isso andam com a parede. Carregar depois de kernel/smartwalls.js. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('../kernel/smartwalls.js') : root.Kernel;
  const lib = () => (typeof module !== 'undefined' && module.exports) ? require('../library/library.js') : root.Library;
  const EXT_T = 0.25, INT_T = 0.11, FLOOR = '#d9c7a7';

  // áreas úteis: Estúdio ≈ 30 m², T1 = 48 m², T2 = 72 m², Moradia T3 em L = 115 m² (quartos ≥ 10 m²)
  // outline (opcional): contorno interior em L/polígono; sem ele, retângulo w × d
// walls: divisórias; doors/windows: [x, z, largura?] sobre a parede; wc = porta de 0,70; names: nome de cada divisão, no ponto dado
  const PLANS = {
    estudio: {name: 'Estúdio', w: 6, d: 5, rooms: 'Sala-quarto · cozinha · WC',
      walls: [[[4.2, 5], [4.2, 3.2], [6, 3.2]]],
      doors: [[4.2, 4.35, 0.7]], entry: [2.8, 5],
      windows: [[0, 2.4, 1.6], [1.8, 0, 1.4], [4.8, 0, 1.2, 'coz'], [6, 4.1, 0, 'wc']],
      names: [['Sala, quarto e cozinha', 2, 2], ['WC', 5, 4]]},
    t1: {name: 'Casa T1', w: 8, d: 6, rooms: 'Quarto · sala · cozinha · WC',
      walls: [[[3.4, 0], [3.4, 3.6], [0, 3.6]], [[2, 3.6], [2, 6]]],
      doors: [[3.4, 3.0], [2, 4.15, 0.7]], entry: [2.8, 6],
      windows: [[0, 1.8, 1.4], [8, 4, 1.8], [6, 6, 1.6], [6.4, 0, 1.2, 'coz'], [0, 4.9, 0, 'wc']],
      names: [['Quarto', 1.5, 1.5], ['Sala e cozinha', 6, 3], ['WC', 1, 5]]},
    t2: {name: 'Casa T2', w: 10, d: 7.2, rooms: '2 quartos · sala · cozinha · WC',
      walls: [[[0, 3.6], [6, 3.6], [6, 0]], [[3, 0], [3, 3.6]], [[0, 4.8], [4, 4.8]], [[2.4, 4.8], [2.4, 7.2]]],
      doors: [[2.4, 3.6], [5.4, 3.6], [1.8, 4.8, 0.7]], entry: [4.8, 7.2],
      windows: [[1.5, 0, 1.4], [4.5, 0, 1.4], [8, 0, 1.2, 'coz'], [10, 5.2, 1.8], [7.6, 7.2, 1.8], [0, 6, 0, 'wc']],
      names: [['Quarto 1', 1.5, 1.8], ['Quarto 2', 4.5, 1.8], ['Sala e cozinha', 8, 5], ['WC', 1.2, 6]]},
    moradia: {name: 'Moradia T3', w: 13, d: 10, rooms: '3 quartos · sala · cozinha · 2 WC', outline: [[0, 0], [13, 0], [13, 7], [8, 7], [8, 10], [0, 10]],
      walls: [[[0, 3.6], [8, 3.6]], [[8, 0], [8, 7]], [[4, 0], [4, 3.6]], [[0, 6.2], [4, 6.2], [4, 10]], [[2, 3.6], [2, 6.2]], [[10.5, 0], [10.5, 2.6], [13, 2.6]]],
      doors: [[3, 3.6], [5, 3.6], [3, 6.2], [2, 4.9, 0.7], [8, 4.5], [10.5, 1.6, 0.7]], entry: [5.1, 10],
      windows: [[2, 0, 1.4], [6, 0, 1.4], [0, 8.1, 1.4], [6.8, 10, 1.6], [13, 4.8, 1.2, 'coz'], [10.5, 7, 1.4, 'jardim'], [0, 4.9, 0, 'wc'], [13, 1.3, 0, 'wc']],
      names: [['Quarto 1', 2, 1.8], ['Quarto 2', 6, 1.8], ['Quarto 3', 2, 8], ['Sala', 6, 8], ['Cozinha', 10, 5], ['WC 1', 1, 5], ['WC 2', 12, 1]]},
  };
  const DOOR = 0.8, DOOR_H = 2.0, MIN_H = 2.2;
  // parts: as divisórias com o intervalo de cada porta (miniatura da galeria e paredes baixas de mais para portas)
  Object.values(PLANS).forEach(P => {
    P.parts = [];
    P.walls.forEach(pl => {
      let cur = [pl[0]];
      for (let i = 0; i + 1 < pl.length; i++) {
        const a = pl[i], b = pl[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = d => [+(a[0] + u[0] * d).toFixed(4), +(a[1] + u[1] * d).toFixed(4)];
        P.doors.map(([x, z, w]) => ({d: (x - a[0]) * u[0] + (z - a[1]) * u[1], off: Math.abs((x - a[0]) * u[1] - (z - a[1]) * u[0]), w: w || DOOR})).filter(q => q.off < 1e-6 && q.d > 0 && q.d < l).sort((p, q) => p.d - q.d)
          .forEach(q => { cur.push(at(q.d - q.w / 2)); P.parts.push(cur); cur = [at(q.d + q.w / 2)]; });
        cur.push(b);
      }
      P.parts.push(cur);
    });
  });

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
    const r = K.sw.addPath(m, [at(0, 0, ox, oz), at(w, 0, ox, oz), at(w, d, ox, oz), at(0, d, ox, oz)], {t: t, h, al: 'outside'}, true);
    if (!r.ok) return r;
    paintFloor(m);
    return {ok: true, model: m};
  }

  // contorno qualquer (medidas interiores), paredes exteriores para fora
  function outline(P, h, t) {
    const m = K.create(), ox = P.w / 2, oz = P.d / 2;
    const r = K.sw.addPath(m, P.outline.map(([x, z]) => at(x, z, ox, oz)), {t: t, h, al: 'outside'}, true);
    if (!r.ok) return r;
    return {ok: true, model: m};
  }

  // porta ou janela da Biblioteca no ponto p (na linha da parede). front: 'in' vira a frente para dentro de casa (janelas), 'out' para fora (entrada)
  function opening(m, id, params, p, front) {
    const it = lib() && lib().get(id); if (!it) return {ok: false, reason: 'Falta «' + id + '» na Biblioteca.'};
    const full = {}; (it.params || []).forEach(q => { full[q.key] = params[q.key] != null ? params[q.key] : q.default; });
    let q = null; for (const s of K.sw.list(m)) { const w = K.sw.info(m, s), x = p[0] - w.a[0], z = p[2] - w.a[1], d = x * w.dir[0] + z * w.dir[2]; if (Math.abs(x * w.nL[0] + z * w.nL[2]) < 1e-6 && d > 0 && d < w.len) q = w; }
    if (!q) return {ok: false, reason: 'Não há parede para «' + it.name + '».'};
    // paredes de fora: a linha é a face interior, a espessura fica do lado do alinhamento
    const out = q.al === 'left' ? 1 : -1, side = front === 'in' ? -out : out, n = q.nL.map(k => k * side), off = q.al === 'center' ? q.t / 2 : side === out ? q.t : 0;
    const key = JSON.stringify(full); let def = Object.keys(m.defs).find(k => m.defs[k].gen === id && JSON.stringify(m.defs[k].params || {}) === key);
    if (!def) { const b = it.build(full); def = K.defFromGeo(m, {name: it.name, cat: it.cat, geo: b.geo, params: full, gen: id, cut: b.cut}); }
    const i = K.place(m, def, K.M4.multiply(K.M4.translation(p[0] + n[0] * off, 0, p[2] + n[2] * off), K.M4.rotationY(Math.atan2(n[0], n[2])))), r = K.openingForInst(m, i);
    return r.ok ? r : {ok: false, reason: it.name + ': ' + r.reason};
  }

  function plan(key, h = 2.7) {
    const P = Object.prototype.hasOwnProperty.call(PLANS, key) ? PLANS[key] : null; if (!P) return {ok: false, reason: 'Modelo desconhecido'};
    const base = P.outline ? outline(P, h, EXT_T) : room(P.w, P.d, h, EXT_T); if (!base.ok) return base;
    const m = base.model, ox = P.w / 2, oz = P.d / 2, bad = r => ({ok: false, reason: P.name + ': ' + r.reason}), full = h >= MIN_H;
    for (const pl of full ? P.walls : P.parts) {
      const r = K.sw.addPath(m, pl.map(([x, z]) => at(x, z, ox, oz)), {t: INT_T, h, al: 'center'}, false);
      if (!r.ok) return bad(r);
    }
    paintFloor(m);
    if (full) {
      const L = P.doors.map(([x, z, w]) => ['porta-simples', {width: w || DOOR, height: DOOR_H, depth: 0.13}, x, z, 'out']);
      L.push(['porta-entrada', {width: 0.9, height: 2.1}, P.entry[0], P.entry[1], 'out']);
      P.windows.forEach(([x, z, w, k]) => L.push(k === 'wc' ? ['janela-basculante', {}, x, z, 'in'] : k === 'jardim' ? ['porta-janela', {width: w}, x, z, 'in'] : ['janela-correr', k === 'coz' ? {width: w, height: 1.0, sill: 1.1} : {width: w}, x, z, 'in']));
      for (const [id, prm, x, z, f] of L) { const r = opening(m, id, prm, at(x, z, ox, oz), f); if (!r.ok) return bad(r); }
    }
    const R = K.sw.rooms(m);
    P.names.forEach(([n, x, z]) => { const p = at(x, z, ox, oz), r = R.find(q => K.inRegion([p[0], p[2]], q.poly, q.holes)); if (r) K.sw.nameRoom(m, r.id, n); });
    m.meta.settings = Object.assign({}, m.meta.settings, {wallHeight: h});
    return {ok: true, model: m};
  }

  const api = {PLANS, room, plan, EXT_T, INT_T};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SkretchPlans = api;
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this);
