/* Skretch Down — modelos para projetos novos (Vazio, Divisão com medidas, Estúdio, T1, T2, Moradia).
   As plantas são listas de coordenadas (medidas interiores, em metros) que viram paredes inteligentes
   (K.sw.addPath), tal como a ferramenta Parede. Paredes exteriores de 25 cm para fora do contorno; divisórias de 11 cm.
   Cada divisória é contínua e as portas e janelas são objetos da Biblioteca, por isso andam com a parede. Carregar depois de kernel/smartwalls.js. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('../kernel/levels.js') : root.Kernel;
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
    // casas de dois pisos (v0.6): «up» é o 1.º andar; stair = [x, z] do meio da escada, encostada à parede da direita
    duplex: {name: 'Moradia T3 dois pisos', w: 9, d: 8, area: 140, rooms: '3 quartos em cima · sala · cozinha · 2 WC', outline: [[0, 0], [9, 0], [9, 8], [0, 8]],
      walls: [[[0, 3], [5, 3]], [[5, 0], [5, 8]], [[5, 2.4], [9, 2.4]], [[7, 0], [7, 2.4]]],
      doors: [[2.5, 3], [5, 6.4], [6, 2.4, 0.7], [8, 2.4, 0.7]], entry: [6.2, 8],
      windows: [[0, 5.5, 1.8], [2.5, 8, 1.8], [2.5, 0, 1.2, 'coz'], [0, 1.5, 1.2, 'coz'], [6, 0, 0, 'wc'], [8, 0, 0, 'wc'], [8, 8, 0.8]],
      names: [['Sala', 2, 5], ['Cozinha', 2, 1.5], ['Entrada', 6, 5], ['WC', 6, 1], ['Lavandaria', 8, 1]],
      stair: {at: [9, 5.6], type: 'u', w: 0.9}, roof: {type: 'quatro', pitch: 40, mat: 'telha', chimneys: [{x: -3.4, y: 2, w: 0.6, d: 0.45}]}, porch: {at: [6.2, 8], w: 2.2, d: 1.4},
      up: {outline: [[0, 0], [9, 0], [9, 8], [0, 8]], walls: [[[5, 0], [5, 8]], [[0, 4.1], [5, 4.1]], [[5, 2.9], [9, 2.9]], [[5, 5.9], [7, 5.9], [7, 8]]],
        doors: [[5, 5], [5, 3.5], [6, 2.9], [6, 5.9, 0.7]], windows: [[0, 6.1, 1.4], [2.5, 8, 1.8, 'jardim'], [0, 2, 1.4], [2.5, 0, 1.4], [7, 0, 1.4], [6, 8, 0, 'wc'], [8, 8, 0.8]],
        names: [['Quarto 1', 2, 6], ['Quarto 2', 2, 2], ['Quarto 3', 7, 1.5], ['WC 1.º andar', 6, 7], ['Corredor', 6, 4.4]], balcony: {at: [2.5, 8], w: 3.2, d: 1.2}}},
    garagem: {name: 'Moradia T4 com garagem', w: 13.6, d: 8, area: 176, rooms: '4 quartos · sala · cozinha · 2 WC · garagem', outline: [[0, 0], [10, 0], [10, 1.5], [13.6, 1.5], [13.6, 7.5], [10, 7.5], [10, 8], [0, 8]],
      walls: [[[0, 3.2], [10, 3.2]], [[4.2, 0], [4.2, 3.2]], [[8, 0], [8, 3.2]], [[5.6, 3.2], [5.6, 8]], [[10, 1.5], [10, 7.5]]],
      doors: [[2.1, 3.2], [5.6, 5], [6.6, 3.2], [9, 3.2, 0.7], [10, 3.8]], entry: [6.8, 8],
      windows: [[0, 5.6, 1.8], [2.8, 8, 2], [2.1, 0, 1.2, 'coz'], [6.1, 0, 1.4], [9, 0, 0, 'wc'], [11.8, 7.5, 2.5, 'portao'], [13.6, 4.5, 0, 'wc'], [9, 8, 0.8]],
      names: [['Sala', 2, 5], ['Cozinha', 2, 1.5], ['Entrada', 7, 5], ['Quarto 4', 6, 1.5], ['WC', 9, 1.5], ['Garagem', 12, 4]],
      stair: {at: [10, 5.95], type: 'u', w: 0.9}, roof: {type: 'duas', pitch: 40, mat: 'telha-preta', chimneys: [{x: -5.2, y: 1.2, w: 0.7, d: 0.45}]}, roof0: {type: 'plano', parapet: 0.4},
      up: {outline: [[0, 0], [10, 0], [10, 8], [0, 8]], walls: [[[5.6, 0], [5.6, 8]], [[0, 4.2], [5.6, 4.2]], [[5.6, 3.1], [10, 3.1]], [[5.6, 5.9], [7.9, 5.9], [7.9, 8]]],
        doors: [[5.6, 5.1], [5.6, 3.65], [6.6, 3.1], [6.8, 5.9, 0.7]], windows: [[0, 6.1, 1.4], [2.8, 8, 1.8, 'jardim'], [0, 2.1, 1.4], [2.8, 0, 1.4], [7.8, 0, 1.4], [6.8, 8, 0, 'wc'], [9, 8, 0.8]],
        names: [['Quarto 1', 2, 6], ['Quarto 2', 2, 2], ['Quarto 3', 8, 1.5], ['WC 1.º andar', 7, 7], ['Corredor', 7, 4.5]], balcony: {at: [2.8, 8], w: 3.4, d: 1.2}}}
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

  function paintFloor(m, y = 0) {
    m.f.forEach(f => { if (f.o.every(i => Math.abs(m.v[i][1] - y) < 1e-6) && K.faceNormal(m, f)[1] > 0.5) f.c = FLOOR; });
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

  // portão de garagem seccionado (não está na Biblioteca: vem com a planta)
  const GATE = {name: 'Portão de garagem', cat: 'portas', params: [{key: 'width', default: 2.5}, {key: 'height', default: 2.1}], build(q) {
    const v = [], f = [], box = (x0, x1, y0, y1, z0, z1, c) => { const b = v.length; [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].forEach(p => v.push(p)); [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].forEach(L => f.push({o: L.map(i => i + b), h: [], c})); }, w = q.width / 2, h = q.height, n = 4;
    box(-w, -w + 0.05, 0, h, -0.08, 0.02, '#dcdad4'); box(w - 0.05, w, 0, h, -0.08, 0.02, '#dcdad4'); box(-w + 0.05, w - 0.05, h - 0.05, h, -0.08, 0.02, '#dcdad4');
    for (let i = 0; i < n; i++) box(-w + 0.05, w - 0.05, i * (h - 0.05) / n + 0.004, (i + 1) * (h - 0.05) / n - 0.004, -0.06, -0.02, '#8a8f96');
    return {geo: {v, e: [], f}, cut: {w: q.width, h, sill: 0}}; }};

  // porta ou janela da Biblioteca no ponto p (na linha da parede). front: 'in' vira a frente para dentro de casa (janelas), 'out' para fora (entrada)
  function opening(m, id, params, p, front) {
    const it = id === 'portao-garagem' ? GATE : lib() && lib().get(id); if (!it) return {ok: false, reason: 'Falta «' + id + '» na Biblioteca.'};
    const full = {}; (it.params || []).forEach(q => { full[q.key] = params[q.key] != null ? params[q.key] : q.default; });
    let q = null; for (const s of K.sw.list(m)) { const w = K.sw.info(m, s); if (Math.abs(w.y - p[1]) > 1e-6) continue; const x = p[0] - w.a[0], z = p[2] - w.a[1], d = x * w.dir[0] + z * w.dir[2]; if (Math.abs(x * w.nL[0] + z * w.nL[2]) < 1e-6 && d > 0 && d < w.len) q = w; }
    if (!q) return {ok: false, reason: 'Não há parede para «' + it.name + '».'};
    // paredes de fora: a linha é a face interior, a espessura fica do lado do alinhamento
    const out = q.al === 'left' ? 1 : -1, side = front === 'in' ? -out : out, n = q.nL.map(k => k * side), off = q.al === 'center' ? q.t / 2 : side === out ? q.t : 0;
    const key = JSON.stringify(full); let def = Object.keys(m.defs).find(k => m.defs[k].gen === id && JSON.stringify(m.defs[k].params || {}) === key);
    if (!def) { const b = it.build(full); def = K.defFromGeo(m, {name: it.name, cat: it.cat, geo: b.geo, params: full, gen: id, cut: b.cut}); }
    const i = K.place(m, def, K.M4.multiply(K.M4.translation(p[0] + n[0] * off, p[1], p[2] + n[2] * off), K.M4.rotationY(Math.atan2(n[0], n[2])))), r = K.openingForInst(m, i);
    return r.ok ? r : {ok: false, reason: it.name + ': ' + r.reason};
  }

  function plan(key, h = 2.7) {
    const P = Object.prototype.hasOwnProperty.call(PLANS, key) ? PLANS[key] : null; if (!P) return {ok: false, reason: 'Modelo desconhecido'};
    if (P.up) h = Math.max(2.4, h);
    const base = P.outline ? outline(P, h, EXT_T) : room(P.w, P.d, h, EXT_T); if (!base.ok) return base;
    const m = base.model, ox = P.w / 2, oz = P.d / 2, bad = r => ({ok: false, reason: P.name + ': ' + r.reason}), full = h >= MIN_H, pt = ([x, z], y) => [x - ox, y || 0, z - oz];
    const inside = (F, y) => {   // divisórias, portas, janelas e nomes de um piso
      for (const pl of full ? F.walls : F.parts) { const r = K.sw.addPath(m, pl.map(p => pt(p, y)), {t: INT_T, h, al: 'center', y}, false); if (!r.ok) return r; }
      paintFloor(m, y);
      if (full) {
        const L = F.doors.map(([x, z, w]) => ['porta-simples', {width: w || DOOR, height: DOOR_H, depth: 0.13}, x, z, 'out']);
        if (F.entry) L.push(['porta-entrada', {width: 0.9, height: 2.1}, F.entry[0], F.entry[1], 'out']);
        F.windows.forEach(([x, z, w, k]) => L.push(k === 'portao' ? ['portao-garagem', {width: w}, x, z, 'out'] : k === 'wc' ? ['janela-basculante', {}, x, z, 'in'] : k === 'jardim' ? ['porta-janela', {width: w}, x, z, 'in'] : ['janela-correr', k === 'coz' ? {width: w, height: 1.0, sill: 1.1} : {width: w}, x, z, 'in']));
        for (const [id, prm, x, z, f] of L) { const r = opening(m, id, prm, pt([x, z], y), f); if (!r.ok) return r; }
      }
      const R = K.sw.rooms(m).filter(q => Math.abs(q.y - y) < 1e-6);
      F.names.forEach(([n, x, z]) => { const p = pt([x, z], y), r = R.find(q => K.inRegion([p[0], p[2]], q.poly, q.holes)); if (r) K.sw.nameRoom(m, r.id, n); });
      return {ok: true};
    };
    let r = inside(P, 0); if (!r.ok) return bad(r);
    if (P.up) {
      const V = K.levels, back = (p, n, d, y) => V.backTo([p[0] - ox, p[1] - oz], n, d, y, 0), U = P.up;
      r = V.add(m, {copy: 'nada'}); if (!r.ok) return bad(r); const l1 = r.id, y = V.get(m, l1).y;
      r = K.sw.addPath(m, U.outline.map(p => pt(p, y)), {t: EXT_T, h, al: 'outside', y}, true); if (!r.ok) return bad(r); r = inside(U, y); if (!r.ok) return bad(r);
      const S = P.stair, pl = K.stairs.plan({type: S.type, w: S.w, H: y}); r = V.put(m, 'escada', {type: S.type, w: S.w, rail: 'vidro'}, V.backTo([S.at[0] - ox - INT_T * (S.at[0] === P.w ? 0 : 0.5), S.at[1] - oz], [-1, 0], pl.d, 0, 0.004)); if (!r.ok) return bad(r);
      r = V.setRoof(m, l1, P.roof); if (!r.ok) return bad(r); if (P.roof0) { r = V.setRoof(m, 'p0', P.roof0); if (!r.ok) return bad(r); }
      if (U.balcony) { const b = U.balcony; r = V.put(m, 'varanda', {w: b.w, d: b.d, rail: 'vidro'}, back([b.at[0], b.at[1] + EXT_T], [0, 1], b.d, y)); if (!r.ok) return bad(r); }
      if (P.porch) { const b = P.porch; r = V.put(m, 'alpendre', {w: b.w, d: b.d, h: 2.55, over: 0.2, posts: 'branco'}, back([b.at[0], b.at[1] + EXT_T], [0, 1], b.d, 0)); if (!r.ok) return bad(r); }
      m.meta.casa = {at: 'p0', v: 'tudo'};
    }
    m.meta.settings = Object.assign({}, m.meta.settings, {wallHeight: h});
    return {ok: true, model: m};
  }

  const api = {PLANS, room, plan, EXT_T, INT_T};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SkretchPlans = api;
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this);
