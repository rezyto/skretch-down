/* Casa 3D — motor de geometria (arestas + faces planas, ao estilo SketchUp).
   Modelo: {v:[[x,y,z]], e:[[a,b]], f:[{o:[vi], h:[[vi]], c}], g:[guias]}
   Sem dependências: corre no browser e no node (para testes). */
(function (root) {
  'use strict';
  const TOL = 1e-4;     // soldar vértices / ponto em aresta
  const PTOL = 1e-5;    // ponto no plano
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const dist = (a, b) => len(sub(a, b));
  const ek = (a, b) => a < b ? a + '_' + b : b + '_' + a;

  /* etiquetas de uma face que passam para a face que a substitui: material, parede inteligente (w = troço, ws = lado)
     e chão de divisão (fr; só se a face nova continuar no mesmo plano) */
  function tagFace(g, f, floor) {
    if (!f) return g;
    if (f.mat) g.mat = f.mat;
    if (typeof f.w === 'string') { g.w = f.w; if (typeof f.ws === 'string') g.ws = f.ws; }
    if (floor && typeof f.fr === 'string') g.fr = f.fr;
    return g;
  }
  const WID = /^[A-Za-z0-9_]{1,16}$/, num = (x, a, b) => typeof x === 'number' && isFinite(x) && x >= a && x <= b;
  /* m.w (paredes inteligentes) vem de ficheiros de fora: fica só o que tem a forma certa; faces de paredes que não existem perdem a etiqueta */
  function migrateWalls(m) {
    if (m.w && m.w.old) {   // w.old passa pela mesma peneira que um grafo normal
      const o = m.w.old, z = {f: [{w: 'x'}], w: {n: o && o.n, s: o && o.s}}; delete m.w.old; migrateWalls(z); if (z.w) m.w.old = {n: z.w.n, s: z.w.s};
    }
    const w = m.w, obj = x => x && typeof x === 'object' && !Array.isArray(x);
    if (w !== undefined) {
      let good = obj(w) && obj(w.n) && obj(w.s);
      if (good) for (const k in w.n) { const p = w.n[k]; if (!WID.test(k) || !Array.isArray(p) || p.length !== 2 || !num(p[0], -1e5, 1e5) || !num(p[1], -1e5, 1e5)) good = false; }
      if (good) for (const k in w.s) {
        const s = w.s[k];
        if (!WID.test(k) || !obj(s) || !w.n[s.a] || !w.n[s.b] || s.a === s.b || !num(s.y, -1e5, 1e5) || !num(s.h, 1e-3, 1e4) || !num(s.t, 1e-3, 1e3) || !['center', 'left', 'right'].includes(s.al)) { good = false; break; }
        if (s.o != null && !(Array.isArray(s.o) && s.o.every(o => obj(o) && num(o.d, -1e5, 1e5) && num(o.w, 1e-3, 1e5) && num(o.h, 1e-3, 1e5) && num(o.sill, -1e-3, 1e5)))) { good = false; break; }
        if (typeof s.c !== 'string' || s.c.length > 32) s.c = '#f4f1ea';
        if (s.mats != null && !obj(s.mats)) delete s.mats;
      }
      if (!good) delete m.w;
      else {
        if (!obj(w.rooms)) w.rooms = {};
        for (const k in w.rooms) { const r = w.rooms[k]; if (!WID.test(k) || !obj(r) || !Array.isArray(r.c) || r.c.length !== 2 || !num(r.c[0], -1e5, 1e5) || !num(r.c[1], -1e5, 1e5)) delete w.rooms[k]; else if (r.name != null && typeof r.name !== 'string') delete r.name; }
        // o desenho passou por uma versão antiga da app, que tira as etiquetas das faces: as paredes voltam a ser faces, e o grafo fica em w.old para K.sw.adopt as religar
        if (Object.keys(w.s).length && !m.f.some(f => f.w)) { w.old = {n: w.n, s: w.s}; w.n = {}; w.s = {}; }
      }
    }
    const S = m.w ? m.w.s : {}, R = m.w ? m.w.rooms : {}, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    m.f.forEach(f => { if (f.w && !own(S, f.w)) { delete f.w; delete f.ws; } if (f.fr && !own(R, f.fr)) delete f.fr; });
  }

  function create() { return {v: [], e: [], f: [], g: [], defs: {}, inst: [], meta: {version: 3, units: 'm', settings: {}, seq: 1}}; }
  function migrate(m) {
    if (!m || !Array.isArray(m.v)) return create();
    m.f = (m.f || []).map(f => { return tagFace({o: f.o, h: f.h || [], c: f.c || '#f4f1ea'}, f, true); });
    migrateWalls(m);
    if (!Array.isArray(m.e)) {
      const s = new Set(); m.e = [];
      m.f.forEach(f => [f.o, ...f.h].forEach(L => L.forEach((a, i) => { const b = L[(i + 1) % L.length], k = ek(a, b); if (!s.has(k)) { s.add(k); m.e.push([a, b]); } })));
    }
    m.g = m.g || [];
    // versão 3: componentes (defs/inst) e meta
    if (!m.defs || typeof m.defs !== 'object' || Array.isArray(m.defs)) m.defs = {};
    if (!Array.isArray(m.inst)) m.inst = [];
    const meta = m.meta && typeof m.meta === 'object' ? m.meta : {};
    m.meta = Object.assign({}, meta, {version: 3, units: meta.units || 'm', settings: Object.assign({}, meta.settings || {}), seq: Math.max(meta.seq || 1, 1)});
    if (K.levels) K.levels.sanitize(m);   // pisos e telhados (v0.6)
    return m;
  }

  /* ---- vértices e arestas ---- */
  function weld(m, p) {
    for (let i = 0; i < m.v.length; i++) if (dist(m.v[i], p) < TOL) return i;
    m.v.push([p[0], p[1], p[2]]);
    return m.v.length - 1;
  }
  function edgeIndex(m) { const map = new Map(); m.e.forEach((e, i) => map.set(ek(e[0], e[1]), i)); return map; }
  function hasEdge(m, a, b) { return m.e.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a)); }
  function ensureEdge(m, a, b) { if (a !== b && !hasEdge(m, a, b)) m.e.push([a, b]); }
  function loopsOf(f) { return [f.o, ...(f.h || [])]; }
  // parte a aresta ei no vértice vi (também nos contornos das faces)
  function splitEdge(m, ei, vi) {
    const [a, b] = m.e[ei];
    m.e.splice(ei, 1, [a, vi], [vi, b]);
    m.f.forEach(f => loopsOf(f).forEach(L => {
      for (let i = 0; i < L.length; i++) {
        const p = L[i], q = L[(i + 1) % L.length];
        if ((p === a && q === b) || (p === b && q === a)) { L.splice(i + 1, 0, vi); i++; }
      }
    }));
  }
  // parâmetro t do ponto mais próximo de p no segmento ab, e distância
  function segParam(p, a, b) {
    const ab = sub(b, a), l2 = dot(ab, ab);
    if (l2 < 1e-12) return {t: 0, d: dist(p, a)};
    const t = dot(sub(p, a), ab) / l2;
    return {t, d: dist(p, add(a, mul(ab, Math.max(0, Math.min(1, t)))))};
  }
  // pontos mais próximos entre dois segmentos
  function segSeg(p1, q1, p2, q2) {
    const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
    const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2);
    const den = a * e - b * b;
    if (den < 1e-12 * a * e) return null; // paralelos
    let s = (b * f - c * e) / den, t = (a * f - b * c) / den;
    s = Math.max(0, Math.min(1, s)); t = (b * s + f) / e;
    if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); } else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); }
    const P = add(p1, mul(d1, s)), Q = add(p2, mul(d2, t));
    return {s, t, P, Q, d: dist(P, Q)};
  }

  /* addEdge: solda, parte nos cruzamentos, devolve os segmentos [a,b] criados */
  function addEdge(m, p, q) {
    let a = weld(m, p), b = weld(m, q);
    if (a === b) return [];
    // pontas que caem a meio de arestas existentes
    for (const vi of [a, b]) {
      for (let ei = 0; ei < m.e.length; ei++) {
        const [c, d] = m.e[ei]; if (c === vi || d === vi) continue;
        const r = segParam(m.v[vi], m.v[c], m.v[d]);
        if (r.d < TOL && r.t > 1e-9 && r.t < 1 - 1e-9) { splitEdge(m, ei, vi); break; }
      }
    }
    const A = m.v[a], B = m.v[b], AB = sub(B, A), L2 = dot(AB, AB);
    const cuts = [{t: 0, vi: a}, {t: 1, vi: b}];
    const tOf = P => dot(sub(P, A), AB) / L2;
    const n0 = m.e.length;
    for (let ei = 0; ei < m.e.length && ei < n0 * 4 + 50; ei++) {
      const [c, d] = m.e[ei];
      const C = m.v[c], D = m.v[d];
      // vértices existentes sobre o novo segmento (inclui colineares)
      for (const vi of [c, d]) {
        if (vi === a || vi === b) continue;
        const r = segParam(m.v[vi], A, B);
        if (r.d < TOL && r.t > 1e-9 && r.t < 1 - 1e-9 && !cuts.some(x => x.vi === vi)) cuts.push({t: r.t, vi});
      }
      if (c === a || c === b || d === a || d === b) continue;
      const x = segSeg(A, B, C, D);
      if (!x || x.d > TOL) continue;
      const inAB = x.s > 1e-9 && x.s < 1 - 1e-9, inCD = x.t > 1e-9 && x.t < 1 - 1e-9;
      if (inAB && inCD) {
        const vi = weld(m, x.P);
        if (vi !== c && vi !== d) splitEdge(m, ei, vi);
        if (!cuts.some(k => k.vi === vi)) cuts.push({t: tOf(m.v[vi]), vi});
      }
    }
    cuts.sort((u, w) => u.t - w.t);
    const segs = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const u = cuts[i].vi, w = cuts[i + 1].vi;
      if (u === w) continue;
      ensureEdge(m, u, w); segs.push([u, w]);
    }
    return segs;
  }

  /* ---- planos ---- */
  function newell(m, loop) {
    let n = [0, 0, 0];
    for (let i = 0; i < loop.length; i++) {
      const a = m.v[loop[i]], b = m.v[loop[(i + 1) % loop.length]];
      n = [n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1])];
    }
    return norm(n);
  }
  function faceNormal(m, f) { return newell(m, f.o); }
  function planeOf(m, f) { const n = faceNormal(m, f); return {n, d: dot(n, m.v[f.o[0]])}; }
  function canonPlane(n, d) {
    // sinal canónico para comparar planos
    const k = Math.abs(n[0]) > 1e-9 ? n[0] : Math.abs(n[1]) > 1e-9 ? n[1] : n[2];
    return k < 0 ? {n: mul(n, -1), d: -d} : {n, d};
  }
  const onPlane = (p, pl) => Math.abs(dot(pl.n, p) - pl.d) < PTOL;
  function basis(n) {
    let u = Math.abs(n[1]) > 0.99 ? [1, 0, 0] : cross([0, 1, 0], n);
    u = norm(sub(u, mul(n, dot(u, n))));
    return {u, v: cross(n, u)};
  }
  function area2(P) { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  function inPoly(pt, P) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const a = P[i], b = P[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function inRegion(pt, outer, holes) { return inPoly(pt, outer) && !holes.some(h => inPoly(pt, h)); }
  // um ponto garantidamente dentro da região (com buracos)
  function interiorPoint(outer, holes) {
    const ys = [...outer, ...holes.flat()].map(p => p[1]).sort((a, b) => a - b);
    const cands = [];
    for (let i = 0; i + 1 < ys.length; i++) if (ys[i + 1] - ys[i] > 1e-9) cands.push([(ys[i] + ys[i + 1]) / 2, ys[i + 1] - ys[i]]);
    cands.sort((a, b) => b[1] - a[1]);
    const polys = [outer, ...holes];
    for (const [y] of cands) {
      const xs = [];
      polys.forEach(P => { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); } });
      xs.sort((a, b) => a - b);
      let best = null;
      for (let i = 0; i + 1 < xs.length; i += 2) { const w = xs[i + 1] - xs[i]; if (!best || w > best[1]) best = [(xs[i] + xs[i + 1]) / 2, w]; }
      if (best && best[1] > 1e-9) { const p = [best[0], y]; if (inRegion(p, outer, holes)) return p; }
    }
    return null;
  }

  /* recalcula as faces de um plano a partir das arestas.
     opts.newKeys: arestas novas (só se criam regiões novas que as usem)
     opts.voids: pontos 3D onde não pode haver face
     opts.extraOld: faces antigas (já removidas) para herdar cor e orientação
     opts.hint: direção para onde as faces novas devem olhar */
  function recomputePlane(m, pl, opts = {}) {
    const n = pl.n, {u, v} = basis(n);
    const to2 = p => [dot(p, u), dot(p, v)];
    const vin = new Set();
    m.v.forEach((p, i) => { if (onPlane(p, pl)) vin.add(i); });
    let edges = m.e.filter(([a, b]) => vin.has(a) && vin.has(b));
    if (edges.length < 3) return;
    // podar pontas soltas
    let changed = true;
    while (changed) {
      changed = false;
      const deg = new Map();
      edges.forEach(([a, b]) => { deg.set(a, (deg.get(a) || 0) + 1); deg.set(b, (deg.get(b) || 0) + 1); });
      const keep = edges.filter(([a, b]) => deg.get(a) > 1 && deg.get(b) > 1);
      if (keep.length !== edges.length) { edges = keep; changed = true; }
    }
    if (edges.length < 3) return;
    const P2 = new Map();
    edges.forEach(([a, b]) => { if (!P2.has(a)) P2.set(a, to2(m.v[a])); if (!P2.has(b)) P2.set(b, to2(m.v[b])); });
    const out = new Map();
    edges.forEach(([a, b]) => { (out.get(a) || out.set(a, []).get(a)).push(b); (out.get(b) || out.set(b, []).get(b)).push(a); });
    const ang = (a, b) => { const p = P2.get(a), q = P2.get(b); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
    out.forEach((lst, a) => lst.sort((x, y) => ang(a, x) - ang(a, y)));
    const visited = new Set(), cycles = [];
    for (const [a0, b0] of edges) for (const [s, t] of [[a0, b0], [b0, a0]]) {
      if (visited.has(s + '>' + t)) continue;
      const cyc = []; let x = s, y = t, guard = 0;
      while (!visited.has(x + '>' + y) && guard++ < 10000) {
        visited.add(x + '>' + y); cyc.push(x);
        const lst = out.get(y), i = lst.indexOf(x);
        const z = lst[(i - 1 + lst.length) % lst.length];
        x = y; y = z;
      }
      if (cyc.length >= 3) cycles.push(cyc);
    }
    const info = cycles.map(c => { const P = c.map(i => P2.get(i)); return {c, P, a: area2(P)}; });
    const pos = info.filter(k => k.a > 1e-10), neg = info.filter(k => k.a < -1e-10);
    pos.forEach(k => { k.holes = []; });
    neg.forEach(k => {
      const vs = new Set(k.c);
      let best = null;
      pos.forEach(p => {
        if (p.c.some(i => vs.has(i))) return;
        if (!inPoly(k.P[0], p.P)) return;
        if (!best || p.a < best.a) best = p;
      });
      if (best) best.holes.push(k);
    });
    // faces antigas neste plano
    const oldIdx = [];
    m.f.forEach((f, i) => { if (loopsOf(f).every(L => L.every(vi => vin.has(vi)))) oldIdx.push(i); });
    const olds = [...oldIdx.map(i => m.f[i]), ...(opts.extraOld || []).filter(f => loopsOf(f).every(L => L.every(vi => vi < m.v.length && onPlane(m.v[vi], pl))))];
    const oldGeo = olds.map(f => ({f, o: f.o.map(i => to2(m.v[i])), h: (f.h || []).map(L => L.map(i => to2(m.v[i]))), s: Math.sign(dot(faceNormal(m, f), n)) || 1}));
    const newKeys = opts.newKeys || new Set();
    const voids = (opts.voids || []).map(to2);
    const made = [];
    pos.forEach(k => {
      const ip = interiorPoint(k.P, k.holes.map(h => h.P));
      if (!ip) return;
      if (voids.some(vp => inRegion(vp, k.P, k.holes.map(h => h.P)))) return;
      // a face antiga mais pequena que contém o ponto
      let match = null;
      oldGeo.forEach(g => { if (inRegion(ip, g.o, g.h) && (!match || Math.abs(area2(g.o)) < Math.abs(area2(match.o)))) match = g; });
      const usesNew = [k, ...k.holes].some(L => L.c.some((a, i) => newKeys.has(ek(a, L.c[(i + 1) % L.c.length]))));
      if (!match && !usesNew) return;
      let s = match ? match.s : (opts.hint ? (Math.sign(dot(opts.hint, n)) || 1) : 1);
      let o = k.c.slice(), h = k.holes.map(x => x.c.slice());
      if (s < 0) { o.reverse(); h = h.map(L => L.reverse()); }
      const nf = {o, h, c: match ? match.f.c : (opts.color || '#f4f1ea')}; if (match) tagFace(nf, match.f, true);
      made.push(nf);
    });
    oldIdx.sort((a, b) => b - a).forEach(i => m.f.splice(i, 1));
    m.f.push(...made);
  }

  /* depois de criar arestas: quais planos recalcular */
  function updateFaces(m, segs, opts = {}) {
    const planes = [];
    const addPl = (n, d) => { const c = canonPlane(norm(n), d); if (!planes.some(p => dist(p.n, c.n) < 1e-6 && Math.abs(p.d - c.d) < PTOL)) planes.push(c); };
    const keys = new Set(segs.map(([a, b]) => ek(a, b)));
    segs.forEach(([a, b]) => {
      const A = m.v[a], B = m.v[b], dir = norm(sub(B, A));
      m.f.forEach(f => { const pl = planeOf(m, f); if (onPlane(A, pl) && onPlane(B, pl)) addPl(pl.n, pl.d); });
      for (const vi of [a, b]) m.e.forEach(([c, d]) => {
        if (c !== vi && d !== vi) return;
        const o = c === vi ? d : c; if (o === a || o === b) return;
        const n = cross(dir, norm(sub(m.v[o], m.v[vi])));
        if (len(n) < 1e-6) return;
        const nn = norm(n); addPl(nn, dot(nn, A));
      });
    });
    planes.forEach(pl => recomputePlane(m, pl, {newKeys: keys, hint: opts.hint, color: opts.color}));
    tidy(m);
  }
  function addLines(m, pts, closed, opts = {}) {
    const segs = [];
    for (let i = 0; i + 1 < pts.length; i++) segs.push(...addEdge(m, pts[i], pts[i + 1]));
    if (closed && pts.length > 2) segs.push(...addEdge(m, pts[pts.length - 1], pts[0]));
    updateFaces(m, segs, opts);
    return segs;
  }

  /* ---- arrumação ---- */
  function tidy(m) {
    m.v = m.v.map(p => p.map(x => Math.round(x * 1e6) / 1e6));
    const used = new Set();
    m.e.forEach(([a, b]) => { used.add(a); used.add(b); });
    m.f.forEach(f => loopsOf(f).forEach(L => L.forEach(i => used.add(i))));
    const map = [], nv = [];
    m.v.forEach((p, i) => { if (used.has(i)) { map[i] = nv.length; nv.push(p); } });
    if (nv.length !== m.v.length) {
      m.v = nv;
      m.e = m.e.map(([a, b]) => [map[a], map[b]]);
      m.f.forEach(f => { f.o = f.o.map(i => map[i]); f.h = (f.h || []).map(L => L.map(i => map[i])); });
    }
    const seen = new Set();
    m.e = m.e.filter(([a, b]) => { const k = ek(a, b); if (a === b || seen.has(k)) return false; seen.add(k); return true; });
    // faces degeneradas
    m.f = m.f.filter(f => f.o.length >= 3 && new Set(f.o).size >= 3);
  }

  /* ---- push/pull ---- */
  function edgeFaces(m) {
    const map = new Map();
    m.f.forEach((f, fi) => loopsOf(f).forEach(L => L.forEach((a, i) => { const k = ek(a, L[(i + 1) % L.length]); (map.get(k) || map.set(k, []).get(k)).push(fi); })));
    return map;
  }
  // faces paralelas, viradas ao contrário, atrás desta face (para atravessar)
  function throughTargets(m, fi) {
    const f = m.f[fi], n = faceNormal(m, f), p0 = m.v[f.o[0]], out = [];
    const {u, v} = basis(n), to2 = p => [dot(p, u), dot(p, v)];
    const myPts = f.o.map(i => to2(m.v[i]));
    m.f.forEach((g, gi) => {
      if (gi === fi) return;
      const gn = faceNormal(m, g);
      if (dot(gn, n) > -1 + 1e-6) return;
      const depth = dot(sub(m.v[g.o[0]], p0), n);
      if (depth > -1e-6) return;
      const go = g.o.map(i => to2(m.v[i])), gh = (g.h || []).map(L => L.map(i => to2(m.v[i])));
      const ip = interiorPoint(myPts, []);
      if (ip && inRegion(ip, go, gh) && myPts.every(p => inPoly(p, go) || go.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) || segOn2(p, go))) out.push({gi, d: depth});
    });
    return out.sort((a, b) => b.d - a.d);
  }
  function segOn2(p, P) {
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; const r = segParam([p[0], p[1], 0], [a[0], a[1], 0], [b[0], b[1], 0]); if (r.d < 1e-6) return true; }
    return false;
  }
  function canStretch(m, fi, ef) {
    const f = m.f[fi]; if (f.h && f.h.length) return false;
    const n = faceNormal(m, f), vs = new Set(f.o);
    for (let i = 0; i < f.o.length; i++) {
      const others = (ef.get(ek(f.o[i], f.o[(i + 1) % f.o.length])) || []).filter(x => x !== fi);
      if (others.length !== 1) return false;
    }
    for (let gi = 0; gi < m.f.length; gi++) {
      if (gi === fi) continue; const g = m.f[gi];
      if (loopsOf(g).some(L => L.some(i => vs.has(i))) && Math.abs(dot(faceNormal(m, g), n)) > 1e-6) return false;
    }
    return true;
  }
  function closedComponent(m, fi, ef) {
    const seen = new Set([fi]), q = [fi];
    while (q.length) { const a = q.pop(); loopsOf(m.f[a]).forEach(L => L.forEach((x, i) => (ef.get(ek(x, L[(i + 1) % L.length])) || []).forEach(b => { if (!seen.has(b)) { seen.add(b); q.push(b); } }))); }
    for (const a of seen) for (const L of loopsOf(m.f[a])) for (let i = 0; i < L.length; i++) if ((ef.get(ek(L[i], L[(i + 1) % L.length])) || []).length !== 2) return false;
    return true;
  }
  // insere nos contornos os vértices que ficaram a meio das arestas
  function refineLoops(m, faces) {
    faces.forEach(f => {
      const fix = L => { const out = []; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; out.push(a); const A = m.v[a], B = m.v[b]; const mids = []; m.v.forEach((p, vi) => { if (vi === a || vi === b) return; const r = segParam(p, A, B); if (r.d < TOL && r.t > 1e-9 && r.t < 1 - 1e-9) mids.push([r.t, vi]); }); mids.sort((x, y) => x[0] - y[0]).forEach(([, vi]) => out.push(vi)); } return out; };
      f.o = fix(f.o); f.h = (f.h || []).map(fix);
    });
  }
  function faceInterior3(m, f) {
    const pl = planeOf(m, f), {u, v} = basis(pl.n), to2 = p => [dot(p, u), dot(p, v)];
    const q = interiorPoint(f.o.map(i => to2(m.v[i])), (f.h || []).map(L => L.map(i => to2(m.v[i]))));
    return q ? add(add(mul(u, q[0]), mul(v, q[1])), mul(pl.n, pl.d)) : null;
  }
  // faces novas que ficaram por cima de faces existentes no mesmo plano
  function resolveCoincident(m, news) {
    for (const S of news) {
      const si = m.f.indexOf(S); if (si < 0) continue;
      const ps = planeOf(m, S), ip = faceInterior3(m, S); if (!ip) continue;
      const {u, v} = basis(ps.n), to2 = p => [dot(p, u), dot(p, v)], q = to2(ip);
      const gi = m.f.findIndex((G, k) => {
        if (k === si || news.includes(G)) return false;
        const pg = planeOf(m, G);
        if (Math.abs(Math.abs(dot(pg.n, ps.n)) - 1) > 1e-6 || Math.abs(dot(pg.n, ip) - pg.d) > PTOL) return false;
        return inRegion(q, G.o.map(i => to2(m.v[i])), (G.h || []).map(L => L.map(i => to2(m.v[i]))));
      });
      if (gi < 0) continue;
      const G = m.f[gi], opposite = dot(planeOf(m, G).n, ps.n) < 0;
      const keys = new Set();
      S.o.forEach((a, i) => { const segs = addEdge(m, m.v[a], m.v[S.o[(i + 1) % S.o.length]]); segs.forEach(sg => keys.add(ek(sg[0], sg[1]))); });
      m.f.splice(m.f.indexOf(S), 1);
      recomputePlane(m, planeOf(m, G), {newKeys: keys, voids: opposite ? [ip] : []});
    }
  }
  function withMat(g, f, floor) { return tagFace(g, f, floor); }
  function pushPull(m, fi, d) {
    if (Math.abs(d) < 1e-6 || !m.f[fi]) return {ok: false};
    const ef = edgeFaces(m), f = m.f[fi], n = faceNormal(m, f), loops = loopsOf(f);
    // cada contorno: estica (vizinhos perpendiculares) ou extrude
    const stretch = loops.map(L => L.every((a, i) => {
      const o = (ef.get(ek(a, L[(i + 1) % L.length])) || []).filter(x => x !== fi);
      return o.length === 1 && Math.abs(dot(faceNormal(m, m.f[o[0]]), n)) < 1e-6;
    }));
    loops.forEach((L, li) => {
      if (!stretch[li]) return;
      const vs = new Set(L);
      for (let gi = 0; gi < m.f.length && stretch[li]; gi++) { if (gi === fi) continue; const g = m.f[gi]; if (loopsOf(g).some(M => M.some(x => vs.has(x))) && Math.abs(dot(faceNormal(m, g), n)) > 1e-6) stretch[li] = false; }
    });
    if (stretch.some(x => x) && d < 0) {
      const p0 = m.v[f.o[0]]; let h = Infinity;
      loops.forEach((L, li) => { if (!stretch[li]) return; const vs = new Set(L); m.f.forEach((g, gi) => { if (gi !== fi && g.o.some(i => vs.has(i))) g.o.forEach(i => { if (!vs.has(i) && !loops.flat().includes(i)) h = Math.min(h, dot(sub(p0, m.v[i]), n)); }); }); });
      if (isFinite(h) && h > 0 && d < -(h - 0.001)) d = -(h - 0.001);
    }
    if (stretch.every(x => x)) {
      loops.flat().forEach(i => { m.v[i] = add(m.v[i], mul(n, d)); });
      tidy(m);
      return {ok: true, stretch: true, d};
    }
    const thr = d < 0 ? throughTargets(m, fi).find(t => Math.abs(t.d - d) < 1e-6) : null;
    const target = thr ? m.f[thr.gi] : null;
    const freeEdge = loops.some(L => L.some((x, i) => (ef.get(ek(x, L[(i + 1) % L.length])) || []).length === 1));
    const keepBase = stretch.every(x => !x) && freeEdge;
    let L2 = loops.map(L => L.slice()), nn = n.slice(), dd = d;
    if (keepBase && d < 0) { L2 = L2.map(L => L.reverse()); nn = mul(n, -1); dd = -d; }
    const off = mul(nn, dd);
    const top = L2.map((L, li) => stretch[li] ? L.slice() : L.map(i => { const p = add(m.v[i], off); for (let j = 0; j < m.v.length; j++) if (dist(m.v[j], p) < TOL && !L.includes(j)) return j; m.v.push(p); return m.v.length - 1; }));
    // contornos que esticam: mover já os vértices
    L2.forEach((L, li) => { if (stretch[li]) L.forEach(i => { m.v[i] = add(m.v[i], off); }); });
    const sides = [];
    L2.forEach((L, li) => { if (stretch[li]) return; L.forEach((a, i) => { const j = (i + 1) % L.length, T = top[li]; sides.push(withMat({o: [a, L[j], T[j], T[i]], h: [], c: f.c}, f)); }); });
    // arestas novas (partem arestas existentes onde se cruzam)
    L2.forEach((L, li) => { if (stretch[li]) return; const T = top[li]; L.forEach((a, i) => { addEdge(m, m.v[a], m.v[T[i]]); addEdge(m, m.v[T[i]], m.v[T[(i + 1) % T.length]]); }); });
    const cap = withMat({o: top[0], h: top.slice(1), c: f.c}, f);
    const fIdx = m.f.indexOf(f);
    if (keepBase) { m.f[fIdx] = withMat({o: L2[0].slice().reverse(), h: L2.slice(1).map(L => L.slice().reverse()), c: f.c}, f); }
    else m.f.splice(fIdx, 1);
    m.f.push(cap, ...sides);
    refineLoops(m, [cap, ...sides]);
    if (target && m.f.includes(target)) {
      const ci = m.f.indexOf(cap); m.f.splice(ci, 1);
      const pl = planeOf(m, target), {u, v} = basis(pl.n), to2 = p => [dot(p, u), dot(p, v)];
      const cen = top[0].map(i => m.v[i]);
      const q = interiorPoint(cen.map(to2), []);
      const voidPt = q ? add(add(mul(u, q[0]), mul(v, q[1])), mul(pl.n, pl.d)) : cen[0];
      const keys = new Set();
      top[0].forEach((vi, i) => { addEdge(m, m.v[vi], m.v[top[0][(i + 1) % top[0].length]]).forEach(s => keys.add(ek(s[0], s[1]))); });
      recomputePlane(m, pl, {newKeys: keys, voids: [voidPt]});
    }
    resolveCoincident(m, sides);
    tidy(m);
    return {ok: true, through: !!target, d};
  }

  /* ---- apagar / mover ---- */
  function eraseFace(m, fi) { m.f.splice(fi, 1); tidy(m); }
  function eraseEdge(m, ei) {
    const [a, b] = m.e[ei], k = ek(a, b);
    const removed = [];
    m.f = m.f.filter(f => { const uses = loopsOf(f).some(L => L.some((x, i) => ek(x, L[(i + 1) % L.length]) === k)); if (uses) removed.push(f); return !uses; });
    m.e.splice(ei, 1);
    // juntar faces coplanares que ficaram separadas só por esta aresta
    if (removed.length === 2) {
      const p1 = planeOf(m, removed[0]), p2 = planeOf(m, removed[1]);
      if (Math.abs(Math.abs(dot(p1.n, p2.n)) - 1) < 1e-6 && Math.abs(Math.abs(p1.d) - Math.abs(p2.d)) < PTOL) {
        const keys = new Set();
        removed.forEach(f => loopsOf(f).forEach(L => L.forEach((x, i) => keys.add(ek(x, L[(i + 1) % L.length])))));
        recomputePlane(m, p1, {newKeys: keys, extraOld: removed});
      }
    }
    tidy(m);
  }
  function isPlanar(m, f) { const pl = planeOf(m, f); return loopsOf(f).every(L => L.every(i => Math.abs(dot(pl.n, m.v[i]) - pl.d) < 4e-6)); }   // os vértices são arredondados a 1e-6: numa parede oblíqua o desvio chega a ~2e-6
  function moveVerts(m, vis, delta) {
    vis.forEach(i => { m.v[i] = add(m.v[i], delta); });
    // dobra automática: faces que deixaram de ser planas viram triângulos
    const out = [];
    m.f.forEach(f => {
      if (isPlanar(m, f) || (f.h && f.h.length)) { out.push(f); return; }
      for (let i = 1; i + 1 < f.o.length; i++) {
        ensureEdge(m, f.o[0], f.o[i + 1]);
        out.push(tagFace({o: [f.o[0], f.o[i], f.o[i + 1]], h: [], c: f.c}, f));
      }
    });
    m.f = out;
    // soldar vértices que coincidam
    const remap = m.v.map((p, i) => { for (let j = 0; j < i; j++) if (dist(m.v[j], p) < TOL) return j; return i; });
    if (remap.some((j, i) => j !== i)) {
      m.e = m.e.map(([a, b]) => [remap[a], remap[b]]);
      m.f.forEach(f => { f.o = f.o.map(i => remap[i]).filter((x, i, A) => x !== A[(i + 1) % A.length]); f.h = (f.h || []).map(L => L.map(i => remap[i])); });
    }
    tidy(m);
  }

  const K = {tagFace, resolveCoincident, faceInterior3, segParam, closedComponent, refineLoops, TOL, PTOL, create, migrate, weld, addEdge, addLines, updateFaces, recomputePlane, pushPull, throughTargets, eraseFace, eraseEdge, moveVerts, faceNormal, planeOf, basis, newell, loopsOf, edgeFaces, interiorPoint, inRegion, isPlanar, tidy, ek, v3: {sub, add, mul, dot, cross, len, norm, dist}};
  if (typeof module !== 'undefined' && module.exports) module.exports = K; else root.Kernel = K;
})(typeof self !== 'undefined' ? self : this);
