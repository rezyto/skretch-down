/* Skretch Down — peças sólidas para telhados, escadas e guardas (K.solids).
   Um «construtor» junta faces por peça e devolve uma definição no formato da mobília v2 (geo + parts + slots), para que a cena,
   a exportação e a fábrica de materiais as tratem como qualquer outro objeto. Plano do chão em (x, y = −z), anti-horário visto de cima. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('./smartwalls.js') : root.Kernel;
  const V3 = K.v3, r6 = x => { const r = Math.round(x * 1e6) / 1e6; return r === 0 ? 0 : r; }, r5 = x => { const r = Math.round(x * 1e5) / 1e5; return r === 0 ? 0 : r; };
  const to3 = (p, h) => [p[0], h, -p[1]];
  const area = L => { let s = 0; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  const inPoly = (p, L) => { let c = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

  /* materiais das peças: id da fábrica de materiais + cor plana (para a miniatura, o OBJ e as versões antigas) */
  const MATS = {
    'telha': {name: 'Telha', c: '#b9623f'}, 'telha-preta': {name: 'Antracite', c: '#4b4c4f'}, 'ardosia': {name: 'Ardósia', c: '#4c5157'}, 'zinco': {name: 'Zinco', c: '#7f868b'},
    'carvalho': {name: 'Carvalho', c: '#b8895a'}, 'nogueira': {name: 'Nogueira', c: '#7d5639'}, 'betao': {name: 'Betão', c: '#b4b2ad'}, 'metal-preto': {name: 'Aço preto', c: '#2b2c2f'}, 'inox': {name: 'Inox', c: '#b9bcc0'},
    'vidro': {name: 'Vidro', c: '#bcd9e8'}, 'reboco': {name: 'Reboco', c: '#f1ede3'}, 'gravilha': {name: 'Godo', c: '#bab4a8'}, 'marmore': {name: 'Mármore', c: '#e9e6e0'}, 'tinta-branca': {name: 'Branco', c: '#f4f2ec'}, 'tijoleira': {name: 'Tijoleira', c: '#b9704b'}, 'lajeta': {name: 'Lajeta', c: '#bdb9b0'}
  };
  const colorOf = mat => (MATS[mat] || {}).c || '#d9d4c8';

  function builder(slots) {
    const v = [], f = [], parts = [], S = {}; let cur = null, map = new Map();
    for (const k in slots) { const s = slots[k] || 'reboco'; S[k] = typeof s === 'string' ? {mat: s, tint: colorOf(s)} : Object.assign({tint: colorOf(s.mat)}, s); }
    const B = {
      v, f, parts, slots: S,
      // começa uma peça: os vértices só se soldam dentro dela
      part(key, slot, o) { B.end(); o = o || {}; cur = {key, slot, f0: f.length, role: o.role || slot, grain: o.grain || 'x', uv: o.uv || null}; map = new Map(); return B; },
      end() { if (cur && f.length > cur.f0) { const p = [cur.key, cur.f0, f.length, cur.role, cur.slot, cur.grain]; if (cur.uv) p.push(cur.uv.map(x => Math.round(x * 1e6) / 1e6)); parts.push(p); } cur = null; return B; },
      vert(p) { const q = [r5(p[0]), r5(p[1]), r5(p[2])], k = q[0] + ',' + q[1] + ',' + q[2]; let i = map.get(k); if (i === undefined) { i = v.length; v.push(q); map.set(k, i); } return i; },
      // face com contorno em 3D (anti-horário visto de fora); h = furos
      face(L, h) {
        const clean = P => { const o = P.map(B.vert).filter((x, i, a) => x !== a[(i + 1) % a.length]); return o.length > 1 && o[0] === o[o.length - 1] ? o.slice(0, -1) : o; };
        const o = clean(L); if (new Set(o).size < 3) return B;
        const s = S[cur.slot] || {}, g = {o, c: s.tint || '#d9d4c8'}, H = (h || []).map(clean).filter(x => x.length > 2); if (H.length) g.h = H; if (s.mat) g.mat = s.mat; f.push(g); return B;
      },
      quad(a, b, c, d) {   // quatro pontos: uma face se for plana, senão dois triângulos
        const n = V3.cross(V3.sub(b, a), V3.sub(c, a)), l = V3.len(n), off = l > 1e-9 ? Math.abs(V3.dot(V3.sub(d, a), n)) / l : 0;
        if (off < 2e-6 && l > 1e-9) B.face([a, b, c, d]); else B.face([a, b, c]).face([a, c, d]); return B;
      },
      /* prisma sobre um polígono em planta (anti-horário), com alturas de baixo e de cima por ponto (número ou função do índice) */
      prism(P, y0, y1) {
        const lo = P.map((p, i) => to3(p, typeof y0 === 'function' ? y0(p, i) : y0)), hi = P.map((p, i) => to3(p, typeof y1 === 'function' ? y1(p, i) : y1)), n = P.length;
        const cap = (L, up) => { const M = up ? L : L.slice().reverse(), nn = K.newell({v: M}, M.map((_, i) => i)), d = V3.dot(nn, M[0]); if (M.every(p => Math.abs(V3.dot(nn, p) - d) < 2e-6)) B.face(M); else for (let i = 1; i + 1 < M.length; i++) B.face([M[0], M[i], M[i + 1]]); };
        cap(hi, true); cap(lo, false);
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.quad(lo[i], lo[j], hi[j], hi[i]); }
        return B;
      },
      box(x0, x1, y0, y1, h0, h1) { return B.prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h0, h1); },
      /* barra de secção retangular (w na horizontal, h na vertical da secção) entre dois pontos 3D; o topo da barra passa em a e b */
      bar(a, b, w, h, o) {
        const d = V3.sub(b, a), l = V3.len(d); if (l < 1e-6) return B; const u = V3.mul(d, 1 / l); let s = V3.cross(u, [0, 1, 0]); s = V3.len(s) < 1e-6 ? [1, 0, 0] : V3.norm(s);
        const t = V3.cross(s, u), c = o && o.center ? 0.5 : 1, S1 = V3.mul(s, w / 2), T0 = V3.mul(t, h * (1 - c)), T1 = V3.mul(t, -h * c);
        const q = p => [V3.add(V3.add(p, S1), T1), V3.add(V3.sub(p, S1), T1), V3.add(V3.sub(p, S1), T0), V3.add(V3.add(p, S1), T0)], A = q(a), C = q(b);
        B.face([A[3], A[2], A[1], A[0]]); B.face([C[0], C[1], C[2], C[3]]);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.face([A[i], A[j], C[j], C[i]]); }
        return B;
      },
      // tubo (n lados) entre dois pontos
      tube(a, b, r, n) {
        n = n || 8; const d = V3.norm(V3.sub(b, a)); let s = V3.cross(d, [0, 1, 0]); s = V3.len(s) < 1e-6 ? [1, 0, 0] : V3.norm(s); const t = V3.cross(d, s);
        const ring = p => Array.from({length: n}, (_, i) => { const g = i / n * 2 * Math.PI + Math.PI / n; return V3.add(p, V3.add(V3.mul(s, r * Math.cos(g)), V3.mul(t, r * Math.sin(g)))); }), A = ring(a), C = ring(b);
        B.face(A.slice().reverse()); B.face(C); for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.face([A[i], A[j], C[j], C[i]]); } return B;
      },
      // definição pronta para K.defFromGeo. tris/arestas não se guardam: calculam-se
      def(o) { B.end(); return Object.assign({v: 2, geo: {v, e: [], f}, parts, slots: S}, o); }
    };
    return B;
  }

  /* contorno → sem pontos repetidos nem alinhados (tolerância em metros) */
  function simplify(L, tol) {
    tol = tol == null ? 0.004 : tol; let P = L.map(p => [p[0], p[1]]), go = true;
    while (go && P.length > 3) {
      go = false;
      for (let i = 0; i < P.length && P.length > 3; i++) {
        const a = P[(i - 1 + P.length) % P.length], b = P[i], c = P[(i + 1) % P.length], x = c[0] - a[0], y = c[1] - a[1], l = Math.hypot(x, y);
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-3 || l < 1e-9 || Math.abs((b[0] - a[0]) * y - (b[1] - a[1]) * x) / l < tol) { P.splice(i, 1); i--; go = true; }
      }
    }
    return P;
  }
  const simple = L => {   // contorno sem cruzamentos
    const n = L.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue; const a = L[i], b = L[(i + 1) % n], c = L[j], d = L[(j + 1) % n];
      const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return false;
    } return true;
  };
  /* desloca cada lado para fora d[i] (negativo = para dentro). Devolve null se o contorno se desfizer */
  function offset(L, d) {
    const n = L.length, D = i => Array.isArray(d) ? d[(i + n) % n] : d, E = L.map((a, i) => { const b = L[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l; return {x, y, c: a[0] * y - a[1] * x + D(i)}; });   // reta: n·p = c, n = (y, −x) para fora
    const out = L.map((p, i) => { const a = E[(i - 1 + n) % n], b = E[i], det = a.x * b.y - a.y * b.x; if (Math.abs(det) < 1e-6) return [p[0] + b.y * D(i), p[1] - b.x * D(i)]; return [(a.x * b.c - b.x * a.c) / det, (a.y * b.c - b.y * a.c) / det]; });
    for (let i = 0; i < n; i++) { const a = out[i], b = out[(i + 1) % n]; if ((b[0] - a[0]) * E[i].x + (b[1] - a[1]) * E[i].y < 1e-3) return null; }
    return simple(out) && area(out) * area(L) > 0 ? out : null;
  }
  // o maior deslocamento possível até d (reduz para metade até caber)
  function offsetFit(L, d) { let k = 1; for (let i = 0; i < 9; i++) { const r = offset(L, Array.isArray(d) ? d.map(x => x * k) : d * k); if (r) return {poly: r, k}; k *= 0.6; } return {poly: L.map(p => p.slice()), k: 0}; }

  /* união de A menos união de B: [{o, h}] em planta (o anti-horário, h horário) */
  // memória das últimas regiões: enquanto se arrasta uma parede, a maior parte da casa não muda
  const memo = new Map();
  function region(A, B) {
    if (!A.length) return []; const k = JSON.stringify([A, B || 0]); let r = memo.get(k); if (!r) { r = region0(A, B); if (memo.size > 80) memo.delete(memo.keys().next().value); memo.set(k, r); } return r;
  }
  function region0(A, B) {
    const {arrange, trace, nest} = K.sw._, all = [...A, ...(B || [])].map(L => ({pts: area(L) < 0 ? L.slice().reverse() : L})); if (!A.length) return [];
    const R = arrange(all), nA = A.length, full = R.cov.map(w => { if (!w) return false; let a = false; for (let i = 0; i < nA; i++) if (w[i]) a = true; if (a) for (let i = nA; i < all.length; i++) if (w[i]) return false; return a; });
    const next = new Map(); R.E.forEach(e => { if (full[e.l] === full[e.r]) return; const [a, b] = full[e.l] ? [e.a, e.b] : [e.b, e.a], l = next.get(a); if (l) l.push(b); else next.set(a, [b]); });
    const pos = v => R.P[v], loops = trace(next, pos) || [];
    return nest(loops, pos).map(x => ({o: simplify(x.o.map(pos), 1e-5), h: x.h.map(L => simplify(L.map(pos), 1e-5))})).filter(x => x.o.length > 2 && Math.abs(area(x.o)) > 1e-4);
  }
  const inRegion = (p, r) => inPoly(p, r.o) && !r.h.some(h => inPoly(p, h));

  K.solids = {MATS, colorOf, builder, simplify, simple, offset, offsetFit, region, inRegion, area, inPoly, to3, r6};
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
