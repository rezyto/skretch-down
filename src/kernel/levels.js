/* Skretch Down — pisos (K.levels) e tudo o que deles depende: lajes, vãos, telhados e escadas (contrato em docs/PLANO-v0.6.md).
   m.levels = [{id, name, y, h, t, slab, voids?, cut?}]  y = cota do chão; h = altura das paredes; t = laje por baixo deste piso; slab = instância da laje
   m.roofs  = [{id, level, inst, …medidas (K.roofs)}]    cobre o piso «level» onde não há piso por cima
   As escadas, guardas, varandas e alpendres são instâncias com def.gen = 'casa-…' e as medidas em def.params.
   Um projeto sem m.levels tem só o R/C e fica exatamente como antes. Nada é alterado no sítio (serve para pré-visualizar com cópias rasas).
   sync(m) põe tudo de acordo com as paredes; corre sozinho depois de cada edição de K.sw. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('./stairs.js') : root.Kernel;
  const {builder, area, inPoly, region, simplify, to3} = K.solids, V3 = K.v3, M4 = K.M4, SW = () => K.sw._;
  const T = 0.25, WALL = 2.7, VERSION = 1, BASE = 'p0', FLOOR = '#d9c7a7';
  const r6 = x => { const r = Math.round(x * 1e6) / 1e6; return r === 0 ? 0 : r; }, clone = o => JSON.parse(JSON.stringify(o)), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const hash = s => { let h = 5381, g = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = (h * 33) ^ c; g = (g * 31 + c) | 0; } return (h >>> 0).toString(36) + (g >>> 0).toString(36); };
  const near = (a, b) => Math.abs(a - b) < 1e-4;

  /* ================= leitura ================= */
  const has = m => !!(m && Array.isArray(m.levels) && m.levels.length);
  function baseY(m) { let b = 0, n = 0; const c = {}; if (m && m.w) for (const k in m.w.s) { const y = m.w.s[k].y; c[y] = (c[y] || 0) + 1; if (c[y] > n) { n = c[y]; b = y; } } return b; }
  const list = m => has(m) ? m.levels.slice().sort((a, b) => a.y - b.y) : [{id: BASE, name: 'R/C', y: baseY(m), h: domH(m, baseY(m)) || WALL, virtual: true}];
  const get = (m, id) => list(m).find(l => l.id === id) || null;
  const segsAt = (m, y) => { const o = []; if (m.w) for (const k in m.w.s) if (near(m.w.s[k].y, y)) o.push(k); return o; };
  // altura de parede mais usada num nível (pelo comprimento)
  function domH(m, y) { const c = new Map(); let b = 0, bl = 0; if (m && m.w) for (const k in m.w.s) { const s = m.w.s[k]; if (!near(s.y, y)) continue; const p = m.w.n[s.a], q = m.w.n[s.b], l = (c.get(s.h) || 0) + Math.hypot(p[0] - q[0], p[1] - q[1]); c.set(s.h, l); if (l > bl + 1e-9) { bl = l; b = s.h; } } return b; }
  function levelOfY(L, y) { let i = 0; for (let k = 0; k < L.length; k++) if (L[k].y <= y + 0.02) i = k; return i; }
  const isHouse = d => !!(d && typeof d.gen === 'string' && d.gen.startsWith('casa-'));
  function instBase(m, it) { const d = m.defs[it.def], b = d && d.box; if (!b || !it.T) return it.T ? it.T[13] : 0; let y = Infinity; for (const x of [b[0][0], b[1][0]]) for (const z of [b[0][2], b[1][2]]) for (const h of [b[0][1], b[1][1]]) y = Math.min(y, it.T[1] * x + it.T[5] * h + it.T[9] * z + it.T[13]); return y; }
  /* piso de cada face, aresta e objeto: {L, f:[i], inst(it) → {i, kind}} */
  function classify(m) {
    const L = list(m), ys = L.map(l => l.y), byY = y => levelOfY(L, y), S = m.w ? m.w.s : {}, R = m.w ? m.w.rooms : {}, low = f => { let y = Infinity; for (const v of f.o) y = Math.min(y, m.v[v][1]); return y; };
    const f = m.f.map(f => f.w && S[f.w] ? byY(S[f.w].y) : f.fr && R[f.fr] ? byY(R[f.fr].y || 0) : byY(low(f)));
    const idx = id => { const i = L.findIndex(l => l.id === id); return i < 0 ? 0 : i; };
    return {L, ys, f, byY, inst: it => {
      const d = m.defs[it.def], g = d && d.gen, p = d && d.params || {};
      if (g === 'casa-telhado') { const r = (m.roofs || []).find(r => r.inst === it.id); return {i: idx(r ? r.level : p.level), kind: 'telhado'}; }
      if (g === 'casa-laje') { const l = L.findIndex(l => l.slab === it.id); return {i: l < 0 ? byY(it.T[13]) : l, kind: 'laje'}; }
      if (isHouse(d)) return {i: byY(it.T[13]), kind: g.slice(5)};
      if (it.opening && it.opening.w && S[it.opening.w]) return {i: byY(S[it.opening.w].y), kind: 'vao'};
      return {i: byY(instBase(m, it)), kind: 'objeto'};
    }};
  }

  /* contornos por fora das paredes de um piso (só dos conjuntos que fecham alguma divisão): [[x, y]] em planta */
  const outCache = new WeakMap();
  function outlines(m, y) {
    if (!m.w) return []; let c = outCache.get(m.w); if (!c) outCache.set(m.w, c = {}); if (c[y]) return c[y];
    const A = SW().build(m.w), out = []; A.list.forEach(k => { if (!near(k.res.base, y) || !k.res.rooms.length) return; k.res.outline.forEach(L => out.push(L.map(i => { const v = k.res.verts[i]; return [v[0], -v[2]]; }))); });
    return (c[y] = region(out).map(r => r.o));
  }
  function wallsAt(m, y) { return m.w ? SW().segArr(m.w, segsAt(m, y)) : []; }
  // o ponto (em planta) está dentro ou encostado (até g) a uma parede?
  const onWall = (W, p, g) => W.some(s => { const l = Math.hypot(s.bx - s.ax, s.by - s.ay) || 1, x = (s.bx - s.ax) / l, y = (s.by - s.ay) / l, u = (p[0] - s.ax) * x + (p[1] - s.ay) * y, f = -(p[0] - s.ax) * y + (p[1] - s.ay) * x, [a, b] = SW().offs(s.al, s.t); return u > -g && u < l + g && f < a + g && f > b - g; });
  // cor e espessura das paredes de fora de um piso
  function skin(m, y) { const O = outlines(m, y), c = new Map(), t = new Map(); wallsAt(m, y).forEach(s => { const l = Math.hypot(s.bx - s.ax, s.by - s.ay), mid = [(s.ax + s.bx) / 2, (s.ay + s.by) / 2], g = m.w.s[s.id]; if (!O.some(P => P.some((a, i) => { const b = P[(i + 1) % P.length], X = b[0] - a[0], Y = b[1] - a[1], q = Math.hypot(X, Y) || 1; return Math.abs((mid[0] - a[0]) * Y - (mid[1] - a[1]) * X) / q < s.t + 0.02 && ((mid[0] - a[0]) * X + (mid[1] - a[1]) * Y) / q > -0.1 && ((mid[0] - a[0]) * X + (mid[1] - a[1]) * Y) / q < q + 0.1; }))) return; c.set(g.c, (c.get(g.c) || 0) + l); t.set(s.t, (t.get(s.t) || 0) + l); }); const top = M => { let b = null, z = 0; M.forEach((v, k) => { if (v > z) { z = v; b = k; } }); return b; }; return {c: top(c) || '#f4f1ea', t: top(t) || 0.25}; }

  /* ================= escrita sem mexer no que existe ================= */
  function open(m) { m.defs = Object.assign({}, m.defs); m.inst = (m.inst || []).slice(); m.meta = Object.assign({}, m.meta); }
  const nid = (m, p, taken) => { let id; do { id = p + (m.meta.seq = (m.meta.seq || 1) + 1); } while (taken(id)); return id; };
  function putDef(m, o, B, params) {   // B = construtor (K.solids.builder)
    const id = nid(m, 'd', x => own(m.defs, x)), V = B.v; let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; V.forEach(p => { for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } });
    m.defs[id] = {id, name: o.name, cat: 'casa', geo: {v: V, e: [], f: B.f}, box: [mn, mx], params, gen: o.gen, v: 2, slots: B.slots, parts: B.parts}; return id;
  }
  const putInst = (m, def, Tm, id) => { if (id) { m.inst = m.inst.map(it => it.id === id ? Object.assign({}, it, {def, T: Tm || it.T}) : it); return id; } const n = nid(m, 'i', x => m.inst.some(i => i.id === x)); m.inst.push({id: n, def, T: Tm}); return n; };
  const inst = (m, id) => id && (m.inst || []).find(i => i.id === id) || null, defOf = (m, id) => { const it = inst(m, id); return it ? m.defs[it.def] : null; };
  const drop = (m, id) => { m.inst = m.inst.filter(i => i.id !== id); };
  // tudo ou nada
  function guard(m, fn) {
    const s = {}, had = {}; ['v', 'e', 'f', 'inst', 'defs', 'meta', 'w', 'levels', 'roofs'].forEach(k => { had[k] = own(m, k); s[k] = m[k]; });
    const back = () => { for (const k in s) { if (had[k]) m[k] = s[k]; else delete m[k]; } };
    try { const r = fn(); if (r && r.ok === false) { back(); return r; } return Object.assign({ok: true}, r); } catch (e) { back(); if (e instanceof K.roofs.Bad) return {ok: false, reason: e.message}; return {ok: false, reason: 'Não consegui fazer isto.', error: String(e && e.stack || e)}; }
  }

  /* ================= subir ou descer pisos ================= */
  function shift(m, ids, dy) {
    if (Math.abs(dy) < 1e-7) return; const C = classify(m), on = new Set(ids.map(id => C.L.findIndex(l => l.id === id))), mv = m.f.map((f, i) => on.has(C.f[i])), V = m.v.slice(), stay = new Uint8Array(V.length), {ekey, eachEdge} = SW(), mE = new Set(), sE = new Set(), touch = new Uint8Array(V.length);
    m.f.forEach((f, i) => eachEdge(f, (a, b) => { (mv[i] ? mE : sE).add(ekey(a, b)); if (!mv[i]) stay[a] = stay[b] = 1; else touch[a] = touch[b] = 1; }));
    const free = m.e.filter(([a, b]) => !mE.has(ekey(a, b)) && !sE.has(ekey(a, b))), up = e => on.has(C.byY(Math.min(m.v[e[0]][1], m.v[e[1]][1]))); free.forEach(e => { if (!up(e)) stay[e[0]] = stay[e[1]] = 1; });
    const map = new Map(), to = i => { if (map.has(i)) return map.get(i); const p = m.v[i], q = [p[0], r6(p[1] + dy), p[2]]; let j = i; if (stay[i]) { j = V.length; V.push(q); } else V[i] = q; map.set(i, j); return j; };
    const E = []; m.e.forEach(e => { const k = ekey(e[0], e[1]); if (mE.has(k)) { E.push([to(e[0]), to(e[1])]); if (sE.has(k)) E.push(e); } else if (sE.has(k)) E.push(e); else E.push(up(e) ? [to(e[0]), to(e[1])] : e); });
    m.f = m.f.map((f, i) => mv[i] ? Object.assign({}, f, {o: f.o.map(to), h: (f.h || []).map(L => L.map(to))}) : f); m.v = V; m.e = E;
    const T3 = p => [p[0], r6(p[1] + dy), p[2]]; open(m);
    m.inst = m.inst.map(it => {
      const c = C.inst(it); if (!on.has(c.i) || c.kind === 'laje' || c.kind === 'telhado') return it; const n = Object.assign({}, it, {T: it.T.slice()}); n.T[13] = r6(n.T[13] + dy);
      if (n.opening) { n.opening = clone(n.opening); ['front', 'back'].forEach(k => { if (Array.isArray(n.opening[k])) n.opening[k] = n.opening[k].map(T3); }); }
      const d = m.defs[n.def]; if (d && d.run && Array.isArray(d.run.runs) && !m.defs[n.def].__up) { m.defs[n.def] = Object.assign({}, d, {run: Object.assign({}, d.run, {runs: d.run.runs.map(r => r.anchor && Array.isArray(r.anchor.p0) ? Object.assign({}, r, {anchor: Object.assign({}, r.anchor, {p0: T3(r.anchor.p0), p1: Array.isArray(r.anchor.p1) ? T3(r.anchor.p1) : r.anchor.p1})}) : r)})}); }
      return n;
    });
    if (m.w) {
      const w = SW().cloneW(m.w), ys = new Set(ids.map(id => C.L.find(l => l.id === id).y)), hit = y => [...ys].some(z => near(z, y)); const rs = {};
      for (const k in w.s) if (hit(w.s[k].y)) w.s[k].y = r6(w.s[k].y + dy);
      for (const k in w.rooms) { const r = w.rooms[k]; rs[k] = hit(r.y || 0) ? Object.assign({}, r, {y: r6((r.y || 0) + dy)}) : r; } w.rooms = rs;
      const A = SW().build(w); for (const k in w.s) { const r = A.of.get(k); if (r) w.s[k].g = r.c.res.sig[r.i]; }
      A.rooms.forEach(r => { const P = r.o.map(q => [q[0], q[2]]); for (const k in rs) if (!rs[k].v && near(rs[k].y || 0, r.y) && K.inRegion(rs[k].c, P, r.h.map(L => L.map(q => [q[0], q[2]])))) rs[k] = Object.assign({}, rs[k], {k: r.key}); });
      m.w = w;
    }
    m.levels = m.levels.map(l => ids.includes(l.id) ? Object.assign({}, l, {y: r6(l.y + dy)}) : l);
  }

  /* ================= pôr tudo de acordo ================= */
  const busy = {on: false};
  function needed(m) { if (has(m) || (Array.isArray(m.roofs) && m.roofs.length)) return true; for (const it of m.inst || []) if (isHouse(m.defs && m.defs[it.def])) return true; return false; }
  /* devolve {changed, notes:[texto]} */
  function sync(m) {
    if (busy.on || !m || !m.defs || !needed(m)) return {changed: false, notes: []}; busy.on = true; const st = {changed: false, notes: []};
    const before = {v: m.v, e: m.e, f: m.f, inst: m.inst, defs: m.defs, meta: m.meta, w: m.w, levels: m.levels, roofs: m.roofs};
    try { heights(m, st); stairs(m, st); slabs(m, st); floors(m, st); rails(m, st); roofs(m, st); }
    catch (e) { for (const k in before) if (before[k] === undefined) delete m[k]; else m[k] = before[k]; st.changed = false; st.error = String(e && e.stack || e); if (typeof console !== 'undefined') console.warn('casa: ' + st.error); }
    finally { busy.on = false; } return st;
  }
  // a cota de cada piso segue a altura das paredes do de baixo (o R/C não mexe: as caves crescem para baixo)
  function heights(m, st) {
    if (!has(m)) return; let L = list(m), b = Math.max(0, L.findIndex(l => l.id === BASE));
    const set = (id, p) => { m.levels = m.levels.map(l => l.id === id ? Object.assign({}, l, p) : l); st.changed = true; };
    L.forEach(l => { const h = domH(m, l.y); if (h && Math.abs(h - l.h) > 1e-6) set(l.id, {h}); }); L = list(m);
    for (let i = b; i + 1 < L.length; i++) { const d = r6(L[i].y + L[i].h + L[i + 1].t - L[i + 1].y); if (Math.abs(d) > 1e-6) { shift(m, L.slice(i + 1).map(l => l.id), d); st.changed = true; L = list(m); } }
    for (let i = b; i > 0; i--) { const d = r6(L[i].y - L[i].t - L[i - 1].h - L[i - 1].y); if (Math.abs(d) > 1e-6) { shift(m, L.slice(0, i).map(l => l.id), d); st.changed = true; L = list(m); } }
  }
  const same = (d, sig) => d && d.params && d.params.sig === sig;
  const W2 = (Tm, p) => { const q = M4.applyToPoint(Tm, [p[0], 0, -p[1]]); return [q[0], -q[2]]; }, L2 = (Ti, p) => { const q = M4.applyToPoint(Ti, [p[0], 0, -p[1]]); return [q[0], -q[2]]; };
  const strip = p => { const o = Object.assign({}, p); delete o.sig; return o; };

  function stairs(m, st) {
    const L = list(m), seen = new Set();
    (m.inst || []).forEach(it0 => {
      const d = m.defs[it0.def]; if (!d || d.gen !== 'casa-escada') return; let it = inst(m, it0.id); const i = levelOfY(L, it.T[13]), l = L[i], up = L[i + 1], y = l.y, H = up ? r6(up.y - y) : r6(l.h + T), slab = up ? up.t : T;
      const p = Object.assign(strip(d.params), {H, slab}), pl = safePlan(p), W = wallsAt(m, y), Tm = it.T.slice(); Tm[13] = y; delete p.wallL; delete p.wallR;
      if (pl) for (const [k, S] of [['wallL', pl.L], ['wallR', pl.R]]) { const w = []; S.forEach((a, j) => { const b = S[j + 1]; if (b && [0.2, 0.5, 0.8].every(t => onWall(W, W2(Tm, [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t]), 0.06))) w.push(j); }); if (w.length) p[k] = w; }
      const sig = hash(VERSION + JSON.stringify(p)), twice = seen.has(it.def); seen.add(it.def);
      if (same(d, sig) && !twice && Math.abs(it.T[13] - y) < 1e-6) return;
      if (!pl) { st.notes.push('A escada não cabe nesta altura: escolhe outra forma.'); return; }
      const r = K.stairs.build(p); open(m); putInst(m, putDef(m, {name: 'Escada ' + (K.stairs.TYPES.find(t => t[0] === r.plan.o.type) || ['', ''])[1].replace(/^./, c => c.toLowerCase()), gen: 'casa-escada'}, r.def, Object.assign(p, {sig})), Tm, it.id); st.changed = true;
    });
  }
  const plans = new Map();
  function safePlan(p) { const k = JSON.stringify(p); if (plans.has(k)) return plans.get(k); let r = null; try { r = K.stairs.plan(p); } catch (e) {} if (plans.size > 80) plans.delete(plans.keys().next().value); plans.set(k, r); return r; }
  /* vãos na laje de um piso, em planta do mundo: [{o, h, arrive, from (escada) | void}] */
  function holesOf(m, i) {
    const L = list(m), out = []; if (i < 1 || !L[i]) return out;
    (m.inst || []).forEach(it => { const d = m.defs[it.def]; if (!d || d.gen !== 'casa-escada' || levelOfY(L, it.T[13]) !== i - 1) return; const pl = safePlan(d.params); if (!pl) return; pl.holes.forEach(h => { const o = h.o.map(p => W2(it.T, p)); if (area(o) < 0) o.reverse(); out.push({o, h: [], arrive: pl.arrive.map(p => W2(it.T, p)), from: it.id, rail: pl.o.rail, mRail: pl.o.mRail, railH: pl.o.railH, noRail: d.params.holeRail === false}); }); });
    (L[i].voids || []).forEach((P, k) => { const o = P.map(p => [p[0], -p[1]]); if (area(o) < 0) o.reverse(); out.push({o, h: [], arrive: null, from: 'v' + k, rail: 'vidro', mRail: 'metal-preto', railH: 1.1}); });
    return out;
  }
  // forma da laje por baixo do piso i (sem os vãos)
  function slabArea(m, i) { const L = list(m); if (i < 1) return []; const up = outlines(m, L[i].y), roofed = (m.roofs || []).some(r => r.level === L[i - 1].id); return region(roofed && up.length ? up : [...outlines(m, L[i - 1].y), ...up]); }   // o que tem telhado próprio não leva laje

  function slabs(m, st) {
    if (!has(m)) return; const L = list(m);
    L.forEach((l, i) => {
      const cur = inst(m, l.slab); const set = p => { m.levels = m.levels.map(z => z.id === l.id ? Object.assign({}, z, p) : z); };
      if (!i || l.slab === false) { if (cur) { open(m); drop(m, l.slab); st.changed = true; } if (l.slab) { set({slab: null}); st.changed = true; } return; }
      if (l.slab && !cur) { set({slab: false}); st.changed = true; return; }           // a pessoa apagou-a: não volta sozinha
      const R = slabArea(m, i), H = holesOf(m, i), c = skin(m, R.length && outlines(m, L[i - 1].y).length ? L[i - 1].y : l.y).c, A = R.length ? region(R.map(r => r.o), [...R.flatMap(r => r.h), ...H.map(h => h.o)]) : [];
      const key = A.map(a => [a.o, a.h].map(z => JSON.stringify(z, (k, v) => typeof v === 'number' ? r6(v) : v))).join(''), sig = hash(VERSION + key + c + l.t), d = cur && m.defs[cur.def], Tm = M4.translation(0, l.y, 0);
      if (!A.length) { if (cur) { open(m); drop(m, l.slab); set({slab: null}); st.changed = true; } return; }
      if (cur && same(d, sig) && near(cur.T[13], l.y)) return;
      const B = builder({laje: {mat: 'reboco', tint: c}}); A.forEach((a, k) => K.roofs.solidRegion(B, 'laje#' + k, 'laje', a.o, a.h, -l.t, -0.006)); B.end();
      open(m); const id = putInst(m, putDef(m, {name: 'Laje', gen: 'casa-laje'}, B, {level: l.id, t: l.t, sig}), Tm, cur ? l.slab : null); if (id !== l.slab) set({slab: id}); st.changed = true;
    });
  }

  /* o chão das divisões (faces f.fr) abre nos mesmos vãos da laje. Os traços e as cores do chão mantêm-se; onde o vão fecha, o chão volta */
  const pj = P => JSON.stringify(P.map(L => L.map(p => p.map(r6))));
  function floors(m, st) {
    if (!has(m) || !m.w) return; const L = list(m), {build, arrange, trace, nest, eachEdge, ekey} = SW();
    L.forEach((l, i) => {
      const now = holesOf(m, i).map(h => h.o), was = (l.cut || []).map(P => P.map(p => p.slice())), kNow = pj(now), moved = kNow !== pj(was); if (!now.length && !was.length) return;
      const RM = build(m.w).rooms.filter(r => near(r.y, l.y)), by = new Map(); m.f.forEach(f => { if (f.fr) (by.get(f.fr) || by.set(f.fr, []).get(f.fr)).push(f); });
      const XY = p => [p[0], -p[2]], add = [], gone = new Set();
      for (const id in m.w.rooms) {
        const rr = m.w.rooms[id], fl = by.get(id); if (!fl || rr.v || !near(rr.y || 0, l.y)) continue; const r = RM.find(r => r.key === rr.k); if (!r) continue;
        const RO = r.o.map(XY), RH = r.h.map(h => h.map(XY)), F = fl.map(f => ({f, o: f.o.map(v => XY(m.v[v])), h: (f.h || []).map(h => h.map(v => XY(m.v[v])))})), inF = (p, f) => inPoly(p, f.o) && !f.h.some(h => inPoly(p, h));
        const inRoom = p => inPoly(p, RO) && !RH.some(h => inPoly(p, h));
        const covered = now.some(P => region([P], []).some(q => { const ip = K.interiorPoint(q.o, []); return ip && probe(P).some(p => F.some(f => inF(p, f))); }));
        const touched = moved && (was.some(P => region([P]).length && region([RO], [P]).reduce((s, a) => s + area(a.o) + a.h.reduce((z, h) => z + area(h), 0), 0) < Math.abs(area(RO)) - 1e-6));
        if (!covered && !touched) continue;
        const onWas = p => was.some(P => P.some((a, k) => K.segParam([p[0], p[1], 0], [a[0], a[1], 0], [P[(k + 1) % P.length][0], P[(k + 1) % P.length][1], 0]).d < 1e-5)), onRoom = p => [RO, ...RH].some(P => P.some((a, k) => K.segParam([p[0], p[1], 0], [a[0], a[1], 0], [P[(k + 1) % P.length][0], P[(k + 1) % P.length][1], 0]).d < 1e-5));
        const lines = [], seen = new Set(); fl.forEach(f => eachEdge(f, (a, b) => { const k = ekey(a, b); if (seen.has(k)) return; seen.add(k); const A = XY(m.v[a]), B = XY(m.v[b]), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; if (onRoom(M) || onWas(M)) return; lines.push([A, B]); }));
        const polys = [{pts: area(RO) < 0 ? RO.slice().reverse() : RO}, ...RH.map(h => ({pts: area(h) < 0 ? h.slice().reverse() : h})), ...now.map(P => ({pts: P}))], G = arrange(polys, lines), big = F.slice().sort((a, b) => Math.abs(area(b.o)) - Math.abs(area(a.o)))[0].f, nx = Array.from({length: G.ncell}, () => new Map());
        G.E.forEach(e => { if (e.l === e.r) return; for (const [c, a, b] of [[e.l, e.a, e.b], [e.r, e.b, e.a]]) { const q = nx[c].get(a); if (q) q.push(b); else nx[c].set(a, [b]); } });
        const pos = v => G.P[v]; fl.forEach(f => gone.add(f));
        for (let c = 1; c < G.ncell; c++) {
          const w = G.cov[c]; if (!w || !w[0] || w.some((q, k) => k && q)) continue;
          nest(trace(nx[c], pos) || [], pos).forEach(q => {
            const P = q.o.map(pos), H = q.h.map(h => h.map(pos)), ip = K.interiorPoint(P, H); if (!ip) return; const src = F.find(f => inF(ip, f)); if (!src && !was.some(z => inPoly(ip, z))) return;   // chão que a pessoa tirou: fica tirado
            const f = src ? src.f : big, t3 = h => h.map(v => [r6(pos(v)[0]), r6(l.y), r6(-pos(v)[1])]); add.push({o: t3(q.o), h: q.h.map(t3), c: f.c, mat: f.mat, fr: id});
          });
        }
      }
      if (add.length || gone.size) {
        const V = m.v.slice(), E = [], keep = new Set(), dead = new Set(), idx = new Map(); V.forEach((p, k) => { if (near(p[1], l.y)) idx.set(p.join(), k); });
        const vi = p => { const k = p.join(); let j = idx.get(k); if (j === undefined) { j = V.findIndex(q => Math.abs(q[1] - p[1]) < 1e-5 && Math.abs(q[0] - p[0]) < 1e-5 && Math.abs(q[2] - p[2]) < 1e-5); if (j < 0) { j = V.length; V.push(p); } idx.set(k, j); } return j; };
        const F2 = m.f.filter(f => !gone.has(f)).map(f => Object.assign({}, f)); F2.forEach(f => eachEdge(f, (a, b) => keep.add(ekey(a, b)))); gone.forEach(f => eachEdge(f, (a, b) => dead.add(ekey(a, b)))); m.e.forEach(e => { const k = ekey(e[0], e[1]); if (dead.has(k) && !keep.has(k)) return; keep.add(k); E.push(e); });
        const made = add.map(f => { const n = {o: f.o.map(vi), h: f.h.map(h => h.map(vi)), c: f.c, fr: f.fr}; if (f.mat) n.mat = f.mat; return n; }); const t = {v: V, e: E, f: [...F2, ...made]};
        made.forEach(f => eachEdge(f, (a, b) => { const k = ekey(a, b); if (!keep.has(k)) { keep.add(k); E.push([a, b]); } }));
        K.tidy(t); m.v = t.v; m.e = t.e; m.f = t.f; st.changed = true;
      }
      if (moved) { m.levels = m.levels.map(z => { if (z.id !== l.id) return z; const n = Object.assign({}, z); if (now.length) n.cut = now.map(P => P.map(p => p.map(r6))); else delete n.cut; return n; }); st.changed = true; }
    });
  }
  // alguns pontos bem dentro de um vão
  function probe(P) { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), o = P.map(p => [p[0] + (c[0] - p[0]) * 0.03, p[1] + (c[1] - p[1]) * 0.03]).filter(p => inPoly(p, P)); if (inPoly(c, P)) o.push(c); const q = K.interiorPoint(P, []); if (q) o.push(q); return o; }

  // guarda à volta de cada vão, aberta à chegada da escada e onde há parede
  function rails(m, st) {
    const L = list(m), want = new Map();
    if (has(m)) L.forEach((l, i) => holesOf(m, i).forEach(h => {
      if (h.noRail || h.rail === 'nenhum') return; const W = wallsAt(m, l.y), P = h.o, off = K.solids.offset(P, 0.045) || P, pts = []; let any = false;
      const arr = p => { if (!h.arrive) return false; const s = K.segParam([p[0], p[1], 0], [h.arrive[0][0], h.arrive[0][1], 0], [h.arrive[1][0], h.arrive[1][1], 0]); return s.d < 0.08; };
      P.forEach((a, k) => { const b = P[(k + 1) % P.length], A = off[k], B = off[(k + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1)); let last = null; for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], sk = arr(q) || onWall(W, q, 0.12); if (sk !== last) { const u = j / n; pts.push([r6(A[0] + (B[0] - A[0]) * u), r6(A[1] + (B[1] - A[1]) * u), 0, sk ? 1 : 0]); last = sk; } if (!sk) any = true; } });
      if (any) want.set(l.id + '|' + h.from, {l, pts, h});
    }));
    // começa num intervalo sem guarda, para o caminho não partir a meio de um canto
    const have = new Map(); (m.inst || []).forEach(it => { const d = m.defs[it.def]; if (d && d.gen === 'casa-guarda' && d.params && d.params.auto) have.set(it.id, d.params.auto); });
    const byKey = new Map(); have.forEach((k, id) => { if (byKey.has(k) || !want.has(k)) { open(m); drop(m, id); st.changed = true; } else byKey.set(k, id); });
    want.forEach(({l, pts, h}, k) => {
      const s = pts.findIndex(p => p[3]), Q = s > 0 ? [...pts.slice(s), ...pts.slice(0, s)] : pts, p = {pts: Q, closed: true, h: Math.max(1, h.railH || 1), rail: h.rail, mRail: h.mRail, auto: k}, sig = hash(VERSION + JSON.stringify(p)), id = byKey.get(k), it = inst(m, id); if (it && same(m.defs[it.def], sig) && near(it.T[13], l.y)) return;
      open(m); putInst(m, putDef(m, {name: 'Guarda do vão', gen: 'casa-guarda'}, K.stairs.buildGuard(p), Object.assign(p, {sig})), M4.translation(0, l.y, 0), id); st.changed = true;
    });
  }

  /* zonas a cobrir por um telhado do piso i: onde não há piso por cima */
  function roofAreas(m, i) {
    const L = list(m), A = outlines(m, L[i].y), U = L[i + 1] ? outlines(m, L[i + 1].y) : [], R = region(A, U); const at = (p, n) => { if (!U.length) return false; const l = Math.hypot(n[0], n[1]) || 1, q = [p[0] + n[0] / l * 0.06, p[1] + n[1] / l * 0.06]; return U.some(P => inPoly(q, P)); };
    return R.map(r => { const a = area(r.o) + r.h.reduce((s, h) => s + area(h), 0), per = r.o.reduce((s, p, k) => { const q = r.o[(k + 1) % r.o.length]; return s + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0); return {o: r.o, h: r.h, wallAt: at, a, per}; }).filter(r => r.a > 0.8 && r.a / r.per > 0.15);
  }
  const REC = ['id', 'level', 'inst', 'err', 'sig'];
  const specOf = r => { const o = {}; for (const k in r) if (!REC.includes(k)) o[k] = r[k]; return o; };
  function roofs(m, st) {
    if (!Array.isArray(m.roofs) || !m.roofs.length) return; const L = list(m), out = [];
    m.roofs.forEach(r => {
      if (r.inst && !inst(m, r.inst)) { st.changed = true; return; }                       // apagado pela pessoa
      const i = L.findIndex(l => l.id === r.level); if (i < 0) { if (r.inst) { open(m); drop(m, r.inst); } st.changed = true; return; }
      let R = r; try {
        const A = roofAreas(m, i); if (!A.length) throw new K.roofs.Bad(outlines(m, L[i].y).length ? 'O piso de cima tapa este telhado todo.' : 'As paredes já não fecham um contorno: o telhado ficou como estava.');
        const y = L[i].y, h = domH(m, y) || L[i].h, sk = skin(m, y), top = r6(y + h), g = L.find(l => l.id === BASE) || L[0], spec = Object.assign(specOf(r), {wallT: sk.t, wallC: sk.c, drop: r6(top - Math.min(g.y, y))});
        const sig = hash(VERSION + JSON.stringify([A.map(a => [a.o, a.h, a.o.map((p, k) => { const q = a.o[(k + 1) % a.o.length]; return a.wallAt([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], [q[1] - p[1], p[0] - q[0]]); })]), spec, top], (k, v) => typeof v === 'number' ? r6(v) : v)), d = defOf(m, r.inst);
        if (!same(d, sig) || !near(inst(m, r.inst).T[13], top) || r.err) {
          if (!same(d, sig) || !near(inst(m, r.inst).T[13], top)) {
            const S = Object.assign({}, spec, {skylights: (spec.skylights || []).map(q => Object.assign({}, q)), chimneys: (spec.chimneys || []).map(q => Object.assign({}, q))}), b = K.roofs.build(A, S); open(m); const I = b.info;
            const p = {level: r.level, sig, ridge: r6(I.ridge), area: Math.round(I.area * 10) / 10, planes: I.planes, reduced: I.reduced || undefined, notes: I.notes.length ? I.notes : undefined, labels: I.labels.slice(0, 12).map(q => ({p: q.p.map(r6), pct: Math.round(q.pct * 10) / 10}))};
            R = Object.assign({}, r, {inst: putInst(m, putDef(m, {name: 'Telhado', gen: 'casa-telhado'}, b.def, p), M4.translation(0, top, 0), r.inst)}); st.notes.push(...I.notes);
          } else R = Object.assign({}, r); delete R.err; st.changed = true;
        }
      } catch (e) { const msg = e instanceof K.roofs.Bad ? e.message : 'Não consegui refazer o telhado com esta forma: ficou o último que dava.'; if (r.err !== msg) { R = Object.assign({}, r, {err: msg}); st.changed = true; } if (!R.inst) throw e; st.notes.push(msg); }
      out.push(R);
    });
    if (out.length !== m.roofs.length || out.some((r, i) => r !== m.roofs[i])) m.roofs = out; if (!m.roofs.length) delete m.roofs;
  }

  /* ================= operações ================= */
  const ORD = ['R/C', '1.º andar', '2.º andar', '3.º andar', '4.º andar', '5.º andar', '6.º andar'];
  const need = m => { if (!has(m)) { const l = list(m)[0]; m.levels = [{id: BASE, name: 'R/C', y: l.y, h: l.h, t: T, slab: null}]; } };
  // paredes de fora de um piso (têm divisão só de um lado)
  function exterior(m, y) { const R = K.sw.rooms(m).filter(r => near(r.y, y)), inR = p => R.some(r => K.inRegion(p, r.poly, r.holes)); return segsAt(m, y).filter(id => { const q = K.sw.info(m, id); if (!q) return false; const [a, b] = SW().offs(q.al, q.t), side = (o, s) => [0.5, 0.25, 0.75, 0.1, 0.9].some(f => { const d = o + s * 0.06; return inR([q.a[0] + (q.b[0] - q.a[0]) * f + q.nL[0] * d, q.a[1] + (q.b[1] - q.a[1]) * f + q.nL[2] * d]); }); return side(a, 1) !== side(b, -1); }); }

  /* acrescenta um piso por cima ou por baixo. copy: 'fora' (paredes de fora) | 'tudo' | 'nada'; windows: copia também as janelas */
  function add(m, o) {
    o = o || {}; return guard(m, () => {
      need(m); const L = list(m), below = o.where === 'baixo', src = below ? L[0] : L[L.length - 1], wh = domH(m, src.y) || src.h || WALL; const ti = o.t || T, y = r6(below ? src.y - ti - wh : src.y + src.h + ti), b = L.findIndex(l => l.id === BASE), n = below ? L.length ? b - 0 + 1 : 1 : L.length - 1 - b + 1;
      if (L.length >= 8) return {ok: false, reason: 'Esta casa já tem 8 pisos.'}; if (!segsAt(m, src.y).length && o.copy !== 'nada') return {ok: false, reason: 'Desenha primeiro as paredes deste piso.'};
      open(m); const id = nid(m, 'p', x => m.levels.some(l => l.id === x)), lv = {id, name: o.name || (below ? n < 2 ? 'Cave' : 'Cave −' + n : ORD[n] || n + '.º andar'), y, h: wh, t: ti, slab: null}; m.levels = [...m.levels, lv].sort((p, q) => p.y - q.y);
      if (o.copy !== 'nada') copyWalls(m, src.y, y, o.copy === 'tudo' ? segsAt(m, src.y) : exterior(m, src.y), {windows: o.windows, all: o.copy === 'tudo', floor: true});
      if (!below && Array.isArray(m.roofs) && o.copy !== 'nada') m.roofs = m.roofs.map(r => r.level === src.id ? Object.assign({}, r, {level: id}) : r);
      const st = sync(m); if (st.error) throw new Error(st.error); return {id, notes: st.notes};
    });
  }
  function copyWalls(m, y0, y, ids, o) {
    const T0 = ids.map(id => Object.assign({id}, m.w.s[id], {p: m.w.n[m.w.s[id].a].slice(), q: m.w.n[m.w.s[id].b].slice()})), names = K.sw.rooms(m).filter(r => near(r.y, y0) && r.name), before = new Set(m.f);
    busy.on = true; try {
      T0.forEach(s => { const r = K.sw.add(m, s.p, s.q, {t: s.t, h: s.h, al: s.al, y, c: s.c, mats: s.mats, snap: false}); if (!r.ok && !/Já existe/.test(r.reason)) throw new K.roofs.Bad(r.reason); });
      if (o.all) names.forEach(n => { const r = K.sw.rooms(m).find(r => near(r.y, y) && K.inRegion(n.center, r.poly, r.holes)); if (r) K.sw.nameRoom(m, r.id, n.name); });
      m.f = m.f.map(f => before.has(f) || !f.fr ? f : Object.assign({}, f, {c: FLOOR}));
      if (o.windows) { open(m); const S = new Set(ids); m.inst.filter(it => { const d = m.defs[it.def]; return d && d.cut && it.opening && S.has(it.opening.w) && ((d.cut.sill || 0) > 0.3 || o.all && !/entrada|garagem/.test(d.gen || '')); }).forEach(it => { const Tm = it.T.slice(); Tm[13] = r6(Tm[13] + y - y0); const id = K.place(m, it.def, Tm), r = K.openingForInst(m, id); if (!r.ok) drop(m, id); else if (it.c) inst(m, id).c = it.c; }); }
    } finally { busy.on = false; }
  }
  // tira um piso com tudo o que lá está; os de cima descem
  function remove(m, id) {
    return guard(m, () => {
      if (!has(m)) return {ok: false, reason: 'A casa só tem um piso.'}; const L = list(m), i = L.findIndex(l => l.id === id), l = L[i]; if (!l) return {ok: false, reason: 'Piso não encontrado.'}; if (id === BASE) return {ok: false, reason: 'O R/C é a base da casa: não se apaga.'};
      const C = classify(m), kill = m.inst.filter(it => C.inst(it).i === i && C.inst(it).kind !== 'telhado').map(it => it.id), S = segsAt(m, l.y); busy.on = true; let r; try { r = S.length ? K.sw.remove(m, S, {force: true}) : {ok: true}; } finally { busy.on = false; } if (!r.ok) return r;
      open(m); const K2 = new Set(kill); m.inst = m.inst.filter(it => !K2.has(it.id)); const C2 = classify(m), t = {v: m.v.map(p => p.slice()), e: m.e, f: m.f.filter((f, k) => C2.f[k] !== i)}, {ekey, eachEdge} = SW(), used = new Set(), goneE = new Set();
      t.f.forEach(f => eachEdge(f, (a, b) => used.add(ekey(a, b)))); m.f.forEach((f, k) => { if (C2.f[k] === i) eachEdge(f, (a, b) => goneE.add(ekey(a, b))); }); t.e = m.e.filter(e => used.has(ekey(e[0], e[1])) || !goneE.has(ekey(e[0], e[1])) && C2.byY(Math.min(m.v[e[0]][1], m.v[e[1]][1])) !== i).map(e => e.slice()); t.f = t.f.map(f => Object.assign({}, f, {o: f.o.slice(), h: (f.h || []).map(h => h.slice())})); K.tidy(t); m.v = t.v; m.e = t.e; m.f = t.f;
      const down = L[i - 1]; if (m.roofs) { const taken = down && m.roofs.some(r => r.level === down.id); m.roofs = m.roofs.map(r => r.level === id && down && !taken ? Object.assign({}, r, {level: down.id}) : r); }
      m.levels = m.levels.filter(z => z.id !== id); const st = sync(m); if (st.error) throw new Error(st.error);
      if (m.levels.length === 1 && m.levels[0].id === BASE) delete m.levels; return {};
    });
  }
  function set(m, id, p) {
    return guard(m, () => {
      need(m); const l = get(m, id); if (!l) return {ok: false, reason: 'Piso não encontrado.'}; const q = {};
      if (p.name != null) q.name = String(p.name).trim().slice(0, 24) || l.name; if (p.t != null) { if (!(p.t >= 0.1 && p.t <= 0.8)) return {ok: false, reason: 'A laje tem de ter entre 10 e 80 cm.'}; q.t = r6(+p.t); }
      if (p.slab === true && l.slab === false) q.slab = null; if (p.slab === false) q.slab = false; if (p.voids) q.voids = p.voids;
      if (p.h != null) { if (!(p.h >= 1.8 && p.h <= 6)) return {ok: false, reason: 'O pé-direito tem de estar entre 1,80 e 6 m.'}; const S = segsAt(m, l.y); q.h = r6(+p.h); if (S.length) { busy.on = true; let r; try { r = K.sw.set(m, S, {h: q.h}, {force: p.force}); } finally { busy.on = false; } if (!r.ok) return r; } }
      if (p.slab === false && inst(m, l.slab)) { open(m); drop(m, l.slab); } m.levels = m.levels.map(z => z.id === id ? Object.assign({}, z, q) : z); const st = sync(m); if (st.error) throw new Error(st.error); return {notes: st.notes};
    });
  }

  /* ---- telhado ---- */
  const roofOf = (m, id) => (m.roofs || []).find(r => r.id === id || r.inst === id || r.level === id) || null;
  function setRoof(m, level, p) {   // cria ou muda o telhado de um piso
    return guard(m, () => {
      const r = roofOf(m, level), id = r ? r.level : level, L = list(m), l = L.find(z => z.id === id); if (!l) return {ok: false, reason: 'Piso não encontrado.'};
      const A = roofAreas(m, L.indexOf(l)); if (!A.length) return {ok: false, reason: outlines(m, l.y).length ? 'O piso de cima tapa este piso todo.' : 'Fecha primeiro as paredes da casa: o telhado assenta nelas.'};
      open(m); const n = Object.assign({}, r || {id: nid(m, 't', x => (m.roofs || []).some(z => z.id === x)), level: id, inst: null, type: 'quatro'}, p); if (p && p.type && r && p.type !== r.type && !p.sides) delete n.sides; for (const k in n) if (n[k] === undefined) delete n[k];
      K.roofs.build(A, Object.assign(specOf(n), {drop: 0}));                          // falha aqui, antes de mexer
      m.roofs = r ? m.roofs.map(z => z === r ? n : z) : [...(m.roofs || []), n]; const st = sync(m); if (st.error) throw new Error(st.error); const z = roofOf(m, n.id); return {id: n.id, inst: z.inst, notes: st.notes, info: defOf(m, z.inst).params};
    });
  }
  function removeRoof(m, id) { return guard(m, () => { const r = roofOf(m, id); if (!r) return {ok: false, reason: 'Sem telhado.'}; open(m); drop(m, r.inst); m.roofs = m.roofs.filter(z => z !== r); if (!m.roofs.length) delete m.roofs; const st = sync(m); if (st.error) throw new Error(st.error); return {}; }); }
  // ponto do mundo → planta do telhado, e a altura da água nesse ponto
  function roofAt(m, id, p) { const r = roofOf(m, id), L = list(m), i = r ? L.findIndex(l => l.id === r.level) : -1; if (i < 0) return null; const q = [p[0], -p[2]]; for (const A of roofAreas(m, i)) { if (!inPoly(q, A.o)) continue; const s = K.roofs.fill(specOf(r)); if (s.type === 'plano') return {x: q[0], y: q[1], h: s.t}; try { return {x: q[0], y: q[1], h: K.roofs.surface(A, s).H(q[0], q[1])}; } catch (e) { return null; } } return null; }

  /* ---- escadas e o resto ---- */
  const GEN = {escada: ['casa-escada', p => K.stairs.build(p).def, 'Escada'], guarda: ['casa-guarda', p => K.stairs.buildGuard(p), 'Guarda'], varanda: ['casa-varanda', p => K.stairs.buildBalcony(p), 'Varanda'], alpendre: ['casa-alpendre', p => K.stairs.buildPorch(p), 'Alpendre']};
  // põe uma peça (T = matriz) ou muda as medidas de uma que já existe (id)
  function put(m, kind, p, Tm, id) {
    return guard(m, () => {
      const G = GEN[kind]; if (!G) return {ok: false, reason: 'Peça desconhecida.'}; const it = inst(m, id), q = Object.assign({}, it ? strip(m.defs[it.def].params) : kind === 'escada' ? {} : K.stairs.EXTRA[kind], p); for (const k in q) if (q[k] === undefined || q[k] === null) delete q[k];
      if (kind === 'escada') { const L = list(m), i = levelOfY(L, (Tm || it.T)[13]); q.H = L[i + 1] ? r6(L[i + 1].y - L[i].y) : r6(L[i].h + T); q.slab = L[i + 1] ? L[i + 1].t : T; }
      let B; try { B = G[1](q); } catch (e) { return {ok: false, reason: e.message}; } open(m); let M = Tm || it.T;
      if (it && !Tm && p.d == null) { /* mantém o centro */ } else if (it && !Tm) { const o = m.defs[it.def].params.d, z = (q.d - o) / 2; M = M4.clean(M4.multiply(it.T, M4.translation(0, 0, z))); }
      const n = putInst(m, putDef(m, {name: G[2], gen: G[0]}, B, Object.assign(q, kind === 'escada' ? {} : {sig: hash(VERSION + JSON.stringify(q))})), M4.clean(M.slice()), it ? it.id : null); const st = sync(m); if (st.error) throw new Error(st.error); return {id: n, notes: st.notes};
    });
  }
  // matriz de uma peça com as costas encostadas a uma parede: p = ponto da parede (planta do mundo [x, z]), n = normal para o lado da peça, d = fundo
  const backTo = (p, n, d, y, gap) => { const g = Math.atan2(n[0], n[1]), k = d / 2 + (gap == null ? 0.002 : gap); return M4.clean(M4.multiply(M4.translation(r6(p[0] + n[0] * k), y, r6(p[1] + n[1] * k)), M4.rotationY(g))); };
  /* onde pôr uma escada sozinha: encostada a uma parede de uma divisão, sem tapar portas nem móveis, com o vão livre de paredes em cima.
     → {T, flip, room} ou null. room: id da divisão preferida */
  function fitStair(m, i, p, room) {
    const L = list(m), l = L[i]; if (!l) return null; const R = K.sw.rooms(m).filter(r => near(r.y, l.y)), up = L[i + 1], U = up ? wallsAt(m, up.y) : []; let best = null;
    const boxes = []; (m.inst || []).forEach(it => { const d = m.defs[it.def]; if (!d || !d.box || d.cut || /^casa-|skirting/.test(d.gen || '') || Math.abs(instBase(m, it) - l.y) > 0.3 || d.box[1][1] - d.box[0][1] < 0.06) return; const [a, b] = d.box; boxes.push([[a[0], a[2]], [b[0], a[2]], [b[0], b[2]], [a[0], b[2]]].map(q => { const z = M4.applyToPoint(it.T, [q[0], 0, q[1]]); return [z[0], z[2]]; })); });
    const doors = []; if (m.w) wallsAt(m, l.y).forEach(s => (m.w.s[s.id].o || []).forEach(o => { const len = Math.hypot(s.bx - s.ax, s.by - s.ay), x = (s.bx - s.ax) / len, y = (s.by - s.ay) / len, at = (d, f) => [s.ax + x * d - y * f, -(s.ay + y * d + x * f)]; if (o.sill < 0.1) doors.push([at(o.d, -0.95), at(o.d + o.w, -0.95), at(o.d + o.w, 0.95), at(o.d, 0.95)]); }));
    const hit = (A, B) => { for (const [P, Q] of [[A, B], [B, A]]) for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], nx = b[1] - a[1], ny = a[0] - b[0], pr = S => S.map(q => q[0] * nx + q[1] * ny), u = pr(P), v = pr(Q), e = 0.02 * Math.hypot(nx, ny); if (Math.max(...u) < Math.min(...v) + e || Math.max(...v) < Math.min(...u) + e) return false; } return true; };
    for (const flip of p.flip != null && p.fixFlip ? [!!p.flip] : [false, true]) {
      const pl = safePlan(Object.assign({}, p, {flip, H: up ? r6(up.y - l.y) : r6(l.h + T), slab: up ? up.t : T})); if (!pl) continue; const w = pl.w, d = pl.d;
      R.forEach(r => { const P = r.poly, bonus = (r.id === room ? -100 : 0) + (/hall|entrada|corredor|escada/i.test(r.name || '') ? -6 : /sala/i.test(r.name || '') ? -3 : /wc|banho|cozinha|garagem|despensa/i.test(r.name || '') ? 8 : 0);
        P.forEach((a, k) => { const b = P[(k + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < w - 0.01 && len < 0.6) return; const x = (b[0] - a[0]) / len, z = (b[1] - a[1]) / len; let n = [-z, x]; const mid = [(a[0] + b[0]) / 2 + n[0] * 0.03, (a[1] + b[1]) / 2 + n[1] * 0.03]; if (!inPoly(mid, P)) n = [z, -x];
          for (let j = 0, N = Math.max(1, Math.ceil((len - w) / 0.25)); j <= N; j++) { const s = w / 2 + 0.003 + Math.max(0, len - w - 0.006) * j / N, c = [a[0] + x * s, a[1] + z * s], q = (u, f) => [c[0] + x * u + n[0] * f, c[1] + z * u + n[1] * f], B = [q(-w / 2, 0.004), q(w / 2, 0.004), q(w / 2, d), q(-w / 2, d)]; if (!B.every(v => K.inRegion([v[0] + (c[0] + n[0] * d / 2 - v[0]) * 0.004, v[1] + (c[1] + n[1] * d / 2 - v[1]) * 0.004], P, r.holes))) continue;
            const Tm = backTo(c, n, d, l.y); let sc = bonus - Math.min(8, r.area / 8); if (boxes.some(z => hit(B, z))) sc += 40; if (doors.some(z => hit(B, z))) sc += 60; if (j > 0 && j < N) sc += 2;
            if (U.length) { const H = pl.holes.map(h => h.o.map(v => W2(Tm, v))); H.forEach(h => U.forEach(s => { for (let t = 0; t <= 10; t++) if (inPoly([s.ax + (s.bx - s.ax) * t / 10, s.ay + (s.by - s.ay) * t / 10], h)) { sc += 6; break; } })); }
            // arranque e chegada desimpedidos
            const st = pl.steps[0].p.reduce((t, v) => [t[0] + v[0] / pl.steps[0].p.length, t[1] + v[1] / pl.steps[0].p.length], [0, 0]), dir = pl.steps[0].dir || [0, 0], s0 = W2(Tm, [st[0] - dir[0] * 0.8, st[1] - dir[1] * 0.8]); if (!K.inRegion([s0[0], -s0[1]], P, r.holes)) sc += 25;
            const ar = pl.arrive, am = [(ar[0][0] + ar[1][0]) / 2, (ar[0][1] + ar[1][1]) / 2], ld = pl.steps[pl.steps.length - 1].dir || [0, -1], a1 = W2(Tm, [am[0] + ld[0] * 0.6, am[1] + ld[1] * 0.6]); if (U.length && onWall(U, a1, 0.05)) sc += 25; if (up && !outlines(m, up.y).concat(outlines(m, l.y)).some(O => inPoly(a1, O))) sc += 40;
            if (!best || sc < best.sc - 1e-9) best = {sc, T: Tm, flip, room: r.id}; } }); });
    }
    return best;
  }
  // lados de fora de um piso: [{a, b, n (para fora), len}] em planta do mundo [x, z]
  function facades(m, y) { return outlines(m, y).flatMap(P => P.map((a, i) => { const b = P[(i + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); return {a: [a[0], -a[1]], b: [b[0], -b[1]], n: [(b[1] - a[1]) / len, (b[0] - a[0]) / len], len}; })); }
  // beiras do piso i sem parede nem guarda (terraços): caminhos [[x, y]…] em planta
  function terraces(m, i) {
    const L = list(m); if (i < 1 || !L[i]) return []; const R = region(outlines(m, L[i - 1].y), outlines(m, L[i].y)), W = wallsAt(m, L[i].y), out = [];
    R.forEach(r => { if (area(r.o) < 1) return; const P = r.o, I = K.solids.offsetFit(P, -0.08).poly, sk = P.map((a, k) => { const b = P[(k + 1) % P.length]; return onWall(W, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 0.05); }); if (sk.every(Boolean)) return; const s = Math.max(0, sk.findIndex(Boolean)); out.push({pts: I.map((_, k) => { const j = (k + s) % P.length; return [r6(I[j][0]), r6(I[j][1]), 0, sk[j] ? 1 : 0]; }), closed: true}); });
    return out;
  }

  /* verificações da escada: regras e altura livre com o vão que lá está de facto */
  function check(m, id) {
    const it = inst(m, id), d = it && m.defs[it.def]; if (!d || d.gen !== 'casa-escada') return null; const pl = safePlan(d.params); if (!pl) return null; const L = list(m), i = levelOfY(L, it.T[13]), up = L[i + 1], Ti = M4.invert(it.T);
    const covers = up && inst(m, up.slab), H = covers ? region(holesOf(m, i + 1).map(h => h.o)).map(h => ({o: h.o.map(p => L2(Ti, p)), h: h.h.map(z => z.map(p => L2(Ti, p)))})) : null, hd = covers ? K.stairs.headroom(pl, H) : null, R = K.stairs.rules(pl, up ? hd : undefined), notes = [];
    if (up) { const W = wallsAt(m, up.y), hs = holesOf(m, i + 1).filter(h => h.from === id); if (hs.some(h => W.some(s => { const n = 12; for (let k = 0; k <= n; k++) { const p = [s.ax + (s.bx - s.ax) * k / n, s.ay + (s.by - s.ay) * k / n]; if (inPoly(p, h.o) && !h.o.some((a, j) => K.segParam([p[0], p[1], 0], [a[0], a[1], 0], [h.o[(j + 1) % h.o.length][0], h.o[(j + 1) % h.o.length][1], 0]).d < 0.12)) return true; } return false; }))) notes.push('Há uma parede do ' + up.name + ' por cima do vão.'); }
    else notes.push('Ainda não há piso por cima: acrescenta-o para abrir o vão.');
    return {plan: pl, head: hd, rules: R, notes, comfort: K.stairs.comfort(pl.B), level: L[i], up: up || null, ok: R.every(r => r.ok !== false)};
  }

  /* ---- paredes dos outros pisos na mesma linha ---- */
  // de base (modelo antes) para m: que paredes de cima (ou de baixo) estavam alinhadas com as que andaram? → [{seg, d, level}]
  function follow(base, m) {
    if (!has(m) || !base.w || !m.w) return []; const out = [], L = list(m), seen = new Set(), v = (w, s) => { const a = w.n[s.a], b = w.n[s.b], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return {a, b, l, x: (b[0] - a[0]) / l, z: (b[1] - a[1]) / l}; };
    for (const k in base.w.s) {
      const s0 = base.w.s[k], s1 = m.w.s[k]; if (!s1) continue; const p = v(base.w, s0), q = v(m.w, s1); if (Math.abs(p.x * q.z - p.z * q.x) > 1e-6) continue; const n = [p.z, -p.x], d = (q.a[0] - p.a[0]) * n[0] + (q.a[1] - p.a[1]) * n[1]; if (Math.abs(d) < 0.005) continue;
      for (const j in m.w.s) { const t = m.w.s[j]; if (near(t.y, s1.y) || seen.has(j)) continue; const g = v(m.w, t); if (Math.abs(p.x * g.z - p.z * g.x) > 1e-4) continue; const off = (g.a[0] - p.a[0]) * n[0] + (g.a[1] - p.a[1]) * n[1]; if (Math.abs(off) > 0.03) continue; const u0 = (g.a[0] - p.a[0]) * p.x + (g.a[1] - p.a[1]) * p.z, u1 = (g.b[0] - p.a[0]) * p.x + (g.b[1] - p.a[1]) * p.z; if (Math.min(p.l, Math.max(u0, u1)) - Math.max(0, Math.min(u0, u1)) < 0.2) continue;
        K.sw.lineOf(m, j).forEach(z => seen.add(z)); out.push({seg: j, d: r6(d * (p.x * g.x + p.z * g.z > 0 ? 1 : -1)), level: L[levelOfY(L, t.y)]}); }
    }
    return out;
  }

  /* ---- ficheiros de fora: fica só o que tem a forma certa ---- */
  function sanitize(m) {
    const num = (x, a, b) => typeof x === 'number' && isFinite(x) && x >= a && x <= b, id = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(x), obj = x => x && typeof x === 'object' && !Array.isArray(x);
    if (m.levels !== undefined) { const ok = Array.isArray(m.levels) && m.levels.length && m.levels.length < 40 && m.levels.every(l => obj(l) && id(l.id) && num(l.y, -500, 500) && num(l.h, 0.1, 50)) && new Set(m.levels.map(l => l.id)).size === m.levels.length; if (!ok) delete m.levels; else m.levels.forEach(l => { if (typeof l.name !== 'string') l.name = 'Piso'; l.name = l.name.slice(0, 40); if (!num(l.t, 0.02, 2)) l.t = T; if (l.slab != null && l.slab !== false && !id(l.slab)) l.slab = null; ['voids', 'cut'].forEach(k => { if (l[k] !== undefined && !(Array.isArray(l[k]) && l[k].length < 200 && l[k].every(P => Array.isArray(P) && P.length > 2 && P.length < 500 && P.every(p => Array.isArray(p) && p.length === 2 && num(p[0], -1e5, 1e5) && num(p[1], -1e5, 1e5))))) delete l[k]; }); }); }
    if (m.roofs !== undefined) { if (!Array.isArray(m.roofs)) delete m.roofs; else { m.roofs = m.roofs.filter(r => obj(r) && id(r.id) && id(r.level) && id(r.inst)).slice(0, 40); m.roofs.forEach(r => { ['skylights', 'chimneys'].forEach(k => { if (r[k] !== undefined) r[k] = Array.isArray(r[k]) ? r[k].filter(q => obj(q) && num(q.x, -1e5, 1e5) && num(q.y, -1e5, 1e5)).slice(0, 60) : []; }); if (r.sides !== undefined && !obj(r.sides)) delete r.sides; if (r.err !== undefined && typeof r.err !== 'string') delete r.err; }); if (!m.roofs.length) delete m.roofs; } }
    return m;
  }

  K.levels = {T, WALL, BASE, has, list, get, levelOfY, classify, isHouse, outlines, exterior, wallsAt, onWall, skin, domH, sync, needed, add, remove, set, setRoof, removeRoof, roofOf, roofAt, roofAreas, specOf, put, check, holesOf, slabArea, follow, sanitize, backTo, fitStair, facades, terraces, instBase, shift: (m, ids, dy) => guard(m, () => { shift(m, ids, dy); return {}; }), get busy() { return busy.on; }, set busy(v) { busy.on = v; }};
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
