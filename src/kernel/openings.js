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
    const snap = snapshot(m);
    const C = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(q => fr.to3(q[0], q[1]));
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
      if (!tt.length) { restore(m, snap); return fail('Não encontrei a face de trás da parede (o vão tem de caber numa única face do outro lado).'); }
      const d = tt[0].d;
      const r = K.pushPull(m, oi, d);
      if (!r.ok || !r.through) { restore(m, snap); return fail('Não foi possível atravessar a parede.'); }
      return {ok: true, through: true, depth: -d};
    }
    const dd = +depth;
    if (!(dd > 0)) { restore(m, snap); return fail('Profundidade inválida.'); }
    const r = K.pushPull(m, oi, -dd);
    if (!r.ok) { restore(m, snap); return fail('Não foi possível recortar.'); }
    return {ok: true, through: !!r.through, depth: dd};
  }

  /* K.openingForInst(m, instId): abre na parede o vão definido em defs[...].cut.
     No referencial local da instância o vão é x ∈ [−w/2, w/2], y ∈ [sill, sill+h], no plano das costas z = box.min.z. */
  function openingForInst(m, instId) {
    const it = K.getInst && K.getInst(m, instId);
    if (!it) return fail('Objeto não encontrado.');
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
      if (s < -0.5 || s > span + 1e-3) return;
      const fr = faceFrame(m, fi);
      if (!K.inRegion(fr.toUV(pc), fr.outer, fr.holes)) return;
      const rank = Math.abs(s) <= 1e-3 ? (dot(n, front) > 0 ? 0 : 1) : (s >= 0 ? 2 : 3);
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
      const r = cutOpening(m, c.fi, {u0, v0, w: uw, h: vh}, 'through');
      if (r.ok) return Object.assign(r, {inst: instId});
      last = r;
      if (c.rank <= 1) break; // a face onde encosta não serve: não tentar outras
    }
    return last;
  }

  Object.assign(K, {faceFrame, cutOpening, openingForInst});
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
