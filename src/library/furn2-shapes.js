/* Skretch Down — formas curvas para os modelos v2 (junta-se a Furn2.SHAPES). Os modelos continuam a ser JSON: dizem o nome da forma e as
   medidas em fórmulas; aqui só se faz a malha (triângulos quando o quadrilátero não é plano). Carregar depois de furn2.js.
     sup  [cx, [[y, meia largura, z atrás, z à frente, expoente]…], segmentos]  → anéis de superelipse empilhados (loiça, banheiras, taças)
     tubo [[[x, y, z]…], raio, lados, raio no fim?]                             → tubo por uma linha de pontos
     toro [eixo, cx, cy, cz, R, r, segmentos, lados]                            → anel (rodas, aros)
     loft [eixo, [[a, [[u, v]…]]…], tampas]                                     → secções ligadas ao longo de um eixo
     carro [parte, L, W, H, tipo]                                               → carroçarias originais, sem marca */
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports, F = node ? require('./furn2.js') : root.Furn2, S = F.SHAPES, PI = Math.PI;
  function push(g, V, L) { const b = g.v.length, z = n => (Math.abs(n) < 1e-14 ? 0 : n) + 0; V.forEach(p => g.v.push([z(p[0]), z(p[1]), z(p[2])])); L.forEach(o => { const q = o.filter((i, k) => { const a = V[i], c = V[o[(k + 1) % o.length]]; return Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) > 1e-6; }); if (new Set(q).size === q.length && q.length >= 3) g.f.push(Object.assign({o: q.map(i => i + b), h: []}, g.tag)); }); return g; }
  // une anéis com o mesmo número de pontos; vira tudo ao contrário se o volume sair negativo
  function skin(g, R, closed, capA, capB, flip) {
    const n = R[0].length, V = [].concat(...R), L = [], pl = (a, b, c, d) => { const p = V[a], q = V[b], r = V[c], s = V[d], u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1; return Math.abs((s[0] - p[0]) * N[0] + (s[1] - p[1]) * N[1] + (s[2] - p[2]) * N[2]) / l < 1e-7; };
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < (closed ? n : n - 1); j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = (i + 1) * n + (j + 1) % n, d = (i + 1) * n + j; if (pl(a, b, c, d)) L.push([a, b, c, d]); else L.push([a, b, c], [a, c, d]); }
    if (capA) L.push(Array.from({length: n}, (_, j) => n - 1 - j)); if (capB) L.push(Array.from({length: n}, (_, j) => (R.length - 1) * n + j));
    return push(g, V, flip ? L.map(o => o.slice().reverse()) : L);
  }
  S.sup = (g, a, o) => {
    const cx = a[0], seg = a[2] || 24, R = a[1].map(([y, hw, z0, z1, e]) => { const cz = (z0 + z1) / 2, hz = Math.max(1e-4, (z1 - z0) / 2), k = e >= 20 ? 0 : 2 / (e || 2); return Array.from({length: seg}, (_, j) => { const t = -j / seg * 2 * PI + (e >= 20 ? PI / seg : 0), c = Math.cos(t), s = Math.sin(t), f = x => (Math.abs(x) < 1e-9 ? 0 : Math.sign(x)) * Math.pow(Math.abs(x), k); return [cx + o[0] + f(c) * Math.max(hw, 1e-4), y + o[1], cz + o[2] + f(s) * hz]; }); });
    return skin(g, R, true, true, true, false);
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  S.tubo = (g, a, o) => {
    const P = a[0].map(p => [p[0] + o[0], p[1] + o[1], p[2] + o[2]]).filter((p, i, A) => !i || Math.hypot(...sub(p, A[i - 1])) > 1e-6), k = a[2] || 8, r0 = a[1], r1 = a[3] == null ? r0 : a[3]; if (P.length < 2 || r0 < 1e-5) return g; let u = null;
    const R = P.map((p, i) => { const d = nrm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])); u = u ? nrm(sub(u, d.map(x => x * (u[0] * d[0] + u[1] * d[1] + u[2] * d[2])))) : nrm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)); const w = cross(d, u), r = r0 + (r1 - r0) * i / (P.length - 1); return Array.from({length: k}, (_, j) => { const t = j / k * 2 * PI; return p.map((x, q) => x + (u[q] * Math.cos(t) + w[q] * Math.sin(t)) * r); }); });
    return skin(g, R, true, true, true, false);
  };
  S.toro = (g, a, o) => {
    const ax = a[0], C = [a[1] + o[0], a[2] + o[1], a[3] + o[2]], n = a[6] || 24, k = a[7] || 8, E = ax === 'x' ? [[0, 1, 0], [0, 0, 1], [1, 0, 0]] : ax === 'y' ? [[0, 0, 1], [1, 0, 0], [0, 1, 0]] : [[1, 0, 0], [0, 1, 0], [0, 0, 1]], V = [], L = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const t = i / n * 2 * PI, s = j / k * 2 * PI, R = a[4] + a[5] * Math.cos(s); V.push(C.map((c, q) => c + (E[0][q] * Math.cos(t) + E[1][q] * Math.sin(t)) * R + E[2][q] * a[5] * Math.sin(s))); }
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = (j + 1) % k, m = (i + 1) % n; L.push([i * k + j, m * k + j, m * k + q], [i * k + j, m * k + q, i * k + q]); }
    return push(g, V, L);
  };
  S.loft = (g, a, o) => { const ax = a[0], M = ax === 'x' ? (u, v, t) => [t, v, u] : ax === 'y' ? (u, v, t) => [u, t, v] : (u, v, t) => [u, v, t]; const R = a[1].map(([t, P]) => P.map(p => { const q = M(p[0], p[1], t); return [q[0] + o[0], q[1] + o[1], q[2] + o[2]]; })); return skin(g, R, true, a[2] !== false, a[2] !== false, ax === 'z' ? false : true); };

  /* ================= carros =================
     Perfil lateral em frações do comprimento (z: 0 trás … 1 frente) e metros de altura, para um carro de L × W × H.
     cap = linha de cintura/capot; gh = vidros (z e altura); cada tipo é um desenho nosso. */
  const TYPES = {
    pequeno: {r: 0.3, ax: [0.165, 0.83], clear: 0.17, belt: [[0, 0.58], [0.015, 0.84], [0.08, 0.93], [0.4, 0.95], [0.7, 0.94], [0.77, 0.905], [0.9, 0.83], [0.96, 0.755], [0.99, 0.65], [1, 0.47]], gh: [[0.035, 0.9], [0.085, 1.37], [0.2, 1.475], [0.42, 1.5], [0.56, 1.45], [0.76, 0.9]], pil: [0.11, 0.4, 0.62], tail: 0.045, h0: 1.5},
    carrinha: {r: 0.325, ax: [0.18, 0.825], clear: 0.16, belt: [[0, 0.56], [0.012, 0.82], [0.06, 0.92], [0.4, 0.93], [0.66, 0.92], [0.73, 0.885], [0.9, 0.805], [0.965, 0.725], [0.991, 0.62], [1, 0.46]], gh: [[0.02, 0.88], [0.1, 1.33], [0.2, 1.42], [0.42, 1.455], [0.55, 1.41], [0.725, 0.895]], pil: [0.14, 0.33, 0.49], tail: 0.03, h0: 1.455},
    suv: {r: 0.365, ax: [0.18, 0.815], clear: 0.21, belt: [[0, 0.66], [0.012, 0.95], [0.06, 1.05], [0.4, 1.07], [0.68, 1.06], [0.74, 1.035], [0.91, 0.97], [0.968, 0.885], [0.992, 0.75], [1, 0.54]], gh: [[0.03, 1.02], [0.09, 1.52], [0.2, 1.645], [0.42, 1.68], [0.555, 1.63], [0.735, 1.03]], pil: [0.12, 0.37, 0.58], tail: 0.04, h0: 1.68},
    furgao: {r: 0.35, ax: [0.2, 0.8], clear: 0.2, belt: [[0, 1.2], [0.004, 1.24], [0.03, 1.26], [0.5, 1.26], [0.8, 1.24], [0.865, 1.16], [0.95, 1.02], [0.98, 0.88], [0.994, 0.72], [1, 0.5]], gh: [[0.004, 1.2], [0.014, 2.16], [0.1, 2.26], [0.5, 2.28], [0.7, 2.2], [0.865, 1.18]], pil: [0.62], tail: 0.012, h0: 2.28, box: 0.56}
  };
  const lerpAt = (P, t) => { if (t <= P[0][0]) return P[0][1]; for (let i = 0; i + 1 < P.length; i++) if (t <= P[i + 1][0]) { const a = P[i], b = P[i + 1], k = (t - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * k; } return P[P.length - 1][1]; };
  S.carro = (g, a, o) => {
    const part = a[0], L = a[1] - 0.034, W = a[2], H = a[3], T = TYPES[a[4]] || TYPES.pequeno, sy = (H - 0.012) / T.h0, Z = t => (t - 0.5) * L + o[2], Y = y => y * sy + o[1], hw = W / 2, nose = t => 1 - 0.13 * Math.pow(Math.max(0, (t - 0.86) / 0.14), 2.6) - 0.09 * Math.pow(Math.max(0, (0.08 - t) / 0.08), 2);
    const add = (R, A, B2) => skin(g, R, true, A !== false, B2 !== false, false), mir = P => P.concat(P.slice().reverse().filter(p => p[0] > 1e-9).map(p => [-p[0], p[1]]));
    if (part === 'corpo') {
      const Zs = [0, 0.005, 0.025, 0.08, 0.27, 0.5, 0.68, 0.76, 0.86, 0.92, 0.96, 0.98, 0.992, 1];
      return add(Zs.map(t => { const top = Y(lerpAt(T.belt, t)), end = t < 0.5 ? Math.max(0, 1 - t / 0.03) : Math.max(0, 1 - (1 - t) / 0.03), bot = Y(T.clear) + 0.16 * end, w = hw * nose(t) * (1 - 0.05 * end), h = top - bot, z = Z(t); return mir([[0, bot], [w * 0.9, bot], [w * 0.985, bot + h * 0.14], [w, bot + h * 0.45], [w * 0.965, bot + h * 0.84], [w * 0.85, top - 0.012], [0, top]]).map(p => [p[0] + o[0], p[1], z]); }));
    }
    const gy = (t, ins) => { const y = lerpAt(T.gh, t); return Y(y) - ins; }, base = t => Y(lerpAt(T.belt, t)) - 0.03, tb = t => 0.915 - 0.03 * Math.abs(t - 0.4), roofW = (t, y) => { const k = Math.max(0, Math.min(1, (y - Y(T.gh[0][1])) / (Y(T.h0) - Y(T.gh[0][1])))); return hw * nose(t) * (tb(t) - (T.box ? 0.07 : 0.2) * k * (0.6 + 0.4 * k)); };
    const span = [T.gh[0][0], T.gh[T.gh.length - 1][0]], sec = (t, top, bot, inx) => { const wb = roofW(t, bot) + inx, wt = roofW(t, top) + inx, m = (top + bot) / 2, wm = roofW(t, m) + inx; return mir([[0, bot], [wb, bot], [wm, m], [wt, top - 0.028], [wt * 0.93, top - 0.008], [0, top]]).map(p => [p[0] + o[0], p[1], Z(t)]); };
    const st = (a0, a1, n) => Array.from({length: n + 1}, (_, i) => a0 + (a1 - a0) * i / n), knots = T.gh.map(p => p[0]).slice(1, -1);
    if (part === 'vidros') { const A = [...new Set([...st(span[0] + 0.003, span[1] - 0.003, 3), ...knots])].sort((x, y) => x - y); return add(A.map(t => sec(t, Math.max(base(t) + 0.02, gy(t, 0.004)), base(t), 0))); }
    if (part === 'tejadilho') {   // tejadilho, montantes e pilares por cima dos vidros
      const a0 = T.gh[1][0] - (T.box ? 0.006 : 0.012), a1 = T.gh[T.gh.length - 2][0] + 0.012, A = [...new Set([a0, ...knots.filter(k => k > a0 + 0.004 && k < a1 - 0.004), a1])].sort((x, y) => x - y).filter((x, i, B) => !i || x - B[i - 1] > 0.004);
      add(A.map(t => { const top = gy(t, -0.012), bot = top - 0.075, w = t2 => roofW(t, t2) + 0.012; return mir([[0, bot], [w(bot), bot], [w(top - 0.03), top - 0.032], [roofW(t, top) * 0.93, top - 0.004], [0, top]]).map(p => [p[0] + o[0], p[1], Z(t)]); }));
      const bar = (t0, t1, w0, dt) => { const y0 = base(t0) - 0.01, y1 = gy(t1, 0.03); if (y1 - y0 < 0.05) return; for (const s of [-1, 1]) { const q = (t, y, i) => [o[0] + s * (roofW(t, y) + i), y, Z(t)], n = 2, R = []; for (let i = 0; i <= n; i++) { const k = i / n, t = t0 + (t1 - t0) * k, y = y0 + (y1 - y0) * k, w = w0 / L, P = [q(t - w, y, 0.012), q(t + w, y, 0.012), q(t + w, y, -0.03), q(t - w, y, -0.03)]; R.push(s > 0 ? P : P.reverse()); } skin(g, R, true, true, true, true); } void dt; };
      T.pil.forEach(p => bar(p, p, 0.035)); bar(T.gh[T.gh.length - 1][0] - 0.012, T.gh[T.gh.length - 2][0] - 0.002, 0.036); bar(T.gh[0][0] + 0.012, T.gh[1][0] + 0.006, T.box ? 0.05 : 0.05);
      if (T.box) add([span[0] - 0.003, ...st(span[0] + 0.004, T.box + 0.06, 5), ...knots.filter(k => k < T.box)].sort((x, y) => x - y).map(t => { const q = Math.max(span[0], t); return sec(q, gy(Math.max(q, T.gh[1][0]), -0.012), base(Math.max(q, 0.02)) - 0.02, 0.012).map(p => [p[0], p[1], Z(t)]); }));
      return g;
    }
    const wheel = fn => T.ax.forEach(t => [-1, 1].forEach(s => fn(s, Z(t), T.r * Math.min(1.08, sy))));
    const disc = (s, z, y, r, x0, x1, n, lo) => { const c = Array.from({length: n}, (_, j) => j / n * 2 * PI), P = x => c.map(t => [o[0] + s * x, lo == null ? y + r * Math.sin(t) : Math.max(lo, y + r * Math.sin(t)), z + r * Math.cos(t)]), R = [P(x0), P(x1)]; return skin(g, s > 0 ? R : R.map(q => q.slice().reverse()), true, true, true, true); };
    if (part === 'cavas') { wheel((s, z, r) => disc(s, z, r + o[1] + 0.012, r + 0.05, hw * 0.8, hw * 0.998, 16, Y(T.clear) - 0.01)); return g; }
    if (part === 'pneus') { wheel((s, z, r) => { const c = Array.from({length: 16}, (_, j) => j / 16 * 2 * PI), P = (x, q) => c.map(t => [o[0] + s * x, r + o[1] + q * Math.sin(t), z + q * Math.cos(t)]), R = [P(hw * 0.74, r), P(hw - 0.008, r), P(hw + 0.006, r * 0.93), P(hw + 0.004, r * 0.66)]; skin(g, s > 0 ? R : R.map(q => q.slice().reverse()), true, true, true, true); }); return g; }
    if (part === 'jantes') { wheel((s, z, r) => { const y = r + o[1], q = r * 0.66; disc(s, z, y, q * 0.24, hw * 0.8, hw + 0.012, 6); for (let i = 0; i < 5; i++) { const t = i / 5 * 2 * PI + PI / 2, u = [Math.sin(t), Math.cos(t)], n = [-u[1], u[0]], w = q * 0.17, pt = (d, e, x) => [o[0] + s * x, y + u[0] * d + n[0] * e, z + u[1] * d + n[1] * e], R = [[hw - 0.03, 1], [hw + 0.01, 0.8]].map(([x, k]) => [pt(q * 0.12, -w * k, x), pt(q * 0.98, -w * k * 0.8, x), pt(q * 0.98, w * k * 0.8, x), pt(q * 0.12, w * k, x)]); skin(g, s > 0 ? R : R.map(p => p.slice().reverse()), true, true, true, true); }
      const c = Array.from({length: 16}, (_, j) => j / 16 * 2 * PI), P = (x, k) => c.map(t => [o[0] + s * x, y + k * Math.sin(t), z + k * Math.cos(t)]), R = [P(hw - 0.02, q), P(hw + 0.009, q), P(hw + 0.009, q * 0.88), P(hw - 0.05, q * 0.86)]; skin(g, s > 0 ? R : R.map(p => p.slice().reverse()), true, false, false, true); }); return g; }
    // caixas pequenas assentes na frente/traseira: [t, y0, y1, x0, x1]
    const patch = (t0, y0, y1, x0, x1, dir, out) => { const N = 3; for (const s of x0 ? [-1, 1] : [0]) { const V = [], F1 = [], a = x0 ? x0 : -x1, n = x0 ? N : 2 * N; for (let i = 0; i <= n; i++) for (const y of [y0, y1]) { const x = a + (x1 - a) * i / n; V.push([o[0] + (s || 1) * x, Y(y), edgeZ(dir, Math.abs(x), Y(y)) + dir * out]); } for (let i = 0; i < n; i++) { const q = [2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1], f = ((s || 1) > 0) === (dir > 0) ? q : q.reverse(); F1.push([f[0], f[1], f[2]], [f[0], f[2], f[3]]); } push(g, V, F1); } };
    // z da carroçaria na ponta, à altura y e largura x (procura nas secções)
    const edgeZ = (dir, x, y) => { let best = null; for (let i = 0; i <= 320; i++) { const t = dir > 0 ? 1 - i / 320 * 0.16 : i / 320 * 0.16, end = t < 0.5 ? Math.max(0, 1 - t / 0.03) : Math.max(0, 1 - (1 - t) / 0.03), top = Y(lerpAt(T.belt, t)), bot = Y(T.clear) + 0.16 * end, w = hw * nose(t) * (1 - 0.05 * end); if (y <= top - 0.01 && y >= bot && x <= w * 0.95) { best = t; break; } } return Z(best == null ? (dir > 0 ? 0.9 : 0.08) : best); };
    const bh = T.belt[0][1], fh = lerpAt(T.belt, 0.965);
    if (part === 'farois') { patch(1, fh - 0.17, fh - 0.06, hw * 0.52, hw * 0.88, 1, 0.012); return g; }
    if (part === 'traseiros') { patch(0, bh + (T.box ? -0.36 : 0.02), bh + (T.box ? -0.02 : 0.2), hw * (T.box ? 0.8 : 0.6), hw * 0.9, -1, 0.012); return g; }
    if (part === 'grelha') { patch(1, T.clear + 0.13, T.clear + 0.25, 0, hw * 0.62, 1, 0.01); patch(1, fh - 0.15, fh - 0.1, 0, hw * 0.5, 1, 0.008); patch(0, T.clear + 0.1, T.clear + 0.2, 0, hw * 0.74, -1, 0.012); for (const s of [-1, 1]) { const y0 = Y(T.clear) + 0.005, z0 = Z(T.ax[0]) + T.r + 0.1, z1 = Z(T.ax[1]) - T.r - 0.1, x0 = hw * 0.8, x1 = hw * 0.985; const A = [[x0, y0 - 0.02], [x1, y0 - 0.02], [x1, y0 + 0.06], [x0, y0 + 0.06]].map(p => [o[0] + s * p[0], p[1]]), P = s > 0 ? A : A.reverse(); skin(g, [P.map(p => [p[0], p[1], z0]), P.map(p => [p[0], p[1], z1])], true, true, true, false); } return g; }
    if (part === 'matricula') { patch(1, T.clear + 0.27, T.clear + 0.37, 0, 0.26, 1, 0.016); patch(0, bh - (T.box ? 0.5 : 0.14), bh - (T.box ? 0.4 : 0.04), 0, 0.26, -1, 0.016); return g; }
    if (part === 'espelhos') { const t = T.gh[T.gh.length - 1][0] - 0.055, y = base(t) + 0.1; for (const s of [-1, 1]) { const x = hw * 0.9, P = [[x, y - 0.05], [x + 0.17, y - 0.06], [x + 0.18, y + 0.07], [x + 0.02, y + 0.08]].map(p => [o[0] + s * p[0], p[1]]), Q = s > 0 ? P : P.reverse(); skin(g, [Q.map(p => [p[0], p[1], Z(t) - 0.05]), Q.map(p => [p[0], p[1], Z(t) + 0.06])], true, true, true, false); } return g; }
    if (part === 'juntas') {   // linhas das portas e puxadores: tiras finas na chapa
      const xs = (t, y) => { const top = Y(lerpAt(T.belt, t)), bot = Y(T.clear), k = (y - bot) / (top - bot), P = [[0, 0.9], [0.14, 0.985], [0.45, 1], [0.84, 0.965], [1, 0.85]]; return hw * nose(t) * lerpAt(P, k); };
      const strip = (Q, w) => { for (const s of [-1, 1]) { const R = Q.map(([t, y, dx, dy]) => { const p = (k, e) => [o[0] + s * (xs(t + k * dx * w / L, y + k * dy * w) + e), y + k * dy * w, Z(t + k * dx * w / L)], P = [p(-1, 0.004), p(1, 0.004), p(1, -0.01), p(-1, -0.01)]; return s > 0 ? P : P.reverse(); }); skin(g, R, true, true, true, true); } };
      const doors = T.box ? [T.box + 0.055, 0.8] : [T.pil[1], T.pil[2] + 0.115].concat(T.pil[0] + 0.09), y0 = Y(T.clear) + 0.08; doors.forEach(t => { const y1 = Y(lerpAt(T.belt, t)) - 0.05; strip([0, 0.45, 0.84, 1].map(k => [t, y0 + (y1 - y0) * k, 1, 0]), 0.005); });
      (T.box ? [0.66] : [T.pil[1] + 0.03, T.pil[0] + 0.12]).forEach(t => { const y = Y(lerpAt(T.belt, t)) - 0.15; strip([[t, y - 0.012, 1, 0], [t, y + 0.012, 1, 0]], 0.075); }); return g; }
    return g;
  };
  S.carro.TYPES = TYPES;
  if (node) module.exports = S;
})(typeof window !== 'undefined' ? window : this);
