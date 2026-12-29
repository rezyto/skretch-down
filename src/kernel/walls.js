/* Skretch Down — ferramenta Parede: polilinha no chão -> paredes com espessura e altura.
   Carregar depois de kernel.js (e de components.js, se usado). */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('./kernel.js') : root.Kernel;
  const {sub, add, mul, dot, norm, dist} = K.v3;
  const UP = [0, 1, 0];
  const E = 1e-6;

  // 2D no plano do chão: q = [x, z]
  const s2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const l2 = a => Math.hypot(a[0], a[1]);
  const n2 = a => { const l = l2(a) || 1; return [a[0] / l, a[1] / l]; };
  const d2 = (a, b) => a[0] * b[0] + a[1] * b[1];
  const cr2 = (a, b) => a[0] * b[1] - a[1] * b[0];
  // esquerda de uma direção, vista de cima (+Y): (1,0) -> (0,-1)
  const left = d => [d[1], -d[0]];
  function area(P) { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  function inPoly(pt, P) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const a = P[i], b = P[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function onBoundary(pt, P, tol) {
    for (let i = 0; i < P.length; i++) { const r = K.segParam([pt[0], 0, pt[1]], [P[i][0], 0, P[i][1]], [P[(i + 1) % P.length][0], 0, P[(i + 1) % P.length][1]]); if (r.d < tol) return true; }
    return false;
  }

  // limpa a polilinha: pontos repetidos e colineares. Devolve {P} ou {reason}
  function cleanPolyline(P, closed) {
    P = P.filter((p, i) => i === 0 || l2(s2(p, P[i - 1])) > E);
    if (closed && P.length > 1 && l2(s2(P[0], P[P.length - 1])) < E) P.pop();
    let changed = true;
    while (changed) {
      changed = false;
      const N = P.length;
      for (let i = 0; i < N; i++) {
        if (!closed && (i === 0 || i === N - 1)) continue;
        if (N <= (closed ? 3 : 2)) break;
        const a = P[(i - 1 + N) % N], b = P[i], c = P[(i + 1) % N];
        const u = n2(s2(b, a)), v = n2(s2(c, b));
        if (Math.abs(cr2(u, v)) < 1e-9) {
          if (d2(u, v) < 0) return {reason: 'A linha volta para trás sobre si mesma.'};
          P.splice(i, 1); changed = true; break;
        }
      }
    }
    if (closed && P.length === 3) {
      const u = n2(s2(P[1], P[0])), v = n2(s2(P[2], P[1]));
      if (Math.abs(cr2(u, v)) < 1e-9) return {reason: 'Os pontos estão todos alinhados.'};
    }
    if (P.length < (closed ? 3 : 2)) return {reason: closed ? 'Uma parede fechada precisa de pelo menos 3 pontos.' : 'Desenha pelo menos um segmento.'};
    return {P};
  }

  // desvio da polilinha à distância s (s > 0 = à esquerda), cantos em meia-esquadria (chanfro nos muito agudos)
  function offsetPolyline(P, s, closed) {
    const N = P.length;
    if (Math.abs(s) < 1e-12) return P.map(p => p.slice());
    const out = [];
    const dir = i => n2(s2(P[(i + 1) % N], P[i]));
    for (let i = 0; i < N; i++) {
      const p = P[i];
      if (!closed && i === 0) { const n = left(dir(0)); out.push([p[0] + s * n[0], p[1] + s * n[1]]); continue; }
      if (!closed && i === N - 1) { const n = left(dir(N - 2)); out.push([p[0] + s * n[0], p[1] + s * n[1]]); continue; }
      const di = dir((i - 1 + N) % N), dout = dir(i);
      const a = left(di), b = left(dout);
      const den = 1 + d2(a, b);
      const turnLeft = d2(dout, a) > 0;
      const convex = (s > 0) !== turnLeft;
      const mt = den > 1e-9 ? [(a[0] + b[0]) * s / den, (a[1] + b[1]) * s / den] : null;
      if (!mt || (convex && l2(mt) > 4 * Math.abs(s))) {
        out.push([p[0] + s * a[0], p[1] + s * a[1]], [p[0] + s * b[0], p[1] + s * b[1]]);
      } else out.push([p[0] + mt[0], p[1] + mt[1]]);
    }
    return out;
  }

  /* junta faces complanares vizinhas (mesma orientação e cor) do conjunto dado */
  function mergeCoplanar(m, faces) {
    faces = faces.filter(f => m.f.includes(f));
    if (faces.length < 2) return;
    const idx = new Set(faces.map(f => m.f.indexOf(f)));
    const ef = K.edgeFaces(m);
    const rm = new Set(), R = new Set();
    ef.forEach((lst, k) => {
      if (lst.length !== 2 || lst[0] === lst[1] || !idx.has(lst[0]) || !idx.has(lst[1])) return;
      const A = m.f[lst[0]], B = m.f[lst[1]];
      if (A.c !== B.c || (A.mat || '') !== (B.mat || '') || (A.w || '') !== (B.w || '')) return;
      if (dot(K.faceNormal(m, A), K.faceNormal(m, B)) < 1 - 1e-6) return;
      rm.add(k); R.add(A); R.add(B);
    });
    if (!rm.size) return;
    const Rl = [...R], pl = K.planeOf(m, Rl[0]);
    m.e = m.e.filter(([a, b]) => !rm.has(K.ek(a, b)));
    m.f = m.f.filter(f => !R.has(f));
    K.recomputePlane(m, pl, {newKeys: new Set(), extraOld: Rl});
  }

  // faces num plano horizontal y (normal +Y se up, -Y se não)
  function horizFaces(m, y, up) {
    return m.f.filter(f => f.o.every(i => Math.abs(m.v[i][1] - y) < 1e-6) && (K.faceNormal(m, f)[1] > 0) === up);
  }
  function faceAt2(m, y, q, up) {
    // índice da face horizontal (em y) que contém o ponto q=[x,z]; up: true/false/undefined (qualquer)
    for (let i = 0; i < m.f.length; i++) {
      const f = m.f[i];
      if (!f.o.every(j => Math.abs(m.v[j][1] - y) < 1e-6)) continue;
      const ny = K.faceNormal(m, f)[1];
      if (up === true && ny < 0) continue;
      if (up === false && ny > 0) continue;
      const o = f.o.map(j => [m.v[j][0], m.v[j][2]]), h = (f.h || []).map(L => L.map(j => [m.v[j][0], m.v[j][2]]));
      if (inPoly(q, o) && !h.some(H => inPoly(q, H))) return i;
    }
    return -1;
  }
  function interior2(m, f) { const p = K.faceInterior3(m, f); return p ? [p[0], p[2]] : null; }

  /* K.walls(m, pts, {thickness, height, align, closed, color}) */
  function walls(m, pts, opts = {}) {
    const t = opts.thickness == null ? 0.15 : +opts.thickness, h = opts.height == null ? 2.7 : +opts.height;
    const closed = !!opts.closed;
    let align = opts.align || 'center';
    if (!(t > 0.001) || !(h > 0.001)) return {ok: false, reason: 'A espessura e a altura têm de ser maiores que zero.'};
    if (!Array.isArray(pts) || pts.length < 2) return {ok: false, reason: 'Desenha pelo menos um segmento.'};
    const y0 = pts[0][1];
    const c = cleanPolyline(pts.map(p => [p[0], p[2]]), closed);
    if (c.reason) return {ok: false, reason: c.reason};
    const P = c.P;
    // 'inside' / 'outside' (só fechadas): converte em left/right conforme o sentido do desenho
    if (closed && (align === 'inside' || align === 'outside')) {
      const ccwFromTop = area(P) < 0; // em (x,z) visto de cima, área negativa = sentido anti-horário
      const insideIsLeft = ccwFromTop;
      align = (align === 'inside') === insideIsLeft ? 'left' : 'right';
    }
    const sL = align === 'left' ? t : align === 'right' ? 0 : t / 2;
    const sR = align === 'left' ? 0 : align === 'right' ? -t : -t / 2;
    const A = offsetPolyline(P, sL, closed), B = offsetPolyline(P, sR, closed);
    // um contorno desviado não pode inverter nenhum troço (espessura maior que o troço)
    const flipped = Q => Q.length === P.length && P.some((p, i) => { if (!closed && i === P.length - 1) return false; const j = (i + 1) % P.length; return d2(s2(Q[j], Q[i]), s2(P[j], p)) <= 1e-12; });
    if (flipped(A) || flipped(B)) return {ok: false, reason: 'As paredes são demasiado grossas para este desenho.'};
    let outer, inner = null;
    if (closed) {
      if (Math.abs(area(A)) >= Math.abs(area(B))) { outer = A; inner = B; } else { outer = B; inner = A; }
      // o contorno interior não pode inverter (paredes grossas demais para o desenho)
      if (Math.sign(area(inner)) !== Math.sign(area(outer)) || Math.abs(area(inner)) < 1e-6 || inner.some(q => !inPoly(q, outer)))
        return {ok: false, reason: 'As paredes são demasiado grossas para este desenho.'};
    } else {
      outer = A.concat(B.slice().reverse());
      if (Math.abs(area(outer)) < 1e-9) return {ok: false, reason: 'A parede não tem área.'};
    }
    const inFoot = q => inPoly(q, outer) && !(inner && inPoly(q, inner));
    const to3 = q => [q[0], y0, q[1]];
    const color = opts.color || '#f4f1ea';

    K.addLines(m, outer.map(to3), true, {hint: UP, color});
    if (inner) K.addLines(m, inner.map(to3), true, {hint: UP, color});

    // pedaços do contorno no chão (virados para cima) que vão subir
    const pieces = [];
    m.f.forEach(f => {
      if (!f.o.every(i => Math.abs(m.v[i][1] - y0) < 1e-6)) return;
      if (K.faceNormal(m, f)[1] < 0.5) return;
      const q = interior2(m, f);
      if (!q || !inFoot(q)) return;
      pieces.push({q, loops: K.loopsOf(f).map(L => L.map(i => m.v[i].slice()))});
    });
    if (!pieces.length) return {ok: false, reason: 'Já existe parede neste sítio.'};
    const findV = p => { for (let i = 0; i < m.v.length; i++) if (dist(m.v[i], p) < K.TOL) return i; return -1; };
    for (const pc of pieces) {
      const fi = faceAt2(m, y0, pc.q, true);
      if (fi < 0) continue;
      const r = K.pushPull(m, fi, h);
      if (!r.ok) return {ok: false, reason: 'Não foi possível levantar a parede.'};
      // a base fica sempre fechada (virada para baixo)
      if (faceAt2(m, y0, pc.q) < 0) {
        const L = pc.loops.map(Lp => Lp.map(findV));
        if (L.every(Lx => Lx.every(i => i >= 0))) {
          const base = {o: L[0].slice().reverse(), h: L.slice(1).map(x => x.slice().reverse()), c: color};
          m.f.push(base); K.refineLoops(m, [base]);
        }
      }
    }
    K.tidy(m);
    // juntar topos e bases que ficaram partidos (juntas em T, sobreposições)
    for (const [y, up] of [[y0 + h, true], [y0, false]]) {
      const all = horizFaces(m, y, up);
      const seed = all.filter(f => { const q = interior2(m, f); return q && inFoot(q); });
      const seedV = new Set(); seed.forEach(f => K.loopsOf(f).forEach(L => L.forEach(i => seedV.add(i))));
      const group = all.filter(f => seed.includes(f) || K.loopsOf(f).some(L => L.some(i => seedV.has(i))));
      mergeCoplanar(m, group);
    }
    K.tidy(m);
    // resultado: faces das paredes novas e o chão interior
    const tol = 1e-5;
    const inFootB = q => (inPoly(q, outer) || onBoundary(q, outer, tol)) && !(inner && inPoly(q, inner) && !onBoundary(q, inner, tol));
    const faces = [];
    m.f.forEach((f, i) => {
      const vs = f.o.map(j => m.v[j]);
      if (!vs.every(p => p[1] > y0 - tol && p[1] < y0 + h + tol && inFootB([p[0], p[2]]))) return;
      if (vs.every(p => Math.abs(p[1] - y0) < tol) && K.faceNormal(m, f)[1] > 0) return;
      faces.push(i);
    });
    let floor = -1;
    if (inner) { const q = K.interiorPoint(inner, []); if (q) floor = faceAt2(m, y0, q, true); }
    return {ok: true, faces, floor, outer: outer.map(to3), inner: inner ? inner.map(to3) : null, height: h, thickness: t};
  }

  Object.assign(K, {walls, mergeCoplanar, offsetPolyline, cleanPolyline, faceAtXZ: faceAt2});
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
