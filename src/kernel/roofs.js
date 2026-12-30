/* Skretch Down — telhados (K.roofs): plano com platibanda, uma, duas e quatro águas e mansarda sobre qualquer contorno.
   A forma vem de um esqueleto reto (straight skeleton): o contorno do beiral encolhe à velocidade da inclinação e cada lado deixa
   atrás de si a sua água. Os lados com empena não andam (velocidade 0). Em cada acontecimento (um lado que desaparece, um canto que
   bate noutro lado) o contorno é refeito pelas arestas que sobram, por isso cantos simultâneos não o estragam.
   Tudo em planta (x, y = −z) e anti-horário visto de cima; a altura 0 é o topo das paredes. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('./solids.js') : root.Kernel;
  const {builder, simplify, offset, offsetFit, area, inPoly, to3, r6} = K.solids, V3 = K.v3;
  const TOL = 2e-6;

  /* ================= esqueleto reto =================
     loops: contornos com a região à esquerda (o de fora anti-horário, buracos horários). w[l][i]: velocidade do lado i (0 = empena).
     stops: tempos onde as águas mudam (mansarda). tmax: corta a direito a essa distância.
     → {verts:[[x,y,t]], faces:[{src, band, loops:[[ids]]}], top:[[ids]], tmax} ; src = número do lado, por ordem dos contornos */
  function skeleton(loops, w, o) {
    o = o || {};
    const E = [], verts = [], F = new Map();
    let cur = loops.map((L, li) => L.map((p, i) => {
      const q = L[(i + 1) % L.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!(l > 1e-6)) throw new Error('lado sem comprimento');
      const x = (q[0] - p[0]) / l, y = (q[1] - p[1]) / l, e = {x, y, nx: -y, ny: x, c: -p[0] * y + p[1] * x, w: w && w[li] ? w[li][i] : 1, src: E.length}; E.push(e);
      return {p: p.slice(), e};
    }));
    let level = [];                                   // pontos no tempo atual
    const id = (x, y, t) => { for (const i of level) if (Math.abs(verts[i][0] - x) < TOL && Math.abs(verts[i][1] - y) < TOL) return i; verts.push([x, y, t]); level.push(verts.length - 1); return verts.length - 1; };
    const face = (e, band) => { const k = e.src + '|' + band; return F.get(k) || F.set(k, {src: e.src, band, w: e.w, seg: new Map()}).get(k); };
    // arestas orientadas da face: as que aparecem nos dois sentidos anulam-se
    const put = (f, a, b) => { if (a === b) return; const k = b + '>' + a, c = f.seg.get(k); if (c) { if (c > 1) f.seg.set(k, c - 1); else f.seg.delete(k); } else { const j = a + '>' + b; f.seg.set(j, (f.seg.get(j) || 0) + 1); } };
    const between = (a, b, L) => {                      // pontos deste nível a meio do segmento a→b
      const A = verts[a], B = verts[b], x = B[0] - A[0], y = B[1] - A[1], l = Math.hypot(x, y); if (l < TOL) return [a, b]; const r = [];
      for (const i of L) { if (i === a || i === b) continue; const P = verts[i], s = ((P[0] - A[0]) * x + (P[1] - A[1]) * y) / l; if (s > TOL && s < l - TOL && Math.abs((P[0] - A[0]) * y - (P[1] - A[1]) * x) / l < TOL * 2) r.push([s, i]); }
      return [a, ...r.sort((p, q) => p[0] - q[0]).map(q => q[1]), b];
    };
    /* limpa os contornos no tempo t: parte os lados nos pontos que lhes tocam, anula os que se sobrepõem ao contrário e volta a seguir as pontas */
    const clean = (raw, t) => {
      raw.forEach(L => L.forEach(v => { v.id = id(v.p[0], v.p[1], t); }));
      const seg = new Map(), all = new Set(); raw.forEach(L => L.forEach(v => all.add(v.id)));
      raw.forEach(L => L.forEach((v, i) => { const n = L[(i + 1) % L.length]; if (v.id === n.id) return; const c = between(v.id, n.id, all); for (let k = 0; k + 1 < c.length; k++) { const a = c[k], b = c[k + 1], r = seg.get(b + '>' + a); if (r && r.length) { r.pop(); if (!r.length) seg.delete(b + '>' + a); } else { const q = seg.get(a + '>' + b); if (q) q.push(v.e); else seg.set(a + '>' + b, [v.e]); } } }));
      const out = new Map(); seg.forEach((l, k) => { const [a, b] = k.split('>').map(Number); l.forEach(e => (out.get(a) || out.set(a, []).get(a)).push({b, e})); });
      const res = [];
      for (const s0 of [...out.keys()]) while (out.get(s0) && out.get(s0).length) {
        const L = []; let u = s0, from = null, guard = 0;
        do {
          const l = out.get(u); if (!l || !l.length || guard++ > 5000) return null; let k = 0;
          if (l.length > 1 && from !== null) { const p = verts[u], q = verts[from], g0 = Math.atan2(q[1] - p[1], q[0] - p[0]); let bg = Infinity; l.forEach((c, i) => { const r = verts[c.b]; let g = g0 - Math.atan2(r[1] - p[1], r[0] - p[0]); while (g <= 1e-9) g += 2 * Math.PI; while (g > 2 * Math.PI) g -= 2 * Math.PI; if (g < bg) { bg = g; k = i; } }); }
          const s = l.splice(k, 1)[0]; L.push({id: u, p: verts[u].slice(0, 2), e: s.e}); from = u; u = s.b;
        } while (u !== s0);
        // lados seguidos do mesmo lado de origem: um só
        const M = L.filter((v, i) => L[(i - 1 + L.length) % L.length].e !== v.e || !(Math.abs(turn(L, i)) < 1e-7));
        if (M.length > 2 && Math.abs(area(M.map(v => v.p))) > 1e-7) res.push(M);
      }
      return res;
    };
    const turn = (L, i) => { const a = verts[L[(i - 1 + L.length) % L.length].id], b = verts[L[i].id], c = verts[L[(i + 1) % L.length].id], x = b[0] - a[0], y = b[1] - a[1], X = c[0] - b[0], Y = c[1] - b[1]; return (x * Y - y * X) / ((Math.hypot(x, y) * Math.hypot(X, Y)) || 1); };
    const speed = L => L.forEach((v, i) => {
      const a = L[(i - 1 + L.length) % L.length].e, b = v.e, det = a.nx * b.ny - a.ny * b.nx;
      if (Math.abs(det) > 1e-7) { v.vx = (a.w * b.ny - b.w * a.ny) / det; v.vy = (a.nx * b.w - b.nx * a.w) / det; }
      else { const q = a.w >= b.w ? a : b; v.vx = q.nx * q.w; v.vy = q.ny * q.w; }
      v.reflex = (a.x * b.y - a.y * b.x) < -1e-9;
    });
    // dois lados na mesma linha com velocidades diferentes (água ao lado de empena): nasce um lado direito, parado, entre eles
    const steps = Ls => Ls.map(L => {
      const M = []; L.forEach((v, i) => {
        const a = L[(i - 1 + L.length) % L.length].e, b = v.e;
        if (Math.abs(a.w - b.w) > 1e-9 && Math.abs(a.nx * b.ny - a.ny * b.nx) < 1e-7 && a.x * b.x + a.y * b.y > 0) {
          const s = a.w > b.w ? -1 : 1, d = [b.nx * s, b.ny * s];   // a anda mais depressa: o degrau volta para trás até b; senão sobe de a para b
          const e = {x: d[0], y: d[1], nx: -d[1], ny: d[0], c: 0, w: 0, src: E.length, step: true}; e.c = e.nx * v.p[0] + e.ny * v.p[1]; E.push(e);
          M.push({id: v.id, p: v.p.slice(), e}, v);
        } else M.push(v);
      }); return M;
    });
    let t = 0; const S = (o.stops || []).filter(x => x > 1e-6).sort((a, b) => a - b); let band = 0;
    const total = cur.reduce((s, L) => s + L.length, 0), lim = 60 * total + 200;
    cur = clean(cur, 0); if (!cur) throw new Error('contorno inválido');
    for (let it = 0; cur.length; it++) {
      if (it > lim) throw new Error('o esqueleto não terminou');
      cur = steps(cur); cur.forEach(speed);
      let dt = Infinity;
      cur.forEach(L => L.forEach((v, i) => { const n = L[(i + 1) % L.length], r = (n.vx - v.vx) * v.e.x + (n.vy - v.vy) * v.e.y, l = (n.p[0] - v.p[0]) * v.e.x + (n.p[1] - v.p[1]) * v.e.y; if (r < -1e-12 && l > TOL) dt = Math.min(dt, l / -r); }));
      cur.forEach((L, li) => L.forEach((v, i) => {
        if (!v.reflex) return;
        cur.forEach((M, mi) => M.forEach((a, j) => {
          const b = M[(j + 1) % M.length]; if (li === mi && (a === v || b === v)) return; const e = a.e, den = e.w - (e.nx * v.vx + e.ny * v.vy); if (Math.abs(den) < 1e-12) return;
          const gap = (e.nx * v.p[0] + e.ny * v.p[1]) - ((e.nx * (a.p[0] + b.p[0]) + e.ny * (a.p[1] + b.p[1])) / 2), s = gap / den; if (!(s > 1e-9) || gap < -TOL || s >= dt) return;
          const x = v.p[0] + v.vx * s, y = v.p[1] + v.vy * s, u0 = (x - a.p[0] - a.vx * s) * e.x + (y - a.p[1] - a.vy * s) * e.y, u1 = (x - b.p[0] - b.vx * s) * e.x + (y - b.p[1] - b.vy * s) * e.y;
          if (u0 > -TOL * 4 && u1 < TOL * 4) dt = s;
        }));
      }));
      const cutAt = [o.tmax != null ? o.tmax - t : Infinity, S.length ? S[0] - t : Infinity], stopNow = Math.min(...cutAt);
      if (!isFinite(dt) && !isFinite(stopNow)) return finish(cur.map(L => L.map(v => v.id).filter((v, i, a) => v !== a[(i + 1) % a.length])));   // rodeado de empenas: fecha a direito
      const hitStop = stopNow <= dt + 1e-7; if (hitStop) dt = stopNow;
      const t1 = t + dt, low = level; level = [];
      const nx = cur.map(L => L.map(v => ({e: v.e, p: [v.p[0] + v.vx * dt, v.p[1] + v.vy * dt], a: v.id})));
      nx.forEach(L => L.forEach(v => { v.id = id(v.p[0], v.p[1], t1); v.p = verts[v.id].slice(0, 2); }));
      const hi = level.slice();
      nx.forEach(L => L.forEach((v, i) => {
        const n = L[(i + 1) % L.length], f = face(v.e, band), b = between(v.a, n.a, low), c = between(v.id, n.id, hi);
        for (let k = 0; k + 1 < b.length; k++) put(f, b[k], b[k + 1]); put(f, n.a, n.id); for (let k = c.length - 1; k > 0; k--) put(f, c[k], c[k - 1]); put(f, v.id, v.a);
      }));
      t = t1;
      if (hitStop && o.tmax != null && Math.abs(t - o.tmax) < 1e-9) { const top = clean(nx, t) || []; return finish(top.map(L => L.map(v => v.id))); }
      if (hitStop) { S.shift(); band++; }
      cur = clean(nx, t); if (!cur) throw new Error('contorno partido');
    }
    return finish([]);

    function finish(top) {
      const out = [];
      F.forEach(f => {
        const next = new Map(); f.seg.forEach((c, k) => { const [a, b] = k.split('>').map(Number); (next.get(a) || next.set(a, []).get(a)).push(b); });
        const e = E[f.src], p2 = e.w > 1e-9 ? i => verts[i] : i => [verts[i][0] * e.x + verts[i][1] * e.y, verts[i][2]];
        const loops = K.sw._.trace(next, p2); if (!loops) throw new Error('água por fechar');
        const L = loops.filter(l => l.length > 2 && Math.abs(area(l.map(p2))) > 1e-9);
        // uma água pode ter partes separadas: cada uma é uma face
        L.filter(l => area(l.map(p2)) > 0).forEach(l => out.push({src: f.src, band: f.band, w: e.w, step: !!e.step, o: l, h: L.filter(h => area(h.map(p2)) < 0 && inPoly(p2(h[0]), l.map(p2)))}));
      });
      // pontos a meio de arestas direitas que mais ninguém usa
      const nb = new Map(), link = (a, b) => (nb.get(a) || nb.set(a, new Set()).get(a)).add(b), each = fn => { out.forEach(f => [f.o, ...f.h].forEach(fn)); top.forEach(fn); };
      each(L => L.forEach((a, i) => { const b = L[(i + 1) % L.length]; link(a, b); link(b, a); }));
      const drop = new Set(); nb.forEach((s, v) => { if (s.size !== 2) return; const [a, b] = [...s].map(i => verts[i]), p = verts[v], d = V3.sub(b, a), l = V3.len(d); if (l > 1e-9 && V3.len(V3.cross(V3.sub(p, a), d)) / l < 3e-6 && V3.dot(V3.sub(p, a), V3.sub(b, p)) > 0) drop.add(v); });
      const slim = L => L.filter(v => !drop.has(v));
      return {verts, edges: E, faces: out.map(f => Object.assign(f, {o: slim(f.o), h: f.h.map(slim).filter(l => l.length > 2)})).filter(f => f.o.length > 2), top: top.map(slim), tmax: t};
    }
  }

  /* ================= lados do contorno ================= */
  /* que lados levam empena num telhado de duas águas: as pontas de cada braço (lados entre dois cantos para fora, com os vizinhos
     paralelos), começando pelas mais curtas. axis: direção da cumeeira pedida, em graus (só decide empates e retângulos) */
  function gableEdges(L, axis, eligible) {
    const n = L.length, D = L.map((a, i) => { const b = L[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return {x: (b[0] - a[0]) / l, y: (b[1] - a[1]) / l, l}; }), at = i => D[(i + n) % n];
    const C = []; for (let i = 0; i < n; i++) {
      if (eligible && !eligible(i)) continue; const p = at(i - 1), e = D[i], q = at(i + 1); if (!(p.x * e.y - p.y * e.x > 0.3 && e.x * q.y - e.y * q.x > 0.3)) continue; if (p.x * q.x + p.y * q.y > -0.9) continue;
      let k = e.l; if (axis != null) { const g = axis * Math.PI / 180, al = Math.abs(e.x * Math.cos(g) + e.y * Math.sin(g)); if (al > 0.7) k += 1e4; }   // paralelo à cumeeira pedida: fica para o fim
      C.push({i, k});
    }
    C.sort((a, b) => a.k - b.k || a.i - b.i); const on = new Set(); C.forEach(c => { if (!on.has((c.i + 1) % n) && !on.has((c.i - 1 + n) % n)) on.add(c.i); }); return on;
  }

  /* ================= um telhado =================
     spec: {type:'plano'|'uma'|'duas'|'quatro'|'mansarda', pitch (%), overhang, verge, t, axis (graus), sides:{i:'agua'|'empena'}, mat, fascia, gutter, ceiling,
            parapet, parapetT, skylights:[{x,y,w,l}], chimneys:[{x,y,w,d,up}], wallT, wallC, drop (altura das paredes até ao chão, para os tubos de queda)}
     area: {o, h, kind:[...]} contorno exterior das paredes; kind[i] = 'livre' | 'parede' (encosta a um piso mais alto) */
  const DEF = {type: 'quatro', pitch: 45, overhang: 0.5, verge: 0.3, t: 0.2, axis: null, mat: 'telha', fascia: 'tinta-branca', gutter: true, ceiling: true, parapet: 0.6, parapetT: 0.2, steep: 260, brk: 0.9, wallT: 0.25, wallC: '#f4f1ea', wallMat: null, drop: 0};
  const TYPES = [['plano', 'Plano'], ['uma', 'Uma água'], ['duas', 'Duas águas'], ['quatro', 'Quatro águas'], ['mansarda', 'Mansarda']];
  const LIMITS = {pitch: [2, 200], overhang: [0, 1.5], verge: [0, 1.2], t: [0.08, 0.5], parapet: [0, 2], parapetT: [0.1, 0.5], steep: [110, 600], brk: [0.3, 3]};
  const fill = s => { const o = Object.assign({}, DEF, s); for (const k in LIMITS) { const [a, b] = LIMITS[k]; o[k] = Math.min(b, Math.max(a, isFinite(+o[k]) && o[k] !== null ? +o[k] : DEF[k])); } if (!TYPES.some(t => t[0] === o.type)) o.type = 'quatro'; return o; };
  class Bad extends Error {}

  // superfície de cima de uma zona: {faces:[{p:[[x,y,h]…], holes, slope:[ux,uy] (para cima), src, gable}], loops (beiral), H(x,y)}
  function surface(A, s) {
    const L = simplify(A.o), kindOf = (P, i) => { const a = P[i], b = P[(i + 1) % P.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return A.wallAt ? (A.wallAt(m, [(b[1] - a[1]), -(b[0] - a[0])]) ? 'parede' : 'livre') : 'livre'; };
    const holes = (A.h || []).map(h => simplify(h)), all = [L, ...holes], kinds = all.map(P => P.map((_, i) => kindOf(P, i)));
    if (L.length < 3 || Math.abs(area(L)) < 0.2) throw new Bad('As paredes ainda não fecham um contorno.');
    const tan = s.pitch / 100, dy = s.t * Math.hypot(1, tan), gab = all.map(() => new Set());
    if (s.type === 'duas') { const g = gableEdges(L, s.axis, i => kinds[0][i] === 'livre'); g.forEach(i => gab[0].add(i)); }
    if (s.type !== 'uma') all.forEach((P, k) => P.forEach((_, i) => { const u = s.sides && s.sides[k + ':' + i]; if (u === 'empena') gab[k].add(i); else if (u === 'agua') gab[k].delete(i); if (kinds[k][i] === 'parede') gab[k].add(i); }));
    // a empena de um lado inteiro sem águas não tem telhado possível: fica pelo menos uma água
    if (s.type !== 'uma' && all.every((P, k) => P.every((_, i) => gab[k].has(i)))) { const f = kinds[0].findIndex(k => k === 'livre'); gab[0].delete(f < 0 ? 0 : f); }
    const dist = all.map((P, k) => P.map((_, i) => kinds[k][i] === 'parede' ? 0 : s.type === 'uma' ? s.overhang : gab[k].has(i) ? Math.min(s.verge, s.overhang) : s.overhang));
    let k = 1, eaves = null; for (let i = 0; i < 9 && !eaves; i++) { const r = all.map((P, j) => offset(P, dist[j].map(d => d * k))); if (r.every(Boolean) && r.slice(1).every(h => h.every(p => inPoly(p, r[0])))) eaves = r; else k *= 0.6; } if (!eaves) { eaves = all; k = 0; }
    const base = {L, all, kinds, gab, eaves, k, tan, dy, dist: dist.map(d => d.map(x => x * k))};
    if (s.type === 'uma') {
      // desce no sentido do eixo pedido; senão afasta-se da parede mais alta, senão desce para o lado mais comprido livre
      let g; if (s.axis != null) g = s.axis * Math.PI / 180; else { let b = null; L.forEach((a, i) => { const q = L[(i + 1) % L.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]), w = l + (kinds[0][i] === 'parede' ? 1e3 : 0); if (!b || w > b.w) b = {w, x: (q[1] - a[1]) / l, y: -(q[0] - a[0]) / l, wall: kinds[0][i] === 'parede'}; }); g = Math.atan2(b.y, b.x) + (b.wall ? Math.PI : 0); }
      const d = [Math.cos(g), Math.sin(g)].map(v => Math.abs(v) < 1e-12 ? 0 : v), low = Math.max(...L.map(p => p[0] * d[0] + p[1] * d[1])), H = (x, y) => dy + tan * (low - x * d[0] - y * d[1]);
      return Object.assign(base, {H, faces: [{p: eaves[0].map(p => [p[0], p[1], H(p[0], p[1])]), h: eaves.slice(1).map(h => h.map(p => [p[0], p[1], H(p[0], p[1])])), up: [-d[0], -d[1]], src: 0, tan}], down: d});
    }
    const w = all.map((P, j) => P.map((_, i) => gab[j].has(i) ? 0 : 1)), o = s.overhang * k, steep = s.steep / 100;
    const man = s.type === 'mansarda', kick = man && o > 1e-6, sk = skeleton(eaves, w, man ? {stops: [o, o + s.brk]} : {});   // mansarda: beiral deitado, água íngreme até à quebra, água de cima
    const h = man ? t => t <= o ? dy + (t - o) * tan : t <= o + s.brk ? dy + (t - o) * steep : dy + s.brk * steep + (t - o - s.brk) * tan : t => dy + (t - o) * tan;
    const faces = sk.faces.filter(f => f.w > 0).map(f => { const e = sk.edges[f.src], q = i => [sk.verts[i][0], sk.verts[i][1], h(sk.verts[i][2])]; return {p: f.o.map(q), h: f.h.map(H => H.map(q)), up: [e.nx, e.ny], src: f.src, band: f.band, tan: man && f.band === (kick ? 1 : 0) ? steep : tan}; });
    sk.top.forEach(L => { const p = L.map(i => [sk.verts[i][0], sk.verts[i][1], h(sk.verts[i][2])]); if (p.length > 2) faces.push({p, h: [], up: [0, 1], src: -1, band: 9, tan: 0}); });
    if (!faces.length) throw new Bad('Este contorno não dá para um telhado inclinado.');
    const Hf = (x, y) => { let b = null; for (const f of faces) { const a = f.p[0], z = a[2] + ((x - a[0]) * f.up[0] + (y - a[1]) * f.up[1]) * f.tan; if (inPoly([x, y], f.p) && !f.h.some(q => inPoly([x, y], q))) return z; let d = Infinity; f.p.forEach((p, i) => { const q = f.p[(i + 1) % f.p.length], X = q[0] - p[0], Y = q[1] - p[1], l = X * X + Y * Y || 1, u = Math.max(0, Math.min(1, ((x - p[0]) * X + (y - p[1]) * Y) / l)); d = Math.min(d, Math.hypot(p[0] + X * u - x, p[1] + Y * u - y)); }); if (!b || d < b.d) b = {d, z}; } return b.z; };
    return Object.assign(base, {H: Hf, faces, sk, steps: sk.faces.filter(f => f.step).map(f => ({p: f.o.map(i => [sk.verts[i][0], sk.verts[i][1], h(sk.verts[i][2])]), h: []}))});
  }

  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  // posições ao longo de a→b onde se atravessam arestas do telhado
  function breaks(a, b, faces) {
    const T = [0, 1], x = b[0] - a[0], y = b[1] - a[1]; faces.forEach(f => f.p.forEach((p, i) => { const q = f.p[(i + 1) % f.p.length], X = q[0] - p[0], Y = q[1] - p[1], den = x * Y - y * X; if (Math.abs(den) < 1e-9) return; const t = ((p[0] - a[0]) * Y - (p[1] - a[1]) * X) / den, u = ((p[0] - a[0]) * y - (p[1] - a[1]) * x) / den; if (t > 1e-4 && t < 1 - 1e-4 && u > -1e-6 && u < 1 + 1e-6) T.push(t); }));
    return T.sort((p, q) => p - q).filter((t, i, z) => !i || t - z[i - 1] > 1e-4);
  }

  function build(areas, spec) {
    const s = fill(spec), slots = {agua: {mat: s.mat}, forro: {mat: s.fascia}, testa: {mat: s.fascia}, parede: {mat: s.wallMat || 'reboco', tint: s.wallC}, zinco: {mat: 'zinco'}, laje: {mat: 'gravilha'}, capa: {mat: 'betao'}, teto: {mat: 'tinta-branca'}, vidro: {mat: 'vidro'}, caixilho: {mat: 'metal-preto'}};
    const B = builder(slots), info = {ridge: 0, area: 0, planes: 0, notes: [], gables: 0, eave: 0, labels: [], reduced: false};
    areas.forEach((A, ai) => { if (s.type === 'plano') flat(B, A, s, info, ai); else sloped(B, A, s, info, ai); });
    B.end(); if (!B.f.length) throw new Bad('As paredes ainda não fecham um contorno.');
    info.deg = Math.atan(s.pitch / 100) * 180 / Math.PI;
    return {def: B, info, spec: s};
  }

  function flat(B, A, s, info, ai) {
    const L = simplify(A.o), H = (A.h || []).map(h => simplify(h)), top = s.t, key = 'a' + ai, kind = L.map((a, i) => { const b = L[(i + 1) % L.length]; return A.wallAt && A.wallAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [b[1] - a[1], a[0] - b[0]]) ? 'parede' : 'livre'; });
    if (L.length < 3 || Math.abs(area(L)) < 0.2) throw new Bad('As paredes ainda não fecham um contorno.');
    solidRegion(B, key + '/laje', 'parede', L, H, 0, top); solidRegion(B, key + '/tela', 'laje', L, H, top, top + 0.012);
    info.area += area(L) + H.reduce((z, h) => z + area(h), 0); info.planes++; info.ridge = Math.max(info.ridge, top + s.parapet);
    if (s.parapet > 0.02) [L, ...H].forEach((P, k) => {
      const f = offsetFit(P, -s.parapetT), O = offset(P, 0.03) || P, I = offset(P, -s.parapetT - 0.03) || f.poly; if (!f.k) return;
      P.forEach((a, i) => { if (!k && kind[i] === 'parede') return; const j = (i + 1) % P.length; B.part(key + '/platibanda#' + k + '-' + i, 'parede').prism([a, P[j], f.poly[j], f.poly[i]], top, top + s.parapet); B.part(key + '/capeamento#' + k + '-' + i, 'capa').prism([O[i], O[j], I[j], I[i]], top + s.parapet, top + s.parapet + 0.05); });
    });
    tubes(B, key, L.map((p, i) => ({p, ok: kind[i] === 'livre' && kind[(i - 1 + L.length) % L.length] === 'livre'})), L, 0, 0.05, top * 0.4, s);
    extras(B, key, A, s, info, {H: () => top, faces: [{p: L.map(p => [p[0], p[1], top]), h: H, up: [0, 1], tan: 0}], dy: top}, ai);
  }
  // laje com furos: sólido fechado
  function solidRegion(B, key, slot, o, holes, y0, y1, o2) {
    B.part(key, slot, o2); B.face(o.map(p => to3(p, y1)), holes.map(h => h.map(p => to3(p, y1)))); B.face(o.slice().reverse().map(p => to3(p, y0)), holes.map(h => h.slice().reverse().map(p => to3(p, y0))));
    [o, ...holes].forEach(P => P.forEach((a, i) => { const b = P[(i + 1) % P.length]; B.face([to3(a, y0), to3(b, y0), to3(b, y1), to3(a, y1)]); }));
  }
  // tubos de queda: nos dois cantos para fora mais afastados
  function tubes(B, key, C, L, over, eaveY, topY, s) {
    if (!s.gutter || !(s.drop > 1)) return; const n = L.length, ok = C.map((c, i) => ({i, p: c.p, c: c.ok && (() => { const a = L[(i - 1 + n) % n], b = L[i], d = L[(i + 1) % n]; return (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]) > 0.3; })()})).filter(x => x.c); if (!ok.length) return;
    let best = [ok[0]], bd = 0; ok.forEach((a, i) => ok.slice(i + 1).forEach(b => { const d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]); if (d > bd) { bd = d; best = [a, b]; } }));
    best.forEach((c, k) => { const i = c.i, a = L[(i - 1 + n) % n], b = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, w = [b[0] - x * 0.16 + y * 0.06, b[1] - y * 0.16 - x * 0.06], g = [w[0] + y * (over + 0.0), w[1] - x * (over + 0.0)];
      B.part(key + '/tubo#' + k, 'zinco', {grain: 'y'}); if (over > 0.05) { B.tube(to3(g, topY), to3(w, topY - Math.max(0.25, over * 0.6)), 0.04, 6); B.tube(to3(w, topY - Math.max(0.25, over * 0.6)), to3(w, -s.drop + 0.12), 0.04, 6); } else B.tube(to3(w, topY), to3(w, -s.drop + 0.12), 0.04, 6); });
  }

  function sloped(B, A, s, info, ai) {
    const R = surface(A, s), {faces, dy, L, all, kinds, eaves} = R, key = 'a' + ai; if (R.k < 0.999 && s.overhang > 0) info.reduced = true;
    const cuts = extras(B, key, A, s, info, R, ai);
    // águas: por cima, por baixo (a mesma forma descida dy) e a testa toda à volta: fecha sempre
    const edge = new Map(), ek = (a, b) => r6(a[0]) + ',' + r6(a[1]) + ',' + r6(a[2]) + '|' + r6(b[0]) + ',' + r6(b[1]) + ',' + r6(b[2]);
    faces.forEach((f, fi) => {
      const hs = [...f.h, ...cuts.filter(c => c.f === f).map(c => c.top.slice().reverse())], n = V3.norm([-f.up[0] * f.tan, 1, f.up[1] * f.tan]), u = V3.norm([-f.up[1], 0, -f.up[0]]), vv = V3.cross(u, n);
      B.part(key + '/agua#' + fi, 'agua', {uv: [...u, ...vv]}); B.face(f.p.map(p => to3(p, p[2])), hs.map(h => h.map(p => to3(p, p[2]))));
      [f.p, ...f.h].forEach(P => P.forEach((a, i) => { const b = P[(i + 1) % P.length]; edge.set(ek(a, b), {a, b, f}); }));
      const pr = area(f.p) - f.h.reduce((z, h) => z + Math.abs(area(h)), 0); info.area += pr * Math.hypot(1, f.tan); info.planes++; f.p.forEach(p => { info.ridge = Math.max(info.ridge, p[2]); });
      { const c = f.p.reduce((z, p) => [z[0] + p[0] / f.p.length, z[1] + p[1] / f.p.length], [0, 0]), q = inPoly(c, f.p) ? c : K.interiorPoint(f.p.map(p => [p[0], p[1]]), []) || c, a = f.p[0]; if (f.tan <= s.pitch / 100 + 1e-9 && pr > 3) info.labels.push({p: [q[0], q[1], a[2] + ((q[0] - a[0]) * f.up[0] + (q[1] - a[1]) * f.up[1]) * f.tan], pct: f.tan * 100, area: pr * Math.hypot(1, f.tan)}); }
    });
    B.part(key + '/forro', 'forro'); faces.forEach(f => { const hs = [...f.h, ...cuts.filter(c => c.f === f).map(c => c.top.slice().reverse())]; B.face(f.p.slice().reverse().map(p => to3(p, p[2] - dy)), hs.map(h => h.slice().reverse().map(p => to3(p, p[2] - dy)))); });
    (R.steps || []).forEach((f, i) => { B.part(key + '/ressalto#' + i, 'parede'); B.face(f.p.map(p => to3(p, p[2]))); B.part(key + '/ressalto-tras#' + i, 'forro'); B.face(f.p.slice().reverse().map(p => to3(p, p[2] - dy))); f.p.forEach((a, k) => { const b = f.p[(k + 1) % f.p.length]; edge.set(ek(a, b), {a, b, f: null}); }); });
    const rim = []; edge.forEach((e, k) => { if (!edge.has(ek(e.b, e.a))) rim.push(e); });
    B.part(key + '/testa', 'testa'); rim.forEach(({a, b}) => B.face([to3(a, a[2] - dy), to3(b, b[2] - dy), to3(b, b[2]), to3(a, a[2])]));
    info.eave = Math.max(info.eave, ...faces.map(f => Math.max(...f.p.map(p => -p[2])) * -1));
    // cumeeira e rincões: capa ao longo das arestas para fora
    let nr = 0; if (/^telha|^ardosia/.test(s.mat)) edge.forEach((e, k) => {
      const o = edge.get(ek(e.b, e.a)); if (!o || !o.f || !e.f || k > ek(e.b, e.a)) return; const dx = e.b[0] - e.a[0], dyy = e.b[1] - e.a[1], l = Math.hypot(dx, dyy); if (l < 0.15) return;
      const s1 = [dyy / l, -dx / l], hAt = (f, p) => f.p[0][2] + ((p[0] - f.p[0][0]) * f.up[0] + (p[1] - f.p[0][1]) * f.up[1]) * f.tan, w = 0.11;
      const side = (p, k2, f) => { const q = [p[0] + s1[0] * w * k2, p[1] + s1[1] * w * k2]; return to3(q, hAt(f, q) + 0.012); };
      const mid = (e.a[2] + e.b[2]) / 2, m = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], fr = o.f, fl = e.f;   // e.f está à esquerda de a→b
      if ((hAt(fl, [m[0] - s1[0] * w, m[1] - s1[1] * w]) + hAt(fr, [m[0] + s1[0] * w, m[1] + s1[1] * w])) / 2 > mid - 0.004) return;   // caleira (para dentro)
      const P = p => [side(p, -1, fl), to3(p, p[2] + 0.075), side(p, 1, fr), to3(p, p[2] - 0.03)], a = P(e.a), b = P(e.b), u = V3.norm(V3.sub(to3(e.b, e.b[2]), to3(e.a, e.a[2])));
      B.part(key + '/cumeeira#' + nr++, 'agua', {uv: [...u, 0, 0, 0].slice(0, 3).concat(V3.cross(u, [0, 1, 0]))}); B.face([a[0], a[1], a[2], a[3]].reverse()); B.face([b[0], b[1], b[2], b[3]]);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.quad(a[i], a[j], b[j], b[i]); }
    });
    // empenas: as paredes sobem até às águas
    const und = (x, y) => R.H(x, y) - dy;
    let gi = 0; all.forEach((P, k) => {
      const f = offsetFit(P, -s.wallT), Q = f.k > 0.99 ? f.poly : offsetFit(P, -Math.min(s.wallT, 0.1)).poly;
      P.forEach((a, i) => {
        if (kinds[k][i] === 'parede') return; const j = (i + 1) % P.length, b = P[j], T = breaks(a, b, faces), top = T.map(t => { const p = lerp(a, b, t), q = lerp(Q[i], Q[j], t); return {p, q, h: Math.max(0, und(p[0], p[1])), g: Math.max(0, und(q[0], q[1]))}; });
        if (Math.max(...top.map(z => z.h)) < 0.03) return; info.gables++; const pad = 0.015;
        B.part(key + '/empena#' + gi++, 'parede'); const n = top.length, up = z => z.h > 0.002 ? z.h + pad : z.h, ug = z => z.g > 0.002 ? z.g + pad : z.g, trim = L3 => L3.filter((p, x) => V3.dist(p, L3[(x + 1) % L3.length]) > 1e-6);
        const out = [to3(a, 0), to3(b, 0), ...top.slice().reverse().map(z => to3(z.p, up(z)))], inn = [to3(Q[j], 0), to3(Q[i], 0), ...top.map(z => to3(z.q, ug(z)))];
        B.face(trim(out)); B.face(trim(inn)); B.face([to3(b, 0), to3(a, 0), to3(Q[i], 0), to3(Q[j], 0)]);
        for (let x = 0; x + 1 < n; x++) B.quad(to3(top[x].p, up(top[x])), to3(top[x + 1].p, up(top[x + 1])), to3(top[x + 1].q, ug(top[x + 1])), to3(top[x].q, ug(top[x])));
        B.quad(to3(a, 0), to3(top[0].p, up(top[0])), to3(top[0].q, ug(top[0])), to3(Q[i], 0)); B.quad(to3(b, 0), to3(Q[j], 0), to3(top[n - 1].q, ug(top[n - 1])), to3(top[n - 1].p, up(top[n - 1])));
      });
    });
    if (s.ceiling && !all.slice(1).length) { const Q = offsetFit(L, -s.wallT); if (Q.k > 0.99) B.part(key + '/teto', 'teto').prism(Q.poly, 0, 0.1); }
    // caleiras ao longo dos beirais (lados com água)
    if (s.gutter && s.overhang * R.k > 0.08) eaves.forEach((P, k) => {
      const n = P.length, eaveY = s.type === 'uma' ? null : dy - s.overhang * R.k * R.tan, low = i => s.type === 'uma' ? (() => { const a = P[i], b = P[(i + 1) % n], m = Math.min(...faces[0].p.map(p => p[2])); return Math.abs(R.H(a[0], a[1]) - m) < 1e-4 && Math.abs(R.H(b[0], b[1]) - m) < 1e-4; })() : !R.gab[k].has(i) && kinds[k][i] === 'livre';
      const O = offset(P, 0.11), I = offset(P, 0.035); if (!O || !I) return;
      P.forEach((a, i) => {
        if (!low(i)) return; const j = (i + 1) % n, b = P[j], y = (eaveY == null ? R.H(a[0], a[1]) : eaveY) - 0.02, run = (Z, z0) => [low((i - 1 + n) % n) ? Z[i] : proj(Z[i], a, b, a), low(j) ? Z[j] : proj(Z[j], a, b, b)], o1 = run(O), i1 = run(I), e1 = [a, b];
        B.part(key + '/caleira#' + k + '-' + i, 'zinco'); const S = [[e1, 0], [e1, -0.09], [i1, -0.115], [o1, -0.06], [o1, 0.0]].map(([z, h]) => z.map(p => to3(p, y + h)));
        for (let q = 0; q < S.length; q++) { const z = S[q], w = S[(q + 1) % S.length]; B.quad(z[0], z[1], w[1], w[0]); }
        B.face(S.map(z => z[0])); B.face(S.map(z => z[1]).reverse());
      });
      if (!k) { const C = L.map((p, i) => ({p, ok: L.length === n && kinds[0][i] === 'livre' && kinds[0][(i - 1 + n) % n] === 'livre' && (low(i) || low((i - 1 + n) % n))})); tubes(B, key, C.map((c, i) => Object.assign(c, {ok: c.ok && low((i - 1 + n) % n)})), L, s.overhang * R.k, 0, (eaveY == null ? Math.min(...faces[0].p.map(p => p[2])) : eaveY) - 0.1, s); }
    });
  }
  const proj = (p, a, b, at) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, d = (p[0] - at[0]) * x + (p[1] - at[1]) * y; return [p[0] - x * d, p[1] - y * d]; };

  /* janelas de telhado e chaminés. Devolve os furos nas águas: [{f, top:[[x,y,h]…]}] */
  function extras(B, key, A, s, info, R, ai) {
    const cuts = [];
    (s.skylights || []).forEach((q, i) => {
      if (!R.tan) return; const f = R.faces.find(z => inPoly([q.x, q.y], z.p) && !z.h.some(h => inPoly([q.x, q.y], h))); if (!f) { if (!ai) q.miss = true; return; } q.miss = false;
      const c = 1 / Math.hypot(1, f.tan), w = Math.min(2.4, Math.max(0.4, q.w || 0.78)), l = Math.min(2.4, Math.max(0.4, q.l || 1.18)), U = f.up, T = [-U[1], U[0]], hAt = (x, y) => f.p[0][2] + ((x - f.p[0][0]) * U[0] + (y - f.p[0][1]) * U[1]) * f.tan;
      const rect = (gx, gy) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => { const x = q.x + T[0] * a * (w / 2 + gx) + U[0] * b * (l / 2 + gy) * c, y = q.y + T[1] * a * (w / 2 + gx) + U[1] * b * (l / 2 + gy) * c; return [x, y, hAt(x, y)]; });
      let hole = rect(0, 0); if (area(hole) < 0) hole = hole.reverse(); const need = rect(0.12, 0.12);
      if (!need.every(p => inPoly(p, f.p)) || cuts.some(z => z.f === f && (z.top.some(p => inPoly(p, need)) || need.some(p => inPoly(p, z.top))))) { info.notes.push('A janela de telhado ' + (i + 1) + ' não cabe nesta água: afasta-a da cumeeira ou do beiral.'); return; }
      cuts.push({f, top: hole}); const n = V3.norm([-U[0] * f.tan, 1, U[1] * f.tan]), up = (P, k) => P.map(p => V3.add(to3(p, p[2]), V3.mul(n, k))), dn = P => P.map(p => to3(p, p[2] - R.dy));
      const O = rect(0.07, 0.07), I = rect(-0.05, -0.05), ord = P => area(P) < 0 ? P.slice().reverse() : P, Oo = ord(O), Ii = ord(I);
      const o0 = up(Oo, -0.02), o1 = up(Oo, 0.07), i1 = up(Ii, 0.07), i0 = up(Ii, -0.02);
      B.part(key + '/janela#' + i + '/aro', 'caixilho'); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; B.quad(o0[k], o0[j], o1[j], o1[k]); B.quad(o1[k], o1[j], i1[j], i1[k]); B.quad(i1[k], i1[j], i0[j], i0[k]); B.quad(i0[k], i0[j], o0[j], o0[k]); }
      const g1 = up(ord(rect(-0.04, -0.04)), 0.05), g0 = up(ord(rect(-0.04, -0.04)), 0.03); B.part(key + '/janela#' + i + '/vidro', 'vidro'); B.face(g1); B.face(g0.slice().reverse()); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; B.quad(g0[k], g0[j], g1[j], g1[k]); }
      const h1 = hole.map(p => to3(p, p[2])), h0 = dn(hole); B.part(key + '/janela#' + i + '/vao', 'forro'); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; B.quad(h1[k], h1[j], h0[j], h0[k]); }
    });
    (s.chimneys || []).forEach((q, i) => {
      const inn = inPoly([q.x, q.y], A.o); if (!inn) { if (q.miss !== false) q.miss = true; return; } q.miss = false;
      const w = (q.w || 0.6) / 2, d = (q.d || 0.45) / 2, P = [[q.x - w, q.y - d], [q.x + w, q.y - d], [q.x + w, q.y + d], [q.x - w, q.y + d]], hs = P.map(p => R.H(p[0], p[1])), lo = Math.min(...hs), top = Math.max(Math.max(...hs) + 0.6, info.ridge0 || 0, ...R.faces.flatMap(f => f.p.map(p => Math.hypot(p[0] - q.x, p[1] - q.y) < 3.5 ? p[2] + 0.45 : 0)));
      const gr = k => [[q.x - w - k, q.y - d - k], [q.x + w + k, q.y - d - k], [q.x + w + k, q.y + d + k], [q.x - w - k, q.y + d + k]], k0 = key + '/chamine#' + i;
      B.part(k0 + '/corpo', 'parede').prism(P, lo - R.dy * 0.6, top); B.part(k0 + '/coroa', 'capa').prism(gr(0.05), top, top + 0.06);
      B.part(k0 + '/pilares', 'parede'); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { const x = q.x + a * (w - 0.04), y = q.y + b * (d - 0.04); B.box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, top + 0.06, top + 0.24); });
      B.part(k0 + '/chapeu', 'capa').prism(gr(0.07), top + 0.24, top + 0.3); info.ridge = Math.max(info.ridge, 0);
    });
    return cuts;
  }

  K.roofs = {skeleton, surface, build, gableEdges, solidRegion, fill, DEF, TYPES, LIMITS, Bad};
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
