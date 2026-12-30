/* Skretch Down — biblioteca de objetos paramétricos (mobília, janelas, portas, candeeiros...).
   Desenhos originais, simples e direitos: caixas, cilindros facetados e perfis extrudidos.
   Convenção local: metros, Y para cima, origem no centro da base e no chão (y = 0),
   frente virada para +Z, costas no plano z = −profundidade/2.
   Sem dependências: window.Library no browser, module.exports no node. */
(function (root, factory) {
  const L = factory();
  if (typeof module === 'object' && module.exports) module.exports = L;
  if (typeof window !== 'undefined') window.Library = L;
  else if (root) root.Library = L;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const EPS = 1e-5;

  /* ===================== construtor de geometria ===================== */
  const MAP = {
    x: (u, v, a) => [a, v, u],   // perfil em (z, y), extrudido ao longo de X
    y: (u, v, a) => [u, a, v],   // perfil em (x, z), extrudido ao longo de Y
    z: (u, v, a) => [u, v, a]    // perfil em (x, y), extrudido ao longo de Z
  };
  const AXV = {x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1]};
  function newell(P) {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return [x, y, z];
  }
  const z0 = n => (Math.abs(n) < 1e-14 ? 0 : n) + 0;

  function G() { this.v = []; this.f = []; }
  G.prototype._shell = function (verts, loops, c) {
    const b = this.v.length;
    for (const p of verts) this.v.push([z0(p[0]), z0(p[1]), z0(p[2])]);
    for (const L of loops) this.f.push({o: L.map(i => i + b), h: [], c});
    return this;
  };
  /* prisma: polígono 2D (u,v) extrudido ao longo do eixo de a0 a a1; s0/s1 escalam o perfil
     em torno de (cu,cv) em cada ponta (tronco de cone/pirâmide: faces laterais continuam planas) */
  G.prototype.prism = function (axis, pts, a0, a1, c, o) {
    o = o || {};
    if (a1 < a0) { const t = a0; a0 = a1; a1 = t; }
    if (a1 - a0 < EPS) return this;
    const P = [];
    for (const p of pts) { const q = P[P.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7) P.push(p); }
    while (P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) <= 1e-7) P.pop();
    if (P.length < 3) return this;
    let ar = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1]; }
    if (Math.abs(ar) < 1e-10) return this;
    const s0 = o.s0 == null ? 1 : o.s0, s1 = o.s1 == null ? 1 : o.s1, cu = o.cu || 0, cv = o.cv || 0, M = MAP[axis];
    const ring = (a, s) => P.map(p => M(cu + (p[0] - cu) * s, cv + (p[1] - cv) * s, a));
    let B = ring(a0, s0), T = ring(a1, s1);
    const nn = newell(T), ax = AXV[axis];
    if (nn[0] * ax[0] + nn[1] * ax[1] + nn[2] * ax[2] < 0) { B.reverse(); T.reverse(); }
    const n = P.length, loops = [];
    loops.push(T.map((_, i) => n + i));
    loops.push(B.map((_, i) => n - 1 - i));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; loops.push([i, j, n + j, n + i]); }
    return this._shell(B.concat(T), loops, c);
  };
  G.prototype.box = function (x0, x1, y0, y1, z0_, z1, c) {
    if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    if (z1 < z0_) { const t = z0_; z0_ = z1; z1 = t; }
    if (x1 - x0 < EPS || z1 - z0_ < EPS) return this;
    return this.prism('y', [[x0, z0_], [x1, z0_], [x1, z1], [x0, z1]], y0, y1, c);
  };
  function ngon(cu, cv, ru, rv, n) {
    const P = [];
    for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / n; P.push([cu + ru * z0(Math.cos(t)), cv + rv * z0(Math.sin(t))]); }
    return P;
  }
  /* cilindro facetado (elíptico): eixo, centro (cu,cv) no plano do perfil, raios, de a0 a a1; s1 = escala do topo */
  G.prototype.cyl = function (axis, cu, cv, ru, rv, a0, a1, c, n, s1, s0) {
    if (ru < EPS || rv < EPS) return this;
    return this.prism(axis, ngon(cu, cv, ru, rv, n || 16), a0, a1, c, {cu, cv, s0: s0 == null ? 1 : s0, s1: s1 == null ? 1 : s1});
  };
  /* junta outra geometria rodada k×90° em torno de Y (de +Z para +X) e deslocada */
  G.prototype.merge = function (o, k, dx, dz) {
    k = ((k || 0) % 4 + 4) % 4; dx = dx || 0; dz = dz || 0;
    const b = this.v.length;
    for (const p of o.v) {
      let x = p[0], z = p[2];
      for (let i = 0; i < k; i++) { const t = x; x = z; z = -t; }
      this.v.push([z0(x + dx), p[1], z0(z + dz)]);
    }
    for (const f of o.f) this.f.push({o: f.o.map(i => i + b), h: [], c: f.c});
    return this;
  };
  G.prototype.mirrorX = function () {
    for (const p of this.v) p[0] = z0(-p[0]);
    for (const f of this.f) f.o.reverse();
    return this;
  };
  G.prototype.out = function () {
    const e = [], seen = new Set();
    for (const f of this.f) {
      const L = f.o;
      for (let i = 0; i < L.length; i++) {
        const a = L[i], b = L[(i + 1) % L.length], k = a < b ? a + '_' + b : b + '_' + a;
        if (!seen.has(k)) { seen.add(k); e.push([a, b]); }
      }
    }
    return {v: this.v, e, f: this.f};
  };

  /* PRNG determinístico (livros, quadros) */
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ===================== cores ===================== */
  const C = {
    wood: '#c49a6c', oak: '#b07d4f', walnut: '#6e4b33', white: '#f3f2ee', lgrey: '#d9d9d6',
    fabric: '#8e939a', fabricDark: '#5d6168', metal: '#a3a8ad', inox: '#c3c7cb', black: '#2a2c30',
    screen: '#15181c', glass: '#bcd9e8', mirror: '#d4e3ec', ceramic: '#f7f7f4', green: '#5f8f4e',
    green2: '#4a7a3d', soil: '#4b3a2c', terracotta: '#b5653d', shade: '#f1ead6', brass: '#c9a55a',
    pillow: '#fbfaf6', counter: '#e6e2da', dark: '#3a3d42'
  };

  /* ===================== parâmetros ===================== */
  const num = (key, label, def, min, max, step) => ({key, label, type: 'number', default: def, min, max, step: step || 0.01});
  const W = (d, a, b) => num('width', 'Largura', d, a, b);
  const D = (d, a, b) => num('depth', 'Profundidade', d, a, b);
  const H = (d, a, b) => num('height', 'Altura', d, a, b);
  const ch = (key, label, choices, def) => ({key, label, type: 'choice', choices, default: def == null ? choices[0] : def});
  const col = (key, label, def) => ({key, label, type: 'color', default: def});
  const ELEV = (d, a, b, label) => num('elev', label || 'Altura ao chão', d, a, b);

  function normalize(item, p) {
    p = p || {};
    const out = {};
    for (const d of item.params) {
      let v = p[d.key];
      if (d.type === 'number') {
        v = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
        if (v == null || !isFinite(v)) v = d.default;
        if (d.min != null) v = Math.max(d.min, v);
        if (d.max != null) v = Math.min(d.max, v);
      } else if (d.type === 'choice') {
        const isNum = typeof d.default === 'number';
        if (isNum) v = Number(v);
        if (!d.choices.some(c => (isNum ? Number(c) === v : c === v))) v = d.default;
      } else if (d.type === 'color') {
        if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) v = d.default;
      }
      out[d.key] = v;
    }
    return out;
  }

  const items = [];
  function def(it) {
    const make = it.make;
    const item = {
      id: it.id, name: it.name, cat: it.cat, icon: '', params: it.params,
      mount: it.mount || 'floor',
      ...(it.lamp ? {lamp: params => it.lamp(normalize(item, params))} : null),
      build(params) {
        const p = normalize(item, params);
        const r = make(p);
        const g = r instanceof G ? r : r.g;
        const res = {geo: g.out()};
        if (r.cut) res.cut = r.cut;
        return res;
      },
      dims(params) {
        const p = normalize(item, params);
        const d = it.dims ? it.dims(p) : {};
        return {w: d.w != null ? d.w : p.width, d: d.d != null ? d.d : p.depth, h: d.h != null ? d.h : p.height, y0: d.y0 || 0};
      }
    };
    items.push(item);
    return item;
  }

  /* ===================== peças comuns ===================== */
  const FT = 0.02, HP = 0.015;   // espessura das frentes, saliência dos puxadores
  // pernas quadradas ou redondas, nos 4 cantos (x/z = centro das pernas)
  function legs(g, xs, zs, y0, y1, s, c, round) {
    for (const x of xs) for (const z of zs) {
      if (round) g.cyl('y', x, z, s / 2, s / 2, y0, y1, c, 12);
      else g.box(x - s / 2, x + s / 2, y0, y1, z - s / 2, z + s / 2, c);
    }
  }
  function hHandle(g, cx, cy, len, zf, c) { g.box(cx - len / 2, cx + len / 2, cy - 0.006, cy + 0.006, zf, zf + HP, c); }
  function vHandle(g, cx, cy, len, zf, c) { g.box(cx - 0.006, cx + 0.006, cy - len / 2, cy + len / 2, zf, zf + HP, c); }
  // gavetas: grelha rows×cols de frentes no plano z = zc, com puxador horizontal
  function drawers(g, x0, x1, y0, y1, rows, cols, zc, c, hc, gap) {
    gap = gap == null ? 0.004 : gap;
    const dw = (x1 - x0) / cols, dh = (y1 - y0) / rows;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const a = x0 + k * dw + gap / 2, b = x0 + (k + 1) * dw - gap / 2, ya = y0 + r * dh + gap / 2, yb = y0 + (r + 1) * dh - gap / 2;
      g.box(a, b, ya, yb, zc, zc + FT, c);
      if (hc) hHandle(g, (a + b) / 2, yb - Math.min(0.05, dh * 0.3), Math.min(0.16, (b - a) * 0.5), zc + FT, hc);
    }
  }
  // portas de batente em n colunas, puxador vertical junto ao encontro
  function doors(g, x0, x1, y0, y1, n, zc, c, hc, hy, gap) {
    gap = gap == null ? 0.004 : gap;
    const dw = (x1 - x0) / n, dh = y1 - y0;
    for (let k = 0; k < n; k++) {
      const a = x0 + k * dw + gap / 2, b = x0 + (k + 1) * dw - gap / 2;
      g.box(a, b, y0 + gap / 2, y1 - gap / 2, zc, zc + FT, c);
      if (!hc) continue;
      const right = n === 1 ? true : (k % 2 === 0);
      const hx = right ? b - 0.035 : a + 0.035;
      const len = Math.min(0.2, dh * 0.4);
      const y = hy != null ? clamp(hy, y0 + len / 2 + 0.01, y1 - len / 2 - 0.01) : y1 - len / 2 - 0.04;
      vHandle(g, hx, y, len, zc + FT, hc);
    }
  }

  /* ===================== SOFÁS ===================== */
  const legsP = ch('legs', 'Pernas', ['Madeira', 'Metal', 'Sem pernas']);
  function sofa(p, n, chaise) {
    const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color;
    const legH = p.legs === 'Sem pernas' ? 0 : 0.08;
    const armW = Math.min(0.2, w * 0.1), backD = Math.min(0.22, d * 0.25);
    const sd = chaise ? p.seatDepth : d, zB = -d / 2, zM = zB + sd, zF = d / 2;
    const seatTop = Math.min(0.45, h - 0.2), seatBase = Math.max(legH + 0.06, seatTop - 0.14), armH = Math.min(0.62, h - 0.06);
    const xi0 = -w / 2 + armW, xi1 = w / 2 - armW, sw = (xi1 - xi0) / n;
    const c2 = shadeHex(c, -0.12);
    g.box(-w / 2, xi0, legH, armH, zB, zM, c);
    g.box(xi1, w / 2, legH, armH, zB, chaise ? zF : zM, c);
    g.box(xi0, xi1, legH, h, zB, zB + backD / 2, c);
    g.box(xi0, xi1, legH, seatBase, zB + backD / 2, zM, c2);
    if (chaise) g.box(xi0 + (n - 1) * sw, xi1, legH, seatBase, zM, zF, c2);
    for (let i = 0; i < n; i++) {
      const a = xi0 + i * sw + 0.006, b = xi0 + (i + 1) * sw - 0.006;
      const front = chaise && i === n - 1 ? zF - 0.01 : zM - 0.01;
      g.box(a, b, seatBase, seatTop, zB + backD, front, c);
      g.box(a, b, seatBase, h - 0.04, zB + backD / 2, zB + backD, c);
    }
    if (legH > 0) {
      const s = 0.04, metal = p.legs === 'Metal', lc = metal ? C.metal : C.walnut;
      const pts = [[-w / 2 + 0.05, zB + 0.05], [w / 2 - 0.05, zB + 0.05], [-w / 2 + 0.05, zM - 0.05], [w / 2 - 0.05, (chaise ? zF : zM) - 0.05]];
      if (chaise) pts.push([xi0 + (n - 1) * sw + 0.05, zF - 0.05]);
      for (const q of pts) legs(g, [q[0]], [q[1]], 0, legH, s, lc, metal);
    }
    if (chaise && p.side === 'Esquerda') g.mirrorX();
    return g;
  }
  const sofaParams = (w, a, b) => [W(w, a, b), D(0.9, 0.75, 1.1), H(0.85, 0.65, 1.0), legsP, col('color', 'Cor do tecido', C.fabric)];
  def({id: 'sofa-2', name: 'Sofá de 2 lugares', cat: 'sofas', params: sofaParams(1.6, 1.2, 2.0), make: p => sofa(p, 2)});
  def({id: 'sofa-3', name: 'Sofá de 3 lugares', cat: 'sofas', params: sofaParams(2.1, 1.8, 2.6), make: p => sofa(p, 3)});
  def({id: 'poltrona', name: 'Poltrona', cat: 'sofas', params: sofaParams(0.85, 0.65, 1.1), make: p => sofa(p, 1)});
  def({
    id: 'sofa-chaise', name: 'Sofá com chaise longue', cat: 'sofas',
    params: [W(2.6, 2.0, 3.6), num('depth', 'Profundidade total', 1.6, 1.3, 2.0), num('seatDepth', 'Profundidade do assento', 0.95, 0.8, 1.1),
      H(0.85, 0.65, 1.0), ch('side', 'Chaise (vista de frente)', ['Direita', 'Esquerda']), legsP, col('color', 'Cor do tecido', C.fabric)],
    make: p => sofa(p, p.width >= 2.4 ? 3 : 2, true)
  });
  def({
    id: 'puff', name: 'Puff', cat: 'sofas',
    params: [W(0.5, 0.35, 0.9), D(0.5, 0.35, 0.9), H(0.42, 0.3, 0.5), ch('shape', 'Forma', ['Quadrado', 'Redondo']), col('color', 'Cor do tecido', '#a08b74')],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c2 = shadeHex(p.color, -0.12);
      if (p.shape === 'Redondo') { g.cyl('y', 0, 0, w / 2, d / 2, 0, h - 0.06, c2, 16); g.cyl('y', 0, 0, w / 2, d / 2, h - 0.06, h, p.color, 16); }
      else { g.box(-w / 2, w / 2, 0, h - 0.06, -d / 2, d / 2, c2); g.box(-w / 2, w / 2, h - 0.06, h, -d / 2, d / 2, p.color); }
      return g;
    }
  });

  /* ===================== MESAS E CADEIRAS ===================== */
  function chairGeo(w, d, h, cw, cs) {
    const g = new G(), sh = Math.min(0.46, h - 0.25), s = 0.035;
    g.box(-w / 2, w / 2, sh - 0.05, sh, -d / 2, d / 2, cs);
    legs(g, [-w / 2 + s / 2, w / 2 - s / 2], [d / 2 - s / 2], 0, sh - 0.05, s, cw);
    legs(g, [-w / 2 + s / 2, w / 2 - s / 2], [-d / 2 + s / 2], 0, h, s, cw);
    g.box(-w / 2 + s, w / 2 - s, h - 0.17, h - 0.02, -d / 2 + 0.005, -d / 2 + 0.03, cw);
    g.box(-w / 2 + s, w / 2 - s, sh + 0.1, sh + 0.16, -d / 2 + 0.005, -d / 2 + 0.03, cw);
    return g;
  }
  const CH = {w: 0.45, d: 0.5, h: 0.9, ext: 0.38};
  function tableChairs(p) {
    const m = p.seats === 8 ? 3 : p.seats / 2;
    return {m, ends: p.seats === 8, cw: Math.min(CH.w, p.width / m - 0.04)};
  }
  def({
    id: 'mesa-jantar', name: 'Mesa de jantar', cat: 'mesas',
    params: [W(1.6, 1.0, 3.0), D(0.9, 0.7, 1.2), H(0.75, 0.7, 0.8), ch('seats', 'Lugares', [4, 6, 8], 6), ch('chairs', 'Com cadeiras', ['Sim', 'Não']),
      ch('base', 'Pés', ['Quatro pernas', 'Painéis']), col('color', 'Cor da madeira', C.oak), col('color2', 'Cor das cadeiras (assento)', C.fabricDark)],
    dims: p => {
      if (p.chairs !== 'Sim') return {};
      const {ends} = tableChairs(p);
      const wx = ends ? p.width / 2 + CH.ext : p.width / 2;
      return {w: 2 * wx, d: p.depth + 2 * CH.ext, h: Math.max(p.height, CH.h)};
    },
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, t = 0.04, s = 0.07;
      g.box(-w / 2, w / 2, h - t, h, -d / 2, d / 2, c);
      if (p.base === 'Painéis') {
        for (const sx of [-1, 1]) g.box(sx * (w / 2 - 0.15) - 0.025, sx * (w / 2 - 0.15) + 0.025, 0, h - t, -d / 2 + 0.08, d / 2 - 0.08, c);
        g.box(-w / 2 + 0.175, w / 2 - 0.175, h - t - 0.12, h - t - 0.04, -0.03, 0.03, c);
      } else {
        const lx = w / 2 - 0.05 - s / 2, lz = d / 2 - 0.05 - s / 2;
        legs(g, [-lx, lx], [-lz, lz], 0, h - t, s, c);
        g.box(-lx + s / 2, lx - s / 2, h - t - 0.08, h - t, -lz - s / 2 + 0.01, -lz - s / 2 + 0.03, c);
        g.box(-lx + s / 2, lx - s / 2, h - t - 0.08, h - t, lz + s / 2 - 0.03, lz + s / 2 - 0.01, c);
      }
      if (p.chairs === 'Sim') {
        const {m, ends, cw} = tableChairs(p), ch_ = chairGeo(cw, CH.d, CH.h, c, p.color2), off = CH.ext - CH.d / 2;
        for (let i = 0; i < m; i++) {
          const x = -w / 2 + (i + 0.5) * w / m;
          g.merge(ch_, 2, x, d / 2 + off);
          g.merge(ch_, 0, x, -d / 2 - off);
        }
        if (ends) { const ce = chairGeo(Math.min(CH.w, d - 0.1), CH.d, CH.h, c, p.color2); g.merge(ce, 1, -w / 2 - off, 0); g.merge(ce, 3, w / 2 + off, 0); }
      }
      return g;
    }
  });
  def({
    id: 'mesa-centro', name: 'Mesa de centro', cat: 'mesas',
    params: [W(1.1, 0.6, 1.6), D(0.6, 0.4, 1.0), H(0.42, 0.3, 0.55), ch('shape', 'Forma', ['Retangular', 'Redonda']), col('color', 'Cor', C.walnut)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color;
      if (p.shape === 'Redonda') {
        g.cyl('y', 0, 0, w / 2, d / 2, h - 0.03, h, c, 24);
        g.cyl('y', 0, 0, w * 0.32, d * 0.32, 0.1, 0.125, c, 24);
        g.cyl('y', 0, 0, 0.035, 0.035, 0, h - 0.03, C.black, 12);
        g.cyl('y', 0, 0, w * 0.2, d * 0.2, 0, 0.015, C.black, 16);
      } else {
        g.box(-w / 2, w / 2, h - 0.03, h, -d / 2, d / 2, c);
        const lx = w / 2 - 0.05, lz = d / 2 - 0.05;
        legs(g, [-lx, lx], [-lz, lz], 0, h - 0.03, 0.05, c);
        g.box(-lx + 0.025, lx - 0.025, 0.1, 0.12, -lz + 0.025, lz - 0.025, c);
      }
      return g;
    }
  });
  def({
    id: 'mesa-apoio', name: 'Mesa de apoio', cat: 'mesas',
    params: [W(0.5, 0.3, 0.8), D(0.5, 0.3, 0.8), H(0.55, 0.4, 0.75), ch('shape', 'Forma', ['Quadrada', 'Redonda']), col('color', 'Cor do tampo', C.wood)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height;
      if (p.shape === 'Redonda') {
        g.cyl('y', 0, 0, w / 2, d / 2, h - 0.025, h, p.color, 16);
        g.cyl('y', 0, 0, 0.018, 0.018, 0.012, h - 0.025, C.black, 12);
        g.cyl('y', 0, 0, w * 0.32, d * 0.32, 0, 0.012, C.black, 16);
      } else {
        g.box(-w / 2, w / 2, h - 0.025, h, -d / 2, d / 2, p.color);
        legs(g, [-w / 2 + 0.03, w / 2 - 0.03], [-d / 2 + 0.03, d / 2 - 0.03], 0, h - 0.025, 0.025, C.black);
      }
      return g;
    }
  });
  def({
    id: 'secretaria', name: 'Secretária', cat: 'mesas',
    params: [W(1.2, 0.8, 1.8), D(0.6, 0.5, 0.8), H(0.75, 0.7, 0.8), ch('drawers', 'Gavetas', ['Bloco à direita', 'Bloco à esquerda', 'Sem gavetas']),
      col('color', 'Cor do tampo', C.white), col('color2', 'Cor da estrutura', C.lgrey)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, t = 0.03, c2 = p.color2;
      g.box(-w / 2, w / 2, h - t, h, -d / 2, d / 2, p.color);
      const blk = p.drawers !== 'Sem gavetas', bw = 0.4, sgn = p.drawers === 'Bloco à esquerda' ? -1 : 1;
      if (blk) {
        const xa = sgn > 0 ? w / 2 - bw : -w / 2, xb = sgn > 0 ? w / 2 : -w / 2 + bw, zc = d / 2 - FT - HP - 0.005;
        g.box(xa, xb, 0, h - t, -d / 2, zc, c2);
        drawers(g, xa + 0.005, xb - 0.005, 0.02, h - t - 0.005, 3, 1, zc, c2, C.metal);
        const lx = -sgn * (w / 2 - 0.025);
        legs(g, [lx], [-d / 2 + 0.025, d / 2 - 0.025], 0, h - t, 0.04, c2);
        g.box(sgn > 0 ? lx + 0.02 : xb, sgn > 0 ? xa : lx - 0.02, h - t - 0.3, h - t - 0.02, -d / 2 + 0.03, -d / 2 + 0.048, c2);
      } else {
        g.box(-w / 2, -w / 2 + 0.03, 0, h - t, -d / 2 + 0.02, d / 2 - 0.02, c2);
        g.box(w / 2 - 0.03, w / 2, 0, h - t, -d / 2 + 0.02, d / 2 - 0.02, c2);
        g.box(-w / 2 + 0.03, w / 2 - 0.03, h - t - 0.3, h - t - 0.02, -d / 2 + 0.03, -d / 2 + 0.048, c2);
      }
      return g;
    }
  });
  def({
    id: 'mesa-cozinha-redonda', name: 'Mesa de cozinha redonda', cat: 'mesas',
    params: [num('width', 'Diâmetro', 1.0, 0.7, 1.4), H(0.75, 0.7, 0.8), col('color', 'Cor do tampo', C.white), col('color2', 'Cor do pé', C.black)],
    dims: p => ({d: p.width}),
    make: p => {
      const g = new G(), r = p.width / 2, h = p.height;
      g.cyl('y', 0, 0, r, r, h - 0.03, h, p.color, 24);
      g.cyl('y', 0, 0, 0.04, 0.04, 0.02, h - 0.03, p.color2, 12);
      g.cyl('y', 0, 0, Math.min(0.28, r * 0.6), Math.min(0.28, r * 0.6), 0, 0.02, p.color2, 16);
      return g;
    }
  });

  def({
    id: 'cadeira-jantar', name: 'Cadeira de jantar', cat: 'cadeiras',
    params: [W(0.45, 0.38, 0.55), D(0.5, 0.42, 0.6), H(0.9, 0.75, 1.1), col('color', 'Cor da madeira', C.oak), col('color2', 'Cor do assento', C.fabricDark)],
    make: p => chairGeo(p.width, p.depth, p.height, p.color, p.color2)
  });
  def({
    id: 'cadeira-escritorio', name: 'Cadeira de escritório', cat: 'cadeiras',
    params: [W(0.62, 0.55, 0.75), D(0.62, 0.55, 0.75), H(1.05, 0.9, 1.25), ch('arms', 'Braços', ['Sim', 'Não']), col('color', 'Cor', C.black)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, sh = 0.48, r = 0.025;
      g.box(-w / 2 + 0.03, w / 2 - 0.03, 0.05, 0.08, -0.022, 0.022, C.dark);
      g.box(-0.022, 0.022, 0.05, 0.08, -d / 2 + 0.03, d / 2 - 0.03, C.dark);
      for (const s of [-1, 1]) {
        g.cyl('z', s * (w / 2 - r), r, r, r, -0.012, 0.012, C.black, 12);
        g.cyl('x', s * (d / 2 - r), r, r, r, -0.012, 0.012, C.black, 12);
      }
      g.cyl('y', 0, 0, 0.025, 0.025, 0.08, sh - 0.06, C.metal, 12);
      const sw = Math.min(0.5, w - 0.1), sd = Math.min(0.48, d - 0.1);
      g.box(-sw / 2, sw / 2, sh - 0.07, sh, -sd / 2 + 0.02, sd / 2 + 0.02, c);
      g.box(-0.03, 0.03, sh - 0.06, sh + 0.12, -sd / 2 - 0.02, -sd / 2 + 0.01, C.dark);
      g.box(-sw * 0.45, sw * 0.45, sh + 0.08, h, -sd / 2 - 0.02, -sd / 2 + 0.04, c);
      if (p.arms === 'Sim') for (const s of [-1, 1]) {
        const xa = s * sw / 2, xb = s * (sw / 2 + 0.035);
        g.box(Math.min(xa, xb), Math.max(xa, xb), sh - 0.05, sh + 0.2, -0.03, 0.03, C.dark);
        g.box(Math.min(xa, xb), Math.max(xa, xb), sh + 0.2, sh + 0.23, -0.15, 0.1, c);
      }
      return g;
    }
  });
  def({
    id: 'banco-alto', name: 'Banco alto', cat: 'cadeiras',
    params: [W(0.4, 0.32, 0.5), D(0.4, 0.32, 0.5), num('height', 'Altura do assento', 0.75, 0.6, 0.85), ch('shape', 'Forma', ['Redondo', 'Quadrado']),
      ch('back', 'Encosto', ['Não', 'Sim']), col('color', 'Cor do assento', C.wood), col('color2', 'Cor das pernas', C.black)],
    dims: p => ({h: p.height + (p.back === 'Sim' ? 0.3 : 0)}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, s = 0.028, c2 = p.color2;
      if (p.shape === 'Redondo') g.cyl('y', 0, 0, w / 2, d / 2, h - 0.04, h, p.color, 16);
      else g.box(-w / 2, w / 2, h - 0.04, h, -d / 2, d / 2, p.color);
      const k = p.shape === 'Redondo' ? 0.62 : 0.85, lx = w / 2 * k - s / 2, lz = d / 2 * k - s / 2;
      legs(g, [-lx, lx], [-lz, lz], 0, h - 0.04, s, c2);
      g.box(-lx + s / 2, lx - s / 2, 0.25, 0.27, -lz - 0.01, -lz + 0.01, c2);
      g.box(-lx + s / 2, lx - s / 2, 0.25, 0.27, lz - 0.01, lz + 0.01, c2);
      g.box(-lx - 0.01, -lx + 0.01, 0.25, 0.27, -lz + s / 2, lz - s / 2, c2);
      g.box(lx - 0.01, lx + 0.01, 0.25, 0.27, -lz + s / 2, lz - s / 2, c2);
      if (p.back === 'Sim') {
        const zb = -lz;
        legs(g, [-lx, lx], [zb], h, h + 0.2, 0.02, c2);
        g.box(-lx - 0.01, lx + 0.01, h + 0.2, h + 0.3, zb - 0.012, zb + 0.012, p.color);
      }
      return g;
    }
  });

  /* ===================== QUARTO ===================== */
  function bed(p) {
    const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, mt = 0.5, hb = 0.06;
    g.box(-w / 2, w / 2, 0, h, -d / 2, -d / 2 + hb, c);
    g.box(-w / 2, w / 2, 0.1, 0.3, -d / 2 + hb, d / 2, c);
    legs(g, [-w / 2 + 0.04, w / 2 - 0.04], [-d / 2 + hb + 0.04, d / 2 - 0.04], 0, 0.1, 0.05, shadeHex(c, -0.25));
    g.box(-w / 2 + 0.02, w / 2 - 0.02, 0.3, mt, -d / 2 + hb + 0.01, d / 2 - 0.02, C.pillow);
    g.box(-w / 2 + 0.01, w / 2 - 0.01, mt - 0.1, mt + 0.04, -d / 2 + hb + d * 0.3, d / 2 - 0.01, p.color2);
    const n = w > 1.2 ? 2 : 1, pw = Math.min(0.6, (w - 0.1) / n - 0.05);
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + (i + 0.5) * w / n;
      g.box(cx - pw / 2, cx + pw / 2, mt, mt + 0.12, -d / 2 + hb + 0.04, -d / 2 + hb + 0.39, C.pillow);
    }
    return g;
  }
  const bedParams = (w, a, b) => [W(w, a, b), num('depth', 'Comprimento', 2.06, 1.96, 2.26), num('height', 'Altura da cabeceira', 1.0, 0.7, 1.3),
    col('color', 'Cor da estrutura', C.oak), col('color2', 'Cor do edredão', '#9fb3c8')];
  def({id: 'cama-solteiro', name: 'Cama de solteiro', cat: 'camas', params: bedParams(0.96, 0.86, 1.1), make: bed});
  def({id: 'cama-casal', name: 'Cama de casal', cat: 'camas', params: bedParams(1.46, 1.3, 1.66), make: bed});
  def({id: 'cama-king', name: 'Cama king size', cat: 'camas', params: bedParams(1.86, 1.7, 2.06), make: bed});
  def({
    id: 'mesa-cabeceira', name: 'Mesa de cabeceira', cat: 'camas',
    params: [W(0.45, 0.35, 0.6), D(0.4, 0.3, 0.5), H(0.5, 0.4, 0.7), ch('drawers', 'Gavetas', [1, 2, 3], 2), ch('legs', 'Pernas', ['Sim', 'Não']), col('color', 'Cor', C.white)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, lh = p.legs === 'Sim' ? 0.12 : 0, zc = d / 2 - FT - HP;
      g.box(-w / 2, w / 2, lh, h, -d / 2, zc, p.color);
      drawers(g, -w / 2 + 0.01, w / 2 - 0.01, lh + 0.01, h - 0.01, p.drawers, 1, zc, p.color, C.brass);
      if (lh) legs(g, [-w / 2 + 0.03, w / 2 - 0.03], [-d / 2 + 0.03, zc - 0.03], 0, lh, 0.03, C.walnut, true);
      return g;
    }
  });
  def({
    id: 'roupeiro', name: 'Roupeiro', cat: 'armarios',
    params: [W(1.5, 0.8, 3.0), D(0.6, 0.5, 0.7), H(2.2, 1.8, 2.6), ch('doors', 'Portas', [2, 3, 4], 2), ch('kind', 'Abertura', ['Batente', 'Correr']),
      col('color', 'Cor', C.white), col('color2', 'Cor dos puxadores', C.metal)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, n = p.doors, c = p.color, pl = 0.08;
      if (p.kind === 'Correr') {
        const zc = d / 2 - 0.05;
        g.box(-w / 2, w / 2, 0, pl, -d / 2, zc - 0.02, shadeHex(c, -0.1));
        g.box(-w / 2, w / 2, pl, h, -d / 2, zc, c);
        const ov = 0.03, lw = (w + (n - 1) * ov) / n;
        for (let i = 0; i < n; i++) {
          const a = -w / 2 + i * (lw - ov), b = a + lw, front = i % 2 === 0;
          const zf = front ? d / 2 - 0.005 : d / 2 - 0.03;
          g.box(a, b, pl + 0.005, h - 0.01, zf - FT, zf, shadeHex(c, front ? 0 : -0.04));
          const hx = i === 0 ? a + 0.04 : b - 0.04;
          g.box(hx - 0.008, hx + 0.008, h * 0.4, h * 0.6, zf, zf + 0.005, p.color2);
        }
      } else {
        const zc = d / 2 - FT - HP;
        g.box(-w / 2, w / 2, 0, pl, -d / 2, zc - 0.02, shadeHex(c, -0.1));
        g.box(-w / 2, w / 2, pl, h, -d / 2, zc, c);
        doors(g, -w / 2, w / 2, pl, h, n, zc, c, p.color2, 1.05);
      }
      return g;
    }
  });
  def({
    id: 'comoda', name: 'Cómoda', cat: 'armarios',
    params: [W(1.0, 0.6, 1.6), D(0.45, 0.35, 0.55), H(0.85, 0.6, 1.2), ch('rows', 'Filas de gavetas', [3, 4, 5], 4), ch('cols', 'Colunas', [1, 2], 1),
      col('color', 'Cor', C.wood), col('color2', 'Cor dos puxadores', C.black)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, zc = d / 2 - FT - HP, lh = 0.08;
      g.box(-w / 2, w / 2, lh, h, -d / 2, zc, p.color);
      drawers(g, -w / 2 + 0.01, w / 2 - 0.01, lh + 0.01, h - 0.02, p.rows, p.cols, zc, p.color, p.color2);
      legs(g, [-w / 2 + 0.03, w / 2 - 0.03], [-d / 2 + 0.03, zc - 0.03], 0, lh, 0.035, C.walnut);
      return g;
    }
  });
  def({
    id: 'estante', name: 'Estante', cat: 'armarios',
    params: [W(0.8, 0.4, 2.0), D(0.3, 0.2, 0.45), H(1.8, 0.8, 2.4), ch('shelves', 'Compartimentos', [3, 4, 5, 6], 5), ch('back', 'Costas', ['Sim', 'Não']),
      ch('books', 'Livros', ['Sim', 'Não']), col('color', 'Cor', C.oak)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, t = 0.018, pl = 0.06, n = p.shelves;
      const zb = -d / 2 + (p.back === 'Sim' ? 0.008 : 0);
      g.box(-w / 2, -w / 2 + t, 0, h, -d / 2, d / 2, c);
      g.box(w / 2 - t, w / 2, 0, h, -d / 2, d / 2, c);
      g.box(-w / 2 + t, w / 2 - t, 0, pl, zb, d / 2 - 0.01, c);
      g.box(-w / 2 + t, w / 2 - t, h - t, h, zb, d / 2, c);
      if (p.back === 'Sim') g.box(-w / 2 + t, w / 2 - t, pl, h - t, -d / 2, zb, shadeHex(c, -0.12));
      const ch_ = (h - t - pl) / n, bays = w > 1.0 ? 2 : 1, inner = (w - 2 * t - (bays - 1) * t) / bays;
      for (let i = 1; i < n; i++) g.box(-w / 2 + t, w / 2 - t, pl + i * ch_ - t / 2, pl + i * ch_ + t / 2, zb, d / 2, c);
      if (bays === 2) for (let i = 0; i < n; i++) {
        const ya = pl + i * ch_ + (i ? t / 2 : 0), yb = pl + (i + 1) * ch_ - (i < n - 1 ? t / 2 : 0);
        g.box(-t / 2, t / 2, ya, yb, zb, d / 2, c);
      }
      if (p.books === 'Sim') {
        const R = rng(Math.round(w * 1000) * 31 + n), pal = ['#7a2e2e', '#2e4f7a', '#d9c7a0', '#3f6b4a', '#c87d3a', '#5a4a6b', '#e8e2d4', '#2b2b2b'];
        for (let i = 0; i < n; i++) for (let b = 0; b < bays; b++) {
          if ((i + b) % 3 === 2) continue;
          const y0 = pl + i * ch_ + (i ? t / 2 : 0), hmax = Math.min(0.3, ch_ - t - 0.03);
          if (hmax < 0.08) continue;
          const xs = -w / 2 + t + b * (inner + t);
          let x = xs + 0.01 + R() * 0.05; const xe = xs + inner * (0.55 + R() * 0.35);
          while (x < xe) {
            const bw = 0.018 + R() * 0.03, bh = hmax * (0.65 + R() * 0.35), bd = Math.min(d - 0.04, 0.15 + R() * 0.07);
            if (x + bw > xs + inner - 0.01) break;
            g.box(x, x + bw, y0, y0 + bh, zb + 0.005, zb + 0.005 + bd, pal[Math.floor(R() * pal.length)]);
            x += bw + (R() < 0.15 ? 0.02 : 0.001);
          }
        }
      }
      return g;
    }
  });
  def({
    id: 'movel-tv', name: 'Móvel de TV', cat: 'armarios',
    params: [W(1.8, 1.0, 2.6), D(0.4, 0.3, 0.5), H(0.5, 0.35, 0.7), ch('fronts', 'Frentes', ['Portas', 'Gavetas']), ch('legs', 'Pernas', ['Sim', 'Não']),
      col('color', 'Cor', C.white), col('color2', 'Cor do nicho', C.walnut)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, lh = p.legs === 'Sim' ? 0.1 : 0, zc = d / 2 - FT - HP, mw = w / 3, t = 0.02;
      g.box(-w / 2, -w / 2 + mw, lh, h, -d / 2, zc, c);
      g.box(w / 2 - mw, w / 2, lh, h, -d / 2, zc, c);
      g.box(-w / 2 + mw, w / 2 - mw, lh, lh + t, -d / 2, zc, c);
      g.box(-w / 2 + mw, w / 2 - mw, h - t, h, -d / 2, zc, c);
      g.box(-w / 2 + mw, w / 2 - mw, lh + t, h - t, -d / 2, -d / 2 + 0.01, p.color2);
      g.box(-w / 2 + mw, w / 2 - mw, (lh + h) / 2 - 0.009, (lh + h) / 2 + 0.009, -d / 2 + 0.01, zc - 0.02, p.color2);
      for (const s of [-1, 1]) {
        const a = s < 0 ? -w / 2 + 0.005 : w / 2 - mw + 0.005, b = a + mw - 0.01;
        if (p.fronts === 'Gavetas') drawers(g, a, b, lh + 0.005, h - 0.005, 2, 1, zc, c, C.metal);
        else doors(g, a, b, lh + 0.005, h - 0.005, 1, zc, c, null);
        if (p.fronts !== 'Gavetas') hHandle(g, (a + b) / 2, h - 0.05, Math.min(0.2, mw * 0.4), zc + FT, C.metal);
      }
      if (lh) legs(g, [-w / 2 + 0.05, w / 2 - 0.05], [-d / 2 + 0.05, zc - 0.05], 0, lh, 0.03, C.black, true);
      return g;
    }
  });
  def({
    id: 'aparador', name: 'Aparador', cat: 'armarios',
    params: [W(1.6, 1.0, 2.4), D(0.45, 0.35, 0.55), H(0.8, 0.65, 1.0), ch('doors', 'Portas', [2, 3, 4], 3), col('color', 'Cor', C.oak), col('color2', 'Cor das pernas', C.black)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, lh = 0.15, zc = d / 2 - FT - HP;
      g.box(-w / 2, w / 2, lh, h, -d / 2, zc, p.color);
      doors(g, -w / 2 + 0.01, w / 2 - 0.01, lh + 0.01, h - 0.01, p.doors, zc, p.color, p.color2, (lh + h) / 2 + 0.08);
      legs(g, [-w / 2 + 0.06, w / 2 - 0.06], [-d / 2 + 0.05, zc - 0.05], 0, lh, 0.03, p.color2, true);
      return g;
    }
  });

  /* ===================== COZINHA ===================== */
  const PL = 0.1;
  function baseCab(g, w, d, h, fronts, fc, tc, hc, hollow) {
    const zc = d / 2 - FT - HP, tt = 0.04;
    g.box(-w / 2, w / 2, 0, PL, -d / 2, zc - 0.05, C.dark);
    if (hollow) {
      const t = 0.018;
      g.box(-w / 2, -w / 2 + t, PL, h - tt, -d / 2, zc, fc);
      g.box(w / 2 - t, w / 2, PL, h - tt, -d / 2, zc, fc);
      g.box(-w / 2 + t, w / 2 - t, PL, PL + t, -d / 2, zc, fc);
      g.box(-w / 2 + t, w / 2 - t, PL + t, h - tt, -d / 2, -d / 2 + 0.008, fc);
    } else g.box(-w / 2, w / 2, PL, h - tt, -d / 2, zc, fc);
    const x0 = -w / 2 + 0.002, x1 = w / 2 - 0.002, y0 = PL + 0.003, y1 = h - tt - 0.003;
    const nd = w > 0.6 ? 2 : 1;
    if (fronts === 'Gavetas') drawers(g, x0, x1, y0, y1, 3, 1, zc, fc, hc);
    else if (fronts === 'Gaveta e portas') {
      drawers(g, x0, x1, y1 - 0.16, y1, 1, 1, zc, fc, hc);
      doors(g, x0, x1, y0, y1 - 0.16, nd, zc, fc, hc);
    } else doors(g, x0, x1, y0, y1, nd, zc, fc, hc);
    return {zc, tt};
  }
  def({
    id: 'bancada-base', name: 'Bancada (módulo baixo)', cat: 'cozinha',
    params: [W(0.6, 0.3, 1.2), D(0.6, 0.55, 0.65), H(0.9, 0.85, 0.95), ch('fronts', 'Frentes', ['Portas', 'Gavetas', 'Gaveta e portas']),
      col('color', 'Cor das frentes', C.white), col('color2', 'Cor do tampo', C.counter)],
    make: p => {
      const g = new G();
      baseCab(g, p.width, p.depth, p.height, p.fronts, p.color, p.color2, C.metal);
      g.box(-p.width / 2, p.width / 2, p.height - 0.04, p.height, -p.depth / 2, p.depth / 2, p.color2);
      return g;
    }
  });
  def({
    id: 'armario-superior', name: 'Armário superior', cat: 'cozinha', mount: 'wall',
    params: [W(0.6, 0.3, 1.2), D(0.35, 0.3, 0.4), H(0.7, 0.35, 0.95), ELEV(1.45, 1.2, 1.8, 'Altura ao chão (base)'), ch('doors', 'Portas', [1, 2], 2),
      col('color', 'Cor', C.white)],
    dims: p => ({y0: p.elev}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, e = p.elev, zc = d / 2 - FT - HP;
      g.box(-w / 2, w / 2, e, e + h, -d / 2, zc, p.color);
      const n = p.doors, dw = w / n;
      for (let k = 0; k < n; k++) {
        const a = -w / 2 + k * dw + 0.002, b = -w / 2 + (k + 1) * dw - 0.002;
        g.box(a, b, e + 0.002, e + h - 0.002, zc, zc + FT, p.color);
        const hx = (n === 1 || k === 0) ? b - 0.035 : a + 0.035;
        vHandle(g, hx, e + 0.1, 0.12, zc + FT, C.metal);
      }
      return g;
    }
  });
  def({
    id: 'coluna-forno', name: 'Coluna de forno', cat: 'cozinha',
    params: [W(0.6, 0.6, 0.7), D(0.6, 0.55, 0.65), H(2.1, 1.9, 2.4), ch('equip', 'Equipamento', ['Forno e micro-ondas', 'Forno']), col('color', 'Cor', C.white)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, zc = d / 2 - FT - HP;
      g.box(-w / 2, w / 2, 0, PL, -d / 2, zc - 0.05, C.dark);
      g.box(-w / 2, w / 2, PL, h, -d / 2, zc, c);
      const x0 = -w / 2 + 0.002, x1 = w / 2 - 0.002;
      drawers(g, x0, x1, PL + 0.003, 0.6, 2, 1, zc, c, C.metal);
      const app = (ya, yb) => {
        g.box(x0 + 0.01, x1 - 0.01, ya, yb, zc, zc + FT, C.inox);
        g.box(x0 + 0.05, x1 - 0.05, ya + 0.04, yb - 0.08, zc + FT, zc + FT + 0.003, C.screen);
        hHandle(g, 0, yb - 0.04, (x1 - x0) * 0.7, zc + FT, C.metal);
      };
      app(0.61, 1.2);
      let top = 1.2;
      if (p.equip === 'Forno e micro-ondas') { app(1.21, 1.58); top = 1.58; }
      doors(g, x0, x1, top + 0.005, h - 0.002, 1, zc, c, C.metal, top + 0.12);
      return g;
    }
  });
  def({
    id: 'frigorifico', name: 'Frigorífico', cat: 'cozinha',
    params: [W(0.6, 0.55, 0.95), D(0.65, 0.6, 0.75), H(1.85, 0.8, 2.0), ch('kind', 'Tipo', ['Combinado', 'Duas portas (americano)']), col('color', 'Cor', C.inox)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, zc = d / 2 - 0.05, hc = shadeHex(c, -0.3);
      g.box(-w / 2, w / 2, 0, h, -d / 2, zc, shadeHex(c, -0.08));
      const zf = zc + 0.03;
      if (p.kind === 'Combinado' && h > 1.2) {
        const ym = h * 0.38;
        g.box(-w / 2, w / 2, 0.02, ym - 0.005, zc, zf, c);
        g.box(-w / 2, w / 2, ym + 0.005, h - 0.005, zc, zf, c);
        g.box(w / 2 - 0.05, w / 2 - 0.03, ym - 0.3, ym - 0.06, zf, d / 2, hc);
        g.box(w / 2 - 0.05, w / 2 - 0.03, ym + 0.06, ym + 0.5, zf, d / 2, hc);
      } else if (p.kind === 'Combinado') {
        g.box(-w / 2, w / 2, 0.02, h - 0.005, zc, zf, c);
        g.box(w / 2 - 0.05, w / 2 - 0.03, h - 0.3, h - 0.06, zf, d / 2, hc);
      } else {
        const xm = -w / 2 + w * 0.45;
        g.box(-w / 2, xm - 0.004, 0.02, h - 0.005, zc, zf, c);
        g.box(xm + 0.004, w / 2, 0.02, h - 0.005, zc, zf, c);
        const hy0 = Math.max(0.1, h * 0.35), hy1 = Math.min(h - 0.1, h * 0.7);
        g.box(xm - 0.04, xm - 0.02, hy0, hy1, zf, d / 2, hc);
        g.box(xm + 0.02, xm + 0.04, hy0, hy1, zf, d / 2, hc);
        if (h > 1.4) g.box(-w / 2 + 0.06, xm - 0.08, h * 0.55, h * 0.55 + 0.25, zf, zf + 0.004, C.screen);
      }
      return g;
    }
  });
  def({
    id: 'fogao', name: 'Fogão com forno', cat: 'cozinha',
    params: [W(0.6, 0.5, 0.9), D(0.6, 0.55, 0.65), H(0.9, 0.85, 0.92), col('color', 'Cor', C.inox)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, zc = d / 2 - 0.03, top = h - 0.012;
      g.box(-w / 2, w / 2, 0, top, -d / 2, zc, c);
      g.box(-w / 2 + 0.01, w / 2 - 0.01, 0.12, top - 0.14, zc, zc + 0.012, shadeHex(c, 0.05));
      g.box(-w / 2 + 0.07, w / 2 - 0.07, 0.18, top - 0.24, zc + 0.012, zc + 0.015, C.screen);
      hHandle(g, 0, top - 0.18, w * 0.7, zc + 0.012, C.dark);
      for (let i = 0; i < 4; i++) g.cyl('z', -w / 2 + (i + 1) * w / 5, top - 0.07, 0.016, 0.016, zc, d / 2, C.black, 12);
      g.box(-w / 2 + 0.02, w / 2 - 0.02, top - 0.002, top, -d / 2 + 0.02, zc - 0.02, C.dark);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const r = sx * sz > 0 ? 0.05 : 0.04;
        g.cyl('y', sx * w / 4, sz * (d / 2 - 0.03) / 2 - 0.01, r, r, top, h, C.black, 12);
      }
      return g;
    }
  });
  def({
    id: 'placa', name: 'Placa de encastrar', cat: 'cozinha', mount: 'counter',
    params: [W(0.6, 0.3, 0.9), D(0.52, 0.45, 0.55), ELEV(0.9, 0.7, 1.0, 'Altura da bancada'), ch('zones', 'Zonas', [4, 2, 5], 4)],
    dims: p => ({h: 0.01, y0: p.elev}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, e = p.elev;
      g.box(-w / 2, w / 2, e, e + 0.008, -d / 2, d / 2, C.screen);
      const ring = (x, z, r) => g.cyl('y', x, z, r, r, e + 0.008, e + 0.01, '#4a4f57', 16);
      const r = Math.min(0.09, w / 6, d / 5);
      if (p.zones === 2) { ring(0, -d / 4, r); ring(0, d / 4, r * 0.8); }
      else {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) ring(sx * w / 4, sz * d / 4, r * (sx * sz > 0 ? 1 : 0.8));
        if (p.zones === 5) ring(0, 0, r * 0.6);
      }
      return g;
    }
  });
  function tap(g, x, z, y, hgt, reach) {
    g.cyl('y', x, z, 0.02, 0.02, y, y + hgt, C.inox, 12);
    g.box(x - 0.012, x + 0.012, y + hgt - 0.03, y + hgt, z, z + reach, C.inox);
    g.box(x + 0.015, x + 0.07, y + hgt * 0.5, y + hgt * 0.5 + 0.015, z - 0.006, z + 0.006, C.inox);
  }
  // tampo com cubas: tampo em tiras à volta de cada furo + cuba aberta (fundo + paredes)
  function topWithBasins(g, w, d, h, tt, holes, tc, bc, bdepth) {
    const xs = [-w / 2];
    holes.forEach(hh => xs.push(hh.x0, hh.x1)); xs.push(w / 2);
    for (let i = 0; i < xs.length; i += 2) g.box(xs[i], xs[i + 1], h - tt, h, -d / 2, d / 2, tc);
    for (const hh of holes) {
      g.box(hh.x0, hh.x1, h - tt, h, -d / 2, hh.z0, tc);
      g.box(hh.x0, hh.x1, h - tt, h, hh.z1, d / 2, tc);
      const t = 0.01, yb = h - bdepth;
      g.box(hh.x0, hh.x1, yb, yb + t, hh.z0, hh.z1, bc);
      g.box(hh.x0, hh.x0 + t, yb + t, h - tt, hh.z0, hh.z1, bc);
      g.box(hh.x1 - t, hh.x1, yb + t, h - tt, hh.z0, hh.z1, bc);
      g.box(hh.x0 + t, hh.x1 - t, yb + t, h - tt, hh.z0, hh.z0 + t, bc);
      g.box(hh.x0 + t, hh.x1 - t, yb + t, h - tt, hh.z1 - t, hh.z1, bc);
      g.cyl('y', (hh.x0 + hh.x1) / 2, (hh.z0 + hh.z1) / 2, 0.03, 0.03, yb + t, yb + t + 0.002, C.dark, 12);
    }
  }
  def({
    id: 'lava-loica', name: 'Lava-loiça com móvel', cat: 'cozinha',
    params: [W(0.8, 0.6, 1.2), D(0.6, 0.55, 0.65), H(0.9, 0.85, 0.95), ch('basins', 'Cubas', [1, 2], 1), col('color', 'Cor das frentes', C.white), col('color2', 'Cor do tampo', C.counter)],
    dims: p => ({h: p.height + 0.3}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height;
      const {tt} = baseCab(g, w, d, h, 'Portas', p.color, p.color2, C.metal, true);
      const z0_ = -d / 2 + 0.12, z1 = d / 2 - 0.06, holes = [];
      if (p.basins === 2) {
        const bw = Math.min(0.38, (w - 0.25) / 2);
        holes.push({x0: -0.025 - bw, x1: -0.025, z0: z0_, z1}, {x0: 0.025, x1: 0.025 + bw, z0: z0_, z1});
      } else { const bw = Math.min(0.5, w - 0.2); holes.push({x0: -bw / 2, x1: bw / 2, z0: z0_, z1}); }
      topWithBasins(g, w, d, h, tt, holes, p.color2, C.inox, 0.2);
      tap(g, 0, -d / 2 + 0.06, h, 0.3, 0.2);
      return g;
    }
  });
  def({
    id: 'ilha', name: 'Ilha de cozinha', cat: 'cozinha',
    params: [W(1.8, 1.2, 3.0), D(0.9, 0.8, 1.2), H(0.9, 0.85, 0.95), num('over', 'Balanço para bancos (atrás)', 0.3, 0, 0.4),
      col('color', 'Cor das frentes', C.walnut), col('color2', 'Cor do tampo', C.counter)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, tt = 0.04, zc = d / 2 - FT - HP, zb = -d / 2 + p.over, c = p.color;
      g.box(-w / 2 + 0.05, w / 2 - 0.05, 0, PL, zb + 0.03, zc - 0.05, C.dark);
      g.box(-w / 2, w / 2, PL, h - tt, zb, zc, c);
      g.box(-w / 2, w / 2, h - tt, h, -d / 2, d / 2, p.color2);
      const n = Math.max(2, Math.round(w / 0.6)), mw = w / n;
      for (let i = 0; i < n; i++) {
        const a = -w / 2 + i * mw + 0.002, b = a + mw - 0.004;
        if (i % 2 === 0) drawers(g, a, b, PL + 0.003, h - tt - 0.003, 3, 1, zc, c, C.metal);
        else doors(g, a, b, PL + 0.003, h - tt - 0.003, 1, zc, c, C.metal);
      }
      return g;
    }
  });
  def({
    id: 'exaustor', name: 'Exaustor de chaminé', cat: 'cozinha', mount: 'wall',
    params: [W(0.6, 0.5, 1.0), D(0.5, 0.4, 0.6), H(0.9, 0.5, 1.2), ELEV(1.55, 1.4, 1.8, 'Altura ao chão (base)'), col('color', 'Cor', C.inox)],
    dims: p => ({y0: p.elev}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, e = p.elev, c = p.color;
      g.box(-w / 2, w / 2, e, e + 0.06, -d / 2, d / 2, c);
      g.box(-w / 2 + 0.03, w / 2 - 0.03, e - 0.0, e + 0.002, -d / 2 + 0.03, d / 2 - 0.05, c);
      g.prism('x', [[-d / 2, e + 0.06], [d / 2, e + 0.06], [-d / 2 + 0.3 * d + 0.03, e + 0.2], [-d / 2, e + 0.2]], -w / 2 + 0.02, w / 2 - 0.02, c);
      g.box(-0.13, 0.13, e + 0.2, e + h, -d / 2, -d / 2 + 0.25, shadeHex(c, -0.06));
      return g;
    }
  });

  /* ===================== CASA DE BANHO ===================== */
  def({
    id: 'sanita', name: 'Sanita', cat: 'casa-de-banho',
    params: [W(0.38, 0.34, 0.45), D(0.65, 0.55, 0.72), H(0.8, 0.7, 0.9), col('color', 'Cor', C.ceramic)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, td = 0.17;
      g.box(-w / 2, w / 2, 0.42, h - 0.01, -d / 2, -d / 2 + td, c);
      g.box(-w * 0.4, w * 0.4, 0.38, 0.42, -d / 2 + 0.01, -d / 2 + td, c);
      g.cyl('y', 0, -d / 2 + td / 2, 0.025, 0.025, h - 0.01, h, C.inox, 12);
      const rz = (d - td - 0.02) / 2, zc = d / 2 - rz;
      g.cyl('y', 0, zc, w * 0.3, rz * 0.6, 0, 0.3, c, 16, 1.3);
      g.cyl('y', 0, zc, w * 0.47, rz, 0.3, 0.38, c, 16);
      g.cyl('y', 0, zc, w * 0.46, rz * 0.97, 0.38, 0.41, shadeHex(c, -0.04), 16);
      g.box(-w * 0.28, w * 0.28, 0, 0.3, -d / 2 + td - 0.03, zc - rz * 0.3, c);
      g.box(-w * 0.4, w * 0.4, 0.3, 0.38, -d / 2 + td - 0.03, zc - rz * 0.5, c);
      return g;
    }
  });
  def({
    id: 'lavatorio', name: 'Lavatório com móvel', cat: 'casa-de-banho',
    params: [W(0.8, 0.5, 1.2), D(0.46, 0.4, 0.55), H(0.85, 0.8, 0.9), ch('fronts', 'Frentes', ['Portas', 'Gavetas']), col('color', 'Cor do móvel', C.oak)],
    dims: p => ({h: p.height + 0.18}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, tt = 0.12, zc = d / 2 - FT - HP - 0.01;
      g.box(-w / 2 + 0.03, w / 2 - 0.03, 0, PL, -d / 2, zc - 0.04, C.dark);
      g.box(-w / 2, w / 2, PL, h - tt, -d / 2, zc, p.color);
      if (p.fronts === 'Gavetas') drawers(g, -w / 2 + 0.003, w / 2 - 0.003, PL + 0.003, h - tt - 0.003, 2, 1, zc, p.color, C.inox);
      else doors(g, -w / 2 + 0.003, w / 2 - 0.003, PL + 0.003, h - tt - 0.003, w > 0.6 ? 2 : 1, zc, p.color, C.inox);
      const bw = Math.min(0.6, w - 0.2), hole = {x0: -bw / 2, x1: bw / 2, z0: -d / 2 + 0.12, z1: d / 2 - 0.05};
      g.box(-w / 2, hole.x0, h - tt, h, -d / 2, d / 2, C.ceramic);
      g.box(hole.x1, w / 2, h - tt, h, -d / 2, d / 2, C.ceramic);
      g.box(hole.x0, hole.x1, h - tt, h, -d / 2, hole.z0, C.ceramic);
      g.box(hole.x0, hole.x1, h - tt, h, hole.z1, d / 2, C.ceramic);
      g.box(hole.x0, hole.x1, h - tt, h - tt + 0.012, hole.z0, hole.z1, C.ceramic);
      g.cyl('y', 0, (hole.z0 + hole.z1) / 2, 0.025, 0.025, h - tt + 0.012, h - tt + 0.014, C.dark, 12);
      tap(g, 0, -d / 2 + 0.06, h, 0.18, 0.12);
      return g;
    }
  });
  def({
    id: 'base-duche', name: 'Base de duche com resguardo', cat: 'casa-de-banho',
    params: [W(0.9, 0.7, 1.4), D(0.9, 0.7, 1.2), num('height', 'Altura (com chuveiro)', 2.0, 1.8, 2.2), ch('screen', 'Resguardo', ['Frontal', 'Canto', 'Sem resguardo']),
      col('color', 'Cor da base', C.ceramic)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, tray = 0.04;
      g.box(-w / 2, w / 2, 0, tray, -d / 2, d / 2, p.color);
      g.cyl('y', 0, 0, 0.05, 0.05, tray, tray + 0.003, C.inox, 12);
      const zp = -d / 2 + 0.025;
      g.cyl('y', 0, zp, 0.012, 0.012, 0.9, h - 0.03, C.inox, 12);
      g.box(-0.07, 0.07, 1.05, 1.13, zp - 0.012, zp + 0.04, C.inox);
      g.box(-0.012, 0.012, h - 0.05, h - 0.03, zp, -d / 2 + 0.18, C.inox);
      g.cyl('y', 0, -d / 2 + 0.18, 0.1, 0.1, h - 0.03, h, C.inox, 16);
      if (p.screen !== 'Sem resguardo') {
        const zf = d / 2, gt = 0.008;
        g.box(-w / 2, -w / 2 + 0.02, tray, h - 0.05, zf - 0.02, zf, C.metal);
        g.box(-w / 2 + 0.02, -0.005, tray + 0.01, h - 0.05, zf - gt - 0.006, zf - 0.006, C.glass);
        g.box(0.005, w / 2 - 0.02, tray + 0.01, h - 0.05, zf - gt - 0.006, zf - 0.006, C.glass);
        g.box(0.02, 0.035, 0.9, 1.2, zf - 0.03, zf - gt - 0.006, C.inox);
        g.box(w / 2 - 0.02, w / 2, tray, h - 0.05, zf - 0.02, zf, C.metal);
        if (p.screen === 'Canto') g.box(w / 2 - gt - 0.006, w / 2 - 0.006, tray + 0.01, h - 0.05, -d / 2 + 0.01, zf - 0.02, C.glass);
      }
      return g;
    }
  });
  def({
    id: 'banheira', name: 'Banheira', cat: 'casa-de-banho',
    params: [W(1.7, 1.4, 1.9), D(0.75, 0.7, 0.9), H(0.55, 0.45, 0.6), col('color', 'Cor', C.ceramic)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color, t = 0.08, fl = 0.12;
      g.box(-w / 2, w / 2, 0, fl, -d / 2, d / 2, c);
      g.box(-w / 2, -w / 2 + t, fl, h, -d / 2, d / 2, c);
      g.box(w / 2 - t, w / 2, fl, h, -d / 2, d / 2, c);
      g.box(-w / 2 + t, w / 2 - t, fl, h, -d / 2, -d / 2 + t, c);
      g.box(-w / 2 + t, w / 2 - t, fl, h, d / 2 - t, d / 2, c);
      g.cyl('y', w / 2 - t - 0.12, 0, 0.025, 0.025, fl, fl + 0.002, C.inox, 12);
      g.box(w / 2 - t - 0.05, w / 2 - t, h - 0.08, h - 0.05, -0.012, 0.012, C.inox);
      return g;
    }
  });
  def({
    id: 'espelho', name: 'Espelho', cat: 'casa-de-banho', mount: 'wall',
    params: [W(0.6, 0.3, 1.2), H(0.8, 0.4, 1.4), num('depth', 'Espessura', 0.025, 0.015, 0.05), ELEV(1.1, 0.6, 1.6, 'Altura ao chão (base)'),
      ch('shape', 'Forma', ['Retangular', 'Redondo']), ch('frame', 'Moldura', ['Sim', 'Não']), col('color', 'Cor da moldura', C.black)],
    dims: p => ({y0: p.elev}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, e = p.elev, fw = p.frame === 'Sim' ? 0.03 : 0.003;
      const bc = p.frame === 'Sim' ? p.color : C.lgrey;
      if (p.shape === 'Redondo') {
        g.cyl('z', 0, e + h / 2, w / 2, h / 2, -d / 2, d / 2 - 0.004, bc, 24);
        g.cyl('z', 0, e + h / 2, w / 2 - fw, h / 2 - fw, d / 2 - 0.004, d / 2, C.mirror, 24);
      } else {
        g.box(-w / 2, w / 2, e, e + h, -d / 2, d / 2 - 0.004, bc);
        g.box(-w / 2 + fw, w / 2 - fw, e + fw, e + h - fw, d / 2 - 0.004, d / 2, C.mirror);
      }
      return g;
    }
  });

  /* ===================== ILUMINAÇÃO ===================== */
  function shade(g, kind, R, y0, y1, c) {
    if (kind === 'Globo') {
      const f = [0, 0.2, 0.5, 0.8, 1], r = [0.45, 0.87, 1, 0.87, 0.45];
      for (let i = 0; i < 4; i++) g.cyl('y', 0, 0, R * r[i], R * r[i], y0 + (y1 - y0) * f[i], y0 + (y1 - y0) * f[i + 1], c, 16, r[i + 1] / r[i]);
    } else if (kind === 'Cilindro') g.cyl('y', 0, 0, R, R, y0, y1, c, 16);
    else g.cyl('y', 0, 0, R, R, y0, y1, c, 16, 0.35);
  }
  def({
    id: 'candeeiro-pendente', name: 'Candeeiro de teto (pendente)', cat: 'iluminacao', mount: 'ceiling',
    params: [num('width', 'Diâmetro', 0.35, 0.15, 0.7), num('height', 'Altura do abajur', 0.25, 0.1, 0.5), num('drop', 'Distância do teto ao fundo', 0.8, 0.3, 1.5),
      num('ceil', 'Altura do teto', 2.6, 2.2, 3.5), ch('shape', 'Forma', ['Cone', 'Cilindro', 'Globo']), col('color', 'Cor do abajur', C.black)],
    lamp: p => ({pos: [0, p.ceil - p.drop - 0.06, 0], cor: '#ffc98a', lm: 900, alcance: 7}), // v0.6 Luz: {pos (m, no objeto), cor, lm, alcance (m)}
    dims: p => ({d: p.width, h: p.drop, y0: p.ceil - p.drop}),
    make: p => {
      const g = new G(), R = p.width / 2, top = p.ceil, yb = top - p.drop, hs = Math.min(p.height, p.drop - 0.05);
      g.cyl('y', 0, 0, 0.06, 0.06, top - 0.03, top, C.white, 16);
      g.cyl('y', 0, 0, 0.004, 0.004, yb + hs, top - 0.03, C.black, 12);
      shade(g, p.shape, R, yb, yb + hs, p.color);
      return g;
    }
  });
  def({
    id: 'plafonier', name: 'Candeeiro de teto (plafonier)', cat: 'iluminacao', mount: 'ceiling',
    params: [num('width', 'Diâmetro', 0.4, 0.2, 0.8), H(0.1, 0.05, 0.2), num('ceil', 'Altura do teto', 2.6, 2.2, 3.5), col('color', 'Cor', C.white)],
    lamp: p => ({pos: [0, p.ceil - p.height - 0.08, 0], cor: '#ffd2a0', lm: 1100, alcance: 8}),
    dims: p => ({d: p.width, y0: p.ceil - p.height}),
    make: p => {
      const g = new G(), R = p.width / 2, top = p.ceil, h = p.height;
      g.cyl('y', 0, 0, R * 0.8, R * 0.8, top - 0.02, top, C.metal, 16);
      g.cyl('y', 0, 0, R * 0.92, R * 0.92, top - h, top - h + 0.02, p.color, 16, 1 / 0.92);
      g.cyl('y', 0, 0, R, R, top - h + 0.02, top - 0.02, p.color, 16);
      return g;
    }
  });
  def({
    id: 'candeeiro-pe', name: 'Candeeiro de pé', cat: 'iluminacao', lamp: p => ({pos: [0, p.height - 0.12, 0], cor: '#ffc080', lm: 800, alcance: 6}),
    params: [num('width', 'Diâmetro do abajur', 0.4, 0.25, 0.6), H(1.6, 1.2, 1.9), col('color', 'Cor do abajur', C.shade), col('color2', 'Cor da base', C.black)],
    dims: p => ({d: p.width}),
    make: p => {
      const g = new G(), R = p.width / 2, h = p.height, hs = Math.min(0.35, p.width * 0.8), rb = Math.min(0.15, R);
      g.cyl('y', 0, 0, rb, rb, 0, 0.03, p.color2, 16);
      g.cyl('y', 0, 0, 0.012, 0.012, 0.03, h - hs + 0.05, p.color2, 12);
      g.cyl('y', 0, 0, R, R, h - hs, h, p.color, 16, 0.75);
      return g;
    }
  });
  def({
    id: 'candeeiro-mesa', name: 'Candeeiro de mesa', cat: 'iluminacao', lamp: p => ({pos: [0, p.height - 0.08, 0], cor: '#ffc080', lm: 420, alcance: 5}),
    params: [num('width', 'Diâmetro do abajur', 0.3, 0.15, 0.45), H(0.5, 0.3, 0.7), col('color', 'Cor do abajur', C.shade), col('color2', 'Cor da base', '#c9b79c')],
    dims: p => ({d: p.width}),
    make: p => {
      const g = new G(), R = p.width / 2, h = p.height, hs = Math.min(0.22, h * 0.45), rb = Math.min(0.08, R);
      g.cyl('y', 0, 0, rb, rb, 0, 0.03, p.color2, 16);
      g.cyl('y', 0, 0, 0.045, 0.045, 0.03, h - hs, p.color2, 12, 0.5);
      g.cyl('y', 0, 0, R, R, h - hs, h, p.color, 16, 0.75);
      return g;
    }
  });
  def({
    id: 'aplique', name: 'Aplique de parede', cat: 'iluminacao', mount: 'wall', lamp: p => ({pos: [0, p.elev + p.height / 2, p.depth + 0.05], cor: '#ffc98a', lm: 380, alcance: 5}),
    params: [W(0.15, 0.1, 0.3), D(0.15, 0.1, 0.25), H(0.25, 0.15, 0.4), ELEV(1.8, 1.4, 2.2, 'Altura ao chão (base)'), col('color', 'Cor', C.brass)],
    dims: p => ({y0: p.elev}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, e = p.elev, pw = Math.min(0.08, w);
      g.box(-pw / 2, pw / 2, e + h * 0.25, e + h * 0.6, -d / 2, -d / 2 + 0.015, p.color);
      const rx = w / 2, rz = (d - 0.03) / 2, zc = d / 2 - rz;
      g.box(-0.01, 0.01, e + h * 0.4, e + h * 0.45, -d / 2 + 0.015, zc, p.color);
      g.cyl('y', 0, zc, rx, rz, e, e + h, C.shade, 16, 1, 0.75);
      return g;
    }
  });

  /* ===================== ELETRÓNICA ===================== */
  const R169 = Math.sqrt(16 * 16 + 9 * 9);
  function screenSize(inch, ar) {
    const dg = inch * 0.0254, a = ar === '21:9' ? [21, 9] : [16, 9], n = Math.hypot(a[0], a[1]);
    return {sw: dg * a[0] / n, sh: dg * a[1] / n};
  }
  const TVB = 0.008, TVT = 0.05, TVLEG = 0.07, TVBR = 0.025;
  function tvStandD(inch) { return 0.18 + inch * 0.001; }
  def({
    id: 'televisao', name: 'Televisão', cat: 'eletronica',
    lamp: p => ({pos: [0, (p.mount === 'Parede' ? p.elev : TVLEG) + screenSize(p.inch).sh / 2, 0.35], cor: '#7fa4e0', lm: 260, alcance: 4, tv: true}),
    params: [num('inch', 'Polegadas (diagonal)', 55, 32, 85, 1), ch('mount', 'Suporte', ['Pé', 'Parede']), ELEV(1.0, 0.4, 1.8, 'Altura ao chão (na parede)'), col('color', 'Cor', C.black)],
    dims: p => {
      const {sw, sh} = screenSize(p.inch);
      return p.mount === 'Parede' ? {w: sw + 2 * TVB, d: TVBR + TVT, h: sh + 2 * TVB, y0: p.elev} : {w: sw + 2 * TVB, d: tvStandD(p.inch), h: TVLEG + sh + 2 * TVB};
    },
    make: p => {
      const g = new G(), {sw, sh} = screenSize(p.inch), Wd = sw + 2 * TVB, Hs = sh + 2 * TVB;
      let y0, zb;
      if (p.mount === 'Parede') {
        y0 = p.elev; const D_ = TVBR + TVT; zb = -D_ / 2 + TVBR;
        g.box(-0.12, 0.12, y0 + Hs / 2 - 0.12, y0 + Hs / 2 + 0.12, -D_ / 2, zb, C.dark);
      } else {
        y0 = TVLEG; const sd = tvStandD(p.inch), bw = Math.min(Wd * 0.4, 0.5);
        g.box(-bw / 2, bw / 2, 0, 0.012, -sd / 2, sd / 2, p.color);
        g.box(-0.04, 0.04, 0.012, TVLEG + 0.1, -TVT / 2 - 0.0 - 0.02, -TVT / 2, p.color);
        zb = -TVT / 2;
      }
      g.box(-Wd / 2, Wd / 2, y0, y0 + Hs, zb, zb + TVT - 0.002, p.color);
      g.box(-sw / 2, sw / 2, y0 + TVB, y0 + TVB + sh, zb + TVT - 0.002, zb + TVT, C.screen);
      return g;
    }
  });
  def({
    id: 'monitor', name: 'Monitor', cat: 'eletronica',
    params: [num('inch', 'Polegadas (diagonal)', 24, 19, 34, 1), ch('ratio', 'Formato', ['16:9', '21:9']), col('color', 'Cor', C.black)],
    dims: p => { const {sw, sh} = screenSize(p.inch, p.ratio); return {w: sw + 0.02, d: 0.2, h: 0.1 + sh + 0.02}; },
    make: p => {
      const g = new G(), {sw, sh} = screenSize(p.inch, p.ratio), Wd = sw + 0.02, b = 0.01, y0 = 0.1, t = 0.02;
      g.box(-0.12, 0.12, 0, 0.01, -0.1, 0.1, p.color);
      g.box(-0.025, 0.025, 0.01, y0 + sh * 0.5, -0.06, -0.035, p.color);
      g.box(-0.08, 0.08, y0 + sh * 0.3, y0 + sh * 0.7, -0.035, -t / 2, p.color);
      g.box(-Wd / 2, Wd / 2, y0, y0 + sh + 2 * b, -t / 2, t / 2 - 0.002, p.color);
      g.box(-sw / 2, sw / 2, y0 + b, y0 + b + sh, t / 2 - 0.002, t / 2, C.screen);
      return g;
    }
  });
  def({
    id: 'computador-torre', name: 'Computador (torre)', cat: 'eletronica',
    params: [W(0.2, 0.15, 0.25), D(0.45, 0.35, 0.5), H(0.45, 0.35, 0.5), col('color', 'Cor', C.black)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, c = p.color;
      legs(g, [-w / 2 + 0.02, w / 2 - 0.02], [-d / 2 + 0.03, d / 2 - 0.03], 0, 0.015, 0.025, C.dark);
      g.box(-w / 2, w / 2, 0.015, h, -d / 2, d / 2 - 0.004, c);
      g.box(-w / 2 + 0.015, w / 2 - 0.015, 0.04, h - 0.08, d / 2 - 0.004, d / 2, shadeHex(c, 0.12));
      g.cyl('z', 0, h - 0.04, 0.01, 0.01, d / 2 - 0.004, d / 2, '#6fb7ff', 12);
      return g;
    }
  });
  const LAPA = 15 * Math.PI / 180, LAPT = 0.006, LAPB = 0.018;
  def({
    id: 'portatil', name: 'Portátil', cat: 'eletronica',
    params: [W(0.34, 0.28, 0.42), num('depth', 'Profundidade da base', 0.24, 0.18, 0.3), col('color', 'Cor', '#9ea3a8')],
    dims: p => {
      const L = p.depth;
      return {d: p.depth + L * Math.sin(LAPA), h: LAPB + L * Math.cos(LAPA) + LAPT * Math.sin(LAPA)};
    },
    make: p => {
      const g = new G(), w = p.width, L = p.depth, s = Math.sin(LAPA), co = Math.cos(LAPA), Dt = L + L * s;
      const zh = -Dt / 2 + L * s, zf = Dt / 2;
      g.box(-w / 2, w / 2, 0, LAPB, zh, zf, p.color);
      g.box(-w / 2 + 0.02, w / 2 - 0.02, LAPB, LAPB + 0.001, zh + 0.02, zh + L * 0.55, C.dark);
      g.box(-0.05, 0.05, LAPB, LAPB + 0.001, zh + L * 0.62, zf - 0.015, shadeHex(p.color, -0.1));
      const u = [-s, co], n = [co, s], p0 = [zh, LAPB];
      const P = (a, b) => [p0[0] + u[0] * a + n[0] * b, p0[1] + u[1] * a + n[1] * b];
      g.prism('x', [P(0, 0), P(L, 0), P(L, LAPT), P(0, LAPT)], -w / 2, w / 2, p.color);
      g.prism('x', [P(0.015, LAPT), P(L - 0.012, LAPT), P(L - 0.012, LAPT + 0.001), P(0.015, LAPT + 0.001)], -w / 2 + 0.012, w / 2 - 0.012, C.screen);
      return g;
    }
  });
  def({
    id: 'colunas', name: 'Coluna de som', cat: 'eletronica',
    params: [W(0.18, 0.12, 0.35), D(0.25, 0.15, 0.4), H(0.32, 0.2, 1.2), col('color', 'Cor', C.walnut)],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, zf = d / 2 - 0.004;
      g.box(-w / 2, w / 2, 0, h, -d / 2, zf, p.color);
      const r = Math.min(w * 0.38, h * 0.2), nw = h > 0.7 ? 2 : 1;
      for (let i = 0; i < nw; i++) g.cyl('z', 0, r + 0.03 + i * (2 * r + 0.02), r, r, zf, d / 2, C.black, 16);
      const rt = r * 0.35;
      g.cyl('z', 0, Math.min(h - rt - 0.02, nw * (2 * r + 0.02) + 0.03 + rt), rt, rt, zf, d / 2, C.dark, 12);
      return g;
    }
  });

  /* ===================== DECORAÇÃO ===================== */
  def({
    id: 'tapete', name: 'Tapete', cat: 'decoracao',
    params: [W(2.0, 0.6, 4.0), D(1.4, 0.4, 3.0), ch('shape', 'Forma', ['Retangular', 'Redondo']), col('color', 'Cor', '#c9bba4'), col('color2', 'Cor do centro', '#a7927a')],
    dims: p => ({h: 0.01}),
    make: p => {
      const g = new G(), w = p.width, d = p.depth, b = Math.min(0.12, w * 0.1, d * 0.1);
      if (p.shape === 'Redondo') {
        g.cyl('y', 0, 0, w / 2, d / 2, 0, 0.008, p.color, 24);
        g.cyl('y', 0, 0, w / 2 - b, d / 2 - b, 0.008, 0.01, p.color2, 24);
      } else {
        g.box(-w / 2, w / 2, 0, 0.008, -d / 2, d / 2, p.color);
        g.box(-w / 2 + b, w / 2 - b, 0.008, 0.01, -d / 2 + b, d / 2 - b, p.color2);
      }
      return g;
    }
  });
  def({
    id: 'planta', name: 'Planta em vaso', cat: 'decoracao',
    params: [num('width', 'Largura da folhagem', 0.5, 0.25, 1.2), H(1.0, 0.3, 2.2), num('pot', 'Diâmetro do vaso', 0.3, 0.15, 0.6), ch('kind', 'Tipo', ['Arbusto', 'Árvore']),
      col('color', 'Cor do vaso', C.terracotta)],
    dims: p => ({d: p.width}),
    make: p => {
      const g = new G(), R = p.width / 2, h = p.height, pr = Math.min(p.pot, p.width) / 2, ph = Math.min(0.35, h * 0.3);
      g.cyl('y', 0, 0, pr / 1.15, pr / 1.15, 0, ph, p.color, 16, 1.15);
      g.cyl('y', 0, 0, pr * 0.95, pr * 0.95, ph, ph + 0.005, C.soil, 16);
      let y0 = ph + 0.005;
      if (p.kind === 'Árvore') {
        const yt = ph + (h - ph) * 0.4;
        g.cyl('y', 0, 0, 0.02, 0.02, y0, yt + 0.02, C.walnut, 12);
        y0 = yt;
      }
      const f = [0, 0.25, 0.5, 0.8, 1], r = [0.55, 0.95, 1, 0.8, 0.35];
      for (let i = 0; i < 4; i++) g.cyl('y', 0, 0, R * r[i], R * r[i], y0 + (h - y0) * f[i], y0 + (h - y0) * f[i + 1], i % 2 ? C.green : C.green2, 16, r[i + 1] / r[i]);
      return g;
    }
  });
  def({
    id: 'quadro', name: 'Quadro', cat: 'decoracao', mount: 'wall',
    params: [W(0.6, 0.2, 1.6), H(0.4, 0.2, 1.2), num('depth', 'Espessura', 0.03, 0.015, 0.05), ELEV(1.3, 0.6, 1.9, 'Altura ao chão (base)'),
      ch('style', 'Estilo', ['Abstrato', 'Liso']), col('color', 'Cor da moldura', C.black), col('color2', 'Cor da tela', '#efe9dc')],
    dims: p => ({y0: p.elev}),
    make: p => {
      const g = new G(), w = p.width, h = p.height, d = p.depth, e = p.elev, fw = Math.min(0.03, w / 6, h / 6), c = p.color;
      g.box(-w / 2, -w / 2 + fw, e, e + h, -d / 2, d / 2, c);
      g.box(w / 2 - fw, w / 2, e, e + h, -d / 2, d / 2, c);
      g.box(-w / 2 + fw, w / 2 - fw, e, e + fw, -d / 2, d / 2, c);
      g.box(-w / 2 + fw, w / 2 - fw, e + h - fw, e + h, -d / 2, d / 2, c);
      const zc = d / 2 - 0.008;
      g.box(-w / 2 + fw, w / 2 - fw, e + fw, e + h - fw, -d / 2, zc, p.color2);
      if (p.style === 'Abstrato') {
        const iw = w - 2 * fw, ih = h - 2 * fw, x0 = -w / 2 + fw, y0 = e + fw;
        const rects = [[0.12, 0.15, 0.5, 0.55, '#c8553d'], [0.55, 0.3, 0.85, 0.8, '#2d5d7b'], [0.3, 0.62, 0.6, 0.85, '#e0b04a']];
        for (const q of rects) g.box(x0 + q[0] * iw, x0 + q[2] * iw, y0 + q[1] * ih, y0 + q[3] * ih, zc, zc + 0.002, q[4]);
      }
      return g;
    }
  });
  def({
    id: 'cortinado', name: 'Cortinado', cat: 'decoracao', mount: 'wall',
    params: [W(1.6, 0.6, 4.0), D(0.12, 0.06, 0.25), H(2.5, 1.5, 3.2), ch('state', 'Estado', ['Aberto', 'Fechado']), col('color', 'Cor', '#e8e0d0')],
    make: p => {
      const g = new G(), w = p.width, d = p.depth, h = p.height, t = 0.006, a = d / 2 - t / 2;
      g.cyl('x', 0, h - 0.015, 0.015, 0.015, -w / 2, w / 2, C.metal, 12);
      const panel = (x0, x1, pitch) => {
        const k = Math.max(2, Math.round((x1 - x0) / pitch)), m = 2 * k, top = [], bot = [];
        for (let i = 0; i <= m; i++) { const x = x0 + (x1 - x0) * i / m, z = i % 2 ? a : -a; top.push([x, z + t / 2]); bot.push([x, z - t / 2]); }
        g.prism('y', top.concat(bot.reverse()), 0, h - 0.035, p.color);
      };
      if (p.state === 'Aberto') { const pw = Math.max(0.15, w * 0.2); panel(-w / 2, -w / 2 + pw, 0.05); panel(w / 2 - pw, w / 2, 0.05); }
      else { panel(-w / 2, -0.005, 0.1); panel(0.005, w / 2, 0.1); }
      return g;
    }
  });

  /* ===================== JANELAS ===================== */
  const FW = 0.05, SW = 0.06;
  function frame4(g, x0, x1, y0, y1, z0_, z1, fw, c) {
    g.box(x0, x0 + fw, y0, y1, z0_, z1, c);
    g.box(x1 - fw, x1, y0, y1, z0_, z1, c);
    g.box(x0 + fw, x1 - fw, y0, y0 + fw, z0_, z1, c);
    g.box(x0 + fw, x1 - fw, y1 - fw, y1, z0_, z1, c);
  }
  function sash(g, x0, x1, y0, y1, z0_, z1, c, panelH) {
    frame4(g, x0, x1, y0, y1, z0_, z1, SW, c);
    const zm = (z0_ + z1) / 2;
    let gy0 = y0 + SW;
    if (panelH) { g.box(x0 + SW, x1 - SW, gy0, gy0 + panelH, zm - 0.01, zm + 0.01, c); g.box(x0 + SW, x1 - SW, gy0 + panelH, gy0 + panelH + 0.03, z0_, z1, c); gy0 += panelH + 0.03; }
    g.box(x0 + SW, x1 - SW, gy0, y1 - SW, zm - 0.003, zm + 0.003, C.glass);
  }
  function winHandle(g, x, y, zf, zt, c, horiz) {
    const zm = zf + (zt - zf) * 0.4;
    if (horiz) { g.box(x - 0.03, x + 0.03, y - 0.012, y + 0.012, zf, zm, c); g.box(x - 0.01, x + 0.12, y - 0.008, y + 0.008, zm, zt, c); }
    else { g.box(x - 0.012, x + 0.012, y - 0.03, y + 0.03, zf, zm, c); g.box(x - 0.008, x + 0.008, y - 0.12, y + 0.01, zm, zt, c); }
  }
  const winParams = (w, h, sill, minW, minH) => [W(w, minW, 3.0), H(h, minH, 2.6), num('sill', 'Peitoril (altura ao chão)', sill, 0, 2.0),
    num('depth', 'Espessura do caixilho', 0.07, 0.05, 0.2), col('color', 'Cor do caixilho', C.white)];
  function windowDef(id, name, w, h, sill, minW, minH, extra, body) {
    def({
      id, name, cat: 'janelas', mount: 'opening', params: winParams(w, h, sill, minW, minH).concat(extra || []),
      dims: p => ({y0: p.sill}),
      make: p => {
        const g = new G(), w = p.width, h = p.height, s = p.sill, fd = p.depth;
        frame4(g, -w / 2, w / 2, s, s + h, -fd / 2, fd / 2, FW, p.color);
        body(g, p, -w / 2 + FW, w / 2 - FW, s + FW, s + h - FW, fd);
        return {g, cut: {w, h, sill: s}};
      }
    });
  }
  windowDef('janela-fixa', 'Janela fixa', 1.0, 1.2, 0.9, 0.3, 0.3, null, (g, p, x0, x1, y0, y1) => g.box(x0, x1, y0, y1, -0.003, 0.003, C.glass));
  const sideP = ch('side', 'Puxador', ['Direita', 'Esquerda']);
  windowDef('janela-batente-1', 'Janela de batente (1 folha)', 0.7, 1.2, 0.9, 0.4, 0.4, [sideP], (g, p, x0, x1, y0, y1, fd) => {
    sash(g, x0, x1, y0, y1, -fd * 0.3, fd * 0.3, p.color);
    const hx = p.side === 'Esquerda' ? x0 + SW / 2 : x1 - SW / 2;
    winHandle(g, hx, (y0 + y1) / 2, fd * 0.3, fd / 2, C.inox);
  });
  windowDef('janela-batente-2', 'Janela de batente (2 folhas)', 1.2, 1.2, 0.9, 0.7, 0.4, null, (g, p, x0, x1, y0, y1, fd) => {
    sash(g, x0, 0, y0, y1, -fd * 0.3, fd * 0.3, p.color);
    sash(g, 0, x1, y0, y1, -fd * 0.3, fd * 0.3, p.color);
    winHandle(g, SW / 2, (y0 + y1) / 2, fd * 0.3, fd / 2, C.inox);
  });
  windowDef('janela-correr', 'Janela de correr (2 folhas)', 1.6, 1.2, 0.9, 0.7, 0.4, null, (g, p, x0, x1, y0, y1, fd) => {
    const ov = 0.06, sw2 = (x1 - x0 + ov) / 2;
    sash(g, x0, x0 + sw2, y0, y1, -fd * 0.4, -fd * 0.05, p.color);
    sash(g, x1 - sw2, x1, y0, y1, fd * 0.05, fd * 0.4, p.color);
    const ym = (y0 + y1) / 2, hl = Math.min(0.2, (y1 - y0) * 0.4);
    g.box(x0 + 0.02, x0 + 0.035, ym - hl / 2, ym + hl / 2, -fd * 0.05, fd * 0.3, C.inox);
    g.box(x1 - 0.035, x1 - 0.02, ym - hl / 2, ym + hl / 2, fd * 0.4, fd / 2, C.inox);
  });
  windowDef('janela-basculante', 'Janela basculante', 0.6, 0.4, 1.6, 0.3, 0.3, null, (g, p, x0, x1, y0, y1, fd) => {
    sash(g, x0, x1, y0, y1, -fd * 0.3, fd * 0.3, p.color);
    winHandle(g, -0.045, y1 - SW / 2, fd * 0.3, fd / 2, C.inox, true);
  });
  windowDef('porta-janela', 'Porta-janela (2 folhas)', 1.4, 2.1, 0, 0.8, 1.8, null, (g, p, x0, x1, y0, y1, fd) => {
    sash(g, x0, 0, y0, y1, -fd * 0.3, fd * 0.3, p.color, 0.35);
    sash(g, 0, x1, y0, y1, -fd * 0.3, fd * 0.3, p.color, 0.35);
    winHandle(g, SW / 2, y0 + 1.05, fd * 0.3, fd / 2, C.inox);
  });

  /* ===================== PORTAS ===================== */
  const AW = 0.05;
  function lever(g, x, y, zs, ze, dir, c) {
    // zs: face da folha; ze: até onde pode sair (com sinal)
    const sg = Math.sign(ze - zs), pr = Math.abs(ze - zs), z1 = zs + sg * Math.min(0.012, pr * 0.3), z2 = zs + sg * pr;
    g.box(x - 0.025, x + 0.025, y - 0.035, y + 0.035, Math.min(zs, z1), Math.max(zs, z1), c);
    g.box(x - 0.008, x + 0.008, y - 0.008, y + 0.008, Math.min(z1, z2), Math.max(z1, z2), c);
    const xb = x + dir * 0.13;
    const zz = z2 - sg * Math.min(0.015, pr * 0.3);
    g.box(Math.min(x, xb), Math.max(x, xb), y - 0.009, y + 0.009, Math.min(zz, z2), Math.max(zz, z2), c);
  }
  const doorParams = (wd, h, depth, extra) => [ch('width', 'Largura do vão', [0.6, 0.7, 0.8, 0.9, 1.0], wd), H(h, 1.9, 2.4), num('depth', 'Espessura do aro (parede)', depth, 0.1, 0.4),
    ch('side', 'Puxador', ['Direita', 'Esquerda']), col('color', 'Cor da folha', C.white), col('color2', 'Cor do aro', C.white)].concat(extra || []);
  function doorDef(id, name, params, body) {
    def({
      id, name, cat: 'portas', mount: 'opening', params,
      make: p => {
        const g = new G(), w = p.width, h = p.height, d = p.depth;
        g.box(-w / 2, -w / 2 + AW, 0, h, -d / 2, d / 2, p.color2);
        g.box(w / 2 - AW, w / 2, 0, h, -d / 2, d / 2, p.color2);
        g.box(-w / 2 + AW, w / 2 - AW, h - AW, h, -d / 2, d / 2, p.color2);
        body(g, p, -w / 2 + AW + 0.003, w / 2 - AW - 0.003, 0.01, h - AW - 0.003, d);
        return {g, cut: {w, h, sill: 0}};
      }
    });
  }
  function leaf(g, x0, x1, y0, y1, lt, c, handleSide, d, hc) {
    g.box(x0, x1, y0, y1, -lt / 2, lt / 2, c);
    if (!handleSide) return;
    const hx = handleSide > 0 ? x1 - 0.07 : x0 + 0.07, dir = -handleSide;
    lever(g, hx, 1.0, lt / 2, Math.min(lt / 2 + 0.06, d / 2), dir, hc);
    lever(g, hx, 1.0, -lt / 2, -Math.min(lt / 2 + 0.06, d / 2), dir, hc);
  }
  doorDef('porta-simples', 'Porta simples', doorParams(0.8, 2.0, 0.15), (g, p, x0, x1, y0, y1, d) => {
    leaf(g, x0, x1, y0, y1, 0.04, p.color, p.side === 'Esquerda' ? -1 : 1, d, C.inox);
  });
  doorDef('porta-dupla', 'Porta dupla', [num('width', 'Largura do vão', 1.4, 1.1, 2.0), H(2.0, 1.9, 2.4), num('depth', 'Espessura do aro (parede)', 0.15, 0.1, 0.4),
    col('color', 'Cor das folhas', C.white), col('color2', 'Cor do aro', C.white)], (g, p, x0, x1, y0, y1, d) => {
    leaf(g, x0, -0.002, y0, y1, 0.04, p.color, 1, d, C.inox);
    leaf(g, 0.002, x1, y0, y1, 0.04, p.color, -1, d, C.inox);
  });
  doorDef('porta-correr', 'Porta de correr (embutida)', [ch('width', 'Largura do vão', [0.6, 0.7, 0.8, 0.9, 1.0], 0.8), H(2.0, 1.9, 2.4),
    num('depth', 'Espessura do aro (parede)', 0.15, 0.1, 0.4), ch('side', 'Puxador', ['Direita', 'Esquerda']), col('color', 'Cor da folha', C.oak), col('color2', 'Cor do aro', C.white)],
  (g, p, x0, x1, y0, y1, d) => {
    leaf(g, x0, x1, y0, y1, 0.04, p.color, 0, d);
    const hx = p.side === 'Esquerda' ? x0 + 0.05 : x1 - 0.05;
    for (const s of [-1, 1]) { const zs = s * 0.02, ze = s * 0.026; g.box(hx - 0.012, hx + 0.012, 0.9, 1.15, Math.min(zs, ze), Math.max(zs, ze), C.dark); }
    g.box(x0 - 0.003, x1 + 0.003, y1 - 0.0, y1 + 0.003 - 0.0005, -0.012, 0.012, C.metal);
  });
  doorDef('porta-entrada', 'Porta de entrada', [ch('width', 'Largura do vão', [0.8, 0.9, 1.0, 1.1], 0.9), H(2.1, 2.0, 2.4), num('depth', 'Espessura do aro (parede)', 0.2, 0.12, 0.4),
    ch('side', 'Puxador', ['Direita', 'Esquerda']), col('color', 'Cor da folha', C.walnut), col('color2', 'Cor do aro', C.walnut)],
  (g, p, x0, x1, y0, y1, d) => {
    const lt = 0.06, sd = p.side === 'Esquerda' ? -1 : 1;
    g.box(x0, x1, y0, y1, -lt / 2, lt / 2, p.color);
    const pc = shadeHex(p.color, 0.1), m = 0.1, ph = (y1 - y0 - 4 * m) / 3;
    for (let i = 0; i < 3; i++) { const ya = y0 + m + i * (ph + m); g.box(x0 + m, x1 - m, ya, ya + ph, lt / 2, lt / 2 + 0.008, pc); }
    const hx = sd > 0 ? x1 - 0.06 : x0 + 0.06, pr = Math.min(0.06, d / 2 - lt / 2);
    g.box(hx - 0.012, hx + 0.012, 0.7, 1.4, lt / 2 + pr * 0.6, lt / 2 + pr, C.inox);
    g.box(hx - 0.008, hx + 0.008, 0.75, 0.77, lt / 2, lt / 2 + pr * 0.6, C.inox);
    g.box(hx - 0.008, hx + 0.008, 1.33, 1.35, lt / 2, lt / 2 + pr * 0.6, C.inox);
    lever(g, hx, 1.0, -lt / 2, -Math.min(lt / 2 + 0.06, d / 2), -sd, C.inox);
    g.cyl('z', 0, 1.55, 0.008, 0.008, lt / 2 - 0.001, lt / 2 + 0.006, C.inox, 12);
  });

  /* ===================== RODAPÉS ===================== */
  def({
    id: 'rodape-reto', name: 'Rodapé (troço reto)', cat: 'rodapes', mount: 'wall',
    params: [num('width', 'Comprimento', 1.0, 0.1, 6.0), H(0.08, 0.04, 0.15), num('depth', 'Espessura', 0.015, 0.008, 0.03), col('color', 'Cor', C.white)],
    make: p => {
      const g = new G(), w = p.width, h = p.height, d = p.depth;
      g.prism('x', [[-d / 2, 0], [d / 2, 0], [d / 2, h - d / 2], [0, h], [-d / 2, h]], -w / 2, w / 2, p.color);
      return g;
    }
  });

  /* rodapé ao longo de um contorno: pts [[x,z]] ou [[x,y,z]]; tiras do lado de dentro (contorno
     fechado) ou à esquerda (opts.side='left'|'right'); cantos em meia-esquadria; gaps = [[ini,fim]]
     em distância ao longo do contorno desde o 1.º ponto (vãos de portas). */
  function skirting(pts, opts) {
    opts = opts || {};
    const h = opts.height > 0 ? opts.height : 0.08, t = opts.thickness > 0 ? opts.thickness : 0.015, closed = opts.closed !== false && opts.closed !== 0;
    const c = opts.color || C.white;
    let y0 = 0;
    const P = [];
    for (const q of pts || []) {
      const p = q.length >= 3 ? [q[0], q[2]] : [q[0], q[1]];
      if (q.length >= 3 && !P.length) y0 = q[1];
      if (!isFinite(p[0]) || !isFinite(p[1])) continue;
      const l = P[P.length - 1];
      if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 1e-6) P.push(p);
    }
    if (closed) while (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) <= 1e-6) P.pop();
    const g = new G();
    if (P.length < 2) return g.out();
    // remove pontos colineares em que a linha volta para trás (seg. nulos já fora)
    const n = P.length, segs = closed ? n : n - 1;
    let ar = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; }
    // normal "esquerda" de (dx,dz) no plano xz visto de cima: (dz,-dx) ... escolher o lado
    let side;
    if (closed) side = ar > 0 ? 1 : -1;   // interior fica à esquerda (n = (-dz,dx)) se ar>0
    else side = opts.side === 'right' ? -1 : 1;
    const dir = [], nor = [], L = [];
    for (let i = 0; i < segs; i++) {
      const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      dir.push([dx / l, dz / l]); nor.push([-dz / l * side, dx / l * side]); L.push(l);
    }
    // pontos deslocados em meia-esquadria em cada vértice
    const off = (i) => {
      const hasPrev = closed || i > 0, hasNext = closed || i < segs;
      const ip = (i - 1 + segs) % segs, inx = i % segs;
      if (!hasPrev) return null;
      if (!hasNext) return null;
      const n1 = nor[ip], n2 = nor[inx], s = [n1[0] + n2[0], n1[1] + n2[1]], sl = Math.hypot(s[0], s[1]);
      if (sl < 1e-6) return null;
      const m = [s[0] / sl, s[1] / sl], cosh = m[0] * n1[0] + m[1] * n1[1];
      if (cosh < 0.25) return null;   // ângulo demasiado agudo: ponta em esquadria simples
      const k = t / cosh;
      return [P[i % n][0] + m[0] * k, P[i % n][1] + m[1] * k];
    };
    const gaps = (opts.gaps || []).map(q => [Math.min(q[0], q[1]), Math.max(q[0], q[1])]).filter(q => isFinite(q[0]) && isFinite(q[1]) && q[1] > q[0]);
    if (closed) { const per = L.reduce((x, y) => x + y, 0); gaps.slice().forEach(q => { gaps.push([q[0] - per, q[1] - per], [q[0] + per, q[1] + per]); }); }
    let acc = 0;
    for (let i = 0; i < segs; i++) {
      const a = P[i], l = L[i], d = dir[i], nn = nor[i];
      const qa = off(i), qb = off(i + 1);
      // intervalos que ficam, depois de tirar os vãos
      let ivs = [[0, l]];
      for (const gp of gaps) {
        const g0 = gp[0] - acc, g1 = gp[1] - acc, next = [];
        for (const iv of ivs) {
          if (g1 <= iv[0] || g0 >= iv[1]) { next.push(iv); continue; }
          if (g0 > iv[0]) next.push([iv[0], g0]);
          if (g1 < iv[1]) next.push([g1, iv[1]]);
        }
        ivs = next;
      }
      for (const iv of ivs) {
        if (iv[1] - iv[0] < 1e-3) continue;
        const p0 = [a[0] + d[0] * iv[0], a[1] + d[1] * iv[0]], p1 = [a[0] + d[0] * iv[1], a[1] + d[1] * iv[1]];
        let o0 = iv[0] <= 1e-9 && qa ? qa : [p0[0] + nn[0] * t, p0[1] + nn[1] * t];
        let o1 = iv[1] >= l - 1e-9 && qb ? qb : [p1[0] + nn[0] * t, p1[1] + nn[1] * t];
        // evitar que a meia-esquadria cruze num troço curto
        const pr0 = (o0[0] - a[0]) * d[0] + (o0[1] - a[1]) * d[1], pr1 = (o1[0] - a[0]) * d[0] + (o1[1] - a[1]) * d[1];
        if (pr1 - pr0 < 1e-4) { o0 = [p0[0] + nn[0] * t, p0[1] + nn[1] * t]; o1 = [p1[0] + nn[0] * t, p1[1] + nn[1] * t]; }
        g.prism('y', [p0, p1, o1, o0], y0, y0 + h, c);
      }
      acc += l;
    }
    return g.out();
  }

  /* ===================== MATERIAIS ===================== */
  const materials = [
    {id: 'madeira-clara', name: 'Madeira clara', color: '#d9b98c', pattern: 'wood', scale: 0.15},
    {id: 'madeira-escura', name: 'Madeira escura', color: '#6f4a30', pattern: 'wood', scale: 0.15},
    {id: 'carvalho', name: 'Carvalho', color: '#b8895a', pattern: 'wood', scale: 0.18},
    {id: 'nogueira', name: 'Nogueira', color: '#7d5639', pattern: 'wood', scale: 0.18},
    {id: 'mosaico-branco', name: 'Mosaico branco', color: '#eeede8', pattern: 'tile', scale: 0.6},
    {id: 'mosaico-cinza', name: 'Mosaico cinzento', color: '#9a9b9a', pattern: 'tile', scale: 0.6},
    {id: 'azulejo-branco', name: 'Azulejo branco', color: '#f5f6f4', pattern: 'tile', scale: 0.2},
    {id: 'azulejo-azul', name: 'Azulejo azul', color: '#5d86b0', pattern: 'tile', scale: 0.15},
    {id: 'pedra', name: 'Pedra', color: '#a59d8f', pattern: 'stone', scale: 0.4},
    {id: 'marmore', name: 'Mármore', color: '#e9e6e0', pattern: 'stone', scale: 0.8},
    {id: 'alcatifa', name: 'Alcatifa', color: '#8b8a86', pattern: 'carpet', scale: 0.5},
    {id: 'betao', name: 'Betão', color: '#b4b2ad', pattern: 'plain', scale: 1},
    {id: 'tinta-branca', name: 'Tinta branca', color: '#f4f2ec', pattern: 'plain', scale: 1},
    {id: 'tinta-cinza', name: 'Tinta cinza claro', color: '#d5d4d0', pattern: 'plain', scale: 1},
    {id: 'tinta-areia', name: 'Tinta areia', color: '#e6d9bf', pattern: 'plain', scale: 1},
    {id: 'tijolo', name: 'Tijolo à vista', color: '#a65a3f', pattern: 'tile', scale: 0.25}
  ];
  const cats = [
    {id: 'sofas', name: 'Sofás'}, {id: 'mesas', name: 'Mesas'}, {id: 'cadeiras', name: 'Cadeiras'}, {id: 'camas', name: 'Quarto'},
    {id: 'armarios', name: 'Armários e estantes'}, {id: 'cozinha', name: 'Cozinha'}, {id: 'casa-de-banho', name: 'Casa de banho'},
    {id: 'iluminacao', name: 'Iluminação'}, {id: 'eletronica', name: 'Eletrónica'}, {id: 'decoracao', name: 'Decoração'},
    {id: 'janelas', name: 'Janelas'}, {id: 'portas', name: 'Portas'}, {id: 'rodapes', name: 'Rodapés'}
  ];

  /* ===================== utilidades ===================== */
  function shadeHex(hex, k) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    const f = v => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255));
    return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  /* ===================== ícones (24×24, traço) ===================== */
  function icon(id) {
    const d = ICONS[id] || 'M4 8h16v10H4zM4 8l4-4h12l-4 4M20 4v10l-4 4';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  }
  var ICONS = {
    'sofa-2': 'M3 11v6h18v-6M5 11V7h14v4M3 11h3v3h12v-3h3M5 17v2M19 17v2M12 11v3',
    'sofa-3': 'M2 11v6h20v-6M4 11V7h16v4M2 11h2v3h16v-3h2M4 17v2M20 17v2M9.3 11v3M14.7 11v3',
    'poltrona': 'M5 11v6h14v-6M7 11V6h10v5M5 11h2v3h10v-3h2M6 17v2M18 17v2',
    'sofa-chaise': 'M2 9v6h12v5h8V9M4 9V6h16v3M2 9h2v3h12v8M16 12h4',
    'puff': 'M5 9h14v9H5zM5 12h14',
    'mesa-jantar': 'M3 9h18M5 9v10M19 9v10M3 9v1.5h18V9M8 6v3M12 6v3M16 6v3',
    'mesa-centro': 'M3 12h18v1.5H3zM5 13.5V18M19 13.5V18M5 16h14',
    'mesa-apoio': 'M6 8h12v1.5H6zM8 9.5V19M16 9.5V19',
    'secretaria': 'M3 9h18M4 9v10M14 9v10h6V9M14 12.5h6M14 15.5h6',
    'mesa-cozinha-redonda': 'M4 9a8 2 0 0 0 16 0a8 2 0 0 0-16 0M12 11v7M8 19h8',
    'cadeira-jantar': 'M7 3v18M17 3v18M7 12h10M7 5h10M7 8h10M7 12v2h10v-2',
    'cadeira-escritorio': 'M8 3h8v7H8zM6 12h12M12 12v5M6 19l6-2 6 2M7 12V9M17 12V9',
    'banco-alto': 'M7 6h10v2H7zM8 8l-1 13M16 8l1 13M7.5 15h9',
    'cama-solteiro': 'M6 4v16M6 9h12v8M6 17h12M8 9V7h4v2M6 13h12',
    'cama-casal': 'M3 5v14M3 9h18v8M3 17h18M5 9V7h5v2M14 9V7h5v2M3 13h18',
    'cama-king': 'M2 5v14M2 9h20v8M2 17h20M4 9V7h6v2M14 9V7h6v2M2 13h20',
    'mesa-cabeceira': 'M6 7h12v12H6zM6 13h12M11 10h2M11 16h2M7 19v2M17 19v2',
    'roupeiro': 'M5 3h14v18H5zM12 3v18M10 10v3M14 10v3',
    'comoda': 'M4 6h16v13H4zM4 10.3h16M4 14.6h16M10 8h4M10 12.5h4M10 17h4',
    'estante': 'M5 3h14v18H5zM5 8h14M5 13h14M5 17.5h14M7 8V5M9 8V5.5M11 13v-3',
    'movel-tv': 'M7 3h10v6H7zM12 9v1M2 11h20v7H2zM8 11v7M16 11v7',
    'aparador': 'M3 7h18v10H3zM9 7v10M15 7v10M5 17v3M19 17v3',
    'bancada-base': 'M4 6h16M4 7.5h16M5 7.5V19h14V7.5M12 9v10M10 12v2M14 12v2',
    'armario-superior': 'M3 3h18M5 5h14v9H5zM12 5v9M10.5 12v1.5M13.5 12v1.5',
    'coluna-forno': 'M6 2h12v20H6zM6 8h12M6 14h12M8 10h8v3H8z',
    'frigorifico': 'M6 2h12v20H6zM6 10h12M15 5v3M15 12v4',
    'fogao': 'M4 6h16v15H4zM4 9h16M7 12h10v6H7zM8 4.5h2M14 4.5h2',
    'placa': 'M3 9h18v6H3zM8 12a2 1 0 1 0 0.01 0M16 12a2 1 0 1 0 0.01 0',
    'lava-loica': 'M3 10h18M5 10v10h14V10M8 10l1 3h6l1-3M12 4v3M12 4h3',
    'ilha': 'M2 9h20M2 10.5h20M4 10.5V19h16v-8.5M9 10.5V19M15 10.5V19',
    'exaustor': 'M10 3h4v8h-4zM4 16l4-5h8l4 5zM4 16h16',
    'sanita': 'M7 3h10v6H7zM6 11h12a6 4 0 0 1-12 0M9 15l1 5h4l1-5',
    'lavatorio': 'M3 10h18v3H3zM8 10V7M5 13v7h14v-7M12 13v7',
    'base-duche': 'M4 18h16v2H4zM6 18V4M20 18V4M6 4h7M13 4v2M11 8l-1 2M14 8l1 2',
    'banheira': 'M3 11h18v3a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 18l-1 2M18 18l1 2M6 11V6a2 2 0 0 1 4 0',
    'espelho': 'M7 3h10v18H7zM9 6l3-2M9 10l6-4',
    'candeeiro-pendente': 'M12 2v8M8 10h8l3 6H5zM10 19h4',
    'plafonier': 'M4 6h16M6 6v3a6 3 0 0 0 12 0V6',
    'candeeiro-pe': 'M8 3h8l2 6H6zM12 9v11M8 21h8',
    'candeeiro-mesa': 'M8 5h8l2 6H6zM12 11v6M8 18h8v2H8z',
    'aplique': 'M4 7v8M4 11h6M8 6h6l1 9H7z',
    'televisao': 'M3 4h18v12H3zM9 20h6M12 16v4',
    'monitor': 'M4 4h16v11H4zM12 15v4M8 20h8',
    'computador-torre': 'M7 2h10v20H7zM10 5h4M10 8h4M12 17a1 1 0 1 0 .01 0',
    'portatil': 'M5 5h14v10H5zM2 18h20l-2-3H4z',
    'colunas': 'M7 2h10v20H7zM12 15a3 3 0 1 0 .01 0M12 7a1.5 1.5 0 1 0 .01 0',
    'tapete': 'M3 7h18v10H3zM6 10h12v4H6zM3 9H1M3 15H1M21 9h2M21 15h2',
    'planta': 'M8 15h8l-1 6H9zM12 15V9M12 9c-4 0-6-3-6-6 4 0 6 3 6 6zM12 11c3 0 5-2 5-5-3 0-5 2-5 5z',
    'quadro': 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9a1 1 0 1 0 .01 0',
    'cortinado': 'M2 3h20M4 3v18M7 3v18M17 3v18M20 3v18M4 21h3M17 21h3',
    'janela-fixa': 'M4 3h16v18H4zM6 5h12v14H6z',
    'janela-batente-1': 'M4 3h16v18H4zM6 5h12v14H6zM16 11v3',
    'janela-batente-2': 'M4 3h16v18H4zM12 3v18M10.5 11v3',
    'janela-correr': 'M3 4h18v16H3zM5 6h8v12H5zM11 6h8v12h-8M6 11v3',
    'janela-basculante': 'M3 7h18v10H3zM5 9h14v6H5zM10 9h4',
    'porta-janela': 'M5 2h14v20H5zM12 2v20M5 16h14M10.5 11v2',
    'porta-simples': 'M6 2h12v20H6zM8 4h8v18M14 12h1',
    'porta-dupla': 'M3 2h18v20H3zM12 2v20M10 12h1M13 12h1',
    'porta-correr': 'M2 3h20M5 3v19h10V3M15 6h4v16M13 11v4',
    'porta-entrada': 'M5 2h14v20H5zM8 5h8v4H8zM8 11h8v4H8zM15 17v3',
    'rodape-reto': 'M3 4v14h18M3 18v2h18v-2M3 15h18'
  };

  for (const it of items) it.icon = icon(it.id);
  const Library = {
    version: '1.0.0',
    items, cats, materials, skirting,
    get: id => items.find(i => i.id === id) || null,
    build: (id, params) => { const it = items.find(i => i.id === id); return it ? it.build(params) : null; },
    _G: G
  };
  return Library;
});
