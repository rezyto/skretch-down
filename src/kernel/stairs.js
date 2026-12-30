/* Skretch Down — escadas, guardas, varandas e alpendres (K.stairs).
   Escadas: reta, em L e em U (patamar ou leque) e caracol, calculadas pela altura a vencer com 2E + C entre 60 e 65 cm.
   Referencial de cada peça: x para a direita, costas em −z (a parede), altura 0 no chão de onde se parte. No interior deste ficheiro a planta
   é (x, y = −z), por isso as costas ficam em +y. As regras são indicativas (docs/pesquisa/funcionalidades.md §6) e não substituem um técnico. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('./roofs.js') : root.Kernel;
  const {builder, area, inPoly, to3, region} = K.solids;
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ccw = P => area(P) < 0 ? P.slice().reverse() : P;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const TYPES = [['reta', 'Reta'], ['l', 'Em L'], ['l-leque', 'Em L, em leque'], ['u', 'Em U'], ['u-leque', 'Em U, em leque'], ['caracol', 'Caracol']];
  const BODIES = [['macica', 'Maciça'], ['laterais', 'Pernas laterais'], ['central', 'Viga central']];
  const RAILS = [['barras', 'Barras'], ['vidro', 'Vidro'], ['cabos', 'Cabos'], ['muro', 'Murete'], ['nenhum', 'Sem guarda']];
  const DEF = {type: 'reta', H: 2.95, slab: 0.25, w: 0.9, n: null, tread: null, flip: false, body: 'macica', risers: true, rail: 'barras', side: 'auto', railH: 1, mStep: 'madeira-carvalho', mBody: 'reboco', mRail: 'aco-preto', head: 2.1, wallL: [], wallR: []};
  const LIM = {w: [0.6, 2.5], H: [0.4, 6], tread: [0.2, 0.4], n: [2, 40], railH: [0.8, 1.3], head: [1.9, 2.6]};

  /* número de degraus e cobertor para a altura H: E perto de 17,5 cm, C = 63 cm − 2E (entre 25 e 32 cm) */
  function calc(H, o) {
    o = o || {}; const n = o.n ? clamp(Math.round(o.n), LIM.n[0], LIM.n[1]) : Math.max(2, Math.round(H / 0.1765)), E = H / n, C = o.tread ? clamp(+o.tread, LIM.tread[0], LIM.tread[1]) : Math.round(clamp(0.63 - 2 * E, 0.25, 0.32) * 200) / 200;
    return {n, E, C, B: 2 * E + C};
  }
  function fill(s) {
    const o = Object.assign({}, DEF, s); for (const k of ['w', 'H', 'railH', 'head']) o[k] = clamp(isFinite(+o[k]) && o[k] != null ? +o[k] : DEF[k], LIM[k][0], LIM[k][1]);
    if (!TYPES.some(t => t[0] === o.type)) o.type = 'reta'; if (!BODIES.some(t => t[0] === o.body)) o.body = 'macica'; if (!RAILS.some(t => t[0] === o.rail)) o.rail = 'barras'; return o;
  }

  /* degraus e linhas: {steps:[{k, p:[[x,y]], s:[0..1], flat}], sides:{L:[{p,h,kind}], R:[…]}, hole, arrive:[a,b], path} (antes de espelhar e centrar) */
  function layout(o) {
    const {n, E, C} = calc(o.H, o), w = o.w, steps = [], L = [], R = [], rects = [], path = [], top = o.H - o.slab - o.head;   // degraus acima de «top» precisam do vão
    const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const under = k => k * E > top + 1e-9;
    let k = 0;
    const flight = (count, at) => { for (let i = 0; i < count; i++) { k++; const f = at(i * C), b = at((i + 1) * C); steps.push({k, p: [f[1], b[1], b[0], f[0]], s: [0, 1, 1, 0], dir: [b[0][0] - f[0][0], b[0][1] - f[0][1]].map(v => v / C)}); if (under(k)) rects.push(ccw([f[1], b[1], b[0], f[0]])); } };
    // at(d) devolve [ponto da esquerda, ponto da direita] a d metros do arranque do lanço
    const line = (at, len, k0, kind) => { const a = at(0), b = at(len), n2 = Math.round(len / C); L.push({p: a[0], h: k0 * E, kind}, {p: b[0], h: (k0 + n2) * E, kind: null}); R.push({p: a[1], h: k0 * E, kind}, {p: b[1], h: (k0 + n2) * E, kind: null}); path.push([lerp(a[0], a[1], 0.5), k0 * E], [lerp(b[0], b[1], 0.5), (k0 + n2) * E]); };
    const leque = (P, a0, dir) => {   // três degraus em leque à volta do pivô P, num quadrado w × w
      const q = (u, v) => [P[0] + dir[0][0] * u + dir[1][0] * v, P[1] + dir[0][1] * u + dir[1][1] * v], t = w * Math.tan(Math.PI / 6);
      return [[q(0, 0), q(0, w), q(t, w)], [q(0, 0), q(t, w), q(w, w), q(w, t)], [q(0, 0), q(w, t), q(w, 0)]];
    };
    const T = o.type; let arrive;
    if (T === 'reta') { const at = d => [[d, w], [d, 0]]; flight(n - 1, at); line(at, (n - 1) * C, 1, 'f'); arrive = [at((n - 1) * C)[0], at((n - 1) * C)[1]]; }
    else if (T === 'l' || T === 'l-leque' || T === 'u' || T === 'u-leque') {
      const wind = T.endsWith('leque'), u = T[0] === 'u', turn = wind ? (u ? 6 : 3) : 1, rest = n - 1 - turn; if (rest < 2) throw new Error('São poucos degraus para esta escada: aumenta a altura ou escolhe a reta.');
      const n1 = u ? Math.ceil(rest / 2) : clamp(o.n1 != null ? Math.round(o.n1) : Math.ceil(rest / 2), 1, rest - 1), n2 = rest - n1, X = n1 * C, gap = u ? 0.1 : 0;
      const a1 = d => [[d, w], [d, 0]]; flight(n1, a1); line(a1, X, 1, 'f'); const hL = (n1 + 1) * E;
      const push = (S, p, h, kind) => S.push({p, h, kind});
      if (!wind) {
        k++; const D = u ? [[X, w], [X, -gap - w], [X + w, -gap - w], [X + w, w]] : [[X, w], [X, 0], [X + w, 0], [X + w, w]]; steps.push({k, p: ccw(D), s: ccw(D).map(p => u ? 0.5 : p[1] < 0.01 ? 1 : p[0] < X + 0.01 ? 0 : 0.5), flat: true}); if (under(k)) rects.push(ccw(D));
        L.pop(); R.pop(); push(L, [X, w], hL, 'p'); push(L, [X + w, w], hL, 'p'); const e = u ? -gap - w : 0;
        if (u) { push(L, [X + w, e], hL, 'p'); push(L, [X, e], hL, 'j'); push(R, [X, 0], hL, 'p'); push(R, [X, -gap], hL, 'j'); path.push([[X + w / 2, w / 2], hL], [[X + w / 2, -gap - w / 2], hL]); }
        else { push(L, [X + w, 0], hL, 'j'); push(R, [X, 0], hL, 'j'); path.push([[X + w / 2, w / 2], hL]); }
      } else {
        const W = leque([X, 0], 0, [[1, 0], [0, 1]]); if (u) { W[2] = [[X, -gap], [X, 0], [X + w, w * Math.tan(Math.PI / 6)], [X + w, -gap]]; W.push(...leque([X, -gap], 0, [[0, -1], [1, 0]])); }
        const S = [[0.5, 0, 1], [0.5, 0, 0.5, 1], [0.5, 0, 1]]; if (u) { S[2] = [1, 0, 0, 1]; S.push([0.5, 0, 1], [0.5, 0, 0.5, 1], [0.5, 0, 1]); }
        W.forEach((p, i) => { k++; const c = area(p) < 0; steps.push({k, p: c ? p.slice().reverse() : p, s: c ? S[i].slice().reverse() : S[i], wind: true}); if (under(k)) rects.push(ccw(p)); });
        L.pop(); R.pop(); const t = w * Math.tan(Math.PI / 6), h = i => (n1 + i) * E;
        [[X, w, 1], [X + t, w, 2], [X + w, w, 2.5], [X + w, t, 3]].forEach(([x, y, i]) => push(L, [x, y], h(i), 'w'));
        if (u) [[X + w, -gap, 4], [X + w, -gap - t, 5], [X + w, -gap - w, 5.5], [X + t, -gap - w, 6]].forEach(([x, y, i]) => push(L, [x, y], h(i), 'w'));
        push(R, [X, 0], h(1), 'v'); if (u) push(R, [X, -gap], h(4), 'v'); path.push([[X + w / 2, w / 2], h(2)]); if (u) path.push([[X + w / 2, -gap - w / 2], h(5)]);
      }
      const a2 = u ? d => [[X - d, -gap - w], [X - d, -gap]] : d => [[X + w, -d], [X, -d]], k0 = k + 1; flight(n2, a2); line(a2, n2 * C, k0, 'f'); arrive = [a2(n2 * C)[0], a2(n2 * C)[1]];
      if (u && rects.length) { const xs = rects.flat().filter(p => p[1] < -gap + 0.001).map(p => p[0]); if (xs.length) rects.push(rect(Math.min(...xs), X, -gap, 0)); }
    } else {
      // caracol: linha de passo a 2/3 da largura; o último degrau é a plataforma de chegada
      const r0 = 0.06, rw = r0 + w * 0.62, da = Math.min(C / rw, Math.PI / 5), Ro = r0 + w, at = (g, r) => [Math.cos(g) * r, Math.sin(g) * r]; let g = -Math.PI / 2 - (n - 1) * da;
      for (let i = 0; i < n - 1; i++) { k++; const a = g + i * da, b = a + da, m = (a + b) / 2; steps.push({k, p: [at(a, r0), at(a, Ro), at(m, Ro), at(b, Ro), at(b, r0)], s: [0, 0, 0.5, 1, 1], spiral: true}); L.push({p: at(b, r0), h: k * E, kind: null}); R.push({p: at(a, Ro), h: k * E, kind: 's'}, {p: at(m, Ro), h: (k + 0.5) * E, kind: 's'}); path.push([at(a, rw), k * E]); }
      const e = g + (n - 1) * da; R.push({p: at(e, Ro), h: n * E, kind: null}); path.push([at(e, rw), n * E]);
      const S = Ro + 0.05; rects.push(rect(-S, S, -S, S)); arrive = [[0, -S], [S, -S]]; L.length = 0;
      return {n, E, C, B: 2 * E + C, steps, L, R, hole: rects[0], holes: [{o: rects[0], h: []}], arrive, path, pole: {r: r0, S, Ro}, box: [-S, S, -S, S]};
    }
    const all = steps.flatMap(s => s.p), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
    return {n, E, C, B: 2 * E + C, steps, L, R, holes: rects.length ? region(rects) : [], arrive, path, box: [x0, x1, y0, y1]};
  }

  // tudo já centrado (origem a meio da planta) e espelhado
  function plan(spec) {
    const o = fill(spec), l = layout(o), [x0, x1, y0, y1] = l.box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, f = o.flip ? -1 : 1, mv = p => [(p[0] - cx) * f, p[1] - cy];
    l.steps.forEach(s => { s.p = s.p.map(mv); if (area(s.p) < 0) { s.p.reverse(); s.s = s.s.slice().reverse(); } if (s.dir) s.dir = [s.dir[0] * f, s.dir[1]]; });
    [l.L, l.R].forEach(S => S.forEach(q => { q.p = mv(q.p); })); if (o.flip) { const t = l.L; l.L = l.R; l.R = t; }
    l.holes = l.holes.map(h => ({o: ccw(h.o.map(mv)), h: h.h.map(L => ccw(L.map(mv)).reverse())})); l.arrive = l.arrive.map(mv); l.path = l.path.map(([p, h]) => [mv(p), h]); if (l.pole) l.pole.c = mv([0, 0]);
    l.w = x1 - x0; l.d = y1 - y0; l.o = o; return l;
  }

  /* guarda ao longo de pts [{p:[x,y], h, skip?}] (h = altura do chão nesse ponto; skip: sem guarda daqui até ao ponto seguinte) */
  function railing(B, key, pts, o) {
    const T = o.type || 'barras', H = o.h || 1.1, slot = o.slot || 'guarda', runs = []; if (T === 'nenhum') return;
    let cur = null; pts.forEach((q, i) => { if (!cur) cur = [q]; else cur.push(q); if (q.skip || i === pts.length - 1) { if (cur.length > 1) runs.push(cur); cur = q.skip ? null : cur; } });
    runs.forEach((R, ri) => {
      const at3 = (q, h) => to3(q.p, q.h + h), k0 = key + '/' + ri;
      if (T === 'muro') { R.forEach((a, i) => { const b = R[i + 1]; if (!b) return; const x = b.p[0] - a.p[0], y = b.p[1] - a.p[1], l = Math.hypot(x, y); if (l < 0.01) return; const n = [-y / l * 0.05, x / l * 0.05], e = 0.05, ux = x / l * e, uy = y / l * e, P = ccw([[a.p[0] - n[0] - ux, a.p[1] - n[1] - uy], [b.p[0] - n[0] + ux, b.p[1] - n[1] + uy], [b.p[0] + n[0] + ux, b.p[1] + n[1] + uy], [a.p[0] + n[0] - ux, a.p[1] + n[1] - uy]]), hh = p => { const t = clamp(((p[0] - a.p[0]) * x + (p[1] - a.p[1]) * y) / (l * l), 0, 1); return a.h + (b.h - a.h) * t; };
        B.part(k0 + '/murete#' + i, 'muro').prism(P, p => hh(p) - (o.low || 0), p => hh(p) + H - 0.04); const Q = K.solids.offset(P, 0.02) || P; B.part(k0 + '/capa#' + i, slot).prism(Q, p => hh(p) + H - 0.04, p => hh(p) + H); }); return; }
      R.forEach((a, i) => {
        const b = R[i + 1]; if (!b) return; const l = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]), l3 = Math.hypot(l, b.h - a.h); if (l3 < 0.01) return; const q = t => ({p: lerp(a.p, b.p, t), h: a.h + (b.h - a.h) * t});
        B.part(k0 + '/corrimao#' + i, 'corrimao').bar(at3(a, H), at3(b, H), 0.05, 0.035); if (l < 0.1) return;
        const every = T === 'cabos' ? 1.2 : 1.5, np = Math.max(1, Math.ceil(l / every - 1e-6));
        B.part(k0 + '/prumos#' + i, slot, {grain: 'y'}); for (let j = 0; j < np + (i === R.length - 2 ? 1 : 0); j++) { const c = q(j / np); B.bar(at3(c, -(o.low || 0)), at3(c, H - 0.034), 0.04, 0.04, {center: true}); }
        if (T === 'barras') {
          B.part(k0 + '/travessa#' + i, slot).bar(at3(a, 0.1), at3(b, 0.1), 0.03, 0.02); B.part(k0 + '/barras#' + i, slot, {grain: 'y'}); const nb = Math.max(1, Math.ceil(l / 0.11)), r = 0.007;
          for (let j = 0; j < nb; j++) { if (np && Math.abs((j / nb) * np - Math.round((j / nb) * np)) < 1e-6) continue; const c = q(j / nb), P = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => [c.p[0] + x, c.p[1] + y]); for (let z = 0; z < 4; z++) { const y = (z + 1) % 4; B.face([to3(P[z], c.h + 0.09), to3(P[y], c.h + 0.09), to3(P[y], c.h + H - 0.03), to3(P[z], c.h + H - 0.03)]); } }
        } else if (T === 'vidro') {
          const x = (b.p[0] - a.p[0]) / l * 0.03, y = (b.p[1] - a.p[1]) / l * 0.03, n = [-y * 0.2, x * 0.2]; B.part(k0 + '/vidros#' + i, 'vidro');
          for (let j = 0; j < np; j++) { const c = q(j / np), d = q((j + 1) / np), P = [[c.p[0] + x - n[0], c.p[1] + y - n[1]], [d.p[0] - x - n[0], d.p[1] - y - n[1]], [d.p[0] - x + n[0], d.p[1] - y + n[1]], [c.p[0] + x + n[0], c.p[1] + y + n[1]]], hs = [c.h, d.h, d.h, c.h]; B.prism(P, (p, z) => hs[z] + 0.07, (p, z) => hs[z] + H - 0.07); }
        } else { B.part(k0 + '/cabos#' + i, 'cabo'); for (let j = 1; j <= 8; j++) B.bar(at3(a, 0.02 + j * (H - 0.08) / 9), at3(b, 0.02 + j * (H - 0.08) / 9), 0.008, 0.008, {center: true}); }
      });
    });
  }

  const railSlots = m => ({guarda: m, corrimao: m === 'vidro' ? 'inox' : m, cabo: 'inox', vidro: 'vidro', muro: 'reboco'});

  function build(spec) {
    const l = plan(spec), o = l.o, {E, steps, n} = l, tt = o.body === 'macica' ? 0.03 : 0.045, slots = Object.assign({degrau: {mat: o.mStep}, corpo: {mat: o.mBody}, espelho: {mat: o.mBody}}, railSlots(o.mRail)), B = builder(slots);
    const nose = s => { if (!s.dir) return s.p; const m = 0.02; return s.p.map((p, i) => s.s[i] === 0 ? [p[0] - s.dir[0] * m, p[1] - s.dir[1] * m] : p); };
    const grainOf = s => s.dir && Math.abs(s.dir[0]) > 0.7 ? 'z' : 'x';
    steps.forEach(s => {
      const y = s.k * E; B.part('cobertor#' + s.k, 'degrau', {grain: grainOf(s)}).prism(nose(s), y - tt, y);
      if (o.body === 'macica') { const lo = (p, i) => Math.max(0, s.flat ? y - 0.22 : (s.k - 1 + s.s[i]) * E - 0.2); B.part('corpo#' + s.k, 'corpo').prism(s.p, lo, y - tt); }
      else if (o.risers && !s.spiral) { const fr = s.p.filter((p, i) => s.s[i] === 0 || (s.wind && s.s[i] === 0.5 && s.p.length === 3)); front(s, fr, (s.k - 1) * E, y - tt); }
    });
    function front(s, fr, y0, y1) {   // espelho fino na aresta da frente
      let a = fr[0], b = fr[fr.length - 1]; if (s.flat || fr.length < 2) { const z = steps[s.k - 2]; if (!z) return; const bk = z.p.filter((p, i) => z.s[i] === 1); if (bk.length < 2) return; [a, b] = bk; }
      const x = b[0] - a[0], y = b[1] - a[1], q = Math.hypot(x, y); if (q < 0.05) return; const c = s.p.reduce((t, p) => [t[0] + p[0] / s.p.length, t[1] + p[1] / s.p.length], [0, 0]); let m = [-y / q, x / q]; if ((c[0] - a[0]) * m[0] + (c[1] - a[1]) * m[1] < 0) m = [-m[0], -m[1]];
      B.part('espelho#' + s.k, 'espelho').prism(ccw([a, b, [b[0] + m[0] * 0.018, b[1] + m[1] * 0.018], [a[0] + m[0] * 0.018, a[1] + m[1] * 0.018]]), y0, y1);
    }
    if (o.type === 'caracol') {
      const c = l.pole.c, S = l.pole.S, y = l.n * E; B.part('mastro', 'guarda', {grain: 'y'}).tube(to3(c, 0), to3(c, o.H + o.railH), l.pole.r, 10);
      const f = o.flip ? -1 : 1, P = ccw([[c[0], c[1]], [c[0], c[1] - S], [c[0] + f * S, c[1] - S], [c[0] + f * S, c[1]]]); B.part('plataforma', 'degrau').prism(P, y - 0.06, y - 0.002);
    } else if (o.body !== 'macica') {
      const z = steps[steps.length - 1], bk = z.p.filter((p, i) => z.s[i] === 1); if (o.risers && bk.length > 1) { const d = z.dir || [0, 0]; B.part('espelho#' + n, 'espelho').prism(ccw([bk[0], bk[1], [bk[1][0] - d[0] * 0.018, bk[1][1] - d[1] * 0.018], [bk[0][0] - d[0] * 0.018, bk[0][1] - d[1] * 0.018]]), (n - 1) * E, o.H - 0.02); }
      if (o.body === 'laterais') for (const [nm, S] of [['e', l.L], ['d', l.R]]) S.forEach((a, i) => {
        const b = S[i + 1]; if (!b) return; const x = b.p[0] - a.p[0], y = b.p[1] - a.p[1], q = Math.hypot(x, y); if (q < 0.03) return; const mid = lerp(a.p, b.p, 0.5), sg = steps.some(s => inPoly([mid[0] - y / q * 0.06, mid[1] + x / q * 0.06], s.p)) ? 1 : -1, m = [-y / q * 0.04 * sg, x / q * 0.04 * sg], flat = a.kind === 'p' || a.kind === 'j', up = flat ? 0 : E - 0.05, h = t => Math.max(0.02, t);
        const P = [a.p, b.p, [b.p[0] + m[0], b.p[1] + m[1]], [a.p[0] + m[0], a.p[1] + m[1]]], hs = flat ? [a.h, a.h, a.h, a.h] : [a.h, b.h, b.h, a.h], o1 = area(P) < 0; const Q = o1 ? P.slice().reverse() : P, hq = o1 ? hs.slice().reverse() : hs;
        B.part('perna-' + nm + '#' + i, 'corpo').prism(Q, (p, k) => Math.max(0, hq[k] - up - 0.3), (p, k) => h(hq[k] - up));
      });
      else l.path.forEach(([a, ha], i) => { const nx = l.path[i + 1]; if (!nx) return; const [b, hb] = nx; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) return; const d = E + tt, y0 = Math.max(0.2, ha - d), y1 = Math.max(0.2, hb - d); B.part('viga#' + i, 'corpo').bar(to3(a, y0), to3(b, y1), 0.14, 0.2); });
      if (o.body === 'central') steps.forEach(s => { const c = s.p.reduce((t, p) => [t[0] + p[0] / s.p.length, t[1] + p[1] / s.p.length], [0, 0]); B.part('apoio#' + s.k, 'corpo').box(c[0] - 0.06, c[0] + 0.06, c[1] - 0.06, c[1] + 0.06, Math.max(0, s.k * E - tt - (s.flat ? 0.06 : E * 0.62)), s.k * E - tt); });
    }
    if (o.rail !== 'nenhum') for (const [nm, S, wl] of [['e', l.L, o.wallL], ['d', l.R, o.wallR]]) {
      if (o.side !== 'auto' && o.side !== 'ambos' && o.side !== (nm === 'e' ? 'esq' : 'dir')) continue;
      if (S.length > 1) { const c = o.type === 'caracol' ? 0 : 0.035; railing(B, 'guarda-' + nm, inset(S, steps, c).map((q, i) => ({p: q.p, h: q.h, skip: o.side !== 'ambos' && o.side === 'auto' && (wl || []).includes(i)})), {type: o.rail, h: o.railH, low: 0}); }
    }
    B.end(); return {def: B, plan: l};
  }
  // linha da guarda um pouco para dentro do degrau
  function inset(S, steps, d) {
    return S.map((q, i) => { let x = 0, y = 0; for (const [a, b] of [[S[i - 1], q], [q, S[i + 1]]]) { if (!a || !b) continue; const X = b.p[0] - a.p[0], Y = b.p[1] - a.p[1], l = Math.hypot(X, Y); if (l < 0.03) continue; const m = lerp(a.p, b.p, 0.5), sg = steps.some(s => inPoly([m[0] - Y / l * 0.06, m[1] + X / l * 0.06], s.p)) ? 1 : -1, nx = -Y / l * sg, ny = X / l * sg; if (Math.abs(x * nx + y * ny) < 0.5) { x += nx; y += ny; } } return {p: [q.p[0] + x * d, q.p[1] + y * d], h: q.h}; });
  }

  /* altura livre: menor distância entre um degrau e a laje de cima fora do vão. holes em coordenadas da escada; sem laje → null */
  function headroom(l, holes, o) {
    o = o || {}; const lim = (o.H || l.o.H) - (o.slab != null ? o.slab : l.o.slab); let best = null;
    l.steps.forEach(s => { const c = s.p.reduce((t, p) => [t[0] + p[0] / s.p.length, t[1] + p[1] / s.p.length], [0, 0]); s.p.forEach(p => { const q = lerp(p, c, 0.06); if (holes.some(h => inPoly(q, h.o) && !(h.h || []).some(z => inPoly(q, z)))) return; const v = lim - s.k * l.E; if (!best || v < best.v - 1e-9) best = {v, k: s.k}; }); });
    return best;
  }

  const cm = v => (Math.round(v * 1000) / 10).toFixed(1).replace('.', ',').replace(',0', ''), m2 = v => v.toFixed(2).replace('.', ',');
  const NOTE = 'Verificação indicativa. Não substitui o projeto de um técnico habilitado.';
  /* regras em pt-PT: [{ok, text, ref, fix?}] */
  function rules(l, head) {
    const o = l.o, R = [], add = (ok, text, ref, fix) => R.push({ok, text, ref, fix: ok ? null : fix || null});
    const okC = l.B >= 0.6 - 1e-9 && l.B <= 0.65 + 1e-9; add(okC, `2E + C = ${cm(l.B)} cm` + (okC ? '' : ' (entre 60 e 65)'), 'Conforto (Blondel)', 'auto');
    add(l.E <= 0.193 + 1e-9, `Espelho ${cm(l.E)} cm` + (l.E <= 0.193 + 1e-9 ? '' : ' (máx. 19,3)'), 'RGEU art. 46.º', 'mais-degraus');
    add(l.C >= 0.25 - 1e-9, `Cobertor ${cm(l.C)} cm` + (l.C >= 0.25 - 1e-9 ? '' : ' (mín. 25)'), 'RGEU art. 46.º', 'auto');
    add(o.w >= 0.8 - 1e-9, `Largura ${m2(o.w)} m` + (o.w >= 0.8 - 1e-9 ? '' : ' (mín. 0,80)'), 'RGEU art. 46.º', 'largura');
    if (head !== undefined) { const v = head ? head.v : Infinity, ok = v >= 2 - 1e-9; add(ok, !head || v > 2.6 ? 'Altura livre mais que suficiente' : `Altura livre ${m2(Math.floor(v * 100 + 1e-6) / 100)} m` + (ok ? '' : ` no degrau ${head.k} (mín. 2,00)`), 'Conforto (altura livre ≥ 2,00 m)', 'vao'); }
    if (o.rail !== 'nenhum') add(o.railH >= 1 - 1e-9, `Guarda ${m2(o.railH)} m` + (o.railH >= 1 - 1e-9 ? '' : ' (mín. 1,00)'), 'Guardas: NP 4491', 'guarda'); else add(false, 'Escada sem guarda', 'Guardas: NP 4491', 'guarda');
    const a = o.w >= 1 - 1e-9; if (!a) R.push({ok: null, text: 'Para acesso fácil, 1,00 m de largura', ref: 'DL 163/2006, 3.3.5', fix: 'acessivel'});
    return R;
  }
  const comfort = B => B >= 0.62 - 1e-9 && B <= 0.64 + 1e-9 ? 'Confortável' : B >= 0.6 - 1e-9 && B <= 0.65 + 1e-9 ? 'Boa' : B < 0.6 ? 'Passo curto' : 'Passo comprido';

  /* ================= guardas soltas, varanda e alpendre ================= */
  const EXTRA = {
    guarda: {pts: [[-1, 0], [1, 0]], h: 1.1, rail: 'barras', mRail: 'aco-preto', closed: false},
    varanda: {w: 3, d: 1.3, t: 0.2, h: 1.1, rail: 'vidro', mRail: 'aco-preto', mFloor: 'mosaico', mBody: 'reboco'},
    alpendre: {w: 4, d: 2.5, h: 2.6, pitch: 25, posts: 'madeira', mat: 'telha-lusa', over: 0.3}
  };
  function buildGuard(s) {
    const o = Object.assign({}, EXTRA.guarda, s), B = builder(railSlots(o.mRail)); const P = o.pts.map(p => ({p: [p[0], p[1]], h: p[2] || 0, skip: !!p[3]})); if (o.closed && P.length > 2) P.push(Object.assign({}, P[0]));
    railing(B, 'guarda', P, {type: o.rail === 'nenhum' ? 'barras' : o.rail, h: o.h}); B.end(); return B;
  }
  function buildBalcony(s) {
    const o = Object.assign({}, EXTRA.varanda, s), w = o.w / 2, y1 = o.d / 2, y0 = -o.d / 2, B = builder(Object.assign({laje: {mat: o.mBody}, chao: {mat: o.mFloor}}, railSlots(o.mRail)));
    B.part('laje', 'laje').box(-w, w, y0, y1, -o.t, -0.02); B.part('chao', 'chao').box(-w + 0.02, w - 0.02, y0 + 0.02, y1, -0.02, 0); const e = 0.05;
    railing(B, 'guarda', [[-w + e, y1], [-w + e, y0 + e], [w - e, y0 + e], [w - e, y1]].map(p => ({p, h: 0})), {type: o.rail === 'nenhum' ? 'barras' : o.rail, h: o.h}); B.end(); return B;
  }
  function buildPorch(s) {
    const o = Object.assign({}, EXTRA.alpendre, s), w = o.w / 2, y1 = o.d / 2, y0 = -o.d / 2, tan = o.pitch / 100, wood = o.posts === 'madeira', ph = 0.14, fall = o.d * tan, B = builder({agua: {mat: o.mat}, forro: {mat: wood ? 'madeira-carvalho' : 'lacado'}, estrutura: {mat: wood ? 'madeira-carvalho' : o.posts === 'aco' ? 'aco-preto' : 'reboco'}, zinco: {mat: 'zinco'}});
    const r = K.roofs.surface({o: [[-w, y0], [w, y0], [w, y1], [-w, y1]], h: [], wallAt: m => Math.abs(m[1] - y1) < 1e-6}, K.roofs.fill({type: 'uma', pitch: o.pitch, overhang: o.over, t: 0.12})), f = r.faces[0], base = o.h - fall - 0.0, up = p => p[2] + base;
    const n = K.v3.norm([-f.up[0] * tan, 1, f.up[1] * tan]), u = [1, 0, 0]; B.part('agua', 'agua', {uv: [...u, ...K.v3.cross(n, u)]}).face(f.p.map(p => to3(p, up(p)))); B.part('forro', 'forro').face(f.p.slice().reverse().map(p => to3(p, up(p) - r.dy))); f.p.forEach((a, i) => { const b = f.p[(i + 1) % f.p.length]; B.face([to3(a, up(a) - r.dy), to3(b, up(b) - r.dy), to3(b, up(b)), to3(a, up(a))]); });
    const px = w - ph / 2, py = y0 + ph / 2, und = y => base + (y - y0) * tan, np = Math.max(2, Math.ceil(o.w / 3.2) + 1); B.part('viga', 'estrutura').box(-w, w, y0, y0 + ph, und(y0) - 0.2, und(y0)); B.part('viga#1', 'estrutura').box(-w, w, y1 - 0.08, y1, und(y1 - 0.08) - 0.18, und(y1 - 0.08) - 0.002);
    for (let i = 0; i < np; i++) { const x = -px + 2 * px * i / (np - 1); B.part('pilar#' + i, 'estrutura', {grain: 'y'}).box(x - ph / 2, x + ph / 2, py - ph / 2, py + ph / 2, 0, und(y0) - 0.2); }
    const nr = Math.max(2, Math.round(o.w / 0.7)); for (let i = 0; i <= nr; i++) { const x = -w + 0.05 + (o.w - 0.1) * i / nr; B.part('barrote#' + i, 'estrutura').bar(to3([x, y0], und(y0) - 0.004), to3([x, y1 - 0.08], und(y1 - 0.08) - 0.004), 0.07, 0.12); }
    B.end(); return B;
  }

  K.stairs = {TYPES, BODIES, RAILS, DEF, LIM, calc, fill, plan, build, railing, headroom, rules, comfort, NOTE, EXTRA, buildGuard, buildBalcony, buildPorch, railSlots};
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
