/* Skretch Down — Mobília v2: motor de árvore de peças paramétricas (protótipo).
   Uma peça de mobília = parâmetros tipados + variáveis derivadas (fórmulas) + árvore de peças.
   Cada peça tem nome, papel (role), forma paramétrica, ranhura de material (slot) e regras
   (repeat / hide / fórmulas relativas às medidas do pai), à maneira dos Dynamic Components.
   Saída: geometria no formato da library.js ({v,e,f}, metros, Y para cima, origem no centro da
   base, frente +Z) + mapa de peças por intervalo de faces (para tocar numa peça no 3D).
   Sem dependências e sem eval(): as fórmulas passam por um analisador próprio.
   window.Furn2 no browser, module.exports no node. */
(function (root, factory) {
  const F = factory();
  if (typeof module === 'object' && module.exports) module.exports = F;
  if (typeof window !== 'undefined') window.Furn2 = F;
})(this, function () {
  'use strict';
  const EPS = 1e-5, MAX_REPEAT = 400;   // um modelo nunca gera mais do que isto por peça repetida (ficheiros de fora não penduram a app)

  /* ===================== fórmulas ===================== */
  // gramática: ternário ?: · || && · == != < <= > >= · + - · * / % · unário - ! · ^ · chamadas f(a,b) · a[i] · números, 'texto', identificadores
  const FN = {
    min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs, sqrt: Math.sqrt,
    sin: d => Math.sin(d * Math.PI / 180), cos: d => Math.cos(d * Math.PI / 180), tan: d => Math.tan(d * Math.PI / 180),
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)), choose: (i, ...a) => a[Math.max(0, Math.min(a.length - 1, i | 0))],
    if: (c, a, b) => (c ? a : b), snap: (v, s) => Math.round(v / s) * s, sum: (...a) => a.reduce((s, x) => s + x, 0),
    lerp: (a, b, t) => a + (b - a) * t, len: a => (a == null ? 0 : a.length), at: (a, i) => (a ? a[Math.max(0, Math.min(a.length - 1, i | 0))] : undefined),
    // soma dos primeiros k elementos de uma lista (posição acumulada de módulos/gavetas)
    acc: (a, k) => { let s = 0; for (let i = 0; i < Math.min(k, a ? a.length : 0); i++) s += +a[i]; return s; }
  };
  function tokenize(s) {
    const T = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.eE]/.test(s[j])) { if (/[eE]/.test(s[j]) && /[+-]/.test(s[j + 1])) j++; j++; } T.push({t: 'n', v: parseFloat(s.slice(i, j))}); i = j; continue; }
      if (/[A-Za-z_À-ÿ]/.test(c)) { let j = i; while (j < s.length && /[A-Za-z0-9_À-ÿ.]/.test(s[j])) j++; T.push({t: 'id', v: s.slice(i, j)}); i = j; continue; }
      if (c === "'" || c === '"') { const j = s.indexOf(c, i + 1); if (j < 0) throw new Error('Texto sem fim na fórmula'); T.push({t: 's', v: s.slice(i + 1, j)}); i = j + 1; continue; }
      const two = s.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) { T.push({t: 'op', v: two}); i += 2; continue; }
      T.push({t: 'op', v: c}); i++;
    }
    return T;
  }
  const BP = {'?': 1, '||': 2, '&&': 3, '==': 4, '!=': 4, '<': 5, '<=': 5, '>': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7, '^': 9, '[': 10, '(': 10};
  const MAX_SRC = 4000, MAX_DEPTH = 64, BAD = new Set(['__proto__', 'constructor', 'prototype']);
  const isBad = k => BAD.has(k);
  function parse(src) {
    if (src.length > MAX_SRC) throw new Error('Fórmula demasiado comprida');
    const T = tokenize(src); let p = 0, depth = 0;
    const peek = () => T[p], next = () => T[p++];
    const expect = v => { const t = next(); if (!t || t.v !== v) throw new Error('Esperava «' + v + '» em ' + src); };
    function nud(t) {
      if (!t) throw new Error('Fórmula incompleta: ' + src);
      if (t.t === 'n') { const v = t.v; return () => v; }
      if (t.t === 's') { const v = t.v; return () => v; }
      if (t.t === 'id') {
        const name = t.v;
        if (name === 'true') return () => true;
        if (name === 'false') return () => false;
        if (peek() && peek().v === '(') {
          next(); const args = [];
          if (peek().v !== ')') { do { args.push(expr(0)); } while (peek().v === ',' && next()); }
          expect(')');
          const f = Object.prototype.hasOwnProperty.call(FN, name) ? FN[name] : null; if (!f) throw new Error('Função desconhecida: ' + name);
          if (name === 'if') return s => (args[0](s) ? args[1](s) : args[2](s));
          return s => f(...args.map(a => a(s)));
        }
        const path = name.split('.');
        if (path.some(isBad)) throw new Error('Nome proibido na fórmula: ' + name);
        if (path.length === 1) return s => { const v = s(name); if (v === undefined) throw new Error('Variável desconhecida: ' + name); return v; };
        return s => { let v = s(path[0]); for (let k = 1; k < path.length; k++) v = v == null ? undefined : v[path[k]]; return v; };
      }
      if (t.v === '(') { const e = expr(0); expect(')'); return e; }
      if (t.v === '[') { const items = []; if (peek().v !== ']') { do { items.push(expr(0)); } while (peek().v === ',' && next()); } expect(']'); return s => items.map(a => a(s)); }
      if (t.v === '-') { const e = expr(8); return s => -e(s); }
      if (t.v === '+') return expr(8);
      if (t.v === '!') { const e = expr(8); return s => !e(s); }
      throw new Error('Símbolo inesperado «' + t.v + '» em ' + src);
    }
    function expr(rbp) {
      if (++depth > MAX_DEPTH) throw new Error('Fórmula demasiado funda');
      try { return expr1(rbp); } finally { depth--; }
    }
    function expr1(rbp) {
      let left = nud(next());
      while (peek() && peek().t === 'op' && (BP[peek().v] || 0) > rbp) {
        const op = next().v, L = left;
        if (op === '?') { const a = expr(0); expect(':'); const b = expr(0); left = s => (L(s) ? a(s) : b(s)); continue; }
        if (op === '[') { const i = expr(0); expect(']'); left = s => { const a = L(s); return a == null ? undefined : a[i(s) | 0]; }; continue; }
        const R = expr(op === '^' ? BP[op] - 1 : BP[op]);
        left = ({
          '+': s => L(s) + R(s), '-': s => L(s) - R(s), '*': s => L(s) * R(s), '/': s => L(s) / R(s), '%': s => L(s) % R(s), '^': s => Math.pow(L(s), R(s)),
          '==': s => L(s) == R(s), '!=': s => L(s) != R(s), '<': s => L(s) < R(s), '<=': s => L(s) <= R(s), '>': s => L(s) > R(s), '>=': s => L(s) >= R(s),
          '&&': s => L(s) && R(s), '||': s => L(s) || R(s)
        })[op];
        if (!left) throw new Error('Operador desconhecido ' + op);
      }
      return left;
    }
    const e = expr(0);
    if (p < T.length) throw new Error('Sobrou «' + T[p].v + '» em ' + src);
    return e;
  }
  const CACHE = new Map();
  function compile(x) {
    if (typeof x === 'number' || typeof x === 'boolean' || x == null) return () => x;
    if (Array.isArray(x)) { const a = x.map(compile); return s => a.map(f => f(s)); }
    if (typeof x === 'object') { const ks = Object.keys(x), fs = ks.map(k => compile(x[k])); return s => { const o = {}; ks.forEach((k, i) => { o[k] = fs[i](s); }); return o; }; }
    let f = CACHE.get(x); if (!f) { f = parse(String(x)); if (CACHE.size > 5000) CACHE.clear(); CACHE.set(x, f); }
    return f;
  }
  const evalIn = (x, scope) => compile(x)(scope);

  /* ===================== geometria (mesmo formato da library.js) ===================== */
  const MAP = {x: (u, v, a) => [a, v, u], y: (u, v, a) => [u, a, v], z: (u, v, a) => [u, v, a]};
  const AXV = {x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1]};
  const z0 = n => (Math.abs(n) < 1e-14 ? 0 : n) + 0;
  function newell(P) { let x = 0, y = 0, z = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); } return [x, y, z]; }
  function G() { this.v = []; this.f = []; this.tag = {}; }
  G.prototype._shell = function (verts, loops) {
    const b = this.v.length;
    for (const p of verts) this.v.push([z0(p[0]), z0(p[1]), z0(p[2])]);
    for (const L of loops) this.f.push(Object.assign({o: L.map(i => i + b), h: []}, this.tag));
    return this;
  };
  G.prototype.prism = function (axis, pts, a0, a1, o) {
    o = o || {};
    if (a1 < a0) { const t = a0; a0 = a1; a1 = t; }
    if (a1 - a0 < EPS) return this;
    const P = [];
    for (const p of pts) { const q = P[P.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7) P.push(p); }
    while (P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) <= 1e-7) P.pop();
    if (P.length < 3) return this;
    const s0 = o.s0 == null ? 1 : o.s0, s1 = o.s1 == null ? 1 : o.s1, cu = o.cu || 0, cv = o.cv || 0, M = MAP[axis];
    const ring = (a, s) => P.map(p => M(cu + (p[0] - cu) * s, cv + (p[1] - cv) * s, a));
    let B = ring(a0, s0), T = ring(a1, s1);
    const nn = newell(T), ax = AXV[axis];
    if (nn[0] * ax[0] + nn[1] * ax[1] + nn[2] * ax[2] < 0) { B.reverse(); T.reverse(); }
    const n = P.length, loops = [];
    if (s1 > 1e-6) loops.push(T.map((_, i) => n + i));
    if (s0 > 1e-6) loops.push(B.map((_, i) => n - 1 - i));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; loops.push([i, j, n + j, n + i]); }
    return this._shell(B.concat(T), loops);
  };
  G.prototype.box = function (x0, x1, y0, y1, za, zb) {
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (zb < za) [za, zb] = [zb, za];
    if (x1 - x0 < EPS || zb - za < EPS) return this;
    return this.prism('y', [[x0, za], [x1, za], [x1, zb], [x0, zb]], y0, y1);
  };
  // retângulo de cantos redondos (perfil 2D), r limitado a metade do lado; seg segmentos por canto
  function rrect(u0, u1, v0, v1, r, seg) {
    r = Math.max(0, Math.min(r, (u1 - u0) / 2 - 1e-4, (v1 - v0) / 2 - 1e-4));
    if (r < 1e-4) return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const P = [], C = [[u1 - r, v0 + r, -90], [u1 - r, v1 - r, 0], [u0 + r, v1 - r, 90], [u0 + r, v0 + r, 180]];
    for (const [cu, cv, a0] of C) for (let k = 0; k <= seg; k++) { const a = (a0 + 90 * k / seg) * Math.PI / 180; P.push([cu + r * Math.cos(a), cv + r * Math.sin(a)]); }
    return P;
  }
  // caixa boleada: arredonda as 4 arestas paralelas ao eixo `along` (perfil no plano dos outros dois)
  G.prototype.rbox = function (x0, x1, y0, y1, za, zb, r, along, seg) {
    seg = seg || 4; along = along || 'x';
    if (along === 'x') return this.prism('x', rrect(za, zb, y0, y1, r, seg), x0, x1);
    if (along === 'z') return this.prism('z', rrect(x0, x1, y0, y1, r, seg), za, zb);
    return this.prism('y', rrect(x0, x1, za, zb, r, seg), y0, y1);
  };
  function ngon(cu, cv, ru, rv, n) { const P = []; for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / n; P.push([cu + ru * z0(Math.cos(t)), cv + rv * z0(Math.sin(t))]); } return P; }
  G.prototype.cyl = function (axis, cu, cv, ru, rv, a0, a1, n, s1, s0) {
    if (ru < EPS || rv < EPS) return this;
    return this.prism(axis, ngon(cu, cv, ru, rv, n || 16), a0, a1, {cu, cv, s0: s0 == null ? 1 : s0, s1: s1 == null ? 1 : s1});
  };
  // revolução em Y: perfil [[r,y],...] de baixo para cima → troncos de cone empilhados
  G.prototype.revolve = function (cx, cz, prof, n) {
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; const R = Math.max(r0, r1);
      if (R < EPS || Math.abs(y1 - y0) < EPS) continue;
      this.cyl('y', cx, cz, R, R, y0, y1, n || 20, r1 / R, r0 / R);
    }
    return this;
  };
  /* (F3 corridas) placa com recortes retangulares (bancada com cuba e placa): [x0,x1]×[y0,y1]×[z0,z1] menos
     os furos [[hx0,hx1,hz0,hz1],…] atravessados em Y. Faces de cima/baixo com furos (f.h) e paredes dos furos. */
  G.prototype.slab = function (x0, x1, y0, y1, z0, z1, holes) {
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (z1 < z0) [z0, z1] = [z1, z0];
    if (x1 - x0 < EPS || z1 - z0 < EPS || y1 - y0 < EPS) return this;
    const H = (holes || []).map(h => [Math.max(x0 + 1e-3, Math.min(h[0], h[1])), Math.min(x1 - 1e-3, Math.max(h[0], h[1])), Math.max(z0 + 1e-3, Math.min(h[2], h[3])), Math.min(z1 - 1e-3, Math.max(h[2], h[3]))])
      .filter(h => h[1] - h[0] > EPS && h[3] - h[2] > EPS);
    if (!H.length) return this.box(x0, x1, y0, y1, z0, z1);
    const b = this.v.length, V = [], ring = (a0, a1, c0, c1, y) => [[a0, y, c0], [a1, y, c0], [a1, y, c1], [a0, y, c1]];
    const loops = [ring(x0, x1, z0, z1, y0), ring(x0, x1, z0, z1, y1)].concat(...H.map(h => [ring(h[0], h[1], h[2], h[3], y0), ring(h[0], h[1], h[2], h[3], y1)]));
    loops.forEach(L => L.forEach(p => V.push(p.map(c => (Math.abs(c) < 1e-14 ? 0 : c) + 0))));
    for (const p of V) this.v.push(p);
    const idx = k => [0, 1, 2, 3].map(j => b + k * 4 + j);
    const nrm = L => newell(L.map(i => this.v[i]));
    const orient = (L, want) => { const n = nrm(L); return n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0 ? L.slice().reverse() : L; };
    const face = (o, h) => this.f.push(Object.assign({o, h: h || []}, this.tag));
    // cima (+Y) e baixo (−Y) com os furos em sentido contrário
    face(orient(idx(1), [0, 1, 0]), H.map((_, k) => orient(idx(3 + 2 * k), [0, -1, 0])));
    face(orient(idx(0), [0, -1, 0]), H.map((_, k) => orient(idx(2 + 2 * k), [0, 1, 0])));
    const sides = (lo, hi, inward, cx, cz) => {
      for (let j = 0; j < 4; j++) {
        const q = [lo[j], lo[(j + 1) % 4], hi[(j + 1) % 4], hi[j]], P = q.map(i => this.v[i]);
        const mx = (P[0][0] + P[1][0]) / 2 - cx, mz = (P[0][2] + P[1][2]) / 2 - cz;
        face(orient(q, inward ? [-mx, 0, -mz] : [mx, 0, mz]));
      }
    };
    sides(idx(0), idx(1), false, (x0 + x1) / 2, (z0 + z1) / 2);
    H.forEach((h, k) => sides(idx(2 + 2 * k), idx(3 + 2 * k), true, (h[0] + h[1]) / 2, (h[2] + h[3]) / 2));
    return this;
  };
  G.prototype.out = function () {
    const e = [], seen = new Set();
    for (const f of this.f) { const L = f.o; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], k = a < b ? a + '_' + b : b + '_' + a; if (!seen.has(k)) { seen.add(k); e.push([a, b]); } } }
    return {v: this.v, e, f: this.f};
  };

  /* ===================== materiais (ranhuras) ===================== */
  // cada ranhura (slot) aponta para um material da biblioteca + tingimento opcional
  function resolveSlots(tpl, over) {
    const out = {};
    for (const k in (tpl.slots || {})) out[k] = Object.assign({}, tpl.slots[k], (over && over[k]) || {});
    // ranhuras próprias criadas no editor (p.ex. «p:braco» quando a peça deixa de usar o material do pai)
    for (const k in (over || {})) if (!out[k]) out[k] = Object.assign({}, over[k]);
    return out;
  }

  /* ===================== parâmetros ===================== */
  // tipos: len (m, com passo), int (contagem ±), num, angle, bool, choice, list (lista de valores, p.ex. alturas de gavetas)
  function normalize(tpl, p) {
    p = p || {}; const out = {};
    for (const d of tpl.params) {
      let v = p[d.key];
      if (d.type === 'len' || d.type === 'num' || d.type === 'int' || d.type === 'angle') {
        v = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
        if (v == null || !isFinite(v)) v = d.default;
        if (d.type === 'int') v = Math.round(v);
        if (d.min != null) v = Math.max(d.min, v);
        if (d.max != null) v = Math.min(d.max, v);
      } else if (d.type === 'bool') v = v == null ? !!d.default : !!v;
      else if (d.type === 'choice') { if (!d.choices.some(c => (c.v != null ? c.v : c) === v)) v = d.default; }
      else if (d.type === 'list') { v = Array.isArray(v) && v.length <= 64 && v.every(x => (typeof x === 'number' && isFinite(x)) || (typeof x === 'string' && x.length <= 40)) ? v.slice() : (d.default || []).slice(); }
      else if (v == null) v = d.default;
      out[d.key] = v;
    }
    return out;
  }

  /* ===================== avaliação da árvore ===================== */
  function makeScope(vals, parent) { return name => (Object.prototype.hasOwnProperty.call(vals, name) ? vals[name] : (parent ? parent(name) : undefined)); }
  function evalVars(vars, scope) {
    const vals = {}; const s = makeScope(vals, scope);
    for (const k of Object.keys(vars || {})) vals[k] = evalIn(vars[k], s);
    return s;
  }

  /* gera: devolve {geo, parts:[{id,key,name,role,slot,f0,f1,box,idx}], slots, dims, warnings, params} */
  function build(tpl, params, opts) {
    opts = opts || {};
    const P = normalize(tpl, params);
    const warnings = [];
    // restrições dependentes: avisam e, se houver `fix`, corrigem o parâmetro (como CURRENT/NEAREST dos DC)
    for (const c of tpl.constraints || []) {
      const s0 = evalVars(tpl.vars, makeScope(P, makeScope(FN)));
      if (evalIn(c.if, s0)) { warnings.push(c.msg); if (c.fix) for (const k in c.fix) P[k] = evalIn(c.fix[k], s0); }
    }
    const scope = evalVars(tpl.vars, makeScope(P));
    const slots = resolveSlots(tpl, opts.slots);
    const hidden = new Set(opts.hideRoles || []);
    const g = new G(), parts = [];
    const ov = opts.parts || {};   // ajustes por peça: {partKey: {slot, hide}}

    function walk(list, scope, off, path) {
      for (const pt of list || []) {
        const n = pt.repeat != null ? Math.max(0, Math.min(MAX_REPEAT, Math.round(+evalIn(pt.repeat, scope)) || 0)) : 1;
        for (let i = 0; i < n; i++) {
          const loc = {i, n, ['i_' + (pt.id || 'p')]: i};
          let s = makeScope(loc, scope);
          if (pt.vars) s = evalVars(pt.vars, s);
          if (pt.hide != null && evalIn(pt.hide, s)) continue;
          const key = (path ? path + '/' : '') + pt.id + (n > 1 || pt.repeat != null ? '#' + i : '');
          const o = pt.at ? evalIn(pt.at, s) : [0, 0, 0];
          const off2 = [off[0] + o[0], off[1] + o[1], off[2] + o[2]];
          if (pt.parts) { walk(pt.parts, s, off2, key); }
          if (!pt.shape) continue;
          const po = ov[key] && ov[pt.id] ? Object.assign({}, ov[pt.id], ov[key]) : (ov[key] || ov[pt.id] || {});  // a peça sozinha ganha à regra do grupo
          if (po.hide || hidden.has(pt.role)) continue;
          // slot: nome fixo («frentes») ou fórmula começada por «=» («=i==0 ? 'vidro' : 'frentes'»)
          const slot = po.slot || (pt.slot ? (pt.slot[0] === '=' ? evalIn(pt.slot.slice(1), s) : pt.slot) : null);
          const sm = slots[slot] || {};
          g.tag = {c: sm.tint || sm.color || '#d9d9d6', mat: sm.mat || null};
          const f0 = g.f.length, v0 = g.v.length;
          shape(g, pt.shape, evalGeo(pt.shape, pt.geo, s), off2);
          if (g.f.length > f0) {
            let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
            for (let k = v0; k < g.v.length; k++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], g.v[k][a]); mx[a] = Math.max(mx[a], g.v[k][a]); }
            parts.push({id: pt.id, key, name: pt.name + (n > 1 ? ' ' + (i + 1) : ''), role: pt.role, slot, f0, f1: g.f.length, box: [mn, mx], idx: i, grain: pt.grain || null, pivot: pt.pivot ? evalIn(pt.pivot, s) : null});
          }
        }
      }
    }
    walk(tpl.parts, scope, [0, 0, 0], '');
    const geo = g.out();
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const p of geo.v) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); }
    return {geo, parts, slots, params: P, warnings, dims: {w: mx[0] - mn[0], h: mx[1] - mn[1], d: mx[2] - mn[2], box: [mn, mx]}};
  }

  const SHAPES = {};
  // eixos ('x','y','z') nas posições fixas de cada forma são texto literal, não variáveis
  const LIT = {cyl: [0], ext: [0], rbox: [7], loft: [0]};
  function evalGeo(kind, geo, s) { const L = LIT[kind] || []; return geo.map((x, k) => (L.includes(k) ? x : evalIn(x, s))); }
  function shape(g, kind, a, o) {
    const [ox, oy, oz] = o;
    switch (kind) {
      case 'box': return g.box(a[0] + ox, a[1] + ox, a[2] + oy, a[3] + oy, a[4] + oz, a[5] + oz);
      case 'rbox': return g.rbox(a[0] + ox, a[1] + ox, a[2] + oy, a[3] + oy, a[4] + oz, a[5] + oz, a[6] || 0.01, a[7] || 'x', a[8] || 4);
      // cyl: [eixo, cu, cv, r, a0, a1, segmentos, escalaTopo]  (cu,cv no plano do perfil do eixo)
      case 'cyl': {
        const ax = a[0], sh = ax === 'y' ? [ox, oz, oy] : ax === 'x' ? [oz, oy, ox] : [ox, oy, oz];
        return g.cyl(ax, a[1] + sh[0], a[2] + sh[1], a[3], a[3], a[4] + sh[2], a[5] + sh[2], a[6] || 16, a[7] == null ? 1 : a[7]);
      }
      // ext: [eixo, [[u,v],...], a0, a1]
      case 'ext': {
        const ax = a[0], sh = ax === 'y' ? [ox, oz, oy] : ax === 'x' ? [oz, oy, ox] : [ox, oy, oz];
        return g.prism(ax, a[1].map(p => [p[0] + sh[0], p[1] + sh[1]]), a[2] + sh[2], a[3] + sh[2]);
      }
      // slab: [x0, x1, y0, y1, z0, z1, [[hx0, hx1, hz0, hz1], …]] (F3: bancada com recortes)
      case 'slab': return g.slab(a[0] + ox, a[1] + ox, a[2] + oy, a[3] + oy, a[4] + oz, a[5] + oz, (a[6] || []).map(h => [h[0] + ox, h[1] + ox, h[2] + oz, h[3] + oz]));
      // rev: [cx, cz, [[r,y],...], segmentos]
      case 'rev': return g.revolve(a[0] + ox, a[1] + oz, a[2].map(p => [p[0], p[1] + oy]), a[3] || 20);
      default: { const f = Object.prototype.hasOwnProperty.call(SHAPES, kind) ? SHAPES[kind] : null; if (!f) throw new Error('Forma desconhecida: ' + kind); return f(g, a, o); }   // v060: formas curvas registadas (furn2-shapes.js)
    }
  }

  /* ===================== «Separar em desenho» =====================
     Converte cada peça num grupo do kernel (definição própria + instância), ou tudo em geometria solta.
     Perde-se: parâmetros, fórmulas, repetições e variantes (deixa de ser «editável à medida»).
     Mantém-se: forma exata, material de cada face (f.mat + f.c) e o nome da peça no grupo. */
  function toGroups(res) {
    return res.parts.map(p => {
      const vmap = new Map(), v = [], f = [];
      for (let k = p.f0; k < p.f1; k++) {
        const F = res.geo.f[k];
        f.push({o: F.o.map(i => { if (!vmap.has(i)) { vmap.set(i, v.length); v.push(res.geo.v[i].slice()); } return vmap.get(i); }), h: [], c: F.c, mat: F.mat});
      }
      return {name: p.name, role: p.role, slot: p.slot, geo: {v, f}};
    });
  }

  /* âmbito (parâmetros normalizados + restrições + vars globais) para textos de ajuda e cotas do editor */
  function scopeOf(tpl, params) {
    const P = normalize(tpl, params);
    for (const c of tpl.constraints || []) { const s0 = evalVars(tpl.vars, makeScope(P, makeScope(FN))); if (evalIn(c.if, s0) && c.fix) for (const k in c.fix) P[k] = evalIn(c.fix[k], s0); }
    return evalVars(tpl.vars, makeScope(P));
  }

  return {version: '2.0.0-proto', build, scopeOf, normalize, compile, evalIn, toGroups, G, rrect, FN, SHAPES};
});
