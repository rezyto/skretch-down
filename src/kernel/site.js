/* Skretch Down — terreno, pavimentos, muros e piscinas (K.site). Modelo em m.site, JSON puro:
     {q, plot: {poly, mat, y, curb}, surfaces: [{id, poly, mat, y, curb, rot}], runs: [{id, path, closed, kind, h, t, gates: [{id, s, d, w, type, open}]}],
      pools: [{id, poly, shape, d0, d1, prof, steps, cop, copMat, lin}]}
   Os pontos são [x, z] em metros. Nada disto entra em m.v/m.e/m.f: a casa nunca se junta ao terreno. O chão desenha-se a partir de um
   arranjo plano (o mesmo das paredes): cada célula tem um só dono, por isso nunca há duas superfícies no mesmo sítio e as áreas são exatas.
   A planta da casa (paredes e chãos junto ao solo) recorta-se sozinha de cada vez que se desenha. Carregar depois de smartwalls.js. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, K = node ? require('./smartwalls.js') : root.Kernel, SW = K.sw._;
  const r4 = x => { const r = Math.round(x * 1e4) / 1e4; return r === 0 ? 0 : r; }, num = (x, a, b) => typeof x === 'number' && isFinite(x) && x >= a && x <= b, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const clone = o => JSON.parse(JSON.stringify(o)), hyp = Math.hypot, TOP = -0.006, SKIRT = -0.28;

  /* ================= catálogos ================= */
  const MATS = {
    relva: {name: 'Relva', c: '#7fa355'}, calcada: {name: 'Calçada portuguesa', c: '#dcd8cd'}, ondas: {name: 'Calçada às ondas', c: '#b9b6ae'}, deck: {name: 'Deck de madeira', c: '#a87b52'},
    gravilha: {name: 'Gravilha', c: '#cfc7b6'}, betao: {name: 'Betão', c: '#bdbab3'}, asfalto: {name: 'Asfalto', c: '#55575b'}, terra: {name: 'Terra', c: '#a98563'},
    canteiro: {name: 'Canteiro', c: '#6f5340'}, lajeta: {name: 'Lajetas', c: '#cdc6b8'}
  };
  const RUNS = {
    muro: {name: 'Muro', t: 0.2, h: 1.0, hs: [0.6, 1.0, 1.5, 2.0], min: 0.3, max: 3, cap: true},
    grade: {name: 'Muro com grade', t: 0.2, h: 1.5, hs: [1.2, 1.5, 1.8], min: 0.9, max: 2.5, cap: true},
    madeira: {name: 'Vedação de madeira', t: 0.09, h: 1.2, hs: [0.9, 1.2, 1.8], min: 0.5, max: 2.5},
    rede: {name: 'Rede', t: 0.05, h: 1.5, hs: [1.0, 1.5, 2.0], min: 0.5, max: 3},
    sebe: {name: 'Sebe', t: 0.6, h: 1.2, hs: [0.6, 1.2, 1.8, 2.2], min: 0.3, max: 3.5}
  };
  const GATES = {
    pedonal: {name: 'Porta pedonal', w: 1.0, min: 0.7, max: 1.6}, batente: {name: 'Portão de batente', w: 3.0, min: 1.6, max: 5}, correr: {name: 'Portão de correr', w: 4.0, min: 1.6, max: 7}
  };
  const POOLS = {ret: 'Retangular', L: 'Em L', livre: 'Forma livre'}, PROFS = {plana: 'Igual em toda', rampa: 'Em rampa', fundao: 'Com fundão'}, STEPS = {degraus: 'Degraus', escada: 'Escada inox', sem: 'Sem'};
  const LINS = {azulejo: {name: 'Azul claro', c: '#9fd3e0'}, verde: {name: 'Verde-água', c: '#a4d2c0'}, areia: {name: 'Areia', c: '#d9ceb4'}, escuro: {name: 'Azul-escuro', c: '#3f7f9c'}};
  const COPS = {pedra: 'Pedra', deck: 'Deck', betao: 'Betão'};

  /* ================= polígonos (x, z) ================= */
  const areaS = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  const area = P => Math.abs(areaS(P));
  const inPoly = SW.inPoly;
  function cross2(a, b, c, d) {   // cruzamento próprio de dois segmentos (ou sobreposição)
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), e = 1e-9, x = o(a, b, c), y = o(a, b, d), z = o(c, d, a), w = o(c, d, b);
    if (((x > e && y < -e) || (x < -e && y > e)) && ((z > e && w < -e) || (z < -e && w > e))) return true;
    const on = (p, q, r) => Math.abs(o(p, q, r)) <= 1e-9 * (1 + hyp(q[0] - p[0], q[1] - p[1])) && Math.min(p[0], q[0]) - 1e-9 <= r[0] && r[0] <= Math.max(p[0], q[0]) + 1e-9 && Math.min(p[1], q[1]) - 1e-9 <= r[1] && r[1] <= Math.max(p[1], q[1]) + 1e-9;
    return on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b);
  }
  function tidy(P) {
    const out = [];
    for (const p of P || []) { const q = [r4(p[0]), r4(p[1])], l = out[out.length - 1]; if (!l || hyp(l[0] - q[0], l[1] - q[1]) > 1e-3) out.push(q); }
    while (out.length > 1 && hyp(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 1e-3) out.pop();
    return out;
  }
  function simple(P) { for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { if (j === i + 1 || (i === 0 && j === P.length - 1)) continue; if (cross2(P[i], P[(i + 1) % P.length], P[j], P[(j + 1) % P.length])) return false; } return true; }
  function check(P) {
    if (!Array.isArray(P) || P.some(p => !Array.isArray(p) || p.length !== 2 || !num(p[0], -1e4, 1e4) || !num(p[1], -1e4, 1e4))) return 'Pontos inválidos.';
    if (P.length < 3) return 'Faltam pontos: são precisos pelo menos três.';
    if (P.length > 240) return 'Demasiados pontos.';
    if (!simple(P)) return 'As linhas cruzam-se.';
    return area(P) < 0.02 ? 'Ficou demasiado pequeno.' : null;
  }
  const rectP = (x0, z0, x1, z1) => [[Math.min(x0, x1), Math.max(z0, z1)], [Math.max(x0, x1), Math.max(z0, z1)], [Math.max(x0, x1), Math.min(z0, z1)], [Math.min(x0, x1), Math.min(z0, z1)]];
  const box = P => { const b = [Infinity, Infinity, -Infinity, -Infinity]; P.forEach(p => { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); return b; };
  // retângulo (mesmo rodado)? → {o, u, v, w, d}
  function rectOf(P) {
    if (P.length !== 4) return null; const e = [0, 1, 2, 3].map(i => { const a = P[i], b = P[(i + 1) % 4]; return [b[0] - a[0], b[1] - a[1]]; }), l = e.map(q => hyp(q[0], q[1]));
    if (Math.abs(e[0][0] * e[1][0] + e[0][1] * e[1][1]) > 1e-3 * l[0] * l[1] || Math.abs(l[0] - l[2]) > 2e-3 || Math.abs(l[1] - l[3]) > 2e-3) return null;
    return {w: l[0], d: l[1], u: [e[0][0] / l[0], e[0][1] / l[0]], v: [e[1][0] / l[1], e[1][1] / l[1]]};
  }
  // desloca uma linha (aberta ou fechada) para a esquerda; cantos em meia-esquadria com limite
  function offset(P, closed, d) {
    const n = P.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = P[i], a = i || closed ? P[(i - 1 + n) % n] : null, b = i < n - 1 || closed ? P[(i + 1) % n] : null, dir = (q, r) => { const x = r[0] - q[0], y = r[1] - q[1], l = hyp(x, y) || 1; return [x / l, y / l]; };
      const u = a && dir(a, p), v = b && dir(p, b), nn = w => [-w[1], w[0]]; let m;
      if (!u || !v) m = nn(u || v);
      else { const x = nn(u), y = nn(v), s = [x[0] + y[0], x[1] + y[1]], l2 = s[0] * s[0] + s[1] * s[1]; if (l2 < 0.12) m = x; else { m = [2 * s[0] / l2, 2 * s[1] / l2]; } }
      out.push([p[0] + m[0] * d, p[1] + m[1] * d]);
    }
    return out;
  }
  // curva suave fechada pelos pontos (Catmull-Rom), para piscinas e canteiros de forma livre
  function smooth(P, step) {
    const out = [], n = P.length;
    for (let i = 0; i < n; i++) { const a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], k = clamp(Math.round(hyp(c[0] - b[0], c[1] - b[1]) / (step || 0.45)), 2, 14);
      for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); out.push([r4(f(0)), r4(f(1))]); } }
    return tidy(out);
  }
  /* triangulação por orelhas, com buracos ligados por pontes: devolve triângulos de pontos, no sentido do contorno positivo */
  function tess(o, holes) {
    let P = areaS(o) < 0 ? o.slice().reverse() : o.slice();
    const H = (holes || []).map(h => (areaS(h) > 0 ? h.slice().reverse() : h.slice())).filter(h => h.length > 2).map(h => ({h, x: Math.max(...h.map(p => p[0]))})).sort((a, b) => b.x - a.x);
    const ccw = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (const {h, x} of H) {
      const hi = h.findIndex(p => p[0] === x), M = h[hi]; let best = null, bx = Infinity;
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] > M[1]) === (b[1] > M[1]) && a[1] !== M[1] && b[1] !== M[1]) continue; if (a[1] === b[1]) continue;
        const t = (M[1] - a[1]) / (b[1] - a[1]); if (t < 0 || t > 1 || b[1] < a[1]) continue; const X = a[0] + (b[0] - a[0]) * t; if (X >= M[0] - 1e-12 && X < bx) { bx = X; best = a[0] > b[0] ? i : (i + 1) % P.length; } }
      if (best == null) continue;
      const Q = P[best], I = [bx, M[1]]; let vi = best;
      if (Math.abs(Q[0] - I[0]) > 1e-12 || Math.abs(Q[1] - I[1]) > 1e-12) { let bt = Infinity; P.forEach((p, i) => { if (p[0] < M[0] - 1e-12) return; const s1 = ccw(M, I, p), s2 = ccw(I, Q, p), s3 = ccw(Q, M, p), neg = s1 < -1e-12 || s2 < -1e-12 || s3 < -1e-12, pos = s1 > 1e-12 || s2 > 1e-12 || s3 > 1e-12; if (neg && pos) return; const pr = P[(i - 1 + P.length) % P.length], nx = P[(i + 1) % P.length]; const convex = ccw(pr, p, nx) > 0, vis = convex ? ccw(pr, p, M) > -1e-12 && ccw(p, nx, M) > -1e-12 : ccw(pr, p, M) > -1e-12 || ccw(p, nx, M) > -1e-12; if (!vis) return; const an = Math.abs(p[1] - M[1]) / (hyp(p[0] - M[0], p[1] - M[1]) || 1e-12); if (an < bt - 1e-12 || (Math.abs(an - bt) < 1e-12 && p[0] < P[vi][0])) { bt = an; vi = i; } }); }
      P = P.slice(0, vi + 1).concat(h.slice(hi), h.slice(0, hi + 1), P.slice(vi));
    }
    const V = P.map((_, i) => i), T = []; let guard = P.length * P.length + 10;
    while (V.length > 3 && guard-- > 0) {
      let bi = -1, bq = -1;
      for (let k = 0; k < V.length; k++) {
        const a = P[V[(k - 1 + V.length) % V.length]], b = P[V[k]], c = P[V[(k + 1) % V.length]], s = ccw(a, b, c);
        if (s <= 1e-13) { if (Math.abs(s) <= 1e-13) { bi = k; bq = 2; break; } continue; }
        let ok = true; for (const j of V) { const p = P[j]; if (p === a || p === b || p === c || (p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1]) || (p[0] === c[0] && p[1] === c[1])) continue; if (ccw(a, b, p) >= -1e-13 && ccw(b, c, p) >= -1e-13 && ccw(c, a, p) >= -1e-13) { ok = false; break; } }
        if (!ok) continue; const e = Math.max(hyp(b[0] - a[0], b[1] - a[1]), hyp(c[0] - b[0], c[1] - b[1]), hyp(a[0] - c[0], a[1] - c[1])), q = s / (e * e); if (q > bq) { bq = q; bi = k; if (q > 0.6) break; }
      }
      if (bi < 0) break;
      const a = P[V[(bi - 1 + V.length) % V.length]], b = P[V[bi]], c = P[V[(bi + 1) % V.length]]; if (ccw(a, b, c) > 1e-13) T.push([a, b, c]); V.splice(bi, 1);
    }
    if (V.length === 3 && ccw(P[V[0]], P[V[1]], P[V[2]]) > 1e-13) T.push(V.map(i => P[i]));
    return T;
  }

  /* ================= leitura e limpeza (os projetos podem vir de fora) ================= */
  const ID = /^[a-z][A-Za-z0-9]{0,12}$/, obj = o => o && typeof o === 'object' && !Array.isArray(o);
  function clean(m) {
    const s = m.site; if (s === undefined) return m; if (!obj(s)) { delete m.site; return m; }
    const okP = p => obj(p) && !check(p.poly), out = {q: num(s.q, 1, 1e9) ? Math.floor(s.q) : 1}, seen = new Set(), id = o => obj(o) && typeof o.id === 'string' && ID.test(o.id) && !seen.has(o.id) && seen.add(o.id);
    const base = (p, o) => { o.poly = p.poly; o.mat = MATS[p.mat] ? p.mat : 'relva'; o.y = num(p.y, -0.5, 1.5) ? p.y : 0; if (p.curb) o.curb = true; if (num(p.rot, -360, 360) && p.rot) o.rot = p.rot; return o; };
    if (okP(s.plot)) out.plot = base(s.plot, {});
    out.surfaces = (Array.isArray(s.surfaces) ? s.surfaces : []).filter(p => okP(p) && id(p)).map(p => base(p, {id: p.id}));
    out.runs = (Array.isArray(s.runs) ? s.runs : []).filter(r => id(r) && RUNS[r.kind] && Array.isArray(r.path) && r.path.length >= 2 && r.path.length <= 240 && r.path.every(p => Array.isArray(p) && p.length === 2 && num(p[0], -1e4, 1e4) && num(p[1], -1e4, 1e4)) && num(r.h, 0.1, 6)).map(r => {
      const o = {id: r.id, kind: r.kind, path: r.path, h: r.h, t: num(r.t, 0.02, 2) ? r.t : RUNS[r.kind].t}; if (r.closed && r.path.length > 2) o.closed = true; if (typeof r.c === 'string' && /^#[0-9a-f]{6}$/i.test(r.c)) o.c = r.c;
      o.gates = (Array.isArray(r.gates) ? r.gates : []).filter(g => id(g) && GATES[g.type] && num(g.s, 0, 239) && num(g.d, 0, 1e4) && num(g.w, 0.4, 10)).map(g => { const q = {id: g.id, type: g.type, s: Math.floor(g.s), d: g.d, w: g.w}; if (g.open) q.open = true; if (g.flip) q.flip = true; return q; });
      o.gates = o.gates.filter(g => g.s < segN(o) && g.d + g.w <= segLen(o, g.s) + 1e-3); return o;
    });
    out.pools = (Array.isArray(s.pools) ? s.pools : []).filter(p => okP(p) && id(p)).map(p => ({id: p.id, shape: POOLS[p.shape] ? p.shape : 'livre', poly: p.poly, d0: num(p.d0, 0.3, 4) ? p.d0 : 1.1, d1: num(p.d1, 0.3, 4) ? p.d1 : 1.6, prof: PROFS[p.prof] ? p.prof : 'plana', steps: STEPS[p.steps] ? p.steps : 'sem', dir: num(p.dir, 0, 3) ? Math.floor(p.dir) : 0, cop: num(p.cop, 0, 1.5) ? p.cop : 0.3, copMat: COPS[p.copMat] ? p.copMat : 'pedra', lin: LINS[p.lin] ? p.lin : 'azulejo'}));
    if (obj(s.auto)) { const ids = L => (Array.isArray(L) ? L.filter(x => typeof x === 'string' && x.length < 48).slice(0, 2000) : []), a = {ids: ids(s.auto.ids), inst: ids(s.auto.inst)}; if (typeof s.auto.style === 'string' && s.auto.style.length < 24) a.style = s.auto.style; if (a.ids.length || a.inst.length) out.auto = a; }
    const canon = v => (Array.isArray(v) ? v.map(canon) : obj(v) ? Object.keys(v).sort().reduce((a, k) => { a[k] = canon(v[k]); return a; }, {}) : v);
    if (JSON.stringify(canon(out)) !== JSON.stringify(canon(s))) m.site = out;   // tudo certo: fica byte a byte como estava
    prune(m); return m;
  }
  const mig0 = K.migrate; K.migrate = m => { const r = mig0(m); try { clean(r); } catch (e) { delete r.site; } return r; };
  function ensure(m) { if (!m.site) m.site = {q: 1, surfaces: [], runs: [], pools: []}; return m.site; }
  function prune(m) { const s = m.site; if (s && !s.plot && !s.surfaces.length && !s.runs.length && !s.pools.length) delete m.site; }
  const empty = m => !m || !m.site;
  function newId(m, p) { const s = ensure(m); return p + (s.q++); }
  function find(m, id) {
    const s = m.site; if (!s || !id) return null; if (id === 'plot') return s.plot ? {kind: 'plot', o: s.plot, id} : null;
    for (const [kind, L] of [['surface', s.surfaces], ['run', s.runs], ['pool', s.pools]]) { const o = L.find(x => x.id === id); if (o) return {kind, o, id}; }
    for (const r of s.runs) { const g = r.gates.find(x => x.id === id); if (g) return {kind: 'gate', o: g, run: r, id}; }
    return null;
  }
  const bad = reason => ({ok: false, reason}), good = (id, x) => Object.assign({ok: true, id}, x);

  /* ================= operações ================= */
  function setPlot(m, poly, o) { const P = tidy(poly), e = check(P); if (e) return bad(e); const s = ensure(m), old = s.plot || {}; s.plot = Object.assign({mat: 'relva', y: 0}, old, {poly: P}); return o ? set(m, 'plot', o) : good('plot'); }
  function addSurface(m, poly, mat, o) { const P = tidy(poly), e = check(P); if (e) return bad(e); const id = newId(m, 's'); m.site.surfaces.push({id, poly: P, mat: MATS[mat] ? mat : 'relva', y: 0}); return o ? set(m, id, o) : good(id); }
  // altera campos de uma superfície, do terreno, de uma linha, de um portão ou de uma piscina
  function set(m, id, v) {
    const f = find(m, id); if (!f) return bad('Já não existe.'); const o = f.o;
    if (f.kind === 'gate') return setGate(m, id, v);
    if (v.poly) { const P = tidy(v.poly), e = check(P); if (e) return bad(e); o.poly = P; if (f.kind === 'pool' && o.shape !== 'livre' && !(o.shape === 'ret' ? rectOf(P) : P.length === 6)) o.shape = 'livre'; }
    if (v.path) { const r = setPath(m, o, v.path); if (r) return bad(r); }
    if (v.kind && RUNS[v.kind] && v.kind !== o.kind) { const a = RUNS[v.kind]; o.kind = v.kind; o.t = a.t; o.h = clamp(o.h, a.min, a.max); delete o.c; }
    for (const k in v) {
      if (['poly', 'path', 'kind', 'id'].includes(k)) continue; const x = v[k];
      if (f.kind === 'run') { if (k === 'h') o.h = r4(clamp(x, RUNS[o.kind].min, RUNS[o.kind].max)); else if (k === 't') o.t = r4(clamp(x, 0.04, 1.5)); else if (k === 'c') { if (x) o.c = x; else delete o.c; } }
      else if (f.kind === 'pool') { if (k === 'd0' || k === 'd1') o[k] = r4(clamp(x, 0.4, 3)); else if (k === 'cop') o.cop = r4(clamp(x, 0, 1.2)); else if ((k === 'prof' && PROFS[x]) || (k === 'steps' && STEPS[x]) || (k === 'copMat' && COPS[x]) || (k === 'lin' && LINS[x])) o[k] = x; else if (k === 'dir') o.dir = ((Math.round(x) % 4) + 4) % 4; }
      else if (k === 'mat') { if (MATS[x]) o.mat = x; } else if (k === 'y') o.y = r4(clamp(x, 0, 1)); else if (k === 'curb') { if (x) o.curb = true; else delete o.curb; } else if (k === 'rot') { if (x % 360) o.rot = x % 360; else delete o.rot; }
    }
    return good(id);
  }
  function remove(m, id) {
    const f = find(m, id); if (!f) return bad('Já não existe.'); const s = m.site;
    if (f.kind === 'plot') delete s.plot; else if (f.kind === 'gate') f.run.gates = f.run.gates.filter(g => g !== f.o); else { const L = f.kind === 'surface' ? 'surfaces' : f.kind === 'run' ? 'runs' : 'pools'; s[L] = s[L].filter(x => x !== f.o); }
    prune(m); return good(id);
  }
  function order(m, id, up) { const L = m.site && m.site.surfaces, i = L ? L.findIndex(x => x.id === id) : -1; if (i < 0) return bad('Já não existe.'); const o = L.splice(i, 1)[0]; if (up) L.push(o); else L.unshift(o); return good(id); }
  const ptsOf = f => (f.kind === 'run' ? f.o.path : f.o.poly);
  function movePts(m, id, P) { const f = find(m, id); return !f ? bad('Já não existe.') : set(m, id, f.kind === 'run' ? {path: P} : {poly: P}); }
  function move(m, id, d) {
    const f = find(m, id); if (!f) return bad('Já não existe.');
    if (f.kind === 'gate') { const L = seg(f.run, f.o.s); return setGate(m, id, {d: f.o.d + d[0] * L.u[0] + d[1] * L.u[1]}); }
    return movePts(m, id, ptsOf(f).map(p => [p[0] + d[0], p[1] + d[1]]));
  }
  function duplicate(m, id, d) {
    const f = find(m, id); if (!f || f.kind === 'plot' || f.kind === 'gate') return bad('Isto não se duplica.'); const o = clone(f.o), s = m.site;
    o.id = newId(m, o.id[0]); if (o.gates) o.gates.forEach(g => { g.id = newId(m, 'g'); });
    (f.kind === 'surface' ? s.surfaces : f.kind === 'run' ? s.runs : s.pools).push(o); return move(m, o.id, d || [1, 1]);
  }
  function moveVertex(m, id, i, p) { const f = find(m, id); if (!f) return bad('Já não existe.'); const P = ptsOf(f).map(q => q.slice()); if (!P[i]) return bad('Canto inválido.'); const R = f.kind !== 'run' && rectOf(P);
    if (R) {   // um retângulo continua retângulo: o canto oposto fica
      const k = (i + 2) % 4, A = P[k], a = [p[0] - A[0], p[1] - A[1]], U = i % 2 ? R.v : R.u, V = i % 2 ? R.u : R.v; void U; void V; const pu = a[0] * R.u[0] + a[1] * R.u[1], pv = a[0] * R.v[0] + a[1] * R.v[1];
      const own = (q, c) => (q[0] - A[0]) * c[0] + (q[1] - A[1]) * c[1], Q = P.map(q => { const u = Math.abs(own(q, R.u)) > 1e-3 ? pu : 0, v = Math.abs(own(q, R.v)) > 1e-3 ? pv : 0; return [A[0] + R.u[0] * u + R.v[0] * v, A[1] + R.u[1] * u + R.v[1] * v]; });
      if (Math.abs(pu) < 0.15 || Math.abs(pv) < 0.15) return bad('Ficou demasiado pequeno.'); return movePts(m, id, Q);
    }
    P[i] = p; return movePts(m, id, P); }
  // empurra o lado i (para fora positivo), mantendo as direções dos vizinhos
  function moveSide(m, id, i, d) {
    const f = find(m, id); if (!f) return bad('Já não existe.'); const P = ptsOf(f).map(q => q.slice()), closed = f.kind !== 'run' || f.o.closed, n = P.length; if (!P[i] || (!closed && i >= n - 1)) return bad('Lado inválido.');
    const j = (i + 1) % n, a = P[i], b = P[j], L = hyp(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], sg = closed && areaS(P) < 0 ? -1 : 1, nn = [u[1] * sg, -u[0] * sg];
    const slide = (p, q) => { if (!q) return [p[0] + nn[0] * d, p[1] + nn[1] * d]; const x = p[0] - q[0], y = p[1] - q[1], l = hyp(x, y) || 1, w = [x / l, y / l], k = w[0] * nn[0] + w[1] * nn[1]; return Math.abs(k) < 0.2 ? [p[0] + nn[0] * d, p[1] + nn[1] * d] : [p[0] + w[0] * d / k, p[1] + w[1] * d / k]; };
    const pa = closed || i > 0 ? P[(i - 1 + n) % n] : null, pb = closed || j < n - 1 ? P[(j + 1) % n] : null, na = slide(a, pa), nb = slide(b, pb);
    if (hyp(nb[0] - na[0], nb[1] - na[1]) < 0.05 || (nb[0] - na[0]) * u[0] + (nb[1] - na[1]) * u[1] < 0) return bad('Não dá para ir mais.');
    P[i] = na; P[j] = nb; return movePts(m, id, P);
  }
  // comprimento exato do lado i: a ponta seguinte (e tudo o que vem depois dela, nas linhas) desloca-se
  function setSide(m, id, i, len) {
    const f = find(m, id); if (!f) return bad('Já não existe.'); const P = ptsOf(f).map(q => q.slice()), n = P.length, j = (i + 1) % n, a = P[i], b = P[j], L = hyp(b[0] - a[0], b[1] - a[1]); if (!(len > 0.05)) return bad('Medida demasiado curta.');
    const k = (len - L) / L, d = [(b[0] - a[0]) * k, (b[1] - a[1]) * k];
    if (f.kind === 'run') { for (let q = j; q < n && (j || !f.o.closed); q++) P[q] = [P[q][0] + d[0], P[q][1] + d[1]]; if (f.o.closed && j) for (let q = 0; q < i; q++) P[q] = P[q]; return movePts(m, id, P); }
    if (rectOf(P)) { const q = (j + 1) % n; P[j] = [b[0] + d[0], b[1] + d[1]]; P[q] = [P[q][0] + d[0], P[q][1] + d[1]]; return movePts(m, id, P); }
    return moveSide(m, id, j, (() => { const c = P[(j + 1) % n], l = hyp(c[0] - b[0], c[1] - b[1]) || 1, sg = areaS(P) < 0 ? -1 : 1, nn = [(c[1] - b[1]) / l * sg, -(c[0] - b[0]) / l * sg], w = [d[0], d[1]]; return w[0] * nn[0] + w[1] * nn[1]; })());
  }
  function addVertex(m, id, i, p) { const f = find(m, id); if (!f) return bad('Já não existe.'); const P = ptsOf(f).map(q => q.slice()); P.splice(i + 1, 0, p); if (f.kind === 'run') { const g0 = clone(f.o.gates), a = P[i], cut = hyp(p[0] - a[0], p[1] - a[1]); f.o.gates = g0.map(g => { if (g.s > i) g.s++; else if (g.s === i && g.d + g.w / 2 > cut) { g.s++; g.d = r4(Math.max(0, g.d - cut)); } return g; }); } return movePts(m, id, P); }
  function removeVertex(m, id, i) { const f = find(m, id); if (!f) return bad('Já não existe.'); const P = ptsOf(f).map(q => q.slice()); if (P.length <= (f.kind === 'run' ? 2 : 3)) return bad('Já não dá para tirar mais cantos.'); P.splice(i, 1); if (f.kind === 'run') f.o.gates = f.o.gates.filter(g => g.s !== i && g.s !== i - 1).map(g => { if (g.s > i) g.s--; return g; }); return movePts(m, id, P); }

  /* ---- linhas: muros, vedações, sebes ---- */
  const segN = r => r.path.length - (r.closed ? 0 : 1), segLen = (r, i) => { const a = r.path[i], b = r.path[(i + 1) % r.path.length]; return hyp(b[0] - a[0], b[1] - a[1]); };
  function seg(r, i) { const a = r.path[i], b = r.path[(i + 1) % r.path.length], len = hyp(b[0] - a[0], b[1] - a[1]) || 1e-9; return {a, b, len, u: [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n: [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]}; }
  function pathOk(P, closed) { if (P.length < 2 || P.length > 240) return 'Faltam pontos.'; if (closed && P.length < 3) return 'Faltam pontos.'; for (let i = 0; i < P.length - (closed ? 0 : 1); i++) if (hyp(P[(i + 1) % P.length][0] - P[i][0], P[(i + 1) % P.length][1] - P[i][1]) < 0.1) return 'Ficou demasiado curto.'; return P.every(p => num(p[0], -1e4, 1e4) && num(p[1], -1e4, 1e4)) ? null : 'Pontos inválidos.'; }
  const postW = r => (r.kind === 'muro' || r.kind === 'grade' ? 0.3 : 0.1);
  // encaixa um portão no troço: não sai das pontas nem fica por cima de outro
  function fitGate(r, g) {
    const L = segLen(r, g.s), pw = postW(r), T = GATES[g.type], others = r.gates.filter(x => x !== g && x.id !== g.id && x.s === g.s).sort((a, b) => a.d - b.d), w0 = clamp(g.w, T.min, T.max);
    let free = [[pw, L - pw]]; others.forEach(o => { free = free.flatMap(([a, b]) => { const x = o.d - pw, y = o.d + o.w + pw; return y <= a || x >= b ? [[a, b]] : [[a, x], [y, b]]; }); });
    free = free.filter(([a, b]) => b - a >= T.min - 1e-9); if (!free.length) return null;
    const c = g.d + w0 / 2; let best = null; free.forEach(([a, b]) => { const w = Math.min(w0, b - a), d = clamp(c - w / 2, a, b - w), e = Math.abs(d + w / 2 - c) + (w0 - w) * 10; if (!best || e < best.e) best = {d: r4(d), w: r4(w), e}; });
    return best;
  }
  function setPath(m, r, P0) {
    const P = P0.map(p => [r4(p[0]), r4(p[1])]), e = pathOk(P, r.closed); if (e) return e; const old = r.path; r.path = P;
    const g0 = r.gates; r.gates = []; for (const g of g0) { if (g.s >= segN(r)) continue; const q = clone(g); if (old.length === P.length) { const a = old[g.s], b = P[g.s], n = (g.s + 1) % P.length; const moveA = hyp(a[0] - b[0], a[1] - b[1]) > 1e-6, moveB = hyp(old[n][0] - P[n][0], old[n][1] - P[n][1]) > 1e-6; if (moveA && !moveB) { const Lo = hyp(old[n][0] - a[0], old[n][1] - a[1]); q.d = q.d + segLen(r, g.s) - Lo; } } const f = fitGate(r, q); if (f) { q.d = f.d; q.w = f.w; r.gates.push(q); } }
    return null;
  }
  function addRun(m, path, kind, o) {
    o = o || {}; const T = RUNS[kind]; if (!T) return bad('Tipo desconhecido.'); const P = tidy(path), closed = !!o.closed && P.length > 2, e = pathOk(P, closed); if (e) return bad(e);
    const id = newId(m, 'r'), r = {id, kind, path: P, h: r4(clamp(o.h || T.h, T.min, T.max)), t: r4(o.t || T.t)}; if (closed) r.closed = true; if (o.c) r.c = o.c; r.gates = []; m.site.runs.push(r); return good(id);
  }
  // junta mais um ponto à ponta (ou fecha, se voltar ao início)
  function extendRun(m, id, p, atStart) {
    const f = find(m, id); if (!f || f.kind !== 'run' || f.o.closed) return bad('Esta linha já está fechada.'); const r = f.o, P = r.path, far = atStart ? P[P.length - 1] : P[0];
    if (P.length > 2 && hyp(far[0] - p[0], far[1] - p[1]) < 0.05) { r.closed = true; if (atStart) { /* o fecho liga a última ao início: os índices dos troços mantêm-se */ } return good(id, {closed: true}); }
    const Q = P.map(q => q.slice()); if (atStart) { Q.unshift([p[0], p[1]]); r.gates.forEach(g => { g.s++; }); } else Q.push([p[0], p[1]]);
    const e = pathOk(Q.map(q => [r4(q[0]), r4(q[1])]), false); if (e) { if (atStart) r.gates.forEach(g => { g.s--; }); return bad(e); } r.path = Q.map(q => [r4(q[0]), r4(q[1])]); return good(id);
  }
  function addGate(m, id, s, d, type, o) {
    const f = find(m, id); if (!f || f.kind !== 'run') return bad('Escolhe um muro ou uma vedação.'); const r = f.o, T = GATES[type]; if (!T || s < 0 || s >= segN(r)) return bad('Sítio inválido.');
    const g = {id: 'g0', type, s, w: (o && o.w) || Math.min(T.w, Math.max(T.min, segLen(r, s) - 2 * postW(r)))}; g.d = d - g.w / 2; const k = fitGate(r, g); if (!k) return bad('Aqui não cabe: ' + T.name.toLowerCase() + ' precisa de ' + (T.min + 2 * postW(r)).toFixed(2).replace('.', ',') + ' m livres.');
    g.id = newId(m, 'g'); g.d = k.d; g.w = k.w; if (o && o.open) g.open = true; r.gates.push({id: g.id, type, s, d: g.d, w: g.w, ...(g.open ? {open: true} : {})}); return good(g.id);
  }
  function setGate(m, id, v) {
    const f = find(m, id); if (!f || f.kind !== 'gate') return bad('Já não existe.'); const q = clone(f.o), c = q.d + q.w / 2; if (v.type && GATES[v.type]) { if (q.type !== v.type && !v.w) q.w = GATES[v.type].w; q.type = v.type; } if (v.w) q.w = v.w; if (v.s != null) q.s = v.s;
    q.d = v.d != null ? v.d : c - clamp(q.w, GATES[q.type].min, GATES[q.type].max) / 2; const k = q.s >= 0 && q.s < segN(f.run) ? fitGate(f.run, q) : null; if (!k) return bad('Não cabe neste troço.');
    q.d = k.d; q.w = k.w; if ('open' in v) { if (v.open) q.open = true; else delete q.open; } if ('flip' in v) { if (v.flip) q.flip = true; else delete q.flip; } f.run.gates[f.run.gates.indexOf(f.o)] = q; return good(id);
  }
  function runInfo(r) { let len = 0; for (let i = 0; i < segN(r); i++) len += segLen(r, i); return {len, net: len - r.gates.reduce((s, g) => s + g.w, 0), n: segN(r)}; }
  // troço e distância mais próximos de um ponto
  function nearRun(r, p) { let b = null; for (let i = 0; i < segN(r); i++) { const s = seg(r, i), t = clamp((p[0] - s.a[0]) * s.u[0] + (p[1] - s.a[1]) * s.u[1], 0, s.len), d = hyp(p[0] - s.a[0] - s.u[0] * t, p[1] - s.a[1] - s.u[1] * t); if (!b || d < b.dist) b = {s: i, d: t, dist: d}; } return b; }

  /* ---- piscinas ---- */
  function poolPoly(shape, x0, z0, w, d) {
    w = Math.max(w, 0.01); d = Math.max(d, 0.01);
    if (shape === 'L') return [[x0, z0 + d], [x0 + w, z0 + d], [x0 + w, z0 + d * 0.5], [x0 + w * 0.45, z0 + d * 0.5], [x0 + w * 0.45, z0], [x0, z0]];
    if (shape === 'livre') { const c = [x0 + w / 2, z0 + d / 2], k = [[-0.5, -0.1], [-0.28, -0.46], [0.12, -0.36], [0.4, -0.42], [0.5, 0.02], [0.3, 0.44], [-0.08, 0.3], [-0.36, 0.42]]; const P = smooth(k.map(q => [c[0] + q[0] * w, c[1] + q[1] * d]), 0.4), b = box(P); return P.map(p => [r4(x0 + (p[0] - b[0]) / (b[2] - b[0]) * w), r4(z0 + (p[1] - b[1]) / (b[3] - b[1]) * d)]); }
    return rectP(x0, z0, x0 + w, z0 + d);
  }
  function addPool(m, poly, shape, o) { const P = tidy(poly), e = check(P); if (e) return bad(e); if (area(P) < 1) return bad('Piscina demasiado pequena.'); const b = box(P), id = newId(m, 'p');
    m.site.pools.push(({id, shape: POOLS[shape] ? shape : 'livre', poly: P, d0: 1.1, d1: 1.7, prof: 'rampa', steps: shape === 'livre' ? 'escada' : 'degraus', dir: b[2] - b[0] >= b[3] - b[1] ? 3 : 2, cop: 0.3, copMat: 'pedra', lin: 'azulejo'})); return o ? set(m, id, o) : good(id); }
  const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // lado da parte baixa: 0 frente (z+), 1 direita, 2 trás, 3 esquerda
  function depthFn(p) {
    const v = DIRS[p.dir || 0], t = p.poly.map(q => q[0] * v[0] + q[1] * v[1]), hi = Math.max(...t), lo = Math.min(...t), L = hi - lo || 1, a = Math.min(p.d0, p.d1), b = Math.max(p.d0, p.d1), k = q => (hi - q[0] * v[0] - q[1] * v[1]) / L, st = p.steps === 'degraus' ? Math.min(0.5, 1.5 / L) : 0;
    const f = p.prof === 'plana' ? () => p.d0 : p.prof === 'rampa' ? q => a + (b - a) * clamp((k(q) - st) / (1 - st), 0, 1) : q => a + (b - a) * clamp((k(q) - 0.5) / 0.22, 0, 1);
    const cuts = (p.prof === 'fundao' ? [0.5, 0.72] : p.prof === 'rampa' && st ? [st] : []).map(c => hi - c * L); return {f, v, hi, lo, L, cuts};
  }
  // chão da piscina em zonas planas: [{o, h, y}] e as arestas da margem já partidas nas zonas
  function poolCells(p) {
    const D = depthFn(p), P = p.poly.map(q => [q[0], -q[1]]), v = [D.v[0], -D.v[1]], w = [-v[1], v[0]], R = 1e3, A = SW.arrange([{pts: P}], D.cuts.map(c => [[v[0] * c - w[0] * R, v[1] * c - w[1] * R], [v[0] * c + w[0] * R, v[1] * c + w[1] * R]]));
    const cells = []; for (let c = 1; c < A.ncell; c++) { if (!A.cov[c] || !A.cov[c][0]) continue; const nx = new Map(), add = (a, b) => (nx.get(a) || nx.set(a, []).get(a)).push(b); A.E.forEach(e => { if (e.l === e.r) return; if (e.l === c) add(e.a, e.b); else if (e.r === c) add(e.b, e.a); }); (SW.nest(SW.trace(nx, i => A.P[i]) || [], i => A.P[i]) || []).forEach(q => cells.push({o: q.o.map(i => A.P[i]), h: q.h.map(L => L.map(i => A.P[i]))})); }
    const rim = A.E.filter(e => { const a = A.cov[e.l] && A.cov[e.l][0], b = A.cov[e.r] && A.cov[e.r][0]; return !!a !== !!b; }).map(e => { const inL = A.cov[e.l] && A.cov[e.l][0]; return inL ? [A.P[e.a], A.P[e.b]] : [A.P[e.b], A.P[e.a]]; });
    return {cells, rim, y: q => -D.f([q[0], -q[1]]), D};
  }
  function poolInfo(p) {   // área da água, volume (água 10 cm abaixo da borda) e perímetro
    const C = poolCells(p); let vol = 0, ar = 0; C.cells.forEach(c => tess(c.o, c.h).forEach(t => { const a = Math.abs(areaS(t)); ar += a; vol += a * (-(C.y(t[0]) + C.y(t[1]) + C.y(t[2])) / 3 - 0.1); }));
    return {area: ar, vol, per: p.poly.reduce((s, q, i) => { const b = p.poly[(i + 1) % p.poly.length]; return s + hyp(q[0] - b[0], q[1] - b[1]); }, 0)};
  }
  function poolOuter(p) { return p.cop > 0.005 ? offset(p.poly, true, areaS(p.poly) < 0 ? p.cop : -p.cop) : p.poly.map(q => q.slice()); }

  /* ================= planta da casa ================= */
  function footprint(m) {
    const out = [];   // polígonos em (x, −z)
    const w = m.w; if (w && w.s && Object.keys(w.s).length) { try { SW.build(w).list.forEach(c => { if (Math.abs(c.res.base) < 0.35) c.res.segs.forEach(s => out.push(s.poly)); }); } catch (e) { /* sem paredes legíveis: ficam os chãos */ } }
    const V = m.v || []; (m.f || []).forEach(f => { if (!f || !f.o || f.o.length < 3) return; for (const i of f.o) if (Math.abs(V[i][1]) > 0.02) return; const L = f.o.map(i => [V[i][0], -V[i][2]]); if (Math.abs(areaS(L)) > 1e-4) out.push(L); });
    return out;
  }
  const inHouse = (F, p) => F.some(P => inPoly([p[0], -p[1]], P));

  /* ================= arranjo: um dono por célula ================= */
  let memo = null;
  function regions(m) {
    const s = m.site; if (!s) return {items: [], area: {}, edges: [], house: []}; const F = footprint(m), key = JSON.stringify([s.plot, s.surfaces, s.pools.map(p => [p.poly, p.cop]), F]); if (memo && memo.key === key) return memo.R;
    const fl = P => P.map(p => [p[0], -p[1]]), polys = [], who = [];
    if (s.plot) { polys.push({pts: fl(s.plot.poly)}); who.push(['plot']); } s.surfaces.forEach(x => { polys.push({pts: fl(x.poly)}); who.push(['surface', x.id]); }); s.pools.forEach(p => { polys.push({pts: fl(poolOuter(p))}); who.push(['pool', p.id]); }); F.forEach(P => { polys.push({pts: P}); who.push(['house']); });
    const A = SW.arrange(polys, []), own = new Array(A.ncell).fill(null);
    for (let c = 1; c < A.ncell; c++) { const cv = A.cov[c]; if (!cv) continue; let o = null; for (let j = 0; j < who.length; j++) if (cv[j]) { const k = who[j][0]; if (k === 'house') { o = '!h'; break; } o = k === 'pool' ? '!p' + who[j][1] : (o && o[1] === 'p' ? o : who[j][1] || 'plot'); } own[c] = o; }
    const by = new Map(); A.E.forEach(e => { const l = own[e.l], r = own[e.r]; if (l === r) return; const put = (o, a, b) => { let n = by.get(o); if (!n) by.set(o, n = new Map()); (n.get(a) || n.set(a, []).get(a)).push(b); }; if (l && l[0] !== '!') put(l, e.a, e.b); if (r && r[0] !== '!') put(r, e.b, e.a); });
    const at = i => A.P[i], items = [], ar = {};
    by.forEach((nx, id) => { const o = id === 'plot' ? s.plot : s.surfaces.find(x => x.id === id), loops = SW.nest(SW.trace(nx, at) || [], at) || []; let a = 0; const L = loops.map(q => { const O = q.o.map(at), H = q.h.map(h => h.map(at)); a += areaS(O) + H.reduce((x, h) => x + areaS(h), 0); return {o: O, h: H}; }); ar[id] = a; items.push({id, mat: o.mat, y: o.y || 0, rot: o.rot || 0, curb: !!o.curb, loops: L}); });
    const edges = A.E.filter(e => own[e.l] !== own[e.r]).map(e => ({a: at(e.a), b: at(e.b), l: own[e.l], r: own[e.r]}));
    const R = {items, area: ar, edges, house: F}; memo = {key, R}; return R;
  }
  const areas = m => regions(m).area;
  function plotInfo(m) { const s = m.site; if (!s || !s.plot) return null; const F = footprint(m), P = s.plot.poly.map(p => [p[0], -p[1]]); let house = 0; if (F.length) { const A = SW.arrange([{pts: P}].concat(F.map(pts => ({pts}))), []); const cell = new Float64Array(A.ncell); A.E.forEach(e => { const p = A.P[e.a], q = A.P[e.b], x = (p[0] * q[1] - q[0] * p[1]) / 2; cell[e.l] += x; cell[e.r] -= x; }); for (let c = 1; c < A.ncell; c++) if (A.cov[c] && A.cov[c].some((v, j) => j && v)) house += cell[c]; } const a = area(P); return {area: a, house, free: a - house, ratio: a ? house / a : 0}; }
  function bounds(m) { const s = m.site; if (!s) return null; const b = [Infinity, Infinity, -Infinity, -Infinity]; let h = 0, d = 0; const put = P => P.forEach(p => { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); if (s.plot) put(s.plot.poly); s.surfaces.forEach(x => put(x.poly)); s.runs.forEach(r => { put(r.path); h = Math.max(h, r.h); }); s.pools.forEach(p => { put(p.poly); d = Math.min(d, -Math.max(p.d0, p.d1)); }); return isFinite(b[0]) ? {x0: b[0], z0: b[1], x1: b[2], z1: b[3], h, d} : null; }

  /* ================= malhas: baldes por material, sem dependências ================= */
  function MB() { this.parts = new Map(); this.lines = []; }
  MB.prototype.bin = function (mat, tint) { const k = mat + '|' + (tint || ''); let b = this.parts.get(k); if (!b) this.parts.set(k, b = {mat, tint: tint || null, pos: [], nor: [], uv: []}); return b; };
  MB.prototype.tri = function (b, a, c, d, n, ua, uc, ud) { b.pos.push(...a, ...c, ...d); b.nor.push(...n, ...n, ...n); b.uv.push(...ua, ...uc, ...ud); };
  // quadrilátero plano, visto de fora no sentido anti-horário; uv em metros a partir do 1.º ponto
  MB.prototype.quad = function (b, p, q, r, s, u0) {
    const a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], c = [s[0] - p[0], s[1] - p[1], s[2] - p[2]]; let n = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]]; const l = hyp(...n); if (l < 1e-10) return; n = n.map(x => x / l);
    const la = hyp(...a) || 1, U = a.map(x => x / la), W = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]], uv = z => { const d = [z[0] - p[0], z[1] - p[1], z[2] - p[2]]; return [(u0 || 0) + d[0] * U[0] + d[1] * U[1] + d[2] * U[2], d[0] * W[0] + d[1] * W[1] + d[2] * W[2]]; };
    const A = uv(p), B = uv(q), C = uv(r), D = uv(s); this.tri(b, p, q, r, n, A, B, C); this.tri(b, p, r, s, n, A, C, D);
  };
  // prisma vertical sobre um contorno em (x, z)
  MB.prototype.col = function (mat, tint, P, y0, y1, o) {
    o = o || {}; const b = this.bin(mat, tint), Q = areaS(P) > 0 ? P.slice().reverse() : P, n = Q.length; let run = 0;   // em (x, z) o sentido visto de cima é o contrário
    for (let i = 0; i < n; i++) { const p = Q[i], q = Q[(i + 1) % n], L = hyp(q[0] - p[0], q[1] - p[1]); if (!(o.skip && o.skip(p, q))) this.quad(b, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], run); run += L;
      if (o.lines !== false) { this.lines.push(p[0], y1, p[1], q[0], y1, q[1]); if (o.lines === 'all') this.lines.push(p[0], Math.max(0, y0), p[1], p[0], y1, p[1]); } }
    const flat = (y, up) => tess(Q.map(p => [p[0], -p[1]])).forEach(t => { const T = up ? t : t.slice().reverse(); this.tri(b, ...T.map(p => [p[0], y, -p[1]]), [0, up ? 1 : -1, 0], ...T.map(p => [p[0], p[1]])); }); flat(y1, true); if (o.bottom) flat(y0, false);
    return this;
  };
  // caixa numa moldura local: s ao longo de u, t ao longo de n, y
  MB.prototype.box = function (mat, tint, F, s0, s1, t0, t1, y0, y1, o) { const p = (s, t) => [F.o[0] + F.u[0] * s + F.n[0] * t, F.o[1] + F.u[1] * s + F.n[1] * t]; return this.col(mat, tint, [p(s0, t0), p(s1, t0), p(s1, t1), p(s0, t1)], y0, y1, Object.assign({lines: false, bottom: y0 > 0.03}, o)); };
  MB.prototype.out = function () { return {parts: [...this.parts.values()].filter(p => p.pos.length), lines: this.lines}; };

  /* ---- chão ---- */
  function groundMesh(m) {
    const R = regions(m), res = [];
    const hOf = id => { const o = id === 'plot' ? m.site.plot : m.site.surfaces.find(x => x.id === id); return (o.y || 0) + TOP; };
    R.items.forEach(it => {
      const B = new MB(), b = B.bin(it.mat), y = it.y + TOP, c = Math.cos(it.rot * Math.PI / 180), s = Math.sin(it.rot * Math.PI / 180), uv = p => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c];
      it.loops.forEach(L => tess(L.o, L.h).forEach(t => B.tri(b, ...t.map(p => [p[0], y, -p[1]]), [0, 1, 0], ...t.map(uv))));
      // lados à vista: contra uma superfície mais baixa, ou a borda do terreno (corte de terra)
      const side = [];
      R.edges.forEach(e => { const l = e.l === it.id; if (!l && e.r !== it.id) return; const o = l ? e.r : e.l; if (o && o[0] === '!') return; const [p, q] = l ? [e.a, e.b] : [e.b, e.a], yo = o ? hOf(o) : SKIRT; side.push([p, q, o]);
        if (yo < y - 1e-4) { const P = [p[0], -p[1]], Q = [q[0], -q[1]], mid = o ? yo : Math.max(yo, y - 0.05); B.quad(b, [P[0], mid, P[1]], [Q[0], mid, Q[1]], [Q[0], y, Q[1]], [P[0], y, P[1]]); if (!o && mid > yo) B.quad(B.bin('corte'), [P[0], yo, P[1]], [Q[0], yo, Q[1]], [Q[0], mid, Q[1]], [P[0], mid, P[1]]); }
        B.lines.push(p[0], y + 0.001, -p[1], q[0], y + 0.001, -q[1]); });
      if (it.curb) curb(B, it, side, y);
      res.push(Object.assign({id: it.id}, B.out()));
    });
    return res;
  }
  // lancil: faixa de pedra em cima da linha de contorno, só onde a superfície toca noutra (ou na rua), nunca na casa nem na piscina
  function curb(B, it, side, y) {
    const w = 0.05, keep = new Set(side.map(([p, q]) => p.join() + '>' + q.join()));
    it.loops.forEach(L => [L.o, ...L.h].forEach(P => { const n = P.length, a = offset(P, true, w), b = offset(P, true, -w), ok = P.map((p, i) => keep.has(p.join() + '>' + P[(i + 1) % n].join()));
      P.forEach((p, i) => { if (!ok[i]) return; const j = (i + 1) % n, e = P[j], l = hyp(e[0] - p[0], e[1] - p[1]) || 1, nn = [-(e[1] - p[1]) / l * w, (e[0] - p[0]) / l * w], A = ok[(i - 1 + n) % n] ? [a[i], b[i]] : [[p[0] + nn[0], p[1] + nn[1]], [p[0] - nn[0], p[1] - nn[1]]], C = ok[j] ? [a[j], b[j]] : [[e[0] + nn[0], e[1] + nn[1]], [e[0] - nn[0], e[1] - nn[1]]];
        B.col('pedra', null, [A[0], C[0], C[1], A[1]].map(q => [q[0], -q[1]]), y - 0.08, y + 0.045, {lines: false}); }); }));
  }

  /* ---- muros, vedações, sebes ---- */
  // contorno em planta do troço i entre s0 e s1, com o canto em meia-esquadria nas pontas livres
  function strips(r, o0, o1) { const L = offset(r.path, r.closed, o1), R = offset(r.path, r.closed, o0), n = r.path.length; return (i, s0, s1) => { const S = seg(r, i), j = (i + 1) % n, at = (s, t) => [S.a[0] + S.u[0] * s + S.n[0] * t, S.a[1] + S.u[1] * s + S.n[1] * t]; const p0 = s0 <= 1e-6 ? R[i] : at(s0, o0), q0 = s0 <= 1e-6 ? L[i] : at(s0, o1), p1 = s1 >= S.len - 1e-6 ? R[j] : at(s1, o0), q1 = s1 >= S.len - 1e-6 ? L[j] : at(s1, o1); return [p0, p1, q1, q0]; }; }
  function spans(r, i) { const L = segLen(r, i), G = r.gates.filter(g => g.s === i).sort((a, b) => a.d - b.d), out = []; let s = 0; G.forEach(g => { if (g.d - s > 1e-3) out.push([s, g.d]); s = g.d + g.w; }); if (L - s > 1e-3) out.push([s, L]); return out; }
  const noise = (x, y, z) => { const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return h - Math.floor(h); };
  function runMesh(r) {
    const B = new MB(), T = RUNS[r.kind], n = segN(r), t = r.t, h = r.h, WALL = r.c || '#ece7dc', METAL = 'metal-preto', WOOD = r.c || null;
    const wall = (top, cap) => { const q = strips(r, -t / 2, t / 2), c = strips(r, -t / 2 - 0.025, t / 2 + 0.025); for (let i = 0; i < n; i++) spans(r, i).forEach(([a, b]) => { B.col('reboco', WALL, q(i, a, b), -0.1, top - cap, {lines: 'all'}); if (cap) B.col('pedra', null, c(i, a, b), top - cap, top, {bottom: true}); }); };
    const posts = (F, a, b, gap, fn) => { const L = b - a, k = Math.max(1, Math.ceil(L / gap - 1e-6)); for (let j = 0; j <= k; j++) fn(a + L * j / k, j, k); return L / k; };
    if (r.kind === 'muro') wall(h, 0.04);
    else if (r.kind === 'grade') {
      const hb = clamp(h * 0.38, 0.35, 0.7); wall(hb, 0.04);
      for (let i = 0; i < n; i++) { const S = seg(r, i), F = {o: S.a, u: S.u, n: S.n}; spans(r, i).forEach(([a, b]) => { const x = a > 1e-6 ? a + 0.03 : a, y = b < S.len - 1e-6 ? b - 0.03 : b; if (y - x < 0.08) return; const st = posts(F, x, y, 2.4, s => B.box(METAL, null, F, s - 0.025, s + 0.025, -0.025, 0.025, hb, h, {lines: 'all'})); void st;
        for (const yy of [hb + 0.08, h - 0.1]) B.box(METAL, null, F, x, y, -0.012, 0.012, yy, yy + 0.035); const k = Math.max(1, Math.round((y - x) / 0.115)); for (let j = 1; j < k; j++) { const s = x + (y - x) * j / k; B.box(METAL, null, F, s - 0.007, s + 0.007, -0.007, 0.007, hb + 0.08, h - 0.04); } }); }
    } else if (r.kind === 'madeira') {
      for (let i = 0; i < n; i++) { const S = seg(r, i), F = {o: S.a, u: S.u, n: S.n}; spans(r, i).forEach(([a, b]) => { const x = a > 1e-6 ? a + 0.045 : a, y = b < S.len - 1e-6 ? b - 0.045 : b; if (y - x < 0.1) return; posts(F, x, y, 2, s => B.box('madeira-ext', WOOD, F, s - 0.045, s + 0.045, -0.045, 0.045, -0.05, h, {lines: 'all'}));
        const k = Math.max(2, Math.floor((h - 0.06) / 0.125)); for (let j = 0; j < k; j++) { const yy = 0.06 + (h - 0.08) * j / k; B.box('madeira-ext', WOOD, F, x, y, 0.045, 0.067, yy, yy + (h - 0.08) / k - 0.02); } }); }
    } else if (r.kind === 'rede') {
      for (let i = 0; i < n; i++) { const S = seg(r, i), F = {o: S.a, u: S.u, n: S.n}, at = (s, y) => [S.a[0] + S.u[0] * s, y, S.a[1] + S.u[1] * s]; spans(r, i).forEach(([a, b]) => { const x = a > 1e-6 ? a + 0.03 : a, y = b < S.len - 1e-6 ? b - 0.03 : b; if (y - x < 0.08) return; posts(F, x, y, 2.5, s => B.box('metal-verde', null, F, s - 0.024, s + 0.024, -0.024, 0.024, -0.05, h, {lines: 'all'}));
        B.quad(B.bin('rede'), at(x, 0.03), at(y, 0.03), at(y, h - 0.03), at(x, h - 0.03)); for (const yy of [0.05, h / 2, h - 0.05]) B.box('metal-verde', null, F, x, y, -0.004, 0.004, yy, yy + 0.008); }); }
    } else hedge(B, r);
    // pilares e folhas dos portões
    r.gates.forEach(g => gateMesh(B, r, g)); void T; return B.out();
  }
  // sebe: perfil arredondado e irregular ao longo da linha
  function hedge(B, r) {
    const t = r.t, h = r.h, prof = [[-0.5, 0], [-0.52, 0.35], [-0.5, 0.75], [-0.4, 0.94], [-0.14, 1.0], [0.14, 1.0], [0.4, 0.94], [0.5, 0.75], [0.52, 0.35], [0.5, 0]], b = B.bin('sebe', r.c || null);
    const J = Math.min(0.05, t * 0.09), off = prof.map(p => offset(r.path, r.closed, p[0] * t)), n = r.path.length, jit = p => { const k = [Math.round(p[0] * 1e3), Math.round(p[1] * 1e3), Math.round(p[2] * 1e3)]; return p[1] < 0.02 ? p : [p[0] + (noise(k[0], k[1], k[2]) - 0.5) * 2 * J, p[1] + (noise(k[2], k[0], k[1]) - 0.5) * 1.6 * J, p[2] + (noise(k[1], k[2], k[0]) - 0.5) * 2 * J]; };
    for (let i = 0; i < segN(r); i++) { const S = seg(r, i), j = (i + 1) % n; spans(r, i).forEach(([a, c]) => {
      const x = a > 1e-6 ? a + 0.12 : a, y = c < S.len - 1e-6 ? c - 0.12 : c; if (y - x < 0.1) return; const k = Math.max(1, Math.round((y - x) / 0.32)), rows = [];
      for (let q = 0; q <= k; q++) { const s = x + (y - x) * q / k; rows.push(prof.map((p, pi) => { let P; if (s <= 1e-6) P = off[pi][i]; else if (s >= S.len - 1e-6) P = off[pi][j]; else P = [S.a[0] + S.u[0] * s + S.n[0] * p[0] * t, S.a[1] + S.u[1] * s + S.n[1] * p[0] * t]; return jit([P[0], p[1] * h, P[1]]); })); }
      const nr = rows.map((R, q) => R.map((p, pi) => { const A = rows[Math.max(0, q - 1)][pi], C = rows[Math.min(k, q + 1)][pi], D = R[Math.max(0, pi - 1)], E = R[Math.min(R.length - 1, pi + 1)], u = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], v = [E[0] - D[0], E[1] - D[1], E[2] - D[2]], N = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = hyp(...N) || 1; const o = [p[0] - S.a[0], p[2] - S.a[1]], sd = o[0] * S.n[0] + o[1] * S.n[1]; const f = (N[0] * S.n[0] + N[2] * S.n[1]) * sd + N[1] * 0.02 < 0 ? -1 : 1; return N.map(z => z / l * f); }));
      let v0 = []; { let s = 0; v0 = prof.map((p, pi) => { if (pi) s += hyp((p[0] - prof[pi - 1][0]) * t, (p[1] - prof[pi - 1][1]) * h); return s; }); }
      for (let q = 0; q < k; q++) for (let pi = 0; pi + 1 < prof.length; pi++) { const s0 = x + (y - x) * q / k, s1 = x + (y - x) * (q + 1) / k, V = [[q, pi], [q, pi + 1], [q + 1, pi + 1], [q + 1, pi]], P = V.map(([e, f]) => rows[e][f]), N = V.map(([e, f]) => nr[e][f]), U = [[s0, v0[pi]], [s0, v0[pi + 1]], [s1, v0[pi + 1]], [s1, v0[pi]]];
        for (const T of [[0, 1, 2], [0, 2, 3]]) T.forEach(e => { b.pos.push(...P[e]); b.nor.push(...N[e]); b.uv.push(...U[e]); }); }
      for (const [q, sg] of [[0, -1], [k, 1]]) { if ((q ? c >= S.len - 1e-6 && (r.closed || i < segN(r) - 1) : a <= 1e-6 && (r.closed || i > 0))) continue; const R = rows[q], N = [S.u[0] * sg, 0, S.u[1] * sg]; for (let pi = 1; pi + 1 < R.length; pi++) { const T = sg > 0 ? [0, pi, pi + 1] : [0, pi + 1, pi]; T.forEach(e => { b.pos.push(...R[e]); b.nor.push(...N); b.uv.push(prof[e][0] * t, prof[e][1] * h); }); } }
    }); }
  }
  function gateMesh(B, r, g) {
    const S = seg(r, g.s), F = {o: S.a, u: S.u, n: S.n}, wood = r.kind === 'madeira', mas = r.kind === 'muro' || r.kind === 'grade', pw = postW(r), WALL = r.c || '#ece7dc', M = wood ? 'madeira-ext' : r.kind === 'rede' ? 'metal-verde' : 'metal-preto', hg = clamp(mas ? r.h : r.h, 0.9, 2.2), ph = hg + (mas ? 0.12 : 0.06), hw = mas ? Math.max(r.t, 0.3) / 2 : pw / 2;
    for (const s of [g.d - pw, g.d + g.w]) { const a = Math.max(0, s), b = Math.min(S.len, s + pw); if (mas) { B.box('reboco', WALL, F, a, b, -hw, hw, -0.1, ph, {lines: 'all'}); B.box('pedra', null, F, a - 0.02, b + 0.02, -hw - 0.02, hw + 0.02, ph, ph + 0.05, {lines: true}); } else B.box(M, wood ? r.c || null : null, F, a, b, -hw, hw, -0.05, ph, {lines: 'all'}); }
    // folha numa moldura própria (de batente roda na dobradiça)
    const leaf = (E, w, z) => { const f = 0.045; if (wood) { for (const y of [0.18, hg - 0.24]) B.box(M, r.c || null, E, 0, w, z - 0.045, z - 0.015, y, y + 0.09); const k = Math.max(2, Math.round(w / 0.12)); for (let j = 0; j < k; j++) B.box(M, r.c || null, E, w * j / k + 0.006, w * (j + 1) / k - 0.006, z - 0.015, z + 0.01, 0.06, hg - 0.04); return; }
      for (const [a, b] of [[0, f], [w - f, w]]) B.box(M, null, E, a, b, z - 0.02, z + 0.02, 0.06, hg - 0.02, {lines: 'all'}); for (const y of [0.06, hg * 0.42, hg - 0.02 - f]) B.box(M, null, E, f, w - f, z - 0.02, z + 0.02, y, y + f);
      if (r.kind === 'rede') { const at = (s, y) => [E.o[0] + E.u[0] * s + E.n[0] * z, y, E.o[1] + E.u[1] * s + E.n[1] * z]; B.quad(B.bin('rede'), at(f, 0.1), at(w - f, 0.1), at(w - f, hg - 0.06), at(f, hg - 0.06)); return; }
      const k = Math.max(2, Math.round((w - 2 * f) / 0.11)); for (let j = 1; j < k; j++) { const s = f + (w - 2 * f) * j / k; B.box(M, null, E, s - 0.007, s + 0.007, z - 0.007, z + 0.007, 0.08, hg - 0.04); }
      if (w > 1.3) { const E2 = {o: E.o, u: E.u, n: E.n}; B.box(M, null, E2, f, w - f, z - 0.004, z + 0.004, 0.1, hg * 0.42); } };
    const frame = (s, ang, rev) => { const c = Math.cos(ang), q = Math.sin(ang), u0 = rev ? [-S.u[0], -S.u[1]] : S.u, n0 = rev ? [-S.n[0], -S.n[1]] : S.n; return {o: [S.a[0] + S.u[0] * s, S.a[1] + S.u[1] * s], u: [u0[0] * c + n0[0] * q, u0[1] * c + n0[1] * q], n: [-u0[0] * q + n0[0] * c, -u0[1] * q + n0[1] * c]}; };
    const sg = g.flip ? -1 : 1, open = g.open ? 88 * Math.PI / 180 : 0;
    if (g.type === 'correr') { const z = sg * (hw + 0.05); leaf(frame(g.d + (g.open ? g.w * 0.92 : 0), 0, false), g.w + 0.08, z); B.box('metal-preto', null, F, g.d, Math.min(S.len, g.d + g.w * 1.95), z - 0.02, z + 0.02, -0.004, 0.012); }
    else if (g.type === 'batente') { const w = g.w / 2 - 0.02; leaf(frame(g.d + 0.012, sg * open, false), w, 0); leaf(frame(g.d + g.w - 0.012, -sg * open, true), w, 0); }
    else leaf(g.flip ? frame(g.d + g.w - 0.012, open, true) : frame(g.d + 0.012, open, false), g.w - 0.024, 0);
    if (g.type !== 'correr') { const fr = g.type === 'pedonal' ? (g.flip ? frame(g.d + g.w - 0.012, open, true) : frame(g.d + 0.012, open, false)) : frame(g.d + 0.012, sg * open, false), w = g.type === 'pedonal' ? g.w - 0.1 : g.w / 2 - 0.09; B.box('inox', null, fr, w - 0.1, w, -0.055, 0.055, 1 > hg - 0.1 ? hg * 0.6 : 1, (1 > hg - 0.1 ? hg * 0.6 : 1) + 0.022); }
  }

  /* ---- piscina ---- */
  const WATER = -0.1;
  function poolMesh(p) {
    const B = new MB(), C = poolCells(p), lin = 'p-' + p.lin, y = C.y, b = B.bin(lin);
    C.cells.forEach(c => tess(c.o, c.h).forEach(t => { const P = t.map(q => [q[0], y(q), -q[1]]), a = P[0].map((v, k) => P[1][k] - v), d = P[0].map((v, k) => P[2][k] - v), n = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]], l = hyp(...n) || 1; B.tri(b, ...P, n.map(x => x / l), ...t); }));
    let run = 0; C.rim.forEach(([p0, q0]) => { const P = [p0[0], -p0[1]], Q = [q0[0], -q0[1]], a = y(p0), c = y(q0), L = hyp(Q[0] - P[0], Q[1] - P[1]), n = [-(Q[1] - P[1]) / L * -1, 0, (Q[0] - P[0]) / L * -1]; const N = [n[0], 0, n[2]], u = [[run, a], [run + L, c], [run + L, -0.02], [run, -0.02]], V = [[P[0], a, P[1]], [Q[0], c, Q[1]], [Q[0], -0.02, Q[1]], [P[0], -0.02, P[1]]];
      // as paredes veem-se de dentro
      B.tri(b, V[0], V[2], V[1], N, u[0], u[2], u[1]); B.tri(b, V[0], V[3], V[2], N, u[0], u[3], u[2]); run += L; });
    // degraus junto à parte baixa (só em lados direitos)
    const D = C.D, v = D.v, w = [-v[1], v[0]], flat = p.poly.map((q, i) => [q, p.poly[(i + 1) % p.poly.length]]).filter(([a, c]) => Math.abs(a[0] * v[0] + a[1] * v[1] - D.hi) < 1e-3 && Math.abs(c[0] * v[0] + c[1] * v[1] - D.hi) < 1e-3).sort((a, c) => hyp(c[0][0] - c[1][0], c[0][1] - c[1][1]) - hyp(a[0][0] - a[1][0], a[0][1] - a[1][1]))[0];
    let steps = p.steps; if (steps === 'degraus' && (!flat || hyp(flat[0][0] - flat[1][0], flat[0][1] - flat[1][1]) < 1.2)) steps = 'escada';
    if (steps === 'degraus') { const s = flat.map(q => q[0] * w[0] + q[1] * w[1]).sort((a, c) => a - c), dep = -y([flat[0][0], -flat[0][1]]), k = Math.max(2, Math.min(5, Math.round((dep - 0.1) / 0.26))), run1 = Math.min(0.3, D.L * 0.45 / k), W = Math.min(s[1] - s[0], 2.6), F = {o: [v[0] * D.hi, v[1] * D.hi], u: w, n: [-v[0], -v[1]]}; for (let i = 1; i < k; i++) { const top = -dep * i / k; B.box(lin, null, F, s[0], s[0] + W, 0, run1 * i, -dep - 0.02, top, {lines: false}); B.box('p-friso', null, F, s[0], s[0] + W, run1 * i - 0.04, run1 * i + 0.002, top - 0.03, top + 0.003, {lines: false}); } }
    if (steps === 'escada') { let best = null; p.poly.forEach((q, i) => { const c = p.poly[(i + 1) % p.poly.length], L = hyp(c[0] - q[0], c[1] - q[1]), mid = [(q[0] + c[0]) / 2, (q[1] + c[1]) / 2], k = -(mid[0] * v[0] + mid[1] * v[1]) + Math.min(L, 2) * 0.4; if (!best || k > best.k) best = {q, c, L, k}; });
      const u = [(best.c[0] - best.q[0]) / best.L, (best.c[1] - best.q[1]) / best.L], sg = areaS(p.poly) > 0 ? 1 : -1, F = {o: [(best.q[0] + best.c[0]) / 2, (best.q[1] + best.c[1]) / 2], u, n: [-u[1] * sg, u[0] * sg]};
      for (const s of [-0.24, 0.24]) { B.box('inox', null, F, s - 0.02, s + 0.02, 0.05, 0.09, -1.0, 0.72); B.box('inox', null, F, s - 0.02, s + 0.02, -0.4, 0.09, 0.72, 0.76); B.box('inox', null, F, s - 0.02, s + 0.02, -0.4, -0.36, 0, 0.72); } for (const yy of [-0.25, -0.5, -0.75, -0.98]) B.box('inox', null, F, -0.24, 0.24, 0.04, 0.12, yy, yy + 0.025); }
    // água
    const wb = B.bin('agua'); tess(p.poly.map(q => [q[0], -q[1]])).forEach(t => B.tri(wb, ...t.map(q => [q[0], WATER, -q[1]]), [0, 1, 0], ...t));
    // capeamento
    if (p.cop > 0.005) { const pos = areaS(p.poly) < 0, inn = offset(p.poly, true, pos ? -0.025 : 0.025), o = poolOuter(p), n = p.poly.length, mat = p.copMat === 'pedra' ? 'pedra' : p.copMat; for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.col(mat, null, [inn[i], inn[j], o[j], o[i]], -0.03, 0.018, {lines: false, bottom: true, skip: (a, c) => (a === inn[i] && c === o[i]) || (a === o[i] && c === inn[i]) || (a === inn[j] && c === o[j]) || (a === o[j] && c === inn[j])}); B.lines.push(o[i][0], 0.019, o[i][1], o[j][0], 0.019, o[j][1], inn[i][0], 0.019, inn[i][1], inn[j][0], 0.019, inn[j][1]); } }
    return B.out();
  }
  // tudo o que há para desenhar: [{id, kind, key, make()}]; key diz se mudou
  function pieces(m) {
    const s = m.site; if (!s) return []; const R = regions(m), out = [];
    out.push({id: 'ground', kind: 'ground', key: memo ? memo.key : '', make: () => groundMesh(m)}); void R;
    s.runs.forEach(r => out.push({id: r.id, kind: 'run', key: JSON.stringify(r), make: () => [Object.assign({id: r.id}, runMesh(r))]}));
    s.pools.forEach(p => out.push({id: p.id, kind: 'pool', key: JSON.stringify(p), make: () => [Object.assign({id: p.id}, poolMesh(p))]}));
    return out;
  }
  // altura do chão num ponto (só conta superfícies levantadas, como um deck a 15 cm)
  function heightAt(m, p) { const id = groundAt(m, p), f = id && id !== 'house' && find(m, id); return f && f.o.y ? f.o.y : 0; }
  // dono do chão num ponto [x, z]: id da superfície, «plot», «house» ou null
  function groundAt(m, p) { const s = m.site; if (!s) return null; if (inHouse(regions(m).house, p)) return 'house'; for (const q of s.pools) if (inPoly(p, poolOuter(q))) return q.id; for (let i = s.surfaces.length - 1; i >= 0; i--) if (inPoly(p, s.surfaces[i].poly)) return s.surfaces[i].id; return s.plot && inPoly(p, s.plot.poly) ? 'plot' : null; }

  K.site = {MATS, RUNS, GATES, POOLS, PROFS, STEPS, LINS, COPS, TOP, WATER, clean, find, setPlot, addSurface, set, remove, order, move, movePts, duplicate, moveVertex, moveSide, setSide, addVertex, removeVertex, addRun, extendRun, addGate, setGate, runInfo, nearRun, seg, segN, segLen,
    addPool, poolPoly, poolInfo, poolOuter, poolCells, footprint, regions, areas, plotInfo, bounds, pieces, heightAt, groundMesh, runMesh, poolMesh, groundAt, inHouse, empty,
    poly: {area, areaS, inPoly, tess, offset, smooth, rectP, rectOf, box, check, tidy, simple}, MB, ptsOf};
  if (node) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
