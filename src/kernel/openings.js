/* Skretch Down — aberturas (portas e janelas) que atravessam paredes.
   Carregar depois de kernel.js e components.js. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? (require('./components.js'), require('./walls.js'), require('./kernel.js')) : root.Kernel;
  const {sub, add, mul, dot, norm} = K.v3;
  const SNAP = 1e-4;

  /* referencial de uma face: u horizontal (para a direita, de frente para a face), v para cima (K.basis).
     A origem (u=0, v=0) é a ponta esquerda e o ponto mais baixo do contorno exterior. */
  function faceFrame(m, fi) {
    const f = m.f[fi]; if (!f) return null;
    const n = K.faceNormal(m, f), {u, v} = K.basis(n), d = dot(n, m.v[f.o[0]]);
    const U = p => dot(p, u), V = p => dot(p, v);
    const O = f.o.map(i => m.v[i]);
    const umin = Math.min(...O.map(U)), umax = Math.max(...O.map(U)), vmin = Math.min(...O.map(V)), vmax = Math.max(...O.map(V));
    return {
      n, u, v, d, umin, vmin, width: umax - umin, height: vmax - vmin,
      to3: (a, b) => add(add(mul(n, d), mul(u, umin + a)), mul(v, vmin + b)),
      toUV: p => [U(p) - umin, V(p) - vmin],
      outer: f.o.map(i => [U(m.v[i]) - umin, V(m.v[i]) - vmin]),
      holes: (f.h || []).map(L => L.map(i => [U(m.v[i]) - umin, V(m.v[i]) - vmin])),
    };
  }
  const snapshot = m => JSON.stringify({v: m.v, e: m.e, f: m.f});
  const restore = (m, s) => { const o = JSON.parse(s); m.v = o.v; m.e = o.e; m.f = o.f; };
  const fail = reason => ({ok: false, reason});

  /* K.cutOpening(m, faceIdx, {u0, v0, w, h}, depth='through'|metros) */
  function cutOpening(m, fi, rect, depth) {
    if (depth == null) depth = 'through';
    const fr = faceFrame(m, fi);
    if (!fr) return fail('Escolhe uma face de parede.');
    let {u0, v0, w, h} = rect || {};
    if (!(w > 0.01) || !(h > 0.01)) return fail('O vão tem de ter largura e altura maiores que 1 cm.');
    if (!isFinite(u0) || !isFinite(v0)) return fail('Posição do vão inválida.');
    // encostar às bordas da face quando está a menos de 0,1 mm
    if (Math.abs(u0) < SNAP) u0 = 0;
    if (Math.abs(v0) < SNAP) v0 = 0;
    if (Math.abs(u0 + w - fr.width) < SNAP) w = fr.width - u0;
    if (Math.abs(v0 + h - fr.height) < SNAP) h = fr.height - v0;
    const inR = q => K.inRegion(q, fr.outer, fr.holes);
    const e = 1e-4, u1 = u0 + w, v1 = v0 + h, um = u0 + w / 2, vm = v0 + h / 2;
    const probes = [[u0 + e, v0 + e], [u1 - e, v0 + e], [u1 - e, v1 - e], [u0 + e, v1 - e], [um, v0 + e], [um, v1 - e], [u0 + e, vm], [u1 - e, vm], [um, vm]];
    if (!probes.every(q => K.inRegion(q, fr.outer, []))) return fail('O vão não cabe dentro desta face da parede.');
    if (!probes.every(inR)) return fail('O vão sobrepõe outra abertura.');
    const inside = q => q[0] > u0 + 1e-6 && q[0] < u1 - 1e-6 && q[1] > v0 + 1e-6 && q[1] < v1 - 1e-6;
    if ([fr.outer, ...fr.holes].some(L => L.some(inside))) return fail('O vão cruza outra abertura ou aresta.');
    const snap = snapshot(m), before = m.v.slice();
    const C = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(q => fr.to3(q[0], q[1]));
    const had = p => before.some(q => K.v3.dist(q, p) < K.TOL);
    K.addLines(m, C, true, {hint: fr.n});
    // a face nova do vão
    const ctr = fr.to3(um, vm);
    const okV = p => { const q = fr.toUV(p); return q[0] > u0 - 1e-5 && q[0] < u1 + 1e-5 && q[1] > v0 - 1e-5 && q[1] < v1 + 1e-5; };
    const oi = m.f.findIndex(f => {
      const pl = K.planeOf(m, f);
      if (dot(pl.n, fr.n) < 1 - 1e-6 || Math.abs(pl.d - fr.d) > 1e-5) return false;
      if (!f.o.every(i => okV(m.v[i]))) return false;
      const q = fr.toUV(ctr);
      return K.inRegion(q, f.o.map(i => fr.toUV(m.v[i])), (f.h || []).map(L => L.map(i => fr.toUV(m.v[i]))));
    });
    if (oi < 0) { restore(m, snap); return fail('Não consegui desenhar o vão nesta face.'); }
    if (depth === 'through') {
      const tt = K.throughTargets(m, oi);
      // só a face de trás da própria parede: a primeira face paralela atrás do centro do vão tem de ser a do alvo
      const nf = K.faceNormal(m, m.f[oi]), p0 = m.v[m.f[oi].o[0]];
      let near = -Infinity;
      m.f.forEach((g, gi) => {
        if (gi === oi || dot(K.faceNormal(m, g), nf) > -1 + 1e-6) return;
        const dg = dot(sub(m.v[g.o[0]], p0), nf); if (dg > -1e-6 || dg <= near) return;
        const {u, v} = K.basis(nf), to2 = q => [dot(q, u), dot(q, v)];
        if (K.inRegion(to2(ctr), g.o.map(i => to2(m.v[i])), (g.h || []).map(L => L.map(i => to2(m.v[i]))))) near = dg;
      });
      if (!tt.length || Math.abs(tt[0].d - near) > 1e-6) { restore(m, snap); return fail('Não encontrei a face de trás da parede (o vão tem de caber numa única face do outro lado).'); }
      const d = tt[0].d, bf = m.f[tt[0].gi], bc = {c: bf.c}, fc = {c: m.f[oi].c};
      if (bf.mat) bc.mat = bf.mat;
      if (m.f[oi].mat) fc.mat = m.f[oi].mat;
      const r = K.pushPull(m, oi, d);
      if (!r.ok || !r.through) { restore(m, snap); return fail('Não foi possível atravessar a parede.'); }
      const back = C.map(p => add(p, mul(fr.n, d)));
      // dados para fechar o vão mais tarde (K.closeOpening): só números, sobrevive ao JSON
      const rec = {n: fr.n.slice(), front: C.map(p => p.slice()), back, depth: -d, pre: [...C, ...back].map(had), c: [fc, bc]};
      return {ok: true, through: true, depth: -d, record: rec};
    }
    const dd = +depth;
    if (!(dd > 0)) { restore(m, snap); return fail('Profundidade inválida.'); }
    const r = K.pushPull(m, oi, -dd);
    if (!r.ok) { restore(m, snap); return fail('Não foi possível recortar.'); }
    return {ok: true, through: !!r.through, depth: dd};
  }

  /* K.openingForInst(m, instId): abre na parede o vão definido em defs[...].cut.
     No referencial local da instância o vão é x ∈ [−w/2, w/2], y ∈ [sill, sill+h], no plano das costas z = box.min.z. */
  function openingForInst(m, instId, opts = {}) {
    const it = K.getInst && K.getInst(m, instId);
    if (!it) return fail('Objeto não encontrado.');
    if (it.opening) return fail('Este objeto já tem um vão aberto (fecha-o primeiro).');
    const def = m.defs[it.def];
    if (!def || !def.cut) return fail('Este objeto não abre vão na parede.');
    const {w, h} = def.cut, sill = def.cut.sill || 0;
    if (!(w > 0) || !(h > 0)) return fail('Medidas do vão inválidas.');
    const zb = def.box[0][2], zf = def.box[1][2], M = K.M4;
    const loc = [[-w / 2, sill, zb], [w / 2, sill, zb], [w / 2, sill + h, zb], [-w / 2, sill + h, zb]];
    const W = loc.map(p => M.applyToPoint(it.T, p));
    const pc = M.applyToPoint(it.T, [0, sill + h / 2, zb]);
    const front = norm(M.applyToDir(it.T, [0, 0, 1]));
    const span = (zf - zb) * K.v3.len(M.applyToDir(it.T, [0, 0, 1]));
    // faces paralelas às costas que contêm o centro do vão
    const cands = [];
    m.f.forEach((f, fi) => {
      const n = K.faceNormal(m, f);
      if (Math.abs(dot(n, front)) < 1 - 1e-6) return;
      const s = dot(sub(m.v[f.o[0]], pc), front); // distância (ao longo da frente) das costas ao plano da face
      const al = dot(n, front) > 0;
      if (s < -0.5 || s > span + (al ? 0.3 : 1e-3)) return;
      const fr = faceFrame(m, fi);
      if (!K.inRegion(fr.toUV(pc), fr.outer, fr.holes)) return;
      // 0/1: face onde as costas encostam; 2: face da parede do lado da frente (caixilharia metida na espessura,
      // como fica depois de centrar); 3: atrás das costas; 4: face virada para dentro que corta a caixa
      const rank = Math.abs(s) <= 1e-3 ? (al ? 0 : 1) : s < 0 ? 3 : al ? 2 : 4;
      cands.push({fi, s, rank});
    });
    if (!cands.length) return fail('O objeto não está encostado a nenhuma parede.');
    cands.sort((a, b) => a.rank - b.rank || Math.abs(a.s) - Math.abs(b.s));
    let last = null;
    for (const c of cands) {
      const fr = faceFrame(m, c.fi);
      const Q = W.map(fr.toUV);
      const u0 = Math.min(...Q.map(q => q[0])), v0 = Math.min(...Q.map(q => q[1]));
      const uw = Math.max(...Q.map(q => q[0])) - u0, vh = Math.max(...Q.map(q => q[1])) - v0;
      // parede inteligente: o vão fica no grafo (K.sw) e a parede volta a gerar-se. Alterada à mão → recorta-se nas faces, como dantes
      if (m.f[c.fi].w && K.sw && K.sw._.openInst) {
        const r = K.sw._.openInst(m, it, m.f[c.fi].w, W, opts);
        if (r.ok) return Object.assign(r, {inst: instId});
        if (!r.needsConfirm) { last = r; if (c.rank <= 1) break; continue; }
      }
      const r = cutOpening(m, c.fi, {u0, v0, w: uw, h: vh}, 'through');
      if (r.ok) {
        it.opening = r.record; delete r.record;
        if (opts.centre !== false) centreInWall(m, it, def, r.depth);
        return Object.assign(r, {inst: instId});
      }
      last = r;
      if (c.rank <= 1) break; // a face onde encosta não serve: não tentar outras
    }
    return last;
  }

  /* centra a caixilharia na espessura da parede onde o vão foi aberto (só a desloca ao longo da sua frente) */
  function centreInWall(m, it, def, thick) {
    const op = it.opening, M = K.M4, n = op.n;
    const zm = (def.box[0][2] + def.box[1][2]) / 2, sill = def.cut.sill || 0;
    const pc = M.applyToPoint(it.T, [0, sill + def.cut.h / 2, zm]);
    const s = -thick / 2 - dot(sub(pc, op.front[0]), n);
    if (Math.abs(s) < 1e-7) return;
    it.T = M.clean(M.multiply(M.translation(n[0] * s, n[1] * s, n[2] * s), it.T));
  }

  /* ---- fechar um vão ---- */
  const findV = (m, p) => { for (let i = 0; i < m.v.length; i++) if (K.v3.dist(m.v[i], p) < K.TOL) return i; return -1; };
  // há alguma face que contém o ponto p (no seu plano)?
  function covered(m, p, n) {
    return m.f.some(f => {
      const pl = K.planeOf(m, f);
      if (n && Math.abs(dot(pl.n, n)) < 1 - 1e-6) return false;
      if (Math.abs(dot(pl.n, p) - pl.d) > 1e-5) return false;
      const {u, v} = K.basis(pl.n), to2 = q => [dot(q, u), dot(q, v)];
      return K.inRegion(to2(p), f.o.map(i => to2(m.v[i])), (f.h || []).map(L => L.map(i => to2(m.v[i]))));
    });
  }
  // vértice de grau 2 entre duas arestas alinhadas: junta as arestas e tira o vértice dos contornos
  function dissolve(m, vi) {
    const inc = [];
    m.e.forEach((e, i) => { if (e[0] === vi || e[1] === vi) inc.push(i); });
    if (inc.length !== 2) return false;
    const [a, b] = inc.map(i => m.e[i][0] === vi ? m.e[i][1] : m.e[i][0]);
    if (a === b || m.e.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))) return false;
    const r = K.segParam(m.v[vi], m.v[a], m.v[b]);
    if (r.d > 1e-7 || r.t <= 0 || r.t >= 1) return false;
    m.e = m.e.filter((e, i) => !inc.includes(i));
    m.e.push([a, b]);
    m.f.forEach(f => { f.o = f.o.filter(x => x !== vi); f.h = (f.h || []).map(L => L.filter(x => x !== vi)); });
    return true;
  }
  // instância antiga (sem registo): procura um vão aberto que coincida com o recorte de T
  function inferOpening(m, it, T) {
    const def = m.defs[it.def]; if (!def || !def.cut) return null;
    const {w, h} = def.cut, sill = def.cut.sill || 0, zb = def.box[0][2], M = K.M4;
    const W = [[-w / 2, sill, zb], [w / 2, sill, zb], [w / 2, sill + h, zb], [-w / 2, sill + h, zb]].map(p => M.applyToPoint(T, p));
    const front = norm(M.applyToDir(T, [0, 0, 1]));
    const seen = [];
    for (const f of m.f) {
      const pl = K.planeOf(m, f);
      if (Math.abs(dot(pl.n, front)) < 1 - 1e-6) continue;
      if (Math.abs(dot(sub(W[0], m.v[f.o[0]]), pl.n)) > 0.6) continue;
      if (seen.some(q => Math.abs(dot(q.n, pl.n) - 1) < 1e-6 && Math.abs(q.d - pl.d) < 1e-5)) continue;
      seen.push(pl);
      const C = W.map(p => sub(p, mul(pl.n, dot(p, pl.n) - pl.d)));
      const ci = C.map(p => findV(m, p));
      if (ci.some(i => i < 0)) continue;
      const ctr = mul(add(C[0], C[2]), 0.5);
      if (covered(m, ctr)) continue;
      // aresta da ombreira: do canto 0 para dentro da parede (−n)
      let depth = null;
      m.e.forEach(([a, b]) => {
        const o = a === ci[0] ? b : b === ci[0] ? a : -1; if (o < 0) return;
        const d = sub(m.v[o], C[0]), l = K.v3.len(d);
        if (l > 1e-4 && dot(d, pl.n) < -l * (1 - 1e-6)) depth = l;
      });
      if (depth == null) continue;
      const B = C.map(p => sub(p, mul(pl.n, depth)));
      if (B.some(p => findV(m, p) < 0)) continue;
      return {n: pl.n, front: C, back: B, depth, pre: [false, false, false, false, false, false, false, false]};
    }
    return null;
  }
  function doClose(m, op) {
    const F = op.front, B = op.back, n = op.n;
    if ([...F, ...B].some(p => findV(m, p) < 0)) return fail('O vão já não está onde foi aberto (a parede mudou).');
    const o = F[0], uL = K.v3.len(sub(F[1], F[0])), vL = K.v3.len(sub(F[3], F[0])), dL = K.v3.len(sub(B[0], F[0]));
    const uN = norm(sub(F[1], F[0])), vN = norm(sub(F[3], F[0])), dN = norm(sub(B[0], F[0]));
    const co = p => { const q = sub(p, o); return [dot(q, uN) / uL, dot(q, vN) / vL, dot(q, dN) / dL]; };
    const eps = [K.TOL / uL, K.TOL / vL, K.TOL / dL];
    const inBox = p => co(p).every((x, k) => x > -eps[k] && x < 1 + eps[k]);
    const at = (x, k, val) => Math.abs(x - val) < eps[k];
    if (covered(m, add(mul(add(F[0], F[2]), 0.5), mul(n, 0)), n)) return {ok: true, closed: false, reason: 'O vão já estava fechado.'};
    // 1. tirar as faces do vão (ombreiras, padieira, peitoril)
    const had = [false, false, false, false]; // u=0, u=1, v=0, v=1
    m.f = m.f.filter(f => {
      const P = K.loopsOf(f).flat().map(i => m.v[i]);
      if (!P.every(inBox)) return true;
      const Q = P.map(co);
      for (let k = 0; k < 4; k++) {
        const ax = k < 2 ? 0 : 1, val = k % 2;
        if (Q.every(q => at(q[ax], ax, val))) { had[k] = true; return false; }
      }
      return true;
    });
    // 2. garantir as 12 arestas da caixa do vão
    const boxE = [[F[0], F[1]], [F[1], F[2]], [F[2], F[3]], [F[3], F[0]], [B[0], B[1]], [B[1], B[2]], [B[2], B[3]], [B[3], B[0]], [F[0], B[0]], [F[1], B[1]], [F[2], B[2]], [F[3], B[3]]];
    boxE.forEach(([p, q]) => K.addEdge(m, p, q));
    const fi = F.map(p => findV(m, p)), bi = B.map(p => findV(m, p));
    // 3. tampas: frente, trás e os lados do vão que não tinham face (soleira de uma porta)
    const pending = [
      {L: fi, n, c: op.c && op.c[0]},
      {L: bi, n: mul(n, -1), c: op.c && op.c[1]},
    ];
    const sides = [[fi[0], fi[3], bi[3], bi[0]], [fi[1], fi[2], bi[2], bi[1]], [fi[0], fi[1], bi[1], bi[0]], [fi[3], fi[2], bi[2], bi[3]]];
    const sideN = [mul(uN, -1), uN, mul(vN, -1), vN];
    sides.forEach((L, k) => {
      if (had[k]) return;
      const ctr = mul(L.map(i => m.v[i]).reduce(add), 0.25);
      if (covered(m, ctr)) return;
      pending.push({L, n: sideN[k], c: null});
    });
    const caps = pending.map(({L, n: cn, c}) => {
      let lp = L.slice();
      if (dot(K.newell(m, lp), cn) < 0) lp.reverse();
      const d = dot(cn, m.v[lp[0]]), set = new Set(lp);
      // cor da face vizinha no mesmo plano e virada para o mesmo lado
      const nb = m.f.find(f => K.loopsOf(f).some(Lq => Lq.some(i => set.has(i))) && dot(K.faceNormal(m, f), cn) > 1 - 1e-6 && Math.abs(dot(cn, m.v[f.o[0]]) - d) < 1e-5);
      const src = nb || c || {c: '#f4f1ea'};
      const f = {o: lp, h: [], c: src.c || '#f4f1ea'}; if (src.mat) f.mat = src.mat;
      return f;
    });
    m.f.push(...caps);
    K.refineLoops(m, caps);
    // 4. juntar cada tampa às faces vizinhas do mesmo plano (mesma cor e orientação)
    caps.forEach(cap => {
      if (!m.f.includes(cap)) return;
      const cn = K.faceNormal(m, cap), d = dot(cn, m.v[cap.o[0]]);
      const keys = new Set(); K.loopsOf(cap).forEach(L => L.forEach((a, i) => keys.add(K.ek(a, L[(i + 1) % L.length]))));
      const nbs = m.f.filter(f => f !== cap && dot(K.faceNormal(m, f), cn) > 1 - 1e-6 && Math.abs(dot(cn, m.v[f.o[0]]) - d) < 1e-5 &&
        K.loopsOf(f).some(L => L.some((a, i) => keys.has(K.ek(a, L[(i + 1) % L.length])))));
      if (nbs.length) K.mergeCoplanar(m, [cap, ...nbs]);
    });
    // 5. arestas da caixa que ficaram sem faces; vértices dos cantos que ficaram a meio de uma aresta
    const ef = K.edgeFaces(m);
    const onBoxEdge = (a, b) => {
      const pa = m.v[a], pb = m.v[b]; if (!inBox(pa) || !inBox(pb)) return false;
      const q = co(mul(add(pa, pb), 0.5));
      return q.filter((x, k) => at(x, k, 0) || at(x, k, 1)).length >= 2;
    };
    m.e = m.e.filter(([a, b]) => (ef.get(K.ek(a, b)) || []).length > 0 || !onBoxEdge(a, b));
    [...fi, ...bi].forEach((vi, k) => { if (!(op.pre && op.pre[k])) dissolve(m, vi); });
    K.tidy(m);
    if (!m.f.every(f => K.isPlanar(m, f))) return fail('Fechar o vão deixava faces tortas.');
    return {ok: true, closed: true};
  }

  /* K.closeOpening(m, instId, {T?}): volta a pôr a parede inteira onde estava o vão desta instância.
     opts.T: posição antiga, para instâncias sem registo (modelos antigos). Um erro deixa o modelo como estava. */
  function closeOpening(m, instId, opts = {}) {
    const it = K.getInst && K.getInst(m, instId);
    if (!it) return fail('Objeto não encontrado.');
    const op = it.opening || inferOpening(m, it, opts.T || it.T);
    if (!op) return {ok: true, closed: false};
    if (it.opening && K.sw && K.sw._.closeInst) { const q = K.sw._.closeInst(m, it); if (q) return q; }
    const snap = snapshot(m);
    let r;
    try { r = doClose(m, op); } catch (e) { r = fail('Não consegui fechar o vão.'); }
    if (!r.ok) { restore(m, snap); return r; }
    delete it.opening;
    if (K.sw && K.sw._.forget) K.sw._.forget(m, instId);
    return r;
  }

  /* K.reopenForInst(m, instId, {T?}): fecha o vão antigo e abre-o onde a instância está agora (T ou def mudaram).
     Se não der para abrir, a parede fica fechada e devolve {ok:false, reason, closed}. */
  function reopenForInst(m, instId, opts = {}) {
    const it = K.getInst && K.getInst(m, instId);
    if (!it) return fail('Objeto não encontrado.');
    const c = closeOpening(m, instId, opts);
    if (!c.ok) return c;
    const def = m.defs[it.def];
    if (!def || !def.cut) return {ok: true, closed: !!c.closed, opened: false};
    const r = openingForInst(m, instId, opts);
    return Object.assign(r, {closed: !!c.closed, opened: !!r.ok});
  }

  Object.assign(K, {faceFrame, cutOpening, openingForInst, closeOpening, reopenForInst});
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
