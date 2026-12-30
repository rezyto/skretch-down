/* Skretch Down — paredes inteligentes (K.sw): as paredes são um grafo (nós + troços) em m.w e as faces geram-se a partir dele.
   Contrato em docs/PLANO-v0.5-paredes.md. Carregar depois de openings.js.
   Como funciona: cada troço é um polígono no chão com os cantos em meia-esquadria; os polígonos de um conjunto ligado são partidos
   uns pelos outros (arranjo plano), cada célula sabe que troços a cobrem e que vãos a furam, e daí saem as faces do sólido, que fica
   sempre fechado. Nada do que existe em m é alterado no sítio: o resultado é montado à parte e só no fim entra no modelo. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? (require('./openings.js'), require('./kernel.js')) : root.Kernel;
  const V3 = K.v3, M4 = K.M4;
  const COLOR = '#f4f1ea', NODE = 1e-3, EPS = 2e-5;
  const r6 = x => { const r = Math.round(x * 1e6) / 1e6; return r === 0 ? 0 : r; };
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clone = o => JSON.parse(JSON.stringify(o));
  const m2 = x => (Math.ceil(x * 100 - 1e-6) / 100).toFixed(2).replace('.', ',') + ' m';      // arredonda para cima (mínimos)
  const m2d = x => (Math.floor(x * 100 + 1e-6) / 100).toFixed(2).replace('.', ',') + ' m';    // para baixo (máximos)
  class Stop extends Error { constructor(reason, extra) { super(reason); this.reason = reason; this.extra = extra || null; } }
  const stop = (reason, extra) => { throw new Stop(reason, extra); };

  /* No interior deste ficheiro o plano do chão é (X, Y) = (x, −z): visto de cima, com o sentido anti-horário positivo e a
     esquerda de (dx, dy) em (−dy, dx). É a mesma «esquerda» de K.walls. */
  const offs = (al, t) => al === 'left' ? [t, 0] : al === 'right' ? [0, -t] : [t / 2, -t / 2];

  /* ================= 1. cantos: polígono de cada troço ================= */
  // canto entre a esquerda da meia-aresta a e a direita da seguinte (sentido anti-horário) b. s = posição ao longo de cada uma
  function corner(a, b) {
    const sin = a.dx * b.dy - a.dy * b.dx, cos = a.dx * b.dx + a.dy * b.dy, A = a.oL, B = b.oR, mx = Math.max(Math.abs(A), Math.abs(B));
    const step = () => {
      // quase em linha com espessuras ou alinhamentos diferentes: degrau numa perpendicular comum
      let mxx = -a.dy + b.dy, myy = a.dx - b.dx; const l = Math.hypot(mxx, myy) || 1; mxx /= l; myy /= l;
      const ra = A / (-a.dy * mxx + a.dx * myy), rb = B / (-b.dy * mxx + b.dx * myy);
      return {k: 'step', sa: ra * (a.dx * mxx + a.dy * myy), sb: rb * (b.dx * mxx + b.dy * myy), n: true};
    };
    const flat = {k: 'flat', sa: 0, sb: 0, n: true};
    if (cos < 0 && Math.abs(sin) < 0.02) {
      if (Math.abs(A + B) > 1e-9) return step();
      if (Math.abs(sin) < 1e-9) return {k: 'miter', sa: 0, sb: 0};
    }
    if (Math.abs(sin) < 1e-6) return flat;
    const sa = (A * cos - B) / sin, sb = sa * cos + A * sin;
    if ((sa < 0) !== (sb < 0) && Math.max(Math.abs(sa), Math.abs(sb)) > 1.5 * mx && cos < 0) return step();
    if (sin < 0) return Math.hypot(sa, A) > 4 * mx ? {k: 'bevel', sa: 0, sb: 0, n: true} : {k: 'miter', sa, sb};
    // ângulo muito agudo: não se apara (uma parede fina não tapa o que se tirava à grossa); os corpos sobrepõem-se e o arranjo resolve. va/vb = onde o lado deixa de se ver
    if (sa > a.len || sb > b.len || (cos > 0.5 && Math.max(sa, sb) > 3 * mx)) return Object.assign(flat, {va: Math.max(0, Math.min(sa, a.len)), vb: Math.max(0, Math.min(sb, b.len))});
    return {k: 'miter', sa, sb};
  }
  function layout(segs) {
    const at = new Map();
    segs.forEach((s, i) => {
      const dx = s.bx - s.ax, dy = s.by - s.ay, len = Math.hypot(dx, dy) || 1e-9;
      s.len = len; s.dx = dx / len; s.dy = dy / len; [s.oL, s.oR] = offs(s.al, s.t);
      const p = {i, e: 0, dx: s.dx, dy: s.dy, oL: s.oL, oR: s.oR, h: s.h, len, x: s.ax, y: s.ay}, q = {i, e: 1, dx: -s.dx, dy: -s.dy, oL: -s.oR, oR: -s.oL, h: s.h, len, x: s.bx, y: s.by};
      for (const [n, o] of [[s.a, p], [s.b, q]]) { o.ang = Math.atan2(o.dy, o.dx); (at.get(n) || at.set(n, []).get(n)).push(o); }
      s.end = [null, null];
    });
    const pt = (o, s, off) => [o.x + o.dx * s - o.dy * off, o.y + o.dy * s + o.dx * off];
    at.forEach(star => {
      star.sort((p, q) => p.ang - q.ang || p.i - q.i);
      for (const me of star) {
        const mine = star.filter(o => o.h >= me.h - 1e-6), n = mine.length, k = mine.indexOf(me);
        const E = {L: 0, R: 0, pL: null, pR: null, xL: null, xR: null, N: false, clear: 0, node: [me.x, me.y], deg: star.length, o: me};
        if (n === 1) {
          // sozinha no seu nível: topo a direito; tapa o canto das paredes mais baixas que ali chegam
          let ext = 0;
          for (const o of star) if (o !== me) for (const f of [o.oL, o.oR]) ext = Math.max(ext, -(-o.dy * f * me.dx + o.dx * f * me.dy));
          E.L = E.R = -Math.min(ext, 1) || 0;
        } else {
          const cL = corner(me, mine[(k + 1) % n]), cR = corner(mine[(k - 1 + n) % n], me);
          E.L = cL.sa; E.R = cR.sb; E.vL = cL.va || 0; E.vR = cR.vb || 0; E.cL = cL; E.cR = cR; E.N = n > 2 || !!cL.n || !!cR.n;
          if (cL.k === 'bevel') { const o = mine[(k + 1) % n], p = pt(me, 0, me.oL), q = pt(o, 0, o.oR); E.xL = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }
          if (cR.k === 'bevel') { const o = mine[(k - 1 + n) % n], p = pt(me, 0, me.oR), q = pt(o, 0, o.oL); E.xR = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }
        }
        E.clear = Math.max(E.L, E.R, E.vL || 0, E.vR || 0);
        if (star.length > 1) { const j = star.indexOf(me), l = star.length; const p = corner(me, star[(j + 1) % l]), q = corner(star[(j - 1 + l) % l], me); E.clear = Math.max(E.clear, p.sa, p.va || 0, q.sb, q.vb || 0); }
        segs[me.i].end[me.e] = E;
      }
    });
    segs.forEach(s => {
      const [a, b] = s.end;
      // os cantos das duas pontas não se podem cruzar: nesse lado fica direito (a sobreposição resolve-se no arranjo)
      if (a.L + b.R > s.len - 1e-4) { if (a.L > 0) { a.L = 0; a.N = true; } if (b.R > 0) { b.R = 0; b.N = true; } }
      if (a.R + b.L > s.len - 1e-4) { if (a.R > 0) { a.R = 0; a.N = true; } if (b.L > 0) { b.L = 0; b.N = true; } }
      for (const e of [a, b]) { e.pL = pt(e.o, e.L, e.o.oL); e.pR = pt(e.o, e.R, e.o.oR); }
      const P = [], T = [], put = (p, tag) => { P.push(p); T.push(tag); };
      put(a.pR, 'R');
      put(b.pL, 'end'); if (b.xL) put(b.xL, 'end'); if (b.N) put(b.node, 'end'); if (b.xR) put(b.xR, 'end');
      put(b.pR, 'L');
      put(a.pL, 'end'); if (a.xL) put(a.xL, 'end'); if (a.N) put(a.node, 'end'); if (a.xR) put(a.xR, 'end');
      s.poly = P; s.tags = T;
      s.lo = Math.max(a.clear, 0); s.hi = s.len - Math.max(b.clear, 0);
      const vis = (o, k) => o[k] || o['v' + k] || 0; s.lenL = Math.max(0, s.len - vis(a, 'L') - vis(b, 'R')); s.lenR = Math.max(0, s.len - vis(a, 'R') - vis(b, 'L'));
    });
  }

  /* ================= 2. arranjo plano ================= */
  /* polys: [{pts, …}] contornos fechados; lines: [[p, q]] traços soltos. Devolve pontos, arestas elementares com as origens e, para cada
     célula, quantas voltas cada polígono dá à sua volta (≠ 0 = coberta). */
  function arrange(polys, lines) {
    const P = [], grid = new Map(), CS = 1e-3;
    const gk = (i, j) => i * 2e7 + j;
    const point = (x, y) => {
      const i = Math.floor(x / CS), j = Math.floor(y / CS);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const l = grid.get(gk(i + di, j + dj)); if (l) for (const v of l) if (Math.hypot(P[v][0] - x, P[v][1] - y) < EPS) return v;
      }
      P.push([x, y]); const k = gk(i, j), l = grid.get(k); if (l) l.push(P.length - 1); else grid.set(k, [P.length - 1]);
      return P.length - 1;
    };
    const S = [];
    const addS = (p, q, poly, idx) => {
      const a = point(p[0], p[1]), b = point(q[0], q[1]); if (a === b) return;
      const A = P[a], B = P[b], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      S.push({a, b, poly, idx, x0: Math.min(A[0], B[0]) - EPS, x1: Math.max(A[0], B[0]) + EPS, y0: Math.min(A[1], B[1]) - EPS, y1: Math.max(A[1], B[1]) + EPS, L, ux: (B[0] - A[0]) / L, uy: (B[1] - A[1]) / L, cut: null});
    };
    polys.forEach((pl, j) => pl.pts.forEach((p, i) => addS(p, pl.pts[(i + 1) % pl.pts.length], j, i)));
    (lines || []).forEach(l => addS(l[0], l[1], -1, 0));
    const on = (s, v) => {
      if (v === s.a || v === s.b) return true;
      const p = P[v], A = P[s.a], x = p[0] - A[0], y = p[1] - A[1], t = x * s.ux + y * s.uy;
      if (t <= 0 || t >= s.L || Math.abs(x * s.uy - y * s.ux) > EPS) return false;
      (s.cut || (s.cut = [])).push([t, v]); return true;
    };
    S.sort((p, q) => p.x0 - q.x0);
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      for (let j = i + 1; j < S.length; j++) {
        const t = S[j]; if (t.x0 > s.x1) break;
        if (t.y0 > s.y1 || s.y0 > t.y1) continue;
        const h1 = on(s, t.a), h2 = on(s, t.b), h3 = on(t, s.a), h4 = on(t, s.b);
        if (h1 || h2 || h3 || h4) continue;
        const A = P[s.a], C = P[t.a], den = s.ux * t.uy - s.uy * t.ux; if (Math.abs(den) < 1e-12) continue;
        const cx = C[0] - A[0], cy = C[1] - A[1], u = (cx * t.uy - cy * t.ux) / den, w = (cx * s.uy - cy * s.ux) / den;
        if (u <= 0 || u >= s.L || w <= 0 || w >= t.L) continue;
        const v = point(A[0] + s.ux * u, A[1] + s.uy * u);
        if (v !== s.a && v !== s.b) (s.cut || (s.cut = [])).push([u, v]);
        if (v !== t.a && v !== t.b) (t.cut || (t.cut = [])).push([w, v]);
      }
    }
    const E = [], ei = new Map(), nP = P.length;
    const elem = (a, b, s) => {
      if (a === b) return;
      const f = a < b, k = f ? a * nP + b : b * nP + a; let i = ei.get(k);
      if (i === undefined) { i = E.length; ei.set(k, i); E.push({a: f ? a : b, b: f ? b : a, src: []}); }
      if (s.poly >= 0) E[i].src.push(s.poly, s.idx, f ? 1 : -1);
    };
    for (const s of S) {
      let p = s.a;
      if (s.cut) { s.cut.sort((x, y) => x[0] - y[0]); for (const [, v] of s.cut) { elem(p, v, s); p = v; } }
      elem(p, s.b, s);
    }
    // meias-arestas: 2i = a→b, 2i+1 = b→a; célula à esquerda
    const out = Array.from({length: nP}, () => []);
    E.forEach((e, i) => { const A = P[e.a], B = P[e.b], g = Math.atan2(B[1] - A[1], B[0] - A[0]); out[e.a].push([g, 2 * i]); out[e.b].push([g > 0 ? g - Math.PI : g + Math.PI, 2 * i + 1]); });
    const pos = new Int32Array(E.length * 2);
    out.forEach(l => { l.sort((x, y) => x[0] - y[0]); l.forEach((o, k) => { pos[o[1]] = k; }); });
    const cyc = new Int32Array(E.length * 2).fill(-1), C = [];
    for (let h0 = 0; h0 < cyc.length; h0++) {
      if (cyc[h0] >= 0) continue;
      const id = C.length; let h = h0, ar = 0; const first = h0;
      do { cyc[h] = id; const e = E[h >> 1], a = h & 1 ? e.b : e.a, b = h & 1 ? e.a : e.b; ar += P[a][0] * P[b][1] - P[b][0] * P[a][1]; const l = out[b], t = l[(pos[h ^ 1] - 1 + l.length) % l.length]; h = t[1]; } while (h !== h0 && cyc[h] < 0);
      C.push({ar: ar / 2, h: first, cell: -1});
    }
    // componentes: o ciclo de fora de cada uma pertence à célula que a contém (ou ao exterior, célula 0)
    const comp = new Int32Array(nP).fill(-1); let nc = 0;
    for (let v = 0; v < nP; v++) { if (comp[v] >= 0 || !out[v].length) continue; const q = [v]; comp[v] = nc; while (q.length) for (const [, h] of out[q.pop()]) { const w = h & 1 ? E[h >> 1].a : E[h >> 1].b; if (comp[w] < 0) { comp[w] = nc; q.push(w); } } nc++; }
    let ncell = 1; const posC = [];
    C.forEach((c, i) => { if (c.ar > 1e-13) { c.cell = ncell++; posC.push(i); } });
    const loopOf = i => { const L = []; let h = C[i].h; do { const e = E[h >> 1]; L.push(P[h & 1 ? e.b : e.a]); const b = h & 1 ? e.a : e.b, l = out[b]; h = l[(pos[h ^ 1] - 1 + l.length) % l.length][1]; } while (h !== C[i].h); return L; };
    C.forEach((c, i) => {
      if (c.cell >= 0) return; c.cell = 0;
      if (nc < 2) return;
      const e = E[c.h >> 1], cm = comp[e.a], p = P[e.a]; let best = null;
      for (const j of posC) { const d = C[j]; if (comp[E[d.h >> 1].a] === cm || (best && best.ar <= d.ar)) continue; if (inPoly(p, loopOf(j))) best = d; }
      if (best) c.cell = best.cell;
    });
    const left = h => C[cyc[h]].cell;
    const adj = Array.from({length: ncell}, () => []);
    E.forEach((e, i) => { e.l = left(2 * i); e.r = left(2 * i + 1); if (e.l !== e.r) { adj[e.l].push(i); adj[e.r].push(i); } });
    const cov = new Array(ncell).fill(null); cov[0] = new Int8Array(polys.length);
    const q = [0];
    while (q.length) {
      const c = q.pop();
      for (const i of adj[c]) {
        const e = E[i], o = e.l === c ? e.r : e.l; if (cov[o]) continue;
        const w = cov[c].slice(), sg = e.l === c ? -1 : 1;
        for (let k = 0; k < e.src.length; k += 3) w[e.src[k]] += sg * e.src[k + 2];
        cov[o] = w; q.push(o);
      }
    }
    return {P, E, ncell, cov, out};
  }
  function inPoly(p, L) {
    let c = false;
    for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
    return c;
  }
  const area = L => { let s = 0; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  // arestas orientadas (região à esquerda) → contornos simples. next: Map u → [v…]; pos2(u) = coordenadas no plano visto de frente
  function trace(next, pos2) {
    const loops = [];
    for (const u0 of next.keys()) {
      while (next.get(u0) && next.get(u0).length) {
        const L = []; let u = u0, prev = -1, guard = 0;
        do {
          L.push(u); const l = next.get(u); if (!l || !l.length || guard++ > 1e5) return null;
          let k = 0;
          if (l.length > 1 && prev >= 0) {
            // vértice onde a região se toca a si própria: a primeira saída a rodar no sentido horário a partir de onde se veio
            const p = pos2(u), q = pos2(prev), g0 = Math.atan2(q[1] - p[1], q[0] - p[0]); let bg = Infinity;
            l.forEach((v, i) => { const r = pos2(v); let g = g0 - Math.atan2(r[1] - p[1], r[0] - p[0]); while (g <= 1e-9) g += 2 * Math.PI; while (g > 2 * Math.PI) g -= 2 * Math.PI; if (g < bg) { bg = g; k = i; } });
          }
          const v = l.splice(k, 1)[0]; prev = u; u = v;
        } while (u !== u0);
        loops.push(L);
      }
    }
    return loops;
  }
  // contornos → [{o, h}] (o positivo; buracos no contorno que os contém)
  function nest(loops, pos2) {
    const A = loops.map(L => { const p = L.map(pos2); return {L, p, a: area(p)}; }), O = A.filter(x => x.a > 1e-12), out = O.map(x => ({o: x.L, h: [], p: x.p, a: x.a}));
    A.filter(x => x.a < -1e-12).forEach(x => {
      let b = null; for (const y of out) if ((!b || y.a < b.a) && y.a > -x.a && inPoly(inside1(x.p), y.p)) b = y;
      if (b) b.h.push(x.L);
    });
    return out;
  }
  // ponto logo ao lado do contorno de um buraco, do lado de dentro do buraco
  function inside1(p) { const q = K.interiorPoint(p.slice().reverse(), []); return q || p[0]; }

  /* ================= 3. sólido de um conjunto ligado ================= */
  const mix = (h, x) => { h = Math.imul(h ^ x, 0x9E3779B1); return h ^ (h >>> 15); };
  function collinear(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - b[0], vy = c[1] - b[1], vz = c[2] - b[2]; if (!(ux * vx + uy * vy + uz * vz > 0)) return false;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, lu = Math.sqrt(ux * ux + uy * uy + uz * uz), lv = Math.sqrt(vx * vx + vy * vy + vz * vz);
    return Math.sqrt(nx * nx + ny * ny + nz * nz) < 4e-6 * (lu + lv) + 1e-9 * lu * lv;
  }
  // assinatura geométrica de um conjunto de contornos: não depende da ordem, do vértice inicial nem de vértices a meio de arestas direitas
  function loopSig(L, at, H) {
    const Q = L.map(at), n = Q.length, keep = [];
    for (let i = 0; i < n; i++) if (!collinear(Q[(i - 1 + n) % n], Q[i], Q[(i + 1) % n])) keep.push(Q[i]);
    for (let i = 0; i < keep.length; i++) {
      const a = keep[i], b = keep[(i + 1) % keep.length]; let h = 7, g = 77;
      for (let j = 0; j < 6; j++) { const k = Math.round((j < 3 ? a[j] : b[j - 3]) * 1e6) | 0; h = mix(h, k); g = mix(g, k + 0x5bd1e995 | 0); }
      H[0] = (H[0] + h) | 0; H[1] = (H[1] + g) | 0;
    }
    H[2]++;
  }
  const sigStr = H => (H[0] >>> 0).toString(36) + '.' + (H[1] >>> 0).toString(36) + '.' + H[2];
  const facesSig = (faces, at) => { const H = [0, 0, 0]; faces.forEach(f => K.loopsOf(f).forEach(L => loopSig(L, at, H))); return sigStr(H); };

  /* segs: troços do conjunto (mesma base y). Devolve {verts, faces:[{o,h,s,ws,op}], sig:[…], rooms, outline, segs}; lança Stop se não fechar */
  function solid(segs) {
    layout(segs);
    const base = segs[0].y, polys = [];
    segs.forEach((s, i) => polys.push({pts: s.poly, seg: i, op: -1}));
    segs.forEach((s, i) => s.ops.forEach((o, k) => {
      const at = (d, f) => [s.ax + s.dx * d - s.dy * f, s.ay + s.dy * d + s.dx * f];
      polys.push({pts: [at(o.d, s.oR), at(o.d + o.w, s.oR), at(o.d + o.w, s.oL), at(o.d, s.oL)], seg: i, op: k, y0: r6(base + o.sill), y1: r6(base + o.sill + o.h)});
    }));
    const {P, E, ncell, cov} = arrange(polys), nS = segs.length;
    const tops = segs.map(s => r6(base + s.h)), yb = r6(base);
    // intervalos cheios de cada célula: [y0, y1, dono do topo, dono da base]; parts = por troço
    const cells = new Array(ncell);
    for (let c = 0; c < ncell; c++) {
      const w = cov[c]; if (!w) stop('Não consegui fazer estas paredes.');
      const parts = [];
      for (let j = 0; j < nS; j++) {
        if (!w[j]) continue;
        let iv = [[yb, tops[j], j]];
        for (let q = nS; q < polys.length; q++) if (w[q] && polys[q].seg === j) {
          const {y0, y1} = polys[q], nx = [];
          for (const [a, b] of iv) { if (y1 <= a || y0 >= b) { nx.push([a, b, j]); continue; } if (y0 > a) nx.push([a, y0, j]); if (y1 < b) nx.push([y1, b, j]); }
          iv = nx;
        }
        parts.push(...iv);
      }
      let sol = parts;
      if (parts.length > 1) {
        sol = [];
        parts.slice().sort((p, q) => p[0] - q[0] || q[1] - p[1] || p[2] - q[2]).forEach(p => {
          const l = sol[sol.length - 1];
          if (l && p[0] <= l[1]) { if (p[1] > l[1]) { l[1] = p[1]; l[2] = p[2]; } } else sol.push([p[0], p[1], p[2], p[2]]);
        });
      }
      cells[c] = {parts, sol, full: w.subarray(0, nS).some(x => x)};
    }
    // níveis presentes em cada ponto do plano
    const lv = [], lvi = new Map(), li = y => { let i = lvi.get(y); if (i === undefined) { i = lv.length; lvi.set(y, i); lv.push(y); } return i; };
    const at = Array.from({length: P.length}, () => new Set());
    const groups = new Map(), grp = (key, mk) => groups.get(key) || groups.set(key, Object.assign(mk(), {e: new Map()})).get(key);
    const pieces = [];
    const cover = (c, lo, hi, e) => {
      // dono da face vertical que dá para fora da célula c entre lo e hi, na aresta e
      const mid = (lo + hi) / 2, src = e.src; let best = null;
      for (let k = 0; k < src.length; k += 3) {
        const p = polys[src[k]], j = p.seg; if (!cells[c].parts.some(q => q[2] === j && q[0] < mid && q[1] > mid)) continue;
        const tag = p.op >= 0 ? (src[k + 1] % 2 ? 'end' : null) : segs[j].tags[src[k + 1]]; if (!tag) continue;
        const rank = (tag === 'end' ? 1000 : 0) + j;
        if (!best || rank < best.rank) best = {rank, seg: j, ws: tag, op: p.op, key: src[k] * 16 + src[k + 1]};
      }
      if (best) return best;
      const q = cells[c].parts.find(z => z[0] < mid && z[1] > mid); return {seg: q[2], ws: 'end', op: -1, key: -1 - q[2]};
    };
    E.forEach(e => {
      if (e.l === e.r) return;
      const A = cells[e.l], B = cells[e.r];
      for (const [c, d, a, b] of [[A, B, e.a, e.b], [B, A, e.b, e.a]]) {
        if (!c.sol.length) continue;
        const ci = c === A ? e.l : e.r;
        for (const s of c.sol) {
          let iv = [[s[0], s[1]]];
          for (const t of d.sol) { const nx = []; for (const [y0, y1] of iv) { if (t[1] <= y0 || t[0] >= y1) { nx.push([y0, y1]); continue; } if (t[0] > y0) nx.push([y0, t[0]]); if (t[1] < y1) nx.push([t[1], y1]); } iv = nx; }
          for (const [y0, y1] of iv) {
            let ys = [y0, y1];
            if (c.parts.length > 1) { const z = new Set(ys); c.parts.forEach(q => { for (const y of [q[0], q[1]]) if (y > y0 && y < y1) z.add(y); }); ys = [...z].sort((p, q) => p - q); }
            for (let k = 0; k + 1 < ys.length; k++) { pieces.push([a, b, ys[k], ys[k + 1], cover(ci, ys[k], ys[k + 1], e)]); at[a].add(ys[k]).add(ys[k + 1]); at[b].add(ys[k]).add(ys[k + 1]); }
          }
        }
      }
      for (const c of [A, B]) for (const s of c.sol) { at[e.a].add(s[0]).add(s[1]); at[e.b].add(s[0]).add(s[1]); }
    });
    const LV = 4096, vid = (p, y) => p * LV + li(y);
    const edge = (g, u, v) => { const l = g.e.get(v); if (l) { const i = l.indexOf(u); if (i >= 0) { l.splice(i, 1); return; } } const k = g.e.get(u); if (k) k.push(v); else g.e.set(u, [v]); };
    const sorted = at.map(s => s.size > 2 ? [...s].sort((a, b) => a - b) : null);
    const climb = (g, p, y0, y1) => {
      const l = sorted[p]; if (!l) { edge(g, vid(p, y0), vid(p, y1)); return; }
      const up = y1 > y0, r = l.filter(y => up ? y >= y0 && y <= y1 : y <= y0 && y >= y1); if (!up) r.reverse();
      for (let i = 0; i + 1 < r.length; i++) edge(g, vid(p, r[i]), vid(p, r[i + 1]));
    };
    for (const [a, b, y0, y1, o] of pieces) {
      const g = grp('v' + o.seg + o.ws + o.key + (o.key < 0 ? ',' + a + ',' + b : ''), () => ({seg: o.seg, ws: o.ws, op: o.op, d: [P[b][0] - P[a][0], P[b][1] - P[a][1]]}));
      edge(g, vid(a, y0), vid(b, y0)); climb(g, b, y0, y1); edge(g, vid(b, y1), vid(a, y1)); climb(g, a, y1, y0);
    }
    // topos e bases: contorno das células com o mesmo nível, sentido e dono
    const horiz = c => { const l = []; for (const s of cells[c].sol) { l.push(['u', s[1], s[2]], ['d', s[0], s.length > 3 ? s[3] : s[2]]); } return l; };
    const Hz = cells.map((c, i) => horiz(i));
    const opAt = (c, j) => { for (let q = nS; q < polys.length; q++) if (cov[c][q] && polys[q].seg === j) return polys[q].op; return -1; };
    E.forEach(e => {
      if (e.l === e.r) return;
      for (const [c, a, b] of [[e.l, e.a, e.b], [e.r, e.b, e.a]]) for (const [dir, y, j] of Hz[c]) {
        const ws = dir === 'u' ? (y === tops[j] ? 'top' : 'end') : (y === yb ? 'bot' : 'end'), op = ws === 'end' ? opAt(c, j) : -1;
        const g = grp(dir + y + ',' + j + ws + op, () => ({seg: j, ws, op, dir}));
        if (dir === 'u') edge(g, vid(a, y), vid(b, y)); else edge(g, vid(b, y), vid(a, y));
      }
    });
    const faces = [];
    const pX = v => P[Math.floor(v / LV)], yOf = v => lv[v % LV];
    groups.forEach(g => {
      const l = g.d && Math.hypot(g.d[0], g.d[1]);
      const pos2 = g.dir === 'u' ? pX : g.dir === 'd' ? v => [-pX(v)[0], pX(v)[1]] : v => [(pX(v)[0] * g.d[0] + pX(v)[1] * g.d[1]) / l, yOf(v)];
      const loops = trace(g.e, pos2); if (!loops) stop('Não consegui fazer estas paredes.');
      nest(loops, pos2).forEach(f => faces.push({o: f.o, h: f.h, s: g.seg, ws: g.ws, op: g.op}));
    });
    // divisões: células vazias rodeadas; contorno de fora do conjunto
    const roomE = new Map(), outE = new Map(), rs = new Map();
    E.forEach(e => {
      for (const [c, d, a, b] of [[e.l, e.r, e.a, e.b], [e.r, e.l, e.b, e.a]]) {
        if (cells[c].full || !cells[d].full) continue;
        if (c === 0) { const l = outE.get(vid(b, yb)); if (l) l.push(vid(a, yb)); else outE.set(vid(b, yb), [vid(a, yb)]); continue; }
        const l = roomE.get(vid(a, yb)); if (l) l.push(vid(b, yb)); else roomE.set(vid(a, yb), [vid(b, yb)]);
        const set = rs.get(vid(a, yb)) || rs.set(vid(a, yb), new Set()).get(vid(a, yb));
        for (let k = 0; k < e.src.length; k += 3) { const p = polys[e.src[k]]; if (p.op < 0 && cov[d][e.src[k]]) set.add(segs[p.seg].id + '|' + segs[p.seg].tags[e.src[k + 1]]); }
      }
    });
    const rooms = nest(trace(roomE, pX) || [], pX), outline = nest(trace(outE, pX) || [], pX).map(f => f.o);
    rooms.forEach(r => { const z = new Set(); r.o.forEach(v => (rs.get(v) || []).forEach(x => z.add(x))); r.sides = z; });
    // vértices a meio de arestas direitas que nenhuma outra aresta usa saem de todos os contornos
    const nb = new Map(), link = (a, b) => (nb.get(a) || nb.set(a, new Set()).get(a)).add(b);
    faces.forEach(f => K.loopsOf(f).forEach(L => L.forEach((a, i) => { const b = L[(i + 1) % L.length]; link(a, b); link(b, a); })));
    const X3 = new Map(), to3 = v => X3.get(v) || X3.set(v, [r6(pX(v)[0]), yOf(v), r6(0 - pX(v)[1])]).get(v);
    const drop = new Set();
    nb.forEach((s, v) => { if (s.size !== 2) return; const [a, b] = s; if (collinear(to3(a), to3(v), to3(b))) drop.add(v); });
    const vmap = new Map(), verts = [], idx = v => { let i = vmap.get(v); if (i === undefined) { i = verts.length; vmap.set(v, i); verts.push(to3(v)); } return i; };
    const slim = L => L.filter(v => !drop.has(v)).map(idx);
    const F = [];
    faces.forEach(f => { f.o = slim(f.o); f.h = f.h.map(slim).filter(L => L.length > 2); if (f.o.length > 2) F.push(f); });
    // prova: cada aresta tem tantas faces num sentido como no outro
    const bal = new Map(), nv = verts.length;
    F.forEach(f => K.loopsOf(f).forEach(L => L.forEach((a, i) => { const b = L[(i + 1) % L.length], k = a < b ? a * nv + b : b * nv + a; bal.set(k, (bal.get(k) || 0) + (a < b ? 1 : -1)); })));
    for (const v of bal.values()) if (v) stop('Não consegui fechar estas paredes. Muda um pouco a posição.');
    const bySeg = segs.map(() => []); F.forEach(f => bySeg[f.s].push(f));
    return {
      verts, faces: F, segs, base: yb, sig: bySeg.map(l => facesSig(l, i => verts[i])),
      rooms: rooms.map(r => ({o: slim(r.o), h: r.h.map(slim), sides: r.sides})).filter(r => r.o.length > 2),
      outline: outline.map(slim),
    };
  }

  /* ================= 4. grafo ================= */
  const empty = () => ({n: {}, s: {}, rooms: {}, q: 1});
  const newId = (g, p) => { let id; do { id = p + (g.q = (g.q || 1) + 1); } while (own(g.n, id) || own(g.s, id) || own(g.rooms, id)); return id; };
  const segArr = (g, ids) => ids.map(id => { const s = g.s[id], a = g.n[s.a], b = g.n[s.b]; return {id, a: s.a, b: s.b, ax: a[0], ay: -a[1], bx: b[0], by: -b[1], y: s.y, h: s.h, t: s.t, al: s.al, ops: (s.o || []).map(o => ({d: o.d, w: o.w, h: o.h, sill: o.sill}))}; });
  const segKey = s => s.id + ':' + s.a + ',' + s.b + ',' + s.ax + ',' + s.ay + ',' + s.bx + ',' + s.by + ',' + s.y + ',' + s.h + ',' + s.t + s.al + (s.ops.length ? JSON.stringify(s.ops) : '') + ';';
  // retângulo simples de um troço (sem cantos)
  function rect(s, ex) {
    const l = Math.hypot(s.bx - s.ax, s.by - s.ay) || 1e-9, dx = (s.bx - s.ax) / l, dy = (s.by - s.ay) / l, [oL, oR] = offs(s.al, s.t);
    const at = (d, f) => [s.ax + dx * d - dy * f, s.ay + dy * d + dx * f]; ex = ex || 0;
    return [at(-ex, oR - ex), at(l + ex, oR - ex), at(l + ex, oL + ex), at(-ex, oL + ex)];
  }
  function overlap(A, B) {
    for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < 2; i++) {
      const a = P[i], b = P[i + 1], nx = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nx, ny) || 1; let p0 = Infinity, p1 = -Infinity, q0 = Infinity, q1 = -Infinity;
      for (const p of P) { const d = (p[0] * nx + p[1] * ny) / l; p0 = Math.min(p0, d); p1 = Math.max(p1, d); }
      for (const p of Q) { const d = (p[0] * nx + p[1] * ny) / l; q0 = Math.min(q0, d); q1 = Math.max(q1, d); }
      if (p1 < q0 || q1 < p0) return false;
    }
    return true;
  }
  const genCache = new Map(), allCache = new WeakMap();
  // todos os conjuntos de um grafo: {list:[{key, ids, res}], of: Map id → {res, i}}
  function build(g) {
    const hit = allCache.get(g); if (hit) return hit;
    const ids = Object.keys(g.s), S = segArr(g, ids), par = ids.map((x, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    const nd = new Map(); S.forEach((s, i) => { for (const n of [s.a, s.b]) { const k = n; if (nd.has(k)) par[find(i)] = find(nd.get(k)); else nd.set(k, i); } });
    const R = S.map(s => { const r = rect(s, 5e-5), xs = r.map(p => p[0]), ys = r.map(p => p[1]); return [r, Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; });
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      const a = R[i], b = R[j]; if (a[1] > b[2] || b[1] > a[2] || a[3] > b[4] || b[3] > a[4]) continue;
      if (Math.abs(S[i].y - S[j].y) > 1e-6 || find(i) === find(j)) continue;
      if (overlap(a[0], b[0])) par[find(i)] = find(j);
    }
    const G = new Map(); S.forEach((s, i) => { const r = find(i); (G.get(r) || G.set(r, []).get(r)).push(s); });
    const out = {list: [], of: new Map()};
    G.forEach(l => {
      const key = l.map(segKey).join(''); let res = genCache.get(key);
      if (!res) { res = solid(l); if (genCache.size > 150) genCache.delete(genCache.keys().next().value); genCache.set(key, res); }
      const c = {key, ids: l.map(s => s.id), res}; out.list.push(c); res.segs.forEach((s, i) => out.of.set(s.id, {c, s, i}));
    });
    // divisões com as ilhas (conjuntos soltos lá dentro)
    out.rooms = [];
    out.list.forEach(c => c.res.rooms.forEach(r => {
      const at = i => c.res.verts[i];
      out.rooms.push({y: c.res.base, o: r.o.map(at), h: r.h.map(L => L.map(at)), sides: r.sides});
    }));
    if (out.list.length > 1) out.list.forEach(c => c.res.outline.forEach(L => {
      const p = c.res.verts[L[0]]; let b = null;
      out.rooms.forEach(r => { if (Math.abs(r.y - c.res.base) > 1e-6 || c.res.rooms.some(q => c.res.verts[q.o[0]] === r.o[0])) return; const P = r.o.map(q => [q[0], -q[2]]); if (!inPoly([p[0], -p[2]], P)) return; const a = area(P); if (!b || a < b.a) b = {r, a}; });
      if (b) b.r.h.push(L.map(i => c.res.verts[i]).reverse());
    }));
    out.rooms.forEach(r => { r.P = r.o.map(q => [q[0], -q[2]]); r.key = JSON.stringify([r.o, r.h]); });
    allCache.set(g, out);
    return out;
  }
  const nodeSegs = (g, n) => Object.keys(g.s).filter(id => g.s[id].a === n || g.s[id].b === n);
  const vec = (g, s, from) => { const a = g.n[from || s.a], b = g.n[(from || s.a) === s.a ? s.b : s.a], x = b[0] - a[0], y = -(b[1] - a[1]), l = Math.hypot(x, y); return {x: x / l, y: y / l, l}; };
  const nodeY = (g, n) => { for (const id in g.s) if (g.s[id].a === n || g.s[id].b === n) return g.s[id].y; return null; };
  function findNode(g, p, y, skip) { let b = null, bd = NODE; for (const n in g.n) { if (n === skip) continue; const q = g.n[n], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { const ny = nodeY(g, n); if (ny === null || Math.abs(ny - y) < 1e-6) { b = n; bd = d; } } } return b; }
  const kind = o => o.sill < 0.05 ? 'porta' : 'janela';
  // parte o troço id no nó n (que está sobre ele). ctx.org guarda de onde vem cada troço novo
  function splitAt(g, id, n, ctx) {
    const s = g.s[id], v = vec(g, s), a = g.n[s.a], p = g.n[n], D = (p[0] - a[0]) * v.x - (p[1] - a[1]) * v.y;
    const nid = newId(g, 's'), t = clone(s), A = [], B = []; ctx.nodes.add(n);
    (s.o || []).forEach(o => { if (o.d + o.w <= D + 1e-9) A.push(o); else if (o.d >= D - 1e-9) B.push(Object.assign({}, o, {d: o.d - D})); else stop(`Aqui há uma ${kind(o)}: a parede não pode ser partida a meio dela.`); });
    t.a = n; s.b = n; delete t.g; delete t.o; delete s.o; if (A.length) s.o = A; if (B.length) t.o = B;
    g.s[nid] = t; ctx.org.set(nid, ctx.org.get(id) || {id, flip: false});
    return nid;
  }
  // depois de mexer em nós: solda nós a < 1 mm, parte em T e em X. live = troços mexidos. Troço igual a outro: ctx.dup ('drop' tira o novo)
  function resolve(g, live, ctx) {
    const L = new Set(live.filter(id => g.s[id]));
    const dup = id => { const s = g.s[id]; for (const o in g.s) if (o !== id) { const t = g.s[o]; if ((t.a === s.a && t.b === s.b) || (t.a === s.b && t.b === s.a)) return o; } return null; };
    const kill = (id, o) => {
      if (ctx.dup !== 'drop') stop('Já existe uma parede nesse sítio.');
      const z = ctx.fresh.has(id) ? id : ctx.fresh.has(o) ? o : null; if (!z) stop('Já existe uma parede nesse sítio.');
      delete g.s[z]; L.delete(z); ctx.fresh.delete(z);
    };
    for (let guard = 0; guard < 400; guard++) {
      let did = false;
      // nós
      const nodes = new Set(); L.forEach(id => { nodes.add(g.s[id].a); nodes.add(g.s[id].b); });
      for (const n of nodes) {
        const y = nodeY(g, n); if (y === null) continue; const o = findNode(g, g.n[n], y, n); if (!o) continue;
        for (const id of nodeSegs(g, n)) { const s = g.s[id]; if (s.a === n) s.a = o; if (s.b === n) s.b = o; if (s.a === s.b) stop('A parede ficava sem comprimento.'); L.add(id); }
        delete g.n[n]; did = true;
        for (const id of nodeSegs(g, o)) if (g.s[id]) { const d = dup(id); if (d) kill(id, d); }
        break;
      }
      if (did) continue;
      const ids = Object.keys(g.s);
      outer: for (const id of L) {
        const s = g.s[id], A = g.n[s.a], B = g.n[s.b], v = vec(g, s); if (!(v.l > 1e-9)) stop('A parede ficava sem comprimento.');
        for (const o of ids) {
          if (o === id) continue; const t = g.s[o]; if (!t || Math.abs(t.y - s.y) > 1e-6) continue;
          const C = g.n[t.a], D = g.n[t.b], w = vec(g, t);
          for (const [z, zv, P0, n] of [[id, v, A, t.a], [id, v, A, t.b], [o, w, C, s.a], [o, w, C, s.b]]) {
            const q = g.s[z]; if (q.a === n || q.b === n) continue; const p = g.n[n], x = p[0] - P0[0], y = -(p[1] - P0[1]), u = x * zv.x + y * zv.y;
            if (u < NODE || u > zv.l - NODE || Math.abs(x * zv.y - y * zv.x) > NODE) continue;
            const nid = splitAt(g, z, n, ctx); if (ctx.fresh.has(z)) ctx.fresh.add(nid); L.add(z); L.add(nid);
            for (const k of [z, nid]) { if (!g.s[k]) continue; const d = dup(k); if (d) kill(k, d); }
            did = true; break outer;
          }
          if (s.a === t.a || s.a === t.b || s.b === t.a || s.b === t.b) continue;
          const den = v.x * w.y - v.y * w.x; if (Math.abs(den) < 1e-9) continue;
          const cx = C[0] - A[0], cy = -(C[1] - A[1]), u = (cx * w.y - cy * w.x) / den, k = (cx * v.y - cy * v.x) / den;
          if (u <= 0 || u >= v.l || k <= 0 || k >= w.l) continue;
          const n = newId(g, 'n'); g.n[n] = [r9(A[0] + v.x * u), r9(A[1] - v.y * u)];
          const n1 = splitAt(g, id, n, ctx), n2 = splitAt(g, o, n, ctx); if (ctx.fresh.has(id)) ctx.fresh.add(n1); if (ctx.fresh.has(o)) ctx.fresh.add(n2);
          L.add(n1); L.add(o); L.add(n2); did = true; break outer;
        }
      }
      if (!did) { ctx.live = [...L]; return; }
    }
    stop('Há paredes demais a cruzarem-se aqui.');
  }
  const r9 = x => Math.round(x * 1e9) / 1e9;
  const flipAl = al => al === 'left' ? 'right' : al === 'right' ? 'left' : al;
  function flipSeg(g, id) {
    const s = g.s[id], l = vec(g, s).l;[s.a, s.b] = [s.b, s.a]; s.al = flipAl(s.al);
    if (s.o) s.o = s.o.map(o => Object.assign({}, o, {d: l - o.d - o.w})); if (s.mats) s.mats = {L: s.mats.R, R: s.mats.L};
  }
  // junta os dois troços de um nó de grau 2 se forem a mesma parede (mesma linha, medidas e aspeto)
  function mergeAt(m, g, n, ctx) {
    if (!own(g.n, n)) return null;
    const ids = nodeSegs(g, n); if (!ids.length) { delete g.n[n]; return null; }
    if (ids.length !== 2) return null;
    const num = id => { const o = ctx.org.get(id); return [ctx.fresh.has(id) ? 1 : 0, o ? 1 : 0, +String(id).replace(/\D/g, '')]; };
    ids.sort((p, q) => { const a = num(p), b = num(q); return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
    const [i, j] = ids, s = g.s[i], t = g.s[j], u = vec(g, s, n), v = vec(g, t, n);
    if (u.x * v.x + u.y * v.y > 0 || Math.abs(u.x * v.y - u.y * v.x) * Math.min(u.l, v.l) > EPS) return null;
    const flip = (s.b === n) !== (t.a === n), al = flip ? flipAl(t.al) : t.al;
    if (s.h !== t.h || s.t !== t.t || s.y !== t.y || s.al !== al) return null;
    const lk = (id, side) => { const o = ctx.org.get(id); return look(m, g, o ? o.id : id, o && o.flip ? (side === 'L' ? 'R' : 'L') : side, ctx.fresh.has(id) ? g.s[id] : null); };
    // uma parede acabada de desenhar em cima da continuação de outra fica com o aspeto dela
    if (!ctx.fresh.has(j)) for (const side of ['L', 'R']) if (lk(i, side) !== lk(j, flip ? (side === 'L' ? 'R' : 'L') : side)) return null;
    if (altered(m, m.w || g, ctx.org.has(j) ? ctx.org.get(j).id : j)) return null;
    if (flip) flipSeg(g, j);
    const T = g.s[j], ls = vec(g, s).l, lt = vec(g, T).l;
    if (s.b === n) { s.b = T.b; if (T.o) s.o = (s.o || []).concat(T.o.map(o => Object.assign({}, o, {d: o.d + ls}))); }
    else { s.a = T.a; s.o = (T.o || []).concat((s.o || []).map(o => Object.assign({}, o, {d: o.d + lt}))); if (!s.o.length) delete s.o; }
    delete g.s[j]; delete g.n[n]; ctx.fresh.delete(j); ctx.merged.set(j, i);
    return i;
  }

  /* ================= 5. faces do modelo ================= */
  const taggedBy = m => { const M = new Map(); m.f.forEach(f => { if (f.w) (M.get(f.w) || M.set(f.w, []).get(f.w)).push(f); }); return M; };
  // a parede foi mexida à mão (empurrar, desenhar por cima, apagar uma face)? compara as faces com a assinatura gravada
  function altered(m, g, id) { const s = g && g.s[id]; if (!s || !s.g) return false; return facesSig(m.f.filter(f => f.w === id), i => m.v[i]) !== s.g; }
  // aspeto (cor + material) de um lado
  function look(m, g, id, side, fresh) {
    if (!fresh) { const f = m.f.find(x => x.w === id && x.ws === side); if (f) return f.c + '|' + (f.mat || ''); }
    const s = fresh || g.s[id]; if (!s) return ''; const k = s.mats && s.mats[side]; return (k && k.c || s.c) + '|' + (k && k.mat || '');
  }
  const ekey = (a, b) => a < b ? a * 1048576 + b : b * 1048576 + a;
  const eachEdge = (f, fn) => { const lp = L => { for (let i = 0; i < L.length; i++) fn(L[i], L[i + 1 < L.length ? i + 1 : 0]); }; lp(f.o); if (f.h) f.h.forEach(lp); };
  const isFloorAt = (m, f, y) => { for (const i of f.o) if (Math.abs(m.v[i][1] - y) > 1e-6) return false; return area(f.o.map(i => [m.v[i][0], -m.v[i][2]])) > 0; };

  /* Passa o modelo do grafo m.w para o grafo g. opt: {org, merged, paint:Set, force, carry, dropInst:[ids], take:[faces a substituir], floors} */
  function commit(m, g, opt) {
    opt = opt || {};
    const g1 = m.w || empty(), A1 = build(g1), A2 = build(g), org = opt.org || new Map();
    const K1 = new Set(A1.list.map(c => c.key)), K2 = new Set(A2.list.map(c => c.key));
    const oldC = A1.list.filter(c => !K2.has(c.key)), newC = A2.list.filter(c => !K1.has(c.key));
    const paint = opt.paint || new Set();
    A2.list.forEach(c => { if (K1.has(c.key) && c.ids.some(id => paint.has(id))) { newC.push(c); oldC.push(A1.list.find(d => d.key === c.key)); } });
    newC.forEach(c => c.res.segs.forEach(s => fits(g, s, opt)));
    // o que foi mexido à mão: fica se o troço não muda; senão pede confirmação
    const tag = taggedBy(m), keep = new Set(), lost = [], gone = new Set();
    oldC.forEach(c => c.ids.forEach(id => gone.add(id)));
    gone.forEach(id => {
      const s = g1.s[id]; if (!s.g) return;
      if (facesSig(tag.get(id) || [], i => m.v[i]) === s.g) return;
      const n = A2.of.get(id); if (n && n.c.res.sig[n.i] === s.g && !opt.reset) keep.add(id); else lost.push(id);
    });
    if (lost.length && !opt.force) stop('Esta parede foi alterada à mão (puxada ou desenhada por cima). Se continuares, essas alterações perdem-se.', {needsConfirm: true, segs: lost});
    newC.forEach(c => c.res.segs.forEach((s, i) => { g.s[s.id].g = c.res.sig[i]; }));

    /* divisões e chão */
    const O = A1.rooms, N = A2.rooms, oKey = new Map(O.map(r => [r.key, r])), nKey = new Set(N.map(r => r.key));
    const rid = r => { for (const id in g1.rooms) if (!g1.rooms[id].v) if (g1.rooms[id].k === r.key || (g1.rooms[id].c && inRoom(r, g1.rooms[id].c) && Math.abs((g1.rooms[id].y || 0) - r.y) < 1e-6)) return id; return null; };
    const oldR = O.map(r => ({r, id: rid(r)})), changedOld = oldR.filter(x => !nKey.has(x.r.key));
    const frBy = new Map(); m.f.forEach(f => { if (f.fr) (frBy.get(f.fr) || frBy.set(f.fr, []).get(f.fr)).push(f); });
    const remove = new Set(opt.take || []), newFloors = [], rooms = {};
    gone.forEach(id => { if (!keep.has(id)) (tag.get(id) || []).forEach(f => remove.add(f)); });
    const usedId = new Set();
    oldR.forEach(x => { if (nKey.has(x.r.key) && x.id && g1.rooms[x.id]) { rooms[x.id] = g1.rooms[x.id]; usedId.add(x.id); } });
    const fresh = N.filter(r => !oKey.has(r.key)), pairs = [];
    fresh.forEach((r, i) => {
      r.c = r.c || centre(r);
      const src = new Set(); r.sides.forEach(k => { const [id, side] = k.split('|'); src.add(k); const o = org.get(id); if (o) src.add(o.id + '|' + (o.flip && side !== 'end' ? (side === 'L' ? 'R' : 'L') : side)); });
      if (opt.merged) opt.merged.forEach((to, from) => { if (src.has(to + '|L') || src.has(to + '|R')) { src.add(from + '|L'); src.add(from + '|R'); } });
      changedOld.forEach(x => {
        if (Math.abs(x.r.y - r.y) > 1e-6) return;
        let sc = 0; x.r.sides.forEach(k => { if (src.has(k)) sc += 1; });
        x.c = x.c || centre(x.r); if (inRoom(x.r, r.c)) sc += 3; if (inRoom(r, x.c)) sc += 3;
        if (sc) pairs.push([sc, i, x]);
      });
    });
    pairs.sort((p, q) => q[0] - p[0]);
    const mate = new Map(); pairs.forEach(([, i, x]) => { if (mate.has(i) || (x.id && usedId.has(x.id))) return; mate.set(i, {x, first: true}); if (x.id) usedId.add(x.id); });
    pairs.forEach(([sc, i, x]) => { if (!mate.has(i) && sc >= 3) mate.set(i, {x, first: false}); });
    const oldFloor = x => (x.id && frBy.get(x.id) || []).filter(f => isFloorAt(m, f, x.r.y));
    changedOld.forEach(x => { x.fl = oldFloor(x); x.fl.forEach(f => remove.add(f)); });
    const untag = new Set(); m.f.forEach(f => { if (f.fr && !remove.has(f) && (!own(rooms, f.fr) || !isFloorAt(m, f, rooms[f.fr].y || 0))) untag.add(f); });
    fresh.forEach((r, i) => {
      const mt = mate.get(i), ghost = mt ? null : Object.keys(g1.rooms).find(k => !usedId.has(k) && !oldR.some(x => x.id === k) && g1.rooms[k].name && !g1.rooms[k].v && inRoom(r, g1.rooms[k].c));
      if (ghost) usedId.add(ghost);
      const id = mt && mt.first && mt.x.id ? mt.x.id : ghost || newId(g, 'r'), old = (mt && mt.first || ghost) && g1.rooms[id], info = {k: r.key, c: r.c, y: r.y};
      if (old && old.name) info.name = old.name;
      rooms[id] = info; r.id = id;
      if (opt.floors) { opt.floors(r, id); return; }
      if (mt && !mt.x.fl.length) return;                                        // a pessoa tirou o chão desta divisão: não volta sozinho
      if (!mt && userFloor(m, r, remove)) return;                               // já há um chão desenhado aqui
      newFloors.push(...floorOf(m, r, id, mt ? mt.x : null));
    });
    g.rooms = rooms; carryNames(g1, g, A1, A2, org);

    /* montagem */
    const V = m.v.slice(), F = [], nE = [], used = new Uint8Array(V.length), left = new Set(), dead = new Set();
    m.f.forEach(f => { if (remove.has(f)) eachEdge(f, (a, b) => dead.add(ekey(a, b))); else eachEdge(f, (a, b) => { left.add(ekey(a, b)); used[a] = 1; used[b] = 1; }); });
    m.e.forEach(e => { const k = ekey(e[0], e[1]); if (dead.has(k) && !left.has(k)) return; nE.push(e); left.add(k); used[e[0]] = 1; used[e[1]] = 1; });
    m.f.forEach(f => { if (remove.has(f)) return; if (untag.has(f)) { f = Object.assign({}, f); delete f.fr; } F.push(f); });
    const free = []; for (let i = V.length - 1; i >= 0; i--) if (!used[i]) free.push(i);
    const fresh3 = []; // vértices novos: [índice]
    const bb = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity], grow = p => { for (let k = 0; k < 3; k++) { bb[2 * k] = Math.min(bb[2 * k], p[k] - 1e-3); bb[2 * k + 1] = Math.max(bb[2 * k + 1], p[k] + 1e-3); } };
    newC.forEach(c => c.res.verts.forEach(grow)); newFloors.forEach(f => f.o.forEach(grow));
    const inBB = p => p[0] >= bb[0] && p[0] <= bb[1] && p[1] >= bb[2] && p[1] <= bb[3] && p[2] >= bb[4] && p[2] <= bb[5];
    const near = [], hash = new Map(), hk = p => p[0] + ',' + p[1] + ',' + p[2];
    for (let i = 0; i < m.v.length; i++) if (used[i] && inBB(V[i])) { near.push(i); hash.set(hk(V[i]), i); }
    let locked = null;
    const addV = p => {
      const k = hk(p); let i = hash.get(k); if (i !== undefined) return i;
      for (const j of near) { const q = V[j]; if (Math.abs(q[0] - p[0]) < 1e-5 && Math.abs(q[1] - p[1]) < 1e-5 && Math.abs(q[2] - p[2]) < 1e-5) { hash.set(k, j); if (!locked) { locked = new Set(); F.forEach(f => { if (f.w) eachEdge(f, a => locked.add(a)); }); } if (!locked.has(j)) V[j] = p; return j; } }
      if (free.length) { i = free.pop(); V[i] = p; } else { i = V.length; V.push(p); }
      hash.set(k, i); fresh3.push(i); return i;
    };
    const skin = skins(m, g1, g, org, tag, paint, opt), made = [];
    newC.forEach(c => {
      const map = c.res.verts.map(() => -1), vi = i => map[i] >= 0 ? map[i] : (map[i] = addV(c.res.verts[i]));
      c.res.faces.forEach(f => {
        const id = c.res.segs[f.s].id; if (keep.has(id)) return;
        const q = skin(id, f, c.res), n = {o: f.o.map(vi), h: f.h.map(L => L.map(vi)), c: q.c}; if (q.mat) n.mat = q.mat; n.w = id; n.ws = f.ws; made.push(n);
      });
    });
    newFloors.forEach(f => { const n = {o: f.o.map(addV), h: f.h.map(L => L.map(addV)), c: f.c}; if (f.mat) n.mat = f.mat; n.fr = f.fr; made.push(n); });
    // colar à geometria que ficou: vértices a meio de arestas, dos dois lados
    const mids = new Map(), onE = (a, b, L) => {
      const A = V[a], B = V[b], x0 = Math.min(A[0], B[0]) - 1e-5, x1 = Math.max(A[0], B[0]) + 1e-5, y0 = Math.min(A[1], B[1]) - 1e-5, y1 = Math.max(A[1], B[1]) + 1e-5, z0 = Math.min(A[2], B[2]) - 1e-5, z1 = Math.max(A[2], B[2]) + 1e-5; let r = null;
      for (const i of L) { if (i === a || i === b) continue; const p = V[i]; if (p[0] < x0 || p[0] > x1 || p[1] < y0 || p[1] > y1 || p[2] < z0 || p[2] > z1) continue; const s = K.segParam(p, A, B); if (s.d < 1e-5 && s.t > 1e-9 && s.t < 1 - 1e-9) (r || (r = [])).push([s.t, i]); }
      if (r) { r.sort((p, q) => p[0] - q[0]); mids.set(ekey(a, b), {a, l: r.map(q => q[1])}); }
    };
    let E = nE;
    if (near.length) {
      const seen = new Set(); made.forEach(f => eachEdge(f, (a, b) => { const k = ekey(a, b); if (!seen.has(k)) { seen.add(k); if (!left.has(k)) onE(a, b, near); } }));
      if (fresh3.length) nE.forEach(([a, b]) => { const A = V[a], B = V[b]; if (Math.max(A[0], B[0]) < bb[0] || Math.min(A[0], B[0]) > bb[1] || Math.max(A[2], B[2]) < bb[4] || Math.min(A[2], B[2]) > bb[5] || Math.max(A[1], B[1]) < bb[2] || Math.min(A[1], B[1]) > bb[3]) return; onE(a, b, fresh3); });
      if (mids.size) {
        const fix = L => { let o = null; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], q = mids.get(ekey(a, b)); if (q && !o) o = L.slice(0, i); if (o) { o.push(a); if (q) o.push(...(q.a === a ? q.l : q.l.slice().reverse())); } } return o || L; };
        const fx = f => { const o = fix(f.o), h = (f.h || []).map(fix); if (o === f.o && h.every((L, i) => L === f.h[i])) return f; return Object.assign({}, f, {o, h}); };
        for (let i = 0; i < F.length; i++) F[i] = fx(F[i]);
        for (let i = 0; i < made.length; i++) made[i] = fx(made[i]);
        E = []; left.clear(); const put = (a, b) => { const k = ekey(a, b); if (a !== b && !left.has(k)) { left.add(k); E.push([a, b]); } };
        nE.forEach(e => { const q = mids.get(ekey(e[0], e[1])); if (!q) { put(e[0], e[1]); return; } const l = [e[0], ...(q.a === e[0] ? q.l : q.l.slice().reverse()), e[1]]; for (let i = 0; i + 1 < l.length; i++) put(l[i], l[i + 1]); });
      }
    }
    made.forEach(f => { eachEdge(f, (a, b) => { const k = ekey(a, b); if (!left.has(k)) { left.add(k); E.push([a, b]); } }); F.push(f); });
    // fechar os lugares vazios da lista de vértices, passando para lá os últimos
    if (free.length) {
      free.sort((a, b) => a - b); const isFree = new Set(free), mv = new Map(); let e = V.length - 1;
      for (const i of free) { while (e >= 0 && isFree.has(e)) e--; if (e <= i) break; mv.set(e, i); V[i] = V[e]; e--; }
      V.length = V.length - free.length;
      if (mv.size) {
        const q = i => { const j = mv.get(i); return j === undefined ? i : j; }, any = L => L.some(i => mv.has(i));
        for (let i = 0; i < F.length; i++) { const f = F[i]; if (any(f.o) || (f.h || []).some(any)) F[i] = Object.assign({}, f, {o: f.o.map(q), h: (f.h || []).map(L => L.map(q))}); }
        for (let i = 0; i < E.length; i++) if (mv.has(E[i][0]) || mv.has(E[i][1])) E[i] = [q(E[i][0]), q(E[i][1])];
      }
    }
    // cor de cada lado no grafo (para quando o troço voltar a nascer)
    newC.forEach(c => c.ids.forEach(id => { const s = g.s[id], mt = {}; made.forEach(f => { if (f.w === id && (f.ws === 'L' || f.ws === 'R') && !mt[f.ws] && (f.c !== s.c || f.mat)) mt[f.ws] = f.mat ? {c: f.c, mat: f.mat} : {c: f.c}; }); if (mt.L || mt.R) s.mats = mt; else delete s.mats; }));

    const res = objects(m, g1, g, A1, A2, org, opt, new Set(newC.flatMap(c => c.ids)), gone, fresh.map((r, i) => ({to: r, from: mate.has(i) && mate.get(i).first ? mate.get(i).x.r : null})).filter(z => z.from));
    m.v = V; m.e = E; m.f = F; m.w = g;
    if (res.inst) m.inst = res.inst;
    if (res.defs) m.defs = res.defs;
    allCache.set(g, A2);
    return res;
  }
  const inRoom = (r, c) => inPoly([c[0], -c[1]], r.P || r.o.map(q => [q[0], -q[2]])) && !r.h.some(L => inPoly([c[0], -c[1]], L.map(q => [q[0], -q[2]])));

  // cor e material de cada face nova: a face que lá estava no mesmo lado; senão o que o grafo diz
  function skins(m, g1, g, org, tag, paint, opt) {
    const memo = new Map(), nrm = new Map();
    return (id, f, res) => {
      const s = g.s[id], o = org.get(id) || {id, flip: false}, ws = o.flip && f.ws === 'L' ? 'R' : o.flip && f.ws === 'R' ? 'L' : f.ws;
      const own1 = s.mats && s.mats[f.ws], dflt = own1 ? {c: own1.c || s.c, mat: own1.mat} : {c: s.c};
      if (opt.skin) { const q = opt.skin(f, res); if (q) return q; }
      if (paint.has(id)) return f.ws === 'end' && f.op >= 0 && s.mats && s.mats.L ? {c: s.mats.L.c || s.c, mat: s.mats.L.mat} : dflt;
      const old = tag.get(o.id); if (!old) return dflt;
      const k = o.id + '|' + ws; let l = memo.get(k); if (!l) { l = old.filter(x => x.ws === ws); memo.set(k, l); }
      if (ws !== 'end') return l.length ? {c: l[0].c, mat: l[0].mat} : dflt;
      if (l.length && l.every(x => x.c === l[0].c && x.mat === l[0].mat) && f.op >= 0) return {c: l[0].c, mat: l[0].mat};
      if (l.length) {
        const at = i => res.verts[i], n = K.newell({v: res.verts}, f.o), c = f.o.map(at).reduce(V3.add).map(x => x / f.o.length); let b = null, bd = Infinity;
        for (const x of l) { let q = nrm.get(x); if (!q) { q = {n: K.faceNormal(m, x), c: x.o.map(i => m.v[i]).reduce(V3.add).map(z => z / x.o.length)}; nrm.set(x, q); } const d = V3.dist(q.c, c) + (V3.dot(q.n, n) > 0.99 ? 0 : 100); if (d < bd) { bd = d; b = x; } }
        if (bd < 100) return {c: b.c, mat: b.mat};
      }
      // ombreiras de um vão novo: como o lado da parede
      if (f.op >= 0) { const q = old.find(x => x.ws === 'L') || old.find(x => x.ws === 'R'); if (q) return {c: q.c, mat: q.mat}; }
      return {c: s.c};
    };
  }

  /* vãos: têm de caber entre os cantos, sem se tocarem, e abaixo do topo */
  function fits(g, s, opt) {
    const O = s.ops; if (!O.length) return;
    const l = O.map((o, i) => ({o, i})).sort((p, q) => p.o.d - q.o.d), nm = o => 'a ' + kind(o);
    const min = () => {
      // comprimento mínimo com as distâncias às pontas que cada vão mantém
      let need = 0; const A = (opt.anch && opt.anch.get(s.id)) || null, loM = s.lo, hiM = s.len - s.hi;
      const L = l.map(({o, i}) => { const e = A && A[i]; return e ? e : {from: o.d + o.w / 2 <= s.len / 2 ? 'a' : 'b', a: o.d, b: s.len - o.d - o.w, w: o.w}; });
      const as = L.filter(x => x.from === 'a'), bs = L.filter(x => x.from === 'b');
      as.forEach(x => { need = Math.max(need, x.a + x.w + hiM); }); bs.forEach(x => { need = Math.max(need, x.b + x.w + loM); });
      as.forEach(x => bs.forEach(y => { need = Math.max(need, x.a + x.w + y.w + y.b); }));
      return Math.max(need, loM + hiM + l.reduce((q, {o}) => q + o.w, 0));
    };
    const bad = (o, o2) => { const n = min(), two = o2 ? (kind(o) === kind(o2) ? `As duas ${kind(o)}s` : `A ${kind(o)} e a ${kind(o2)}`) + ' não cabem' : `A ${kind(o)} não cabe`; stop(`${two} nesta parede. ${opt.place ? 'Afasta mais do canto ou de outra parede.' : `Tem de ter pelo menos ${m2(n)} de comprimento.`}`, {min: n, seg: s.id}); };
    l.forEach(({o}, k) => {
      if (o.d < s.lo - 1e-6 || o.d + o.w > s.hi + 1e-6) bad(o);
      if (k && o.d < l[k - 1].o.d + l[k - 1].o.w - 1e-6 && o.sill < l[k - 1].o.sill + l[k - 1].o.h - 1e-6 && l[k - 1].o.sill < o.sill + o.h - 1e-6) { if (opt.place) stop('O vão sobrepõe outra abertura.'); bad(l[k - 1].o, o); }
      if (o.sill < -1e-6 || o.sill + o.h > s.h + 1e-6) stop(`${nm(o)[0].toUpperCase() + nm(o).slice(1)} chega a ${m2(o.sill + o.h)} de altura: a parede tem de ter pelo menos isso.`, {minH: o.sill + o.h, seg: s.id});
    });
  }

  /* ================= 6. chão das divisões ================= */
  function userFloor(m, r, remove) {
    return m.f.some(f => {
      if (f.fr || f.w || remove.has(f) || !isFloorAt(m, f, r.y)) return false;
      const P = f.o.map(i => [m.v[i][0], -m.v[i][2]]), H = (f.h || []).map(L => L.map(i => [m.v[i][0], -m.v[i][2]]));
      if (K.inRegion([r.c[0], -r.c[1]], P, H)) return true;
      const q = K.interiorPoint(P, H); return !!q && inRoom(r, [q[0], -q[1]]);
    });
  }
  function floorOf(m, r, id, x) {
    const one = q => [{o: r.o, h: r.h, c: q ? q.c : COLOR, mat: q && q.mat, fr: id}];
    if (!x) return one(null);
    const fl = x.fl, big = fl.slice().sort((p, q) => farea(m, q) - farea(m, p))[0];
    const at = i => m.v[i]; { const H = [0, 0, 0]; [x.r.o, ...x.r.h].forEach(L => loopSig(L, p => p, H)); if (fl.length === 1 && facesSig(fl, at) === sigStr(H)) return one(big); }
    // chão com zonas desenhadas: mantém os traços (prolongados até às paredes novas) e a cor de cada zona
    try {
      const XY = p => [p[0], -p[2]], onOld = p => [x.r.o, ...x.r.h].some(L => L.some((a, i) => K.segParam(p, a, L[(i + 1) % L.length]).d < 1e-5));
      const seen = new Set(), lines = [];
      fl.forEach(f => eachEdge(f, (a, b) => {
        const k = ekey(a, b); if (seen.has(k)) return; seen.add(k); const A = at(a), B = at(b), ea = onOld(A), eb = onOld(B); if (ea && eb && onOld(V3.mul(V3.add(A, B), 0.5))) return;
        const d = V3.norm(V3.sub(B, A)); lines.push([XY(ea ? V3.sub(A, V3.mul(d, 60)) : A), XY(eb ? V3.add(B, V3.mul(d, 60)) : B)]);
      }));
      const R = arrange([{pts: r.o.map(XY)}, ...r.h.map(L => ({pts: L.map(XY).reverse()}))], lines), OF = fl.map(f => ({f, o: f.o.map(i => XY(at(i))), h: (f.h || []).map(L => L.map(i => XY(at(i))))}));
      OF.forEach(o => { o.p = K.interiorPoint(o.o, o.h); });
      const nx = Array.from({length: R.ncell}, () => new Map());
      R.E.forEach(e => { if (e.l === e.r) return; for (const [c, a, b] of [[e.l, e.a, e.b], [e.r, e.b, e.a]]) { const l = nx[c].get(a); if (l) l.push(b); else nx[c].set(a, [b]); } });
      const out = [], pos = v => R.P[v];
      for (let c = 1; c < R.ncell; c++) {
        const w = R.cov[c]; if (!w || !w[0] || w.some((q, i) => i && q)) continue;
        nest(trace(nx[c], pos) || [], pos).forEach(q => {
          const P = q.o.map(pos), H = q.h.map(L => L.map(pos)), p = K.interiorPoint(P, H); if (!p) return;
          let s = OF.find(o => K.inRegion(p, o.o, o.h)) || OF.find(o => o.p && K.inRegion(o.p, P, H));
          if (!s) { if (inRoom(x.r, [p[0], -p[1]])) return; s = {f: big}; }
          const t3 = L => L.map(v => [r6(pos(v)[0]), r.y, r6(0 - pos(v)[1])]);
          out.push({o: t3(q.o), h: q.h.map(t3), c: s.f.c, mat: s.f.mat, fr: id});
        });
      }
      if (out.length) return out;
    } catch (e) { if (!(e instanceof Stop)) throw e; }
    return one(big);
  }
  const farea = (m, f) => Math.abs(area(f.o.map(i => [m.v[i][0], m.v[i][2]]))) - (f.h || []).reduce((s, L) => s + Math.abs(area(L.map(i => [m.v[i][0], m.v[i][2]]))), 0);
  // ponto bem dentro da divisão: o centro, ou o ponto mais afastado das paredes
  function centre(r) {
    const P = r.P || (r.P = r.o.map(q => [q[0], -q[2]])), H = r.h.map(L => L.map(q => [q[0], -q[2]])), all = [P, ...H];
    const Z = []; for (const L of all) for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], x = b[0] - a[0], y = b[1] - a[1]; Z.push(a[0], a[1], x, y, 1 / (x * x + y * y || 1)); }
    const dist = p => { let d = Infinity; for (let i = 0; i < Z.length; i += 5) { const px = p[0] - Z[i], py = p[1] - Z[i + 1]; let t = (px * Z[i + 2] + py * Z[i + 3]) * Z[i + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const x = px - Z[i + 2] * t, y = py - Z[i + 3] * t, q = x * x + y * y; if (q < d) d = q; } return Math.sqrt(d); };
    let A = 0, cx = 0, cy = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], k = a[0] * b[1] - b[0] * a[1]; A += k; cx += (a[0] + b[0]) * k; cy += (a[1] + b[1]) * k; x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); }
    const c = [cx / (3 * A), cy / (3 * A)], inn = p => K.inRegion(p, P, H), lim = 0.35 * Math.min(x1 - x0, y1 - y0);
    if (inn(c) && dist(c) > lim * 0.7) return [r6(c[0]), r6(0 - c[1])];
    let b = K.interiorPoint(P, H) || c, bd = inn(b) ? dist(b) : -1, w = x1 - x0, h = y1 - y0, ox = x0, oy = y0;
    for (let k = 0; k < 2; k++) { const N = 7; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const p = [ox + w * (i + 0.5) / N, oy + h * (j + 0.5) / N]; if (!inn(p)) continue; const d = dist(p); if (d > bd) { bd = d; b = p; } } w /= 4; h /= 4; ox = b[0] - w / 2; oy = b[1] - h / 2; }
    return [r6(b[0]), r6(0 - b[1])];
  }

  /* ================= 7. portas, janelas e móveis ================= */
  // referencial de um vão: x ao longo da parede, z = esquerda, origem a meio da espessura no início do vão, na base da parede
  function opFrame(s, d) { const f = (s.oL + s.oR) / 2; return [s.dx, 0, -s.dy, 0, 0, 1, 0, 0, -s.dy, 0, -s.dx, 0, s.ax + s.dx * d - s.dy * f, s.y, -(s.ay + s.dy * d + s.dx * f), 1]; }
  // registo inst.opening (o mesmo formato do openings.js, para uma versão antiga da app também o perceber)
  function record(m, s, o, T) {
    const nL = [-s.dy, 0, -s.dx], front = M4.applyToDir(T, [0, 0, 1]), left = V3.dot(front, nL) >= 0, n = left ? nL : V3.mul(nL, -1);
    const at = (d, f, y) => [r6(s.ax + s.dx * d - s.dy * f), r6(s.y + y), r6(0 - (s.ay + s.dy * d + s.dx * f))], y0 = o.sill, y1 = o.sill + o.h, a = left ? o.d + o.w : o.d, b = left ? o.d : o.d + o.w;
    // de frente para a face, da esquerda para a direita
    const {u} = K.basis(n), dir = [s.dx, 0, -s.dy], fw = V3.dot(dir, u) > 0, p = fw ? Math.min(a, b) : Math.max(a, b), q = fw ? Math.max(a, b) : Math.min(a, b);
    const quad = f => [at(p, f, y0), at(q, f, y0), at(q, f, y1), at(p, f, y1)];
    return {n: n.map(r9), front: quad(left ? s.oL : s.oR), back: quad(left ? s.oR : s.oL), depth: s.t, pre: [false, false, false, false, false, false, false, false], w: s.id};
  }
  const boxOf = d => d && Array.isArray(d.box) && d.box.length === 2 ? d.box : null;
  function objects(m, g1, g, A1, A2, org, opt, touched, gone, turned) {
    const out = {}, inst = m.inst || [], ch = new Map(), moved = [];
    const get = it => ch.get(it.id) || it, put = (it, T, op) => { const n = Object.assign({}, get(it)); if (T) n.T = T; if (op !== undefined) { if (op) n.opening = op; else delete n.opening; } ch.set(it.id, n); };
    const byId = new Map(inst.map(it => [it.id, it])), bound = new Set();
    // vãos: a peça segue o vão
    const was = new Map(); gone.forEach(id => { const s = A1.of.get(id).s; (g1.s[id].o || []).forEach(o => { if (o.i) was.set(o.i, {s, o}); }); });
    touched.forEach(id => {
      const s = A2.of.get(id).s; (g.s[id].o || []).forEach(o => {
        if (!o.i) return; const it = byId.get(o.i); if (!it) { delete o.i; return; } bound.add(it.id);
        const w = was.get(o.i); let T = it.T;
        if (w) {
          const F0 = opFrame(w.s, w.o.d), F1 = opFrame(s, o.d);
          if (V3.dot([F0[0], F0[1], F0[2]], [F1[0], F1[1], F1[2]]) < -0.5) { const r = opFrame(s, o.d + o.w); for (let k = 0; k < 3; k++) { F1[k] = -F1[k]; F1[8 + k] = -F1[8 + k]; F1[12 + k] = r[12 + k]; } }   // o troço mudou de sentido ao juntar-se a outro
          if (F0.some((x, k) => Math.abs(x - F1[k]) > 1e-9)) T = M4.clean(M4.multiply(M4.multiply(F1, M4.invert(F0)), it.T));
        } else if (opt.centre && opt.centre === it.id) T = opt.centreT(s, o);
        const op = record(m, s, o, T); op.c = it.opening && it.opening.c || [{c: g.s[id].c}, {c: g.s[id].c}];
        put(it, T !== it.T ? T : null, op);
      });
    });
    was.forEach((w, id) => { if (!bound.has(id) && byId.has(id) && byId.get(id).opening && byId.get(id).opening.w) put(byId.get(id), null, null); });
    const drop = new Set(opt.dropInst || []);
    if (opt.carry !== false && !opt.take) carry(m, A1, A2, org, gone, inst, get, put, moved, out, drop);
    skirts(m, A2, inst, turned, out);
    if (ch.size || drop.size) out.inst = inst.filter(it => !drop.has(it.id)).map(it => ch.get(it.id) || it);
    out.moved = moved; if (drop.size) out.removed = [...drop];
    return out;
  }
  // rodapés: o de uma divisão que mudou volta a fazer-se à volta do contorno novo, aberto nas portas
  function skirts(m, A2, inst, turned, out) {
    const mk = (K.sw && K.sw.skirting) || (root && root.Library && root.Library.skirting); if (!mk || !turned.length) return;
    const bb = L => { const x = L.map(p => p[0]), z = L.map(p => p[2]); return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]; };
    inst.forEach(it => {
      const d = m.defs[it.def], b = boxOf(d); if (!b || d.gen !== 'skirting' || !it.T || inst.some(o => o !== it && o.def === it.def)) return;
      const p = M4.applyToPoint(it.T, b[0]), q = M4.applyToPoint(it.T, b[1]);
      const z = turned.find(t => { const o = bb(t.from.o); return Math.abs(t.from.y - p[1]) < 1e-3 && [p[0], q[0], p[2], q[2]].every((x, k) => Math.abs(x - o[k]) < 2e-3); }); if (!z) return;
      const pts = z.to.o.map(v => v.slice()), gaps = []; let acc = 0;                    // já no sentido anti-horário visto de cima
      pts.forEach((a, i) => {
        const c = pts[(i + 1) % pts.length], l = V3.dist(a, c), u = V3.norm(V3.sub(c, a));
        A2.of.forEach(({s}) => { if (Math.abs(s.y - z.to.y) > 1e-6 || !s.ops.length || Math.abs(s.dx * u[2] + s.dy * u[0]) > 1e-4) return; s.ops.forEach(o => { if (o.sill > 0.01) return; const F = opFrame(s, o.d + o.w / 2), v = V3.sub([F[12], F[13], F[14]], a), k = V3.dot(v, u), off = V3.len(V3.sub(v, V3.mul(u, k))); if (off < s.t / 2 + 0.01 && k > 0 && k < l) gaps.push([acc + k - o.w / 2, acc + k + o.w / 2]); }); });
        acc += l;
      });
      let geo; try { geo = mk(pts, Object.assign({}, d.params, {closed: true, gaps})); } catch (e) { return; } if (geo && geo.geo) geo = geo.geo; if (!geo || !geo.v || !geo.v.length) return;
      const inv = M4.invert(it.T); if (inv) geo = Object.assign({}, geo, {v: geo.v.map(v => M4.applyToPoint(inv, v))});
      const tmp = K.create(), nid = K.defFromGeo(tmp, {name: d.name, geo}); out.defs = out.defs || Object.assign({}, m.defs); out.defs[it.def] = Object.assign({}, d, {geo: tmp.defs[nid].geo, box: tmp.defs[nid].box});
    });
  }
  // faces dos lados de um troço: plano, normal para fora e extensão ao longo da parede
  function sideFrames(s) {
    const mk = (side, off, sg) => { const n = [-s.dy * sg, s.dx * sg]; return {side, n, d: (s.ax * n[0] + s.ay * n[1]) + off * sg, off, u: [s.dx, s.dy], s}; };
    return [mk('L', s.oL, 1), mk('R', s.oR, -1)];
  }
  function carry(m, A1, A2, org, gone, inst, get, put, moved, out, drop) {
    // lados que mudaram de sítio
    const flips = [], back = new Map(); org.forEach((o, id) => { if (A2.of.has(id)) (back.get(o.id) || back.set(o.id, []).get(o.id)).push({id, flip: o.flip}); });
    gone.forEach(id => {
      const n = A2.of.get(id) || (back.get(id) && A2.of.get(back.get(id)[0].id)); if (!n) return;
      const S0 = sideFrames(A1.of.get(id).s), S1 = sideFrames(n.s);
      S0.forEach((a, k) => { const b = S1[k], same = a.n[0] * b.n[0] + a.n[1] * b.n[1]; if (same > 1 - 1e-12 && Math.abs(a.d - b.d) < 1e-7) return; if (same < 0.2) return; flips.push({a, b, par: same > 1 - 1e-10}); });
    });
    if (!flips.length) return;
    const did = new Map();
    const info = it => { const d = m.defs[it.def], b = boxOf(d); if (!b) return null; const P = []; for (const x of [b[0][0], b[1][0]]) for (const y of [b[0][1], b[1][1]]) for (const z of [b[0][2], b[1][2]]) P.push(M4.applyToPoint(it.T, [x, y, z])); return {d, b, P, y0: Math.min(...P.map(p => p[1])), y1: Math.max(...P.map(p => p[1]))}; };
    const touches = (q, dir2, f) => {
      // lado da caixa com normal −dir2 encostado (até 2 cm) à face f, com alguma extensão em comum
      const n = f.a.n; if (dir2[0] * n[0] + dir2[1] * n[1] < 0.9995) return false;
      let lo = Infinity, u0 = Infinity, u1 = -Infinity; for (const p of q.P) { const X = p[0], Y = -p[2]; lo = Math.min(lo, X * n[0] + Y * n[1]); const u = (X - f.a.s.ax) * f.a.u[0] + (Y - f.a.s.ay) * f.a.u[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
      return Math.abs(lo - f.a.d) < 0.02 && Math.min(u1, f.a.s.len + 0.05) - Math.max(u0, -0.05) > 0.02 && q.y0 < f.a.s.y + f.a.s.h && q.y1 > f.a.s.y;
    };
    const Q = inst.map(it => ({it, q: drop.has(it.id) ? null : info(it)})).filter(x => x.q && !x.q.d.cut && x.q.d.gen !== 'skirting');
    for (const {it, q} of Q) {
      const f3 = V3.norm(M4.applyToDir(it.T, [0, 0, 1])), x3 = V3.norm(M4.applyToDir(it.T, [1, 0, 0])); if (Math.abs(f3[1]) > 1e-3) continue;
      const fr = [f3[0], -f3[2]], sd = [x3[0], -x3[2]], D = [0, 0]; let T = null, any = false;
      const run = q.d.run, seen = [];
      for (const dir of [fr, sd, [-sd[0], -sd[1]]]) {
        const f = flips.filter(z => touches(q, dir, z)).sort((x, y) => Number(y.par) - Number(x.par))[0]; if (!f) continue;
        if (dir !== fr && (run || (!seen.length && !f.par))) continue;
        if (seen.includes(f)) continue; seen.push(f);
        if (f.par) { const k = f.b.d - f.a.d; D[0] += f.a.n[0] * k; D[1] += f.a.n[1] * k; any = true; if (dir !== fr && !seen.some(z => z !== f)) any = true; }
        else if (!T) {
          // a parede rodou: roda com ela, mantendo a distância à ponta mais próxima
          const c = q.P.reduce((s, p) => [s[0] + p[0] / 8, s[1] - p[2] / 8], [0, 0]), u = (c[0] - f.a.s.ax) * f.a.u[0] + (c[1] - f.a.s.ay) * f.a.u[1], v = u > f.a.s.len / 2 ? u + f.b.s.len - f.a.s.len : u;
          const F = (z, w) => [z.u[0], 0, -z.u[1], 0, 0, 1, 0, 0, -z.u[1], 0, -z.u[0], 0, z.s.ax + z.u[0] * w - z.u[1] * z.off, 0, -(z.s.ay + z.u[1] * w + z.u[0] * z.off), 1];
          T = M4.multiply(F(f.b, v), M4.invert(F(f.a, u))); any = true;
        }
      }
      if (!any) continue;
      const M = T || M4.translation(D[0], 0, -D[1]); did.set(it.id, {M, q}); put(it, M4.clean(M4.multiply(M, it.T))); moved.push(it.id);
      if (run && !T && Array.isArray(run.runs)) {
        // âncoras da corrida: acompanham a parede para a Runs.refresh a voltar a encontrar
        const shift = an => { if (!an || !Array.isArray(an.p0) || !Array.isArray(an.n)) return an; for (const z of flips) if (z.par && an.n[0] * z.a.n[0] - an.n[2] * z.a.n[1] > 0.9995 && Math.abs(an.p0[0] * z.a.n[0] - an.p0[2] * z.a.n[1] - z.a.d) < 0.02) { const k = z.b.d - z.a.d, mv = p => [r6(p[0] + z.a.n[0] * k), p[1], r6(p[2] - z.a.n[1] * k)]; const u = p => (p[0] - z.a.s.ax) * z.a.u[0] + (-p[2] - z.a.s.ay) * z.a.u[1]; if (Math.min(u(an.p0), u(an.p1)) > z.a.s.len || Math.max(u(an.p0), u(an.p1)) < 0) continue; return Object.assign({}, an, {p0: mv(an.p0), p1: mv(an.p1)}); } return an; };
        out.defs = out.defs || Object.assign({}, m.defs); const nd = Object.assign({}, out.defs[it.def]); nd.run = Object.assign({}, nd.run, {runs: nd.run.runs.map(z => Object.assign({}, z, {anchor: shift(z.anchor)}))}); out.defs[it.def] = nd;
      }
    }
    // o que está pousado em cima de um móvel que andou vai com ele
    for (let pass = 0; pass < 3; pass++) for (const {it, q} of Q) {
      if (did.has(it.id)) continue; const cx = (q.P[0][0] + q.P[7][0]) / 2, cz = (q.P[0][2] + q.P[7][2]) / 2;
      for (const [id, h] of did) { if (id === it.id || Math.abs(q.y0 - h.q.y1) > 0.02 || q.y0 < 0.05) continue; const xs = h.q.P.map(p => p[0]), zs = h.q.P.map(p => p[2]); if (cx < Math.min(...xs) || cx > Math.max(...xs) || cz < Math.min(...zs) || cz > Math.max(...zs)) continue; did.set(it.id, {M: h.M, q}); put(it, M4.clean(M4.multiply(h.M, it.T))); moved.push(it.id); break; }
    }
  }

  /* ================= 8. operações ================= */
  // corre fn com o modelo protegido: se falhar, tudo fica como estava (nada é alterado no sítio)
  function op(m, fn, force) {
    const s = {v: m && m.v, e: m && m.e, f: m && m.f, inst: m && m.inst, defs: m && m.defs, meta: m && m.meta}, had = m && own(m, 'w'), w = m && m.w;
    try { if (!m || !Array.isArray(m.v) || !Array.isArray(m.f)) return {ok: false, reason: 'Não há desenho aberto.'}; 
      if (w && force) { const g = cloneW(w); if (absorb(m, g)) { build(w); m.w = g; } }
      const r = Object.assign({ok: true}, fn(m.w ? cloneW(m.w) : empty())); if (K.levels) K.levels.sync(m); return r; } catch (e) {
      if (m) { for (const k in s) if (m[k] !== s[k]) m[k] = s[k]; if (had) m.w = w; else delete m.w; }
      if (e instanceof Stop) return Object.assign({ok: false, reason: e.reason}, e.extra);
      return {ok: false, reason: 'Não consegui mexer nesta parede.', error: String(e && e.stack || e)};
    }
  }
  function cloneW(w) {
    const g = {n: {}, s: {}, rooms: Object.assign({}, w.rooms), q: w.q || 1}; if (w.old) g.old = w.old;
    for (const k in w.n) g.n[k] = [w.n[k][0], w.n[k][1]];
    for (const k in w.s) { const s = g.s[k] = Object.assign({}, w.s[k]); if (s.o) s.o = s.o.map(o => Object.assign({}, o)); }
    return g;
  }
  const newCtx = extra => Object.assign({org: new Map(), fresh: new Set(), merged: new Map(), nodes: new Set(), dup: 'fail'}, extra);
  const need = (g, id) => { if (typeof id !== 'string' || !own(g.s, id)) stop('Escolhe uma parede.'); return g.s[id]; };
  const xz = p => { const q = Array.isArray(p) ? (p.length > 2 ? [p[0], p[2]] : [p[0], p[1]]) : [NaN, NaN]; if (!isFinite(q[0]) || !isFinite(q[1]) || Math.abs(q[0]) > 9000 || Math.abs(q[1]) > 9000 || typeof q[0] !== 'number' || typeof q[1] !== 'number') stop('Posição inválida.'); return [r9(q[0]), r9(q[1])]; };
  function attrs(o, y) {
    o = o || {}; const t = o.t != null ? +o.t : o.thickness != null ? +o.thickness : 0.15, h = o.h != null ? +o.h : o.height != null ? +o.height : 2.7, al = o.al || o.align || 'center';
    if (!(t >= 0.02 && t <= 2)) stop('A espessura tem de estar entre 2 cm e 2 m.'); if (!(h >= 0.05 && h <= 50)) stop('A altura tem de estar entre 5 cm e 50 m.');
    const a = {y: r6(o.y != null ? +o.y : y || 0), h: r6(h), t: r6(t), al: ['left', 'right', 'center'].includes(al) ? al : 'center', c: typeof (o.c || o.color) === 'string' ? o.c || o.color : COLOR};
    if (!isFinite(a.y) || Math.abs(a.y) > 9000) stop('Altura da base inválida.');
    if (o.mats) a.mats = clone(o.mats);
    return a;
  }
  // uma ponta que cai na espessura de outra parede vai até ao eixo dela
  function toAxis(g, p, q, y) {
    if (findNode(g, p, y)) return p;
    const dx = p[0] - q[0], dy = -(p[1] - q[1]), l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; let best = null;
    for (const s of segArr(g, Object.keys(g.s))) {
      if (Math.abs(s.y - y) > 1e-6) continue; if (!inPoly([p[0], -p[1]], rect(s, NODE))) continue;
      const v = vec(g, g.s[s.id]), cx = s.ax - p[0], cy = s.ay + p[1], den = ux * v.y - uy * v.x;
      if (Math.abs(cx * v.y - cy * v.x) < NODE) return p;                       // já está no eixo
      if (Math.abs(den) < 0.2) continue;
      const k = (cx * v.y - cy * v.x) / den, w = (cx * uy - cy * ux) / den; if (w < -NODE || w > v.l + NODE || Math.abs(k) > 3 * s.t || k < -l + 0.01) continue;
      if (!best || Math.abs(k) < Math.abs(best.k)) best = {k, p: [r9(p[0] + ux * k), r9(p[1] - uy * k)]};
    }
    return best ? best.p : p;
  }
  function insert(g, p, q, a, ctx) {
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01) stop('A parede é demasiado curta.');
    const node = z => findNode(g, z, a.y) || (() => { const n = newId(g, 'n'); g.n[n] = z.slice(); return n; })();
    const na = node(p), nb = node(q); if (na === nb) stop('A parede é demasiado curta.');
    const id = newId(g, 's'); g.s[id] = Object.assign({a: na, b: nb}, clone(a)); ctx.fresh.add(id);
    const ex = nodeSegs(g, na).find(o => o !== id && (g.s[o].a === nb || g.s[o].b === nb)); if (ex) { delete g.s[id]; ctx.fresh.delete(id); return; }
    resolve(g, [id], ctx);
    ctx.fresh.forEach(f => { if (g.s[f]) ctx.nodes.add(g.s[f].a).add(g.s[f].b); });
  }
  function tidyNodes(m, g, ctx, pts) {
    const near = n => ctx.nodes.has(n) || pts.some(p => g.n[n] && Math.hypot(g.n[n][0] - p[0], g.n[n][1] - p[1]) < 2 * NODE);
    let go = true; while (go) { go = false; for (const n of Object.keys(g.n)) if (near(n) && mergeAt(m, g, n, ctx)) go = true; }
    for (const n in g.n) if (!nodeSegs(g, n).length) delete g.n[n];
  }
  function addPath(m, pts, opts, closed) {
    return op(m, g => {
      if (!Array.isArray(pts) || pts.length < 2) stop('Desenha pelo menos um segmento.');
      const y = opts && opts.y != null ? opts.y : Array.isArray(pts[0]) && pts[0].length > 2 ? pts[0][1] : 0, o = Object.assign({}, opts); let P = pts.map(xz);
      P = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-6);
      if (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < NODE) { P.pop(); closed = true; }
      if (P.length < (closed ? 3 : 2)) stop(closed ? 'Uma parede fechada precisa de pelo menos 3 pontos.' : 'Desenha pelo menos um segmento.');
      const al = o.al || o.align;
      if (al === 'inside' || al === 'outside') { o.al = closed ? ((al === 'inside') === (area(P.map(p => [p[0], -p[1]])) > 0) ? 'left' : 'right') : 'center'; }
      const a = attrs(o, y), ctx = newCtx({dup: 'drop'}), n = P.length;
      if (!closed && opts && opts.snap !== false || !closed && !opts) { const p0 = toAxis(g, P[0], P[1], a.y), p1 = toAxis(g, P[n - 1], P[n - 2], a.y); P[0] = p0; P[n - 1] = p1; }
      for (let i = 0; i < (closed ? n : n - 1); i++) insert(g, P[i], P[(i + 1) % n], a, ctx);
      if (!ctx.fresh.size) stop('Já existe parede neste sítio.');
      const fresh = [...ctx.fresh];
      tidyNodes(m, g, ctx, P);
      const ids = [...new Set(fresh.map(id => { while (ctx.merged.has(id)) id = ctx.merged.get(id); return id; }))].filter(id => g.s[id]);
      const r = commit(m, g, {org: ctx.org, merged: ctx.merged, carry: false, force: opts && opts.force});
      return {segs: ids, seg: ids[0], moved: r.moved};
    }, opts && opts.force);
  }
  const add = (m, p, q, opts) => addPath(m, [p, q], opts, false);

  // todos os troços seguidos na mesma linha (uma parede direita partida por paredes que lhe tocam)
  function lineOf(g, id) {
    const out = [id], walk = (cur, n) => { for (let guard = 0; guard < 1e4; guard++) { const u = vec(g, g.s[cur], n); const nx = nodeSegs(g, n).find(o => { if (out.includes(o)) return false; const v = vec(g, g.s[o], n); return u.x * v.x + u.y * v.y < 0 && Math.abs(u.x * v.y - u.y * v.x) < 1e-4; }); if (!nx) return; out.push(nx); n = g.s[nx].a === n ? g.s[nx].b : g.s[nx].a; cur = nx; } };
    walk(id, g.s[id].b); const k = out.length; walk(id, g.s[id].a); return out.slice(k).reverse().concat(out.slice(0, k));
  }
  /* vãos depois de mudar nós: numa parede direita cada vão mantém a distância à ponta mais próxima da parede toda; se uma parede que
     lhe toca (T) deslizar, o vão não sai do sítio, só passa para o troço que ficou à volta dele */
  function shiftOpenings(g0, g, ctx) {
    ctx.anch = new Map(); const done = new Set();
    for (const id in g0.s) {
      if (done.has(id) || !g0.s[id].o) continue;
      const L = lineOf(g0, id); L.forEach(x => done.add(x)); if (!L.every(x => own(g.s, x))) continue;
      const straight = L.every(x => { const u = vec(g, g.s[L[0]]), v = vec(g, g.s[x]); return Math.abs(u.x * v.y - u.y * v.x) < 1e-4; }), sets = straight ? [L] : L.map(x => [x]);
      for (const C of sets) {
        const run = q => { let u = 0; return C.map((x, i) => { const s = q.s[x], l = vec(q, s).l, n = C[i + 1]; let fw = true; if (C.length > 1) { const t = n ? g0.s[n] : null, p = i ? g0.s[C[i - 1]] : null; fw = t ? (g0.s[x].b === t.a || g0.s[x].b === t.b) : (g0.s[x].a === p.a || g0.s[x].a === p.b); } const r = {x, u0: u, l, fw}; u += l; return r; }); };
        const A = run(g0), B = run(g), LA = A[A.length - 1], LB = B[B.length - 1], l0 = LA.u0 + LA.l, l1 = LB.u0 + LB.l; const all = [];
        A.forEach(r => (g0.s[r.x].o || []).forEach(o => all.push({o, u: r.fw ? r.u0 + o.d : r.u0 + r.l - o.d - o.w, x: r.x}))); if (!all.length) continue;
        C.forEach(x => { delete g.s[x].o; });
        all.forEach(z => {
          const a = z.u, b = l0 - z.u - z.o.w, end = Math.abs(a - b) < 1e-3 && C.length === 1 ? 'm' : a <= b ? 'a' : 'b', u = end === 'm' ? (l1 - z.o.w) / 2 : end === 'a' ? a : l1 - b - z.o.w;
          let r = B.find(q => u >= q.u0 - 1e-9 && u + z.o.w <= q.u0 + q.l + 1e-9);
          if (!r) { if (C.length > 1 && u >= 0 && u + z.o.w <= l1) stop(`Uma parede ia bater a meio de uma ${kind(z.o)}.`); r = B.find(q => q.x === z.x); }
          const d = r9(r.fw ? u - r.u0 : r.u0 + r.l - u - z.o.w), s = g.s[r.x]; (s.o = s.o || []).push(Object.assign({}, z.o, {d}));
          if (C.length === 1) { const l = ctx.anch.get(r.x) || ctx.anch.set(r.x, []).get(r.x), f = r.fw; l.push({from: end === 'm' ? 'm' : (end === 'a') === f ? 'a' : 'b', a: f ? a : b, b: f ? b : a, w: z.o.w}); }
        });
      }
    }
  }
  const checkLen = (g0, g, ids, d) => {
    let max = Infinity, bad = false;
    ids.forEach(id => { const u = vec(g0, g0.s[id]), a = g.n[g.s[id].a], b = g.n[g.s[id].b], l = (b[0] - a[0]) * u.x - (b[1] - a[1]) * u.y; if (l < 0.02) bad = true; if (d && l < u.l) max = Math.min(max, Math.abs(d) * (u.l - 0.02) / (u.l - l)); });
    max = Math.max(0, max); if (bad) stop(isFinite(max) ? `Só dá para mover até ${m2d(max)} para este lado: a parede vizinha ficava sem comprimento.` : 'Uma parede ficava sem comprimento.', isFinite(max) ? {max} : null);
  };
  // desloca a parede direita toda (d > 0 = para a esquerda de id); as vizinhas esticam ou encolhem sem mudar de ângulo
  function slide(g, id, d, prefer, ctx, solo) {
    const g0 = cloneW(g), L = solo ? [id] : lineOf(g, id), set = new Set(L), v = vec(g, g.s[id]), n = [-v.y, v.x], nodes = new Set(), near = new Set();
    L.forEach(x => { nodes.add(g.s[x].a); nodes.add(g.s[x].b); });
    for (const k of nodes) {
      let inc = nodeSegs(g, k).filter(x => !set.has(x)), p = g.n[k], node = k;
      if (solo) {
        const col = inc.some(x => { const u = vec(g, g.s[x], k); return Math.abs(u.x * v.y - u.y * v.x) < 1e-4; });
        const thr = inc.some(x => inc.some(y => { const a = vec(g, g.s[x], k), b = vec(g, g.s[y], k); return x !== y && a.x * b.x + a.y * b.y < -1 + 1e-8 && Math.abs(a.x * n[0] + a.y * n[1]) > 0.17; }));
        if (col && !thr) return slide(g, id, d, prefer, ctx, false);
        if (col) { node = newId(g, 'n'); g.n[node] = p.slice(); const s = g.s[id]; if (s.a === k) s.a = node; else s.b = node; inc = inc.filter(x => { const u = vec(g0, g0.s[x], k); return Math.abs(u.x * v.y - u.y * v.x) >= 1e-4; }); const u = vec(g0, g0.s[inc[0]], k), w = d / (u.x * n[0] + u.y * n[1]); g.n[node] = [r9(p[0] + u.x * w), r9(p[1] - u.y * w)]; ctx.detached = true; continue; }
      }
      let best = null; inc.forEach(x => { const u = vec(g0, g0.s[x], k), c = u.x * n[0] + u.y * n[1], w = Math.abs(c) + (x === prefer ? 2 : 0); near.add(x); if (Math.abs(c) > 0.17 && (!best || w > best.w)) best = {u, c, w}; });
      const mv = best ? [best.u.x * d / best.c, best.u.y * d / best.c] : [n[0] * d, n[1] * d];
      g.n[node] = [r9(p[0] + mv[0]), r9(p[1] - mv[1])];
    }
    checkLen(g0, g, [...L.filter(x => g0.s[x].a === g.s[x].a && g0.s[x].b === g.s[x].b), ...near], d);
    shiftOpenings(g0, g, ctx);
    return [...L, ...near];
  }
  const finish = (m, g, ctx, opts, extra) => { opts = opts || {}; const r = commit(m, g, Object.assign({org: ctx.org, merged: ctx.merged, anch: ctx.anch, force: opts.force, carry: opts.carry}, extra)); const o = {moved: r.moved || []}; if (r.removed) o.removed = r.removed; return o; };
  const numArg = (x, what) => { if (typeof x !== 'number' || !isFinite(x)) stop(what || 'Medida inválida.'); return x; };

  function move(m, id, d, opts) {
    return op(m, g => {
      need(g, id); numArg(d, 'Distância inválida.'); if (Math.abs(d) < 1e-7) return {moved: []};
      const ctx = newCtx(), live = slide(g, id, d, null, ctx, !!(opts && opts.solo)); resolve(g, live, ctx);
      if (ctx.detached) tidyNodes(m, g, ctx, Object.keys(m.w.n).map(n => m.w.n[n]));
      return Object.assign({segs: lineOf(g, own(g.s, id) ? id : live[0])}, finish(m, g, ctx, opts));
    }, opts && opts.force);
  }
  function moveNode(m, node, p, opts) {
    return op(m, g => {
      if (typeof node !== 'string' || !own(g.n, node)) stop('Escolhe a ponta de uma parede.'); p = xz(p); const g0 = cloneW(g), ids = nodeSegs(g, node), at = g.n[node];
      if (!(opts && opts.free) && ids.length > 2) {
        // ponta encostada a uma parede direita: desliza ao longo dela
        for (const a of ids) for (const b of ids) { if (a >= b) continue; const u = vec(g, g.s[a], node), v = vec(g, g.s[b], node); if (u.x * v.x + u.y * v.y > -1 + 1e-8) continue; const k = (p[0] - at[0]) * u.x - (p[1] - at[1]) * u.y; p = [r9(at[0] + u.x * k), r9(at[1] - u.y * k)]; break; }
      }
      g.n[node] = p;
      const hit = findNode(g, p, nodeY(g, node), node); if (hit) g.n[node] = p = g.n[hit].slice();
      ids.forEach(id => { const s = g.s[id]; if (vec(g, s).l < 0.02 || (hit && (s.a === hit || s.b === hit))) stop('A parede ficava sem comprimento.'); });
      const ctx = newCtx(); shiftOpenings(g0, g, ctx); resolve(g, ids, ctx);
      return Object.assign({node: own(g.n, node) ? node : hit, pos: p}, finish(m, g, ctx, opts));
    }, opts && opts.force);
  }
  function setLength(m, id, len, opts) {
    opts = opts || {};
    return op(m, g => {
      const s = need(g, id); numArg(len, 'Comprimento inválido.'); if (!(len >= 0.02 && len <= 5000)) stop('O comprimento tem de ser pelo menos 2 cm.');
      const cur = build(m.w).of.get(id).s, ms = opts.measure === 'L' ? cur.lenL : opts.measure === 'R' ? cur.lenR : cur.len, dl = len - ms; if (Math.abs(dl) < 1e-9) return {moved: []};
      if (cur.len + dl < 0.02) stop('A parede ficava sem comprimento.', {min: 0.02 + ms - cur.len});
      const fixB = opts.fixed === 'b', n = fixB ? s.a : s.b, u = vec(g, s, fixB ? s.b : s.a), ctx = newCtx(); let live;
      let best = null; nodeSegs(g, n).forEach(o => { if (o === id) return; const v = vec(g, g.s[o], n), c = Math.abs(u.x * v.y - u.y * v.x); if (c > 0.17 && (!best || c > best.c)) best = {o, c}; });
      if (best) { const v = vec(g, g.s[best.o]); live = slide(g, best.o, dl * (u.x * -v.y + u.y * v.x), id, ctx); } else {
        const g0 = cloneW(g), p = g.n[n]; g.n[n] = [r9(p[0] + u.x * dl), r9(p[1] - u.y * dl)]; live = nodeSegs(g, n); checkLen(g0, g, live, dl); shiftOpenings(g0, g, ctx);
      }
      resolve(g, live, ctx);
      return finish(m, g, ctx, opts);
    }, opts && opts.force);
  }
  const idList = (g, x) => x === 'all' ? Object.keys(g.s) : Array.isArray(x) ? [...new Set(x)] : [x];
  function set(m, ids, o, opts) {
    return op(m, g => {
      const L = idList(g, ids), paint = new Set(); if (!L.length) stop('Ainda não há paredes.'); o = o || {};
      L.forEach(id => {
        const s = need(g, id), a = attrs({t: o.t != null ? o.t : s.t, h: o.h != null ? o.h : s.h, al: o.al || s.al, y: s.y});
        s.t = a.t; s.h = a.h; s.al = a.al;
        if (typeof o.c === 'string') { s.c = o.c.slice(0, 32); delete s.mats; paint.add(id); }
        if (o.mats) {
          const cur = side => { const f = !paint.has(id) && m.f.find(x => x.w === id && x.ws === side); return f ? {c: f.c, mat: f.mat} : null; }, mt = {};
          for (const k of ['L', 'R']) { let q = o.mats[k]; if (q === undefined) { q = cur(k); } if (typeof q === 'string') q = q[0] === '#' ? {c: q} : {c: s.c, mat: q}; if (q && typeof q === 'object') mt[k] = q.mat ? {c: q.c || s.c, mat: String(q.mat)} : {c: q.c || s.c}; }
          s.mats = mt; paint.add(id);
        }
      });
      return Object.assign({segs: L}, finish(m, g, newCtx(), opts, {paint, reset: !!(opts && opts.reset)}));
    }, opts && opts.force);
  }
  function remove(m, ids, opts) {
    return op(m, g => {
      const L = idList(g, ids), ctx = newCtx(), drop = [], pts = []; if (!L.length) stop('Escolhe uma parede.');
      L.forEach(id => { const s = need(g, id); (s.o || []).forEach(o => { if (o.i) drop.push(o.i); }); pts.push(g.n[s.a], g.n[s.b]); });
      L.forEach(id => { delete g.s[id]; }); tidyNodes(m, g, ctx, pts);
      return finish(m, g, ctx, opts, {dropInst: drop});
    }, opts && opts.force);
  }
  function split(m, id, dist, opts) {
    return op(m, g => {
      const s = need(g, id); numArg(dist); const v = vec(g, s), a = g.n[s.a]; if (dist < 0.02 || dist > v.l - 0.02) stop('O corte tem de ficar dentro da parede.');
      const n = newId(g, 'n'), ctx = newCtx(); g.n[n] = [r9(a[0] + v.x * dist), r9(a[1] - v.y * dist)]; const b = splitAt(g, id, n, ctx);
      return Object.assign({segs: [id, b], node: n}, finish(m, g, ctx, opts));
    }, opts && opts.force);
  }
  function duplicate(m, id, d, opts) {
    const w = m && m.w, s = w && own(w.s, id) ? w.s[id] : null; if (!s) return {ok: false, reason: 'Escolhe uma parede.'};
    if (typeof d !== 'number' || !isFinite(d) || Math.abs(d) < 0.01) return {ok: false, reason: 'Diz a que distância fica a cópia.'};
    const v = vec(w, s), mv = p => [p[0] - v.y * d, p[1] - v.x * d];
    const side = k => { const f = m.f.find(x => x.w === id && x.ws === k); return f ? (f.mat ? {c: f.c, mat: f.mat} : {c: f.c}) : null; }, mats = {}; for (const k of ['L', 'R']) { const q = side(k); if (q && (q.mat || q.c !== s.c)) mats[k] = q; }
    return add(m, mv(w.n[s.a]), mv(w.n[s.b]), Object.assign({t: s.t, h: s.h, al: s.al, y: s.y, c: s.c}, mats.L || mats.R ? {mats} : null, opts));
  }

  /* ---- ponte com openings.js (o mesmo it continua no modelo, como dantes) ---- */
  function sameInst(m, it) { const i = m.inst.findIndex(x => x.id === it.id), n = m.inst[i]; if (!n || n === it) return; if (!n.opening) delete it.opening; Object.assign(it, n); m.inst = m.inst.slice(); m.inst[i] = it; }
  // W: os 4 cantos do vão no mundo
  function openInst(m, it, id, W, opts) {
    const r = op(m, g => {
      const s = need(g, id), q = build(m.w).of.get(id).s, U = W.map(p => (p[0] - q.ax) * q.dx + (-p[2] - q.ay) * q.dy), Y = W.map(p => p[1] - s.y);
      let d = Math.min(...U), w = Math.max(...U) - d, sill = Math.min(...Y), h = Math.max(...Y) - sill; const sn = 1e-4;
      if (Math.abs(sill) < sn) { h += sill; sill = 0; } if (Math.abs(sill + h - s.h) < sn) h = s.h - sill;
      if (Math.abs(d - q.lo) < sn) { w += d - q.lo; d = q.lo; } if (Math.abs(d + w - q.hi) < sn) w = q.hi - d;
      if (sill < -sn || sill + h > s.h + sn) stop('O vão não cabe na altura da parede.');
      (s.o = s.o || []).push({i: it.id, d: r9(d), w: r9(w), h: r9(h), sill: r9(sill)});
      const def = m.defs[it.def], centreT = (z, o) => {
        if (opts.centre === false || !def.box) return it.T;
        const F = opFrame(z, o.d), n = V3.norm(M4.applyToDir(it.T, [0, 0, 1])), pc = M4.applyToPoint(it.T, [0, 0, (def.box[0][2] + def.box[1][2]) / 2]), k = V3.dot(V3.sub([F[12], F[13], F[14]], pc), n);
        return Math.abs(k) < 1e-7 ? it.T : M4.clean(M4.multiply(M4.translation(n[0] * k, n[1] * k, n[2] * k), it.T));
      };
      commit(m, g, {place: true, carry: false, centre: it.id, centreT}); return {through: true, depth: s.t, seg: id};
    });
    if (r.ok) sameInst(m, it);
    return r;
  }
  function closeInst(m, it) {
    const w = m.w, id = w && Object.keys(w.s).find(k => (w.s[k].o || []).some(o => o.i === it.id)); if (!id) return null;
    const r = op(m, g => { const s = g.s[id]; s.o = s.o.filter(o => o.i !== it.id); if (!s.o.length) delete s.o; commit(m, g, {carry: false}); return {closed: true}; });
    if (r.needsConfirm) return null;
    if (r.ok) { sameInst(m, it); delete it.opening; }
    return r;
  }
  // vão fechado nas faces (parede alterada à mão): sai também do grafo
  function forget(m, iid) { const w = m.w; if (!w || !Object.keys(w.s).some(k => (w.s[k].o || []).some(o => o.i === iid))) return; const g = cloneW(w); for (const k in g.s) { const s = g.s[k]; if (s.o) { s.o = s.o.filter(o => o.i !== iid); if (!s.o.length) delete s.o; } } m.w = g; }
  // com force: vãos recortados nas faces de uma parede alterada passam para o grafo, para não se perderem ao gerar de novo
  function absorb(m, g) {
    let any = false;
    (m.inst || []).forEach(it => {
      const p = it.opening; if (!p || p.w || !Array.isArray(p.front) || p.front.length !== 4 || !Array.isArray(p.n)) return;
      if (Object.keys(g.s).some(k => (g.s[k].o || []).some(o => o.i === it.id))) return;
      for (const s of segArr(g, Object.keys(g.s))) {
        const v = vec(g, g.s[s.id]); if (Math.abs(p.n[0] * v.x - p.n[2] * v.y) > 1e-3) continue;
        const U = p.front.map(q => (q[0] - s.ax) * v.x + (-q[2] - s.ay) * v.y), d = Math.min(...U), w = Math.max(...U) - d, Y = p.front.map(q => q[1] - s.y), c = [(p.front[0][0] + p.front[2][0]) / 2, -(p.front[0][2] + p.front[2][2]) / 2];
        if (d < -1e-3 || d + w > v.l + 1e-3 || !inPoly(c, rect(s, 1e-3)) || Math.min(...Y) < -1e-3) continue;
        const t = g.s[s.id], sill = Math.min(...Y); (t.o = t.o || []).push({i: it.id, d: r9(d), w: r9(w), h: r9(Math.max(...Y) - sill), sill: r9(Math.max(0, sill))}); any = true; break;
      }
    });
    return any;
  }

  /* ================= 9. perguntas ================= */
  const safe = (fn, d) => { try { return fn(); } catch (e) { return d; } };
  // com o ponto tocado (p = [x,y,z]) devolve o troço certo mesmo que a face o ultrapasse; sem ele, o dono da face
  function segOfFace(m, fi) { const f = m && m.f && m.f[fi]; return f && f.w && m.w && own(m.w.s, f.w) ? f.w : null; }
  function info(m, id) {
    return safe(() => {
      const w = m.w; if (!w || !own(w.s, id)) return null; const s = w.s[id], q = build(w).of.get(id).s, [a, b] = q.end, p3 = (p, y) => [r6(p[0]), r6(y), r6(0 - p[1])], y1 = s.y + s.h;
      const base = [a.pL, a.pR, b.pL, b.pR];
      return {
        id, a: w.n[s.a].slice(), b: w.n[s.b].slice(), na: s.a, nb: s.b, len: q.len, lenL: q.lenL, lenR: q.lenR, dir: [q.dx, 0, r9(-q.dy)], nL: [r9(-q.dy), 0, r9(-q.dx)],
        y: s.y, h: s.h, t: s.t, al: s.al, c: s.c, lo: q.lo, hi: q.hi, altered: altered(m, w, id), line: lineOf(w, id), joinA: nodeSegs(w, s.a).length - 1, joinB: nodeSegs(w, s.b).length - 1,
        openings: (s.o || []).map(o => ({inst: o.i || null, d: o.d, w: o.w, h: o.h, sill: o.sill, kind: kind(o), end: r9(q.len - o.d - o.w)})).sort((x, y) => x.d - y.d),
        corners3: [s.y, y1].flatMap(y => base.map(p => p3(p, y))),
      };
    }, null);
  }
  /* Passagens abertas: a ponta solta de uma parede com outra parede à frente, na mesma linha e a ≤ 1,30 m, fecha a divisão com um traço
     virtual (só para contar divisões e áreas: nem parede nem chão mudam). Devolve [[p, q]] em (X, Y) */
  const PASS = 1.3, MINROOM = 0.6;
  function passages(A, y) {
    const S = []; A.of.forEach(({s}) => { if (Math.abs(s.y - y) < 1e-6) S.push(s); });
    const deg = new Map(), out = []; S.forEach(s => { for (const n of [s.a, s.b]) deg.set(n, (deg.get(n) || 0) + 1); });
    S.forEach(s => s.end.forEach((E, e) => {
      if (deg.get(e ? s.b : s.a) !== 1) return;
      const dx = e ? s.dx : -s.dx, dy = e ? s.dy : -s.dy, a = E.pL, b = E.pR; let best = null;
      // pelo meio da espessura; se a parede da frente só apanha metade (acaba ali), por um dos lados
      for (const k of [0.5, 0.05, 0.95]) {
        const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; let hit = null;
        for (const o of S) { if (o === s) continue; const P = o.poly; for (let i = 0; i < P.length; i++) {
          const c = P[i], d = P[(i + 1) % P.length], ex = d[0] - c[0], ey = d[1] - c[1], l = Math.hypot(ex, ey), den = dx * ey - dy * ex; if (l < 1e-6 || Math.abs(den) < 1e-9) continue;
          const cx = c[0] - p[0], cy = c[1] - p[1], u = (cx * ey - cy * ex) / den, w = (cx * dy - cy * dx) / den;
          if (u > -1e-6 && w >= -1e-9 && w <= 1 + 1e-9 && (!hit || u < hit.u)) hit = {u, sq: Math.abs(den) / l};
        } }
        if (hit && hit.u > 1e-3 && hit.u <= PASS + 1e-6 && hit.sq > 0.5) { best = {p, q: [p[0] + dx * hit.u, p[1] + dy * hit.u], u: hit.u, dx, dy}; break; }
        if (k === 0.5 && hit && hit.u <= 1e-3) break;
      }
      if (best && !out.some(o => Math.hypot(o.p[0] - best.q[0], o.p[1] - best.q[1]) < 0.3 && Math.hypot(o.q[0] - best.p[0], o.q[1] - best.p[1]) < 0.3)) out.push(best);
    }));
    return out;
  }
  // divisões como a pessoa as vê: as fechadas por paredes, partidas pelas passagens. [{r: divisão física, P, H, edges, area, c, sides, y}]
  function logical(A) {
    if (A.logic) return A.logic; const byY = new Map(), out = [];
    A.rooms.forEach(r => {
      let G = byY.get(r.y); if (!G) { G = passages(A, r.y); byY.set(r.y, G); }
      const XY = p => [p[0], -p[2]], O = r.o.map(XY), H = r.h.map(L => L.map(XY)); let use = G.filter(g => K.inRegion([(g.p[0] + g.q[0]) / 2, (g.p[1] + g.q[1]) / 2], O, H)), cells = null;
      while (use.length) {
        const R = arrange([{pts: O}, ...H.map(L => ({pts: L.slice().reverse()}))], use.map(g => [[g.p[0] - g.dx * 0.01, g.p[1] - g.dy * 0.01], [g.q[0] + g.dx * 0.01, g.q[1] + g.dy * 0.01]])), nx = Array.from({length: R.ncell}, () => new Map()), vir = new Set(), pos = v => R.P[v];
        R.E.forEach(e => { if (e.l === e.r) return; if (!e.src.length) vir.add(ekey(e.a, e.b)); for (const [c, x, z] of [[e.l, e.a, e.b], [e.r, e.b, e.a]]) { const l = nx[c].get(x); if (l) l.push(z); else nx[c].set(x, [z]); } });
        cells = [];
        for (let c = 1; c < R.ncell; c++) { const w = R.cov[c]; if (!w || !w[0] || w.some((q, i) => i && q)) continue; nest(trace(nx[c], pos) || [], pos).forEach(q => cells.push({o: q.o, h: q.h, pos, vir})); }
        cells.forEach(q => { q.area = area(q.o.map(pos)) - q.h.reduce((s, L) => s + Math.abs(area(L.map(pos))), 0); });
        const tiny = cells.find(q => q.area < MINROOM && cells.length > 1); if (!tiny) break;
        // um recanto não é uma divisão: sai o traço mais comprido que lhe toca
        const T = tiny.o.map(pos), on = g => T.some((p, i) => K.segParam([(g.p[0] + g.q[0]) / 2, (g.p[1] + g.q[1]) / 2, 0], [p[0], p[1], 0], [T[(i + 1) % T.length][0], T[(i + 1) % T.length][1], 0]).d < 1e-4), t = use.filter(on).sort((p, q) => q.u - p.u)[0]; if (!t) break;
        use = use.filter(g => g !== t); cells = null;
      }
      if (!cells || cells.length < 2) { r.c = r.c || centre(r); out.push({r, split: false, P: O, H, y: r.y, area: area(O) - H.reduce((s, L) => s + Math.abs(area(L)), 0), c: r.c, sides: r.sides, edges: O.map((p, i) => ({a: p, b: O[(i + 1) % O.length]}))}); return; }
      const near = (p, s) => { const q = rect(s, 2e-3); return inPoly(p, q); }, cand = [...new Set([...r.sides].map(k => k.split('|')[0]))].map(id => A.of.get(id).s);
      cells.forEach(q => {
        const n = q.o.length, isV = i => q.vir.has(ekey(q.o[i], q.o[(i + 1) % n])), at3 = p => [p[0], 0, p[1]];
        const L = q.o.map((v, i) => ({p: q.pos(v), v: isV(i), pv: isV((i - 1 + n) % n)})), K2 = L.filter((z, i) => z.v !== z.pv || !collinear(at3(L[(i - 1 + n) % n].p), at3(z.p), at3(L[(i + 1) % n].p)));
        const P = K2.map(z => z.p), HH = q.h.map(l => l.map(q.pos)), z = {o: P.map(p => [p[0], r.y, -p[1]]), h: HH.map(l => l.map(p => [p[0], r.y, -p[1]]))}, sides = new Set();
        [P, ...HH].forEach((l, j) => l.forEach((p, i) => { if (!j && K2[i].v) return; const b = l[(i + 1) % l.length], mid = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2]; cand.forEach(s => { if (near(mid, s)) r.sides.forEach(k => { if (k.startsWith(s.id + '|')) sides.add(k); }); }); }));
        out.push({r, split: true, P, H: HH, y: r.y, area: q.area, c: centre(z), sides, edges: P.map((p, i) => K2[i].v ? {a: p, b: P[(i + 1) % P.length], virtual: true} : {a: p, b: P[(i + 1) % P.length]})});
      });
    });
    out.sort((a, b) => b.area - a.area || a.c[0] - b.c[0] || a.c[1] - b.c[1]);
    return (A.logic = out);
  }
  const inL = (l, c) => K.inRegion([c[0], -c[1]], l.P, l.H);
  /* identidade: uma divisão fechada usa a sua entrada em w.rooms; as partes de uma divisão partida por passagens têm entradas próprias
     {v: id da divisão física, c, y, name?}. Devolve um id por divisão de logical(A); as que não têm entrada ficam com «rX_n» */
  function idsOf(w, A) {
    const L = logical(A), out = new Array(L.length).fill(null), used = new Set(), phys = new Map(), R = w.rooms;
    for (const k in R) if (!R[k].v && R[k].k) phys.set(R[k].k, k);
    L.forEach((l, i) => { const p = phys.get(l.r.key); if (!l.split) { out[i] = p || null; return; } for (const k in R) if (R[k].v && !used.has(k) && Math.abs((R[k].y || 0) - l.y) < 1e-6 && inL(l, R[k].c)) { out[i] = k; used.add(k); return; } });
    L.forEach((l, i) => { if (out[i] || !l.split) return; const p = phys.get(l.r.key) || 'r'; let n = 1; while (own(R, p + '_' + n) || used.has(p + '_' + n)) n++; out[i] = p + '_' + n; used.add(out[i]); });
    return out;
  }
  const nameAt = (w, l, id) => (own(w.rooms, id) && w.rooms[id].name) || (l.split && Object.keys(w.rooms).filter(k => !w.rooms[k].v && w.rooms[k].k === l.r.key && w.rooms[k].name && inL(l, w.rooms[k].c)).map(k => w.rooms[k].name)[0]) || '';
  // depois de uma edição: os nomes seguem as divisões (paredes em comum e centro), estejam elas fechadas por paredes ou por passagens
  function carryNames(g1, g, A1, A2, org) {
    if (!Object.keys(g1.rooms).some(k => g1.rooms[k].name || g1.rooms[k].v)) return;
    const L1 = logical(A1), L2 = logical(A2), I1 = idsOf(g1, A1), old = L1.map((l, i) => ({l, id: I1[i], name: nameAt(g1, l, I1[i])}));
    for (const k in g1.rooms) if (g1.rooms[k].name && !old.some(o => o.name === g1.rooms[k].name)) old.push({l: null, id: g1.rooms[k].v ? k : null, c: g1.rooms[k].c, y: g1.rooms[k].y || 0, name: g1.rooms[k].name});
    const pairs = [], done = new Set(), got = new Map();
    L2.forEach((n, i) => { const src = new Set(n.sides); n.sides.forEach(k => { const [id, sd] = k.split('|'), o = org.get(id); if (o) src.add(o.id + '|' + (o.flip && sd !== 'end' ? (sd === 'L' ? 'R' : 'L') : sd)); });
      old.forEach((o, j) => { if (Math.abs((o.l ? o.l.y : o.y) - n.y) > 1e-6) return; let s = 0; if (o.l) { o.l.sides.forEach(k => { if (src.has(k)) s++; }); if (inL(o.l, n.c)) s += 3; if (inL(n, o.l.c)) s += 3; if (o.l.r.key === n.r.key && o.l.key === n.key && Math.abs(o.l.area - n.area) < 1e-6) s += 1; } else if (inL(n, o.c)) s = 2; if (s) pairs.push([s, i, j]); }); });
    pairs.sort((p, q) => q[0] - p[0] || p[1] - q[1] || p[2] - q[2]).forEach(([, i, j]) => { if (got.has(i) || done.has(j)) return; got.set(i, old[j]); done.add(j); });
    const R = {}, phys = new Map(); for (const k in g.rooms) { const r = Object.assign({}, g.rooms[k]); if (r.v) continue; delete r.name; R[k] = r; phys.set(r.k, k); }
    L2.forEach((n, i) => {
      const o = got.get(i), p = phys.get(n.r.key), name = o && o.name; if (!n.split) { if (p && name) R[p].name = name; return; }
      if (!o) return; let id = o.id && !own(R, o.id) && !own(g.n, o.id) && (g1.rooms[o.id] || {}).v ? o.id : null; if (!id) { if (!name) return; id = newId(g, 'r'); } R[id] = {v: p || 'r', c: n.c, y: n.y}; if (name) R[id].name = name;
    });
    g.rooms = R;
  }
  function rooms(m) {
    return safe(() => {
      const w = m.w; if (!w) return []; const A = build(w), ids = idsOf(w, A), xz2 = q => [r6(q[0]), r6(0 - q[1])], per = L => L.reduce((s, a, i) => { const b = L[(i + 1) % L.length]; return s + Math.hypot(a[0] - b[0], a[1] - b[1]); }, 0);
      return logical(A).map((l, i) => ({id: ids[i], poly: l.P.map(xz2), holes: l.H.map(L => L.map(xz2)), edges: l.edges.map(e => e.virtual ? {a: xz2(e.a), b: xz2(e.b), virtual: true} : {a: xz2(e.a), b: xz2(e.b)}), virtual: l.edges.some(e => e.virtual), y: l.y, area: l.area,
        perimeter: per(l.P) + l.H.reduce((s, L) => s + per(L), 0), center: l.c.slice(), segs: [...new Set([...l.sides].map(k => k.split('|')[0]))], name: nameAt(w, l, ids[i])}));
    }, []);
  }
  function nameRoom(m, id, name) {
    const no = {ok: false, reason: 'Divisão não encontrada.'}; if (!m || !m.w || typeof id !== 'string') return no;
    return safe(() => {
      const A = build(m.w), i = idsOf(m.w, A).indexOf(id); if (i < 0) return no; const l = logical(A)[i], R = Object.assign({}, m.w.rooms); name = String(name == null ? '' : name).trim().slice(0, 40);
      if (l.split) for (const k in R) if (!R[k].v && R[k].k === l.r.key && R[k].name) {   // nome dado antes de haver passagem: fica só nesta parte ou passa para a que o tem
        const j = logical(A).findIndex(z => z.split && z.r === l.r && inL(z, R[k].c)); if (j >= 0 && j !== i) { const q = idsOf(m.w, A)[j]; R[q] = Object.assign({v: k, c: logical(A)[j].c, y: l.y}, R[q], {name: (R[q] || {}).name || R[k].name}); } R[k] = Object.assign({}, R[k]); delete R[k].name; }
      const r = Object.assign({}, R[id] || {v: Object.keys(m.w.rooms).find(k => m.w.rooms[k].k === l.r.key) || 'r', c: l.c, y: l.y}); if (name) r.name = name; else delete r.name; R[id] = r;
      const w = Object.assign({}, m.w, {rooms: R}); allCache.set(w, A); m.w = w; return {ok: true};
    }, no);
  }
  const list = m => m && m.w ? Object.keys(m.w.s) : [];
  // faces do mesmo lado da parede direita, seguidas e no mesmo plano (a parede vista como uma só, apesar de partida em troços)
  function faceRun(m, fi) {
    const f = m.f[fi]; if (!f || !f.w || (f.ws !== 'L' && f.ws !== 'R' && f.ws !== 'top')) return [fi];
    const pl = K.planeOf(m, f), out = [fi], seen = new Set(), es = [];
    const C = []; m.f.forEach((g, i) => { if (i === fi || !g.w || g.ws === 'end' || g.ws === 'bot') return; const p = K.planeOf(m, g); if (V3.dot(p.n, pl.n) > 1 - 1e-9 && Math.abs(p.d - pl.d) < 5e-6) { const s = new Set(); eachEdge(g, (a, b) => s.add(ekey(a, b))); C.push({i, s}); } });
    eachEdge(f, (a, b) => es.push(ekey(a, b))); es.forEach(k => seen.add(k));
    let go = true; while (go) { go = false; for (let k = 0; k < C.length; k++) { const c = C[k]; let hit = false; for (const e of c.s) if (seen.has(e)) { hit = true; break; } if (!hit) continue; c.s.forEach(e => seen.add(e)); out.push(c.i); C.splice(k--, 1); go = true; } }
    return out;
  }
  /* arestas que são só a costura entre dois troços (faces no mesmo plano e com o mesmo aspeto): não se desenham. Set de chaves menor*1048576+maior */
  function seams(m) {
    const out = new Set(); if (!m || !m.w) return out; const M = new Map();
    m.f.forEach(f => { if (f.w) eachEdge(f, (a, b) => { const k = ekey(a, b), l = M.get(k); if (l) l.push(f); else M.set(k, [f]); }); else eachEdge(f, (a, b) => { const k = ekey(a, b), l = M.get(k); if (l) l.push(null); else M.set(k, [null]); }); });
    const N = new Map(), nr = f => N.get(f) || N.set(f, K.faceNormal(m, f)).get(f);
    M.forEach((l, k) => { if (l.length === 2 && l[0] && l[1] && l[0].w !== l[1].w && l[0].c === l[1].c && l[0].mat === l[1].mat && V3.dot(nr(l[0]), nr(l[1])) > 1 - 1e-7) out.add(k); });
    return out;
  }

  /* ================= 10. projetos antigos: das faces para o grafo ================= */
  // mesmo plano: [{n, d, u, v, A:[faces], B:[faces]}]
  function byPlane(sets) {
    const out = [];
    sets.forEach((S, k) => S.forEach(f => {
      let p = out.find(q => V3.dot(q.n, f.n) > 1 - 1e-7 && Math.abs(q.d - V3.dot(q.n, f.p[0])) < 3e-5); if (!p) { const {u, v} = K.basis(f.n); p = {n: f.n, d: V3.dot(f.n, f.p[0]), u, v, s: sets.map(() => [])}; out.push(p); }
      p.s[k].push(f);
    }));
    return out;
  }
  // as faces A (antigas) e B (novas) cobrem exatamente o mesmo? Devolve Map face nova → face antiga, ou null se houver diferenças
  function sameSkin(A, B, loose) {
    const map = new Map();
    for (const pl of byPlane([A, B])) {
      const to2 = p => [V3.dot(p, pl.u), V3.dot(p, pl.v)], polys = [], who = [];
      pl.s.forEach((S, k) => S.forEach(f => f.L.forEach(L => { polys.push({pts: L.map(to2)}); who.push([k, f]); })));
      const R = arrange(polys), ar = new Float64Array(R.ncell);
      R.E.forEach(e => { const p = R.P[e.a], q = R.P[e.b], c = (p[0] * q[1] - q[0] * p[1]) / 2; ar[e.l] += c; ar[e.r] -= c; });
      for (let c = 1; c < R.ncell; c++) {
        if (ar[c] < 1e-6) continue; const w = new Map(); if (!R.cov[c]) return null;
        R.cov[c].forEach((x, i) => { if (x) w.set(who[i][1], (w.get(who[i][1]) || 0) + x); });
        const a = [], b = []; w.forEach((x, f) => { if (x) (A.has(f) ? a : b).push(f); }); if (a.length !== b.length || a.length > 1) return null;
        if (a.length) { const z = map.get(b[0]); if (z && z !== a[0] && !(loose && z.f.c === a[0].f.c && z.f.mat === a[0].f.mat)) return null; map.set(b[0], a[0]); }
      }
    }
    return map;
  }
  const faceRec = (f, at) => { const L = K.loopsOf(f).map(l => l.map(at)), v = {v: L[0]}; return {f, L, p: L[0], n: K.newell(v, L[0].map((x, i) => i))}; };
  // paredes de uma peça a partir dos contornos do topo: pares de lados paralelos com material no meio
  function runsOf(loops) {
    const E = [];
    loops.forEach(L => { const n = L.length, P = L.filter((p, i) => { const a = L[(i - 1 + n) % n], b = L[(i + 1) % n], x1 = p[0] - a[0], y1 = p[1] - a[1], x2 = b[0] - p[0], y2 = b[1] - p[1]; return Math.abs(x1 * y2 - y1 * x2) > 3e-6 * (Math.hypot(x1, y1) + Math.hypot(x2, y2)); }); P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 1e-5) E.push({a, b, l, x: (b[0] - a[0]) / l, y: (b[1] - a[1]) / l}); }); });
    const inn = p => { let c = false; for (const L of loops) if (inPoly(p, L)) c = !c; return c; }, R = [];
    for (const e of E) {
      if (e.x < -1e-9 || (Math.abs(e.x) <= 1e-9 && e.y < 0)) continue;             // cada par uma vez
      for (const f of E) {
        if (e.x * f.x + e.y * f.y > -1 + 1e-7) continue; const t = (f.a[0] - e.a[0]) * -e.y + (f.a[1] - e.a[1]) * e.x; if (!(t > 0.019 && t < 1.01)) continue;
        const at = p => (p[0] - e.a[0]) * e.x + (p[1] - e.a[1]) * e.y, u0 = Math.max(0, at(f.b)), u1 = Math.min(e.l, at(f.a)); if (u1 - u0 < 1e-3) continue;
        const pt = (u, k) => [e.a[0] + e.x * u - e.y * k, e.a[1] + e.y * u + e.x * k];
        if (![0.1, 0.5, 0.9].every(k => inn(pt((u0 + u1) / 2, t * k)))) continue;
        // os mesmos dois planos: junta ao troço que já existe se o meio for cheio
        const o = pt(0, t / 2), c = -o[0] * e.y + o[1] * e.x, s0 = o[0] * e.x + o[1] * e.y;
        R.push({x: e.x, y: e.y, t, c, u0: s0 + u0, u1: s0 + u1});
      }
    }
    R.sort((p, q) => p.u0 - q.u0); const out = [];
    for (const r of R) {
      const p = out.find(q => q.x * r.x + q.y * r.y > 1 - 1e-7 && Math.abs(q.c - r.c) < 2e-5 && Math.abs(q.t - r.t) < 2e-5 && (() => { if (r.u0 <= q.u1 + 1e-4) return true; for (let u = q.u1 + 1e-3; u < r.u0; u += 0.05) if (!inn([u * r.x - r.c * r.y, u * r.y + r.c * r.x])) return false; return true; })());
      if (p) p.u1 = Math.max(p.u1, r.u1); else out.push(Object.assign({}, r));
    }
    return out.filter(r => r.u1 - r.u0 > r.t * 0.999);
  }
  function adoptPiece(m, comp, y0, inner, loose) {
    return op(m, g => {
      const A = comp.map(i => faceRec(m.f[i], j => m.v[j])), tops = new Map(), lint = [], ups = [];
      for (const r of A) {
        if (Math.abs(r.n[1]) < 1e-6) continue; if (Math.abs(r.n[1]) < 1 - 1e-6) stop('não é parede');
        const y = r.p[0][1], z = r.L.map(L => L.map(p => [p[0], -p[2]])), xs = z[0].map(p => p[0]), ys = z[0].map(p => p[1]);
        r.y = y; r.z = z; r.c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
        if (r.n[1] > 0) ups.push(r); else if (y > y0 + 1e-6) lint.push(r);
      }
      const near = (a, b) => Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < 1e-4;
      const hole = lint.map(l => { const s = ups.filter(u => u.y < l.y && near(u, l)).sort((a, b) => b.y - a.y)[0]; if (s) s.sill = true; return {l, y0: s ? s.y : y0, y1: l.y}; });
      ups.forEach(u => { if (!u.sill) (tops.get(r6(u.y)) || tops.set(r6(u.y), []).get(r6(u.y))).push(u); });
      if (!tops.size || tops.size > 8) stop('não é parede');
      const runs = [];
      // topos partidos em várias faces: as arestas comuns anulam-se
      const union = l => { if (l.length < 2) return l.flatMap(u => u.z); const id = new Map(), P = [], nx = new Map(), ix = p => { const k = r6(p[0]) + ',' + r6(p[1]); let i = id.get(k); if (i === undefined) { i = P.length; id.set(k, i); P.push(p); } return i; };
        l.forEach(u => u.z.forEach(L => { const I = L.map(ix); I.forEach((a, i) => { const b = I[(i + 1) % I.length], q = nx.get(b), j = q ? q.indexOf(a) : -1; if (j >= 0) q.splice(j, 1); else if (nx.has(a)) nx.get(a).push(b); else nx.set(a, [b]); }); })); return (trace(nx, i => P[i]) || []).map(L => L.map(i => P[i])); };
      tops.forEach((l, y) => runsOf(union(l)).forEach(r => runs.push(Object.assign(r, {h: r6(y - y0)}))));
      if (!runs.length || runs.length > 300) stop('não é parede');
      const P = (r, u) => [u * r.x - r.c * r.y, u * r.y + r.c * r.x];
      runs.forEach(r => { r.al = 'center'; });
      if (inner) {
        // 2.ª tentativa: o eixo das paredes de fora na face interior (é como as plantas da app as desenhavam)
        const T = [...tops.values()].flat().flatMap(u => u.z), big = T.slice().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0], solid2 = p => T.reduce((c, L) => inPoly(p, L) ? !c : c, false), room = p => inPoly(p, big) && !solid2(p);
        runs.forEach(r => { const sd = k => [0.2, 0.35, 0.5, 0.65, 0.8].filter(z => { const p = P(r, r.u0 + (r.u1 - r.u0) * z); return room([p[0] - r.y * k, p[1] + r.x * k]); }).length, l = sd(r.t / 2 + 0.02), q = sd(-r.t / 2 - 0.02); if (l && !q) { r.al = 'right'; r.c += r.t / 2; } else if (q && !l) { r.al = 'left'; r.c -= r.t / 2; } });
      }
      const ends = runs.map(r => [r.u0, r.u1]);
      runs.forEach((r, i) => [0, 1].forEach(k => {
        const u = k ? r.u1 : r.u0; let best = null;
        runs.forEach((q, j) => {
          if (i === j) return; const s = r.x * q.y - r.y * q.x; if (Math.abs(s) < 0.08) return;
          const co = Math.abs(r.x * q.x + r.y * q.y), w = (r.c * (r.x * q.x + r.y * q.y) - q.c) / s;    // cruzamento dos dois eixos, ao longo de r
          const X = P(r, w), v = X[0] * q.x + X[1] * q.y, kq = q.al === 'center' ? 0.5 : 1, kr = r.al === 'center' ? 0.5 : 1, gr = (q.t * kq + r.t * kr * co) / Math.abs(s) + 2e-3, gq = (r.t * kr + q.t * kq * co) / Math.abs(s) + 2e-3;
          if (Math.abs(w - u) > gr || v < q.u0 - gq || v > q.u1 + gq) return;
          if (!best || Math.abs(w - u) < Math.abs(best - u)) best = w;
        });
        if (best != null) ends[i][k] = best;
      }));
      const ctx = newCtx({dup: 'drop'}), r3 = p => [r9(p[0]), r9(0 - p[1])], had = new Set(Object.keys(g.s));
      runs.forEach((r, i) => { if (ends[i][1] - ends[i][0] < 0.01) return; insert(g, r3(P(r, ends[i][0])), r3(P(r, ends[i][1])), {y: r6(y0), h: r.h, t: r6(r.t), al: r.al, c: COLOR}, ctx); });
      ctx.org.clear();                                                               // nada disto existia: não há de quem herdar
      const mine = Object.keys(g.s).filter(id => !had.has(id)), S = segArr(g, mine);
      const cuts = (m.inst || []).filter(it => m.defs[it.def] && m.defs[it.def].cut).map(it => { const d = m.defs[it.def], c = d.cut, b = boxOf(d), p = M4.applyToPoint(it.T, [0, (c.sill || 0) + c.h / 2, b ? (b[0][2] + b[1][2]) / 2 : 0]); return {it, p}; });
      hole.forEach(({l, y0: a, y1: b}) => {
        const s = S.find(q => inPoly(l.c, rect(q, 1e-4)) && (() => { const v = vec(g, g.s[q.id]), F = l.z[0].map(p => (p[0] - q.ax) * -v.y + (p[1] - q.ay) * v.x); return Math.abs(Math.max(...F) - Math.min(...F) - q.t) < 1e-4; })()); if (!s) stop('vão por reconhecer');
        const v = vec(g, g.s[s.id]), U = l.z[0].map(p => (p[0] - s.ax) * v.x + (p[1] - s.ay) * v.y), d = Math.min(...U), w = Math.max(...U) - d, o = {d: r9(d), w: r9(w), h: r9(b - a), sill: r9(a - y0)};
        const hit = cuts.find(q => !q.used && Math.abs((q.p[0] - l.c[0]) * v.x + (-q.p[2] - l.c[1]) * v.y) < 0.02 && Math.abs((q.p[0] - l.c[0]) * -v.y + (-q.p[2] - l.c[1]) * v.x) < s.t / 2 + 0.3 && Math.abs(q.p[1] - (a + b) / 2) < 0.02);
        if (hit) { hit.used = true; o.i = hit.it.id; } const t = g.s[s.id]; (t.o = t.o || []).push(o);
      });
      // prova: o sólido gerado tem de cobrir exatamente as mesmas faces
      const G = build(g), B = [], back = new Map(), cl = new Set(mine.map(id => G.of.get(id).c));
      cl.forEach(c => { if (c.ids.some(id => had.has(id))) stop('toca noutra parede'); c.res.faces.forEach(f => { const r = faceRec(f, i => c.res.verts[i]); B.push(r); back.set(f, r); }); });
      const map = sameSkin(new Set(A), new Set(B), loose); if (!map || map.size !== B.length) stop('a forma não coincide');
      // cor da peça = a mais usada; o resto fica nas faces
      const area1 = new Map(); A.forEach(r => { const k = r.f.c; area1.set(k, (area1.get(k) || 0) + 1); }); const main = [...area1].sort((p, q) => q[1] - p[1])[0][0]; mine.forEach(id => { g.s[id].c = main; });
      const before = new Set(Object.keys(m.w ? m.w.rooms : {}));
      commit(m, g, {take: comp.map(i => m.f[i]), carry: false, skin: f => { const o = map.get(back.get(f)); return o ? {c: o.f.c, mat: o.f.mat} : null; }, floors: () => {}});
      // o chão que já lá estava passa a ser o das divisões
      const R = Object.keys(g.rooms).filter(id => !before.has(id) || !m.f.some(f => f.fr === id)).map(id => ({id, r: G.rooms.find(q => q.key === g.rooms[id].k)})).filter(x => x.r);
      m.f = m.f.map(f => {
        if (f.w || f.fr || Math.abs(m.v[f.o[0]][1] - y0) > 1e-6 || !isFloorAt(m, f, y0)) return f; const P2 = f.o.map(i => [m.v[i][0], -m.v[i][2]]), q = K.interiorPoint(P2, (f.h || []).map(L => L.map(i => [m.v[i][0], -m.v[i][2]]))); if (!q) return f;
        const x = R.find(z => inRoom(z.r, [q[0], -q[1]]) && f.o.every(i => inPoly([m.v[i][0], -m.v[i][2]], z.r.P) || z.r.o.some((a, k) => K.segParam(m.v[i], a, z.r.o[(k + 1) % z.r.o.length]).d < 1e-4))); return x ? Object.assign({}, f, {fr: x.id}) : f;
      });
      return {segs: mine};
    });
  }
  /* o projeto passou por uma versão antiga da app, que tirou as etiquetas: se as faces ainda são as do grafo guardado (w.old), voltam a ligar-se */
  function relink(m) {
    const o = m.w && m.w.old; if (!o) return 0;
    const g = {n: o.n, s: {}, rooms: m.w.rooms, q: m.w.q || 1}; for (const k in o.s) g.s[k] = Object.assign({}, o.s[k]);
    const done = r => { const w = Object.assign({}, m.w); delete w.old; m.w = Object.assign(w, r); };
    const A = safe(() => build(g), null); if (!A) { done(); return 0; }
    const at = i => m.v[i], H = new Map(), take = new Map(); m.f.forEach(f => { if (!f.w) { const k = facesSig([f], at); (H.get(k) || H.set(k, []).get(k)).push(f); } });
    const ids = new Set();
    A.list.forEach(c => { const got = []; for (const f of c.res.faces) { const l = H.get(facesSig([f], i => c.res.verts[i])), x = l && l.pop(); if (!x) { got.forEach(([y, , k]) => H.get(k).push(y)); return; } got.push([x, {w: c.res.segs[f.s].id, ws: f.ws}, facesSig([x], at)]); } got.forEach(([x, t]) => take.set(x, t)); c.ids.forEach(i => ids.add(i)); });
    if (!ids.size) { done(); return 0; }
    const s = {}, n = {}; ids.forEach(i => { s[i] = g.s[i]; const r = A.of.get(i); s[i].g = r.c.res.sig[r.i]; n[s[i].a] = o.n[s[i].a]; n[s[i].b] = o.n[s[i].b]; });
    const w = {n, s, rooms: Object.assign({}, m.w.rooms), q: g.q}, R = build(w).rooms;
    R.forEach(r => { r.c = r.c || centre(r); let id = Object.keys(w.rooms).find(k => w.rooms[k].k === r.key); if (!id) { id = newId(w, 'r'); w.rooms[id] = {k: r.key, c: r.c, y: r.y}; } const h = [0, 0, 0];[r.o, ...r.h].forEach(L => loopSig(L, p => p, h)); (H.get(sigStr(h)) || []).forEach(f => take.set(f, {fr: id})); });
    for (const k in w.rooms) if (!w.rooms[k].v && !R.some(r => r.key === w.rooms[k].k) && !w.rooms[k].name) delete w.rooms[k];
    m.f = m.f.map(f => take.has(f) ? Object.assign({}, f, take.get(f)) : f); m.w = w;
    return ids.size;
  }
  function adopt(m) {
    if (!m || !Array.isArray(m.v) || !Array.isArray(m.f)) return {ok: false, reason: 'Não há desenho aberto.', adopted: 0};
    return safe(() => {
      const wasSmart = !!(m.w && m.w.old), linked = relink(m), N = m.f.map(f => f.w ? null : K.faceNormal(m, f)), ys = new Set(); let adopted = linked, pieces = linked ? 1 : 0; const segs = [], skipped = [];
      m.f.forEach((f, i) => { if (N[i] && N[i][1] < -0.999999) ys.add(r6(m.v[f.o[0]][1])); });
      const todo = [], seenF = new Set();
      [...ys].sort((a, b) => a - b).forEach(y0 => {
        const ok = m.f.map((f, i) => N[i] && !seenF.has(i) && !(N[i][1] > 0.999999 && Math.abs(m.v[f.o[0]][1] - y0) < 1e-6)), ef = new Map();
        m.f.forEach((f, i) => { if (ok[i]) eachEdge(f, (a, b) => { const k = ekey(a, b), l = ef.get(k); if (l) l.push(i); else ef.set(k, [i]); }); });
        const seen = new Set();
        m.f.forEach((f, i) => {
          if (!ok[i] || seen.has(i)) return; const c = [i], q = [i]; seen.add(i); let lo = Infinity;
          while (q.length) { const x = m.f[q.pop()]; K.loopsOf(x).forEach(L => L.forEach(v => { lo = Math.min(lo, m.v[v][1]); })); eachEdge(x, (a, b) => ef.get(ekey(a, b)).forEach(j => { if (!seen.has(j)) { seen.add(j); c.push(j); q.push(j); } })); }
          if (Math.abs(lo - y0) < 1e-6 && c.length >= 6 && c.length < 5000) { c.forEach(j => seenF.add(j)); todo.push({y0, f: c.map(j => m.f[j])}); }
        });
      });
      todo.forEach(p => { const at = new Map(m.f.map((f, i) => [f, i])), c = p.f.map(f => at.get(f)); if (c.some(i => i === undefined)) return; let r = adoptPiece(m, c, p.y0, false, wasSmart); if (!r.ok) { const r2 = adoptPiece(m, c, p.y0, true, wasSmart); if (r2.ok) r = r2; } if (r.ok) { pieces++; adopted += r.segs.length; segs.push(...r.segs); } else skipped.push(r.reason); });
      return {ok: true, adopted, pieces, segs, skipped};
    }, {ok: false, reason: 'Não consegui ler as paredes deste desenho.', adopted: 0});
  }

  const sw = {adopt, add, addPath, move, moveNode, setLength, set, remove, split, duplicate, segOfFace, info, rooms, nameRoom, list, faceRun, seams, lineOf: (m, id) => m && m.w && own(m.w.s, id) ? lineOf(m.w, id) : [], altered: (m, id) => safe(() => altered(m, m.w, id), false)};
  // para adopt.js e openings.js
  sw._ = {op, commit, build, empty, cloneW, newId, newCtx, insert, resolve, tidyNodes, Stop, stop, arrange, area, inPoly, eachEdge, ekey, r6, r9, offs, segArr, lineOf, fits, own, isFloorAt, facesSig, opFrame, openInst, closeInst, forget, kind, NODE, COLOR, nodeSegs, vec, trace, nest};
  K.sw = sw;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
