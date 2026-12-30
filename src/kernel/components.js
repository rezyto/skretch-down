/* Skretch Down — componentes e grupos (instâncias isoladas da geometria solta).
   Carregar depois de kernel.js. Estende window.Kernel (browser) ou o módulo do kernel (node).
   Matrizes 4x4 coluna-major, como THREE.Matrix4.elements: x' = e0*x + e4*y + e8*z + e12. */
(function (root) {
  'use strict';
  const K = (typeof module !== 'undefined' && module.exports) ? require('./kernel.js') : root.Kernel;
  const {sub, add, mul, dot, cross, len, norm, dist} = K.v3;
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---- matrizes ---- */
  const snap = x => { const r = Math.round(x); if (Math.abs(x - r) < 1e-12) return r; return Math.abs(x) < 1e-12 ? 0 : x; };
  const M4 = {
    identity: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    translation: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    // igual a THREE.Matrix4.makeRotationY(a): +a roda de +Z para +X
    rotationY: a => { const c = snap(Math.cos(a)), s = snap(Math.sin(a)); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    scale: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
    // a*b (aplica b primeiro)
    multiply(a, b) {
      const r = new Array(16);
      for (let c = 0; c < 4; c++) for (let rI = 0; rI < 4; rI++) {
        let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + rI] * b[c * 4 + k];
        r[c * 4 + rI] = s;
      }
      return r;
    },
    applyToPoint: (T, p) => [T[0] * p[0] + T[4] * p[1] + T[8] * p[2] + T[12], T[1] * p[0] + T[5] * p[1] + T[9] * p[2] + T[13], T[2] * p[0] + T[6] * p[1] + T[10] * p[2] + T[14]],
    applyToDir: (T, p) => [T[0] * p[0] + T[4] * p[1] + T[8] * p[2], T[1] * p[0] + T[5] * p[1] + T[9] * p[2], T[2] * p[0] + T[6] * p[1] + T[10] * p[2]],
    det3: T => T[0] * (T[5] * T[10] - T[9] * T[6]) - T[4] * (T[1] * T[10] - T[9] * T[2]) + T[8] * (T[1] * T[6] - T[5] * T[2]),
    getPosition: T => [T[12], T[13], T[14]],
    // inversa de uma transformação afim (rotação/escala + translação)
    invert(T) {
      const a = T[0], b = T[4], c = T[8], d = T[1], e = T[5], f = T[9], g = T[2], h = T[6], i = T[10];
      const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
      if (Math.abs(det) < 1e-15) return null;
      const inv = [A / det, B / det, C / det, 0, -(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det, 0,
        (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det, 0, 0, 0, 0, 1];
      const t = M4.applyToDir(inv, [T[12], T[13], T[14]]);
      inv[12] = -t[0]; inv[13] = -t[1]; inv[14] = -t[2];
      return inv;
    },
    clean: T => T.map(snap),
  };

  /* ---- modelo ---- */
  function ensure(m) {
    if (!m.defs || typeof m.defs !== 'object') m.defs = {};
    if (!Array.isArray(m.inst)) m.inst = [];
    if (!m.meta) m.meta = {version: 3, units: 'm', settings: {}, seq: 1};
    if (!m.meta.seq) m.meta.seq = 1;
  }
  function newId(m, prefix, taken) {
    ensure(m);
    let id;
    do { id = prefix + (m.meta.seq++); } while (taken(id));
    return id;
  }
  function geoBox(v) {
    if (!v.length) return [[0, 0, 0], [0, 0, 0]];
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    v.forEach(p => { for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } });
    return [mn, mx];
  }
  function normGeo(geo) {
    const g = clone(geo || {v: [], e: [], f: []});
    g.v = g.v || []; g.f = (g.f || []).map(f => { const o = {o: f.o, h: f.h || [], c: f.c || '#f4f1ea'}; if (f.mat) o.mat = f.mat; return o; });
    if (!Array.isArray(g.e) || !g.e.length) {
      const s = new Set(g.e || []); g.e = g.e || [];
      const have = new Set(g.e.map(([a, b]) => K.ek(a, b)));
      g.f.forEach(f => K.loopsOf(f).forEach(L => L.forEach((a, i) => { const b = L[(i + 1) % L.length], k = K.ek(a, b); if (!have.has(k)) { have.add(k); g.e.push([a, b]); } })));
    }
    return g;
  }
  function defFromGeo(m, o) {
    ensure(m);
    const geo = normGeo(o.geo);
    const id = o.id && !m.defs[o.id] ? o.id : newId(m, 'd', x => !!m.defs[x]);
    const def = {id, name: o.name || 'Componente', cat: o.cat || 'geral', geo, box: geoBox(geo.v)};
    if (o.params) def.params = clone(o.params);
    if (o.gen) def.gen = o.gen;
    if (o.cut) def.cut = clone(o.cut);
    // mobília v2: modelo, versão, ranhuras de material, peças alteradas e mapa face → peça
    for (const k of ['v', 'tpl', 'slots', 'ov', 'parts', 'mats', 'alt', 'lamp']) if (o[k] != null) def[k] = clone(o[k]);  // v043: alt = versões A/B do editor de móveis
    m.defs[id] = def;
    return id;
  }
  function getInst(m, id) { ensure(m); return m.inst.find(i => i.id === id) || null; }
  function place(m, defId, T) {
    ensure(m);
    if (!m.defs[defId]) return null;
    const id = newId(m, 'i', x => m.inst.some(i => i.id === x));
    m.inst.push({id, def: defId, T: (T || M4.identity()).slice()});
    return id;
  }
  function moveInst(m, id, T) { const it = getInst(m, id); if (!it) return false; it.T = M4.clean(T.slice()); return true; }
  function removeInst(m, id) { ensure(m); const i = m.inst.findIndex(x => x.id === id); if (i < 0) return false; m.inst.splice(i, 1); return true; }
  // apaga definições sem instâncias
  function purgeDefs(m) { ensure(m); const used = new Set(m.inst.map(i => i.def)); Object.keys(m.defs).forEach(k => { if (!used.has(k)) delete m.defs[k]; }); }
  // roda quartos de volta em torno do eixo vertical que passa na origem da instância (centro da base)
  function rotateInst(m, id, quarters = 1) {
    const it = getInst(m, id); if (!it) return false;
    const c = M4.getPosition(it.T);
    const R = M4.multiply(M4.translation(c[0], c[1], c[2]), M4.multiply(M4.rotationY(quarters * Math.PI / 2), M4.translation(-c[0], -c[1], -c[2])));
    it.T = M4.clean(M4.multiply(R, it.T));
    return true;
  }
  function instBox(m, id) {
    const it = getInst(m, id); if (!it) return null;
    const d = m.defs[it.def]; if (!d) return null;
    const [a, b] = d.box, pts = [];
    for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) pts.push(M4.applyToPoint(it.T, [x, y, z]));
    return geoBox(pts);
  }
  // geometria da instância em coordenadas do mundo (para desenhar ou exportar)
  function instGeo(m, id) {
    const it = getInst(m, id); if (!it) return null;
    const d = m.defs[it.def]; if (!d) return null;
    const flip = M4.det3(it.T) < 0;
    return {
      v: d.geo.v.map(p => M4.applyToPoint(it.T, p)),
      e: d.geo.e.map(e => e.slice()),
      f: d.geo.f.map(f => { const g = {o: f.o.slice(), h: (f.h || []).map(L => L.slice()), c: it.c || f.c}; if (f.mat) g.mat = f.mat; if (flip) { g.o.reverse(); g.h.forEach(L => L.reverse()); } return g; }),
    };
  }
  // copia a geometria para a geometria solta (fica pegajosa) e apaga a instância
  function explode(m, id) {
    const w = instGeo(m, id); if (!w) return false;
    const idx = w.v.map(p => K.weld(m, p));
    w.e.forEach(([a, b]) => K.addEdge(m, m.v[idx[a]], m.v[idx[b]]));
    // os índices podem ter mudado? weld/addEdge não reordenam vértices, só acrescentam
    const news = w.f.map(f => { const g = {o: f.o.map(i => idx[i]), h: f.h.map(L => L.map(i => idx[i])), c: f.c}; if (f.mat) g.mat = f.mat; return g; })
      .filter(f => new Set(f.o).size >= 3);
    m.f.push(...news);
    K.refineLoops(m, news);
    K.resolveCoincident(m, news);
    K.tidy(m);
    removeInst(m, id);
    return true;
  }
  // transforma faces soltas num grupo (definição nova + instância no mesmo sítio)
  function groupFromFaces(m, faceIdxs, name) {
    ensure(m);
    const sel = [...new Set(faceIdxs)].filter(i => m.f[i]);
    if (!sel.length) return null;
    const selSet = new Set(sel);
    const ef = K.edgeFaces(m);
    const vset = new Set();
    sel.forEach(i => K.loopsOf(m.f[i]).forEach(L => L.forEach(v => vset.add(v))));
    const vs = [...vset], box = geoBox(vs.map(i => m.v[i]));
    const org = [(box[0][0] + box[1][0]) / 2, box[0][1], (box[0][2] + box[1][2]) / 2];
    const map = new Map(); vs.forEach((v, k) => map.set(v, k));
    const keys = new Set(), gE = [];
    sel.forEach(i => K.loopsOf(m.f[i]).forEach(L => L.forEach((a, j) => { const b = L[(j + 1) % L.length], k = K.ek(a, b); if (!keys.has(k)) { keys.add(k); gE.push([map.get(a), map.get(b)]); } })));
    const geo = {
      v: vs.map(i => sub(m.v[i], org).map(x => Math.round(x * 1e9) / 1e9)),
      e: gE,
      f: sel.map(i => { const f = m.f[i], g = {o: f.o.map(v => map.get(v)), h: (f.h || []).map(L => L.map(v => map.get(v))), c: f.c}; if (f.mat) g.mat = f.mat; return g; }),
    };
    // arestas exclusivas (só usadas pelas faces escolhidas) saem da geometria solta
    const exclusive = new Set([...keys].filter(k => (ef.get(k) || []).every(fi => selSet.has(fi))));
    m.f = m.f.filter((f, i) => !selSet.has(i));
    m.e = m.e.filter(([a, b]) => !exclusive.has(K.ek(a, b)));
    K.tidy(m);
    const defId = defFromGeo(m, {name: name || 'Grupo', cat: 'grupo', geo});
    return place(m, defId, M4.translation(org[0], org[1], org[2]));
  }

  /* ---- 0.4.3 «Separar em desenho» (mobília v2 §8) ---- */
  // nome legível de uma chave de peça: 'coluna#1/prat#0' → 'Prat 1'
  function partLabel(key) {
    const last = String(key || '').split('/').pop(), m = /^(.*?)(?:#(\d+))?$/.exec(last) || [];
    const base = (m[1] || 'Peça').replace(/[-_]+/g, ' ');
    return base.charAt(0).toUpperCase() + base.slice(1) + (m[2] != null ? ' ' + (+m[2] + 1) : '');
  }
  // peças de uma definição: o mapa v2 (def.parts = [[chave, f0, f1, papel, nome?]] ou [{key,f0,f1,role,name}]);
  // sem mapa (mobília v1, grupos), cada conjunto de faces ligadas por vértices é uma peça
  function partsOf(def) {
    const g = def && def.geo; if (!g || !g.f || !g.f.length) return [];
    const nf = g.f.length, out = [], used = new Uint8Array(nf);
    if (Array.isArray(def.parts) && def.parts.length) {
      def.parts.forEach(p => {
        const [key, f0, f1, role, name] = Array.isArray(p) ? p : p && typeof p === 'object' ? [p.key || p.id, p.f0, p.f1, p.role, p.name] : [];
        if (!Number.isInteger(f0) || !Number.isInteger(f1) || f0 < 0 || f1 > nf || f0 >= f1) return;
        const faces = []; for (let i = f0; i < f1; i++) if (!used[i]) { used[i] = 1; faces.push(i); }
        if (faces.length) out.push({key: key || null, name: typeof name === 'string' && name ? name : partLabel(key), role: role || null, faces});
      });
      const rest = []; for (let i = 0; i < nf; i++) if (!used[i]) rest.push(i);
      if (rest.length) out.push({key: null, name: 'Resto', role: null, faces: rest});
      return out;
    }
    // união-busca pelos índices dos vértices: cada caixa gerada tem os seus vértices, por isso peças encostadas ficam separadas
    const canon = g.v.map((p, i) => i);
    const par = Array.from({length: g.v.length}, (_, i) => i), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    g.f.forEach(f => { const L = loopsOf(f).flat(); for (let i = 1; i < L.length; i++) { const a = find(canon[L[0]]), b = find(canon[L[i]]); if (a !== b) par[a] = b; } });
    const byRoot = new Map();
    g.f.forEach((f, i) => { const r = find(canon[f.o[0]]); (byRoot.get(r) || byRoot.set(r, []).get(r)).push(i); });
    // nome pela forma (sem mapa não há papéis): pés, tampo, prateleiras, painéis, almofadas; repetidos numerados
    const B = def.box || geoBox(g.v), H = Math.max(1e-6, B[1][1] - B[0][1]), soft = /sofa|cama|poltrona/.test(String(def.cat || def.gen || ''));
    const guess = faces => {
      const vs = []; faces.forEach(fi => loopsOf(g.f[fi]).forEach(L => L.forEach(i => vs.push(g.v[i]))));
      const [a, b] = geoBox(vs), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], top = b[1] - B[0][1];
      if (Math.max(dx, dz) < 0.12 && top < 0.3 * H) return ['Pé', 'pe'];
      if (Math.max(dx, dz) < 0.12 && dy > 3 * Math.max(dx, dz) && a[1] - B[0][1] < 0.05) return ['Perna', 'pe'];
      if (dy <= Math.min(dx, dz) && dy < 0.06) return top > 0.9 * H ? ['Tampo', 'tampo'] : ['Prateleira', 'prateleira', top, dx * dz];
      if (Math.min(dx, dy, dz) < 0.04) return ['Painel', 'estrutura'];
      return soft ? ['Almofada', 'almofada'] : ['Bloco', null];
    };
    const named = []; byRoot.forEach(faces => { const [nm, role, top, area] = guess(faces); named.push({key: null, name: nm, role, faces, top, area}); });
    // mesa com cadeiras mais altas: sem tampo no cimo, o tabuleiro grande mais alto é o tampo
    if (!named.some(p => p.role === 'tampo')) {
      const big = named.filter(p => p.role === 'prateleira' && p.area > 0.3 * (B[1][0] - B[0][0]) * (B[1][2] - B[0][2])).sort((a, b) => b.top - a.top)[0];
      if (big) { big.name = 'Tampo'; big.role = 'tampo'; }
    }
    named.forEach(p => { delete p.top; delete p.area; });
    const tot = {}, cnt = {}; named.forEach(p => { tot[p.name] = (tot[p.name] || 0) + 1; });
    named.forEach(p => { if (tot[p.name] > 1) { cnt[p.name] = (cnt[p.name] || 0) + 1; p.name += ' ' + cnt[p.name]; } out.push(p); });
    return out;
  }
  const loopsOf = f => [f.o, ...(f.h || [])];
  // geometria de um conjunto de faces, com os vértices coincidentes soldados (para o Puxar esticar como num sólido)
  function subGeo(g, faces, colorOver) {
    const vmap = new Map(), keyMap = new Map(), v = [];
    const map = i => {
      if (vmap.has(i)) return vmap.get(i);
      const p = g.v[i], k = p.map(x => Math.round(x * 1e7)).join(',');
      let j = keyMap.get(k); if (j == null) { j = v.length; v.push(p.slice()); keyMap.set(k, j); }
      vmap.set(i, j); return j;
    };
    const f = faces.map(fi => { const F = g.f[fi], o = {o: F.o.map(map), h: (F.h || []).map(L => L.map(map)), c: colorOver || F.c}; if (F.mat) o.mat = F.mat; return o; })
      .filter(F => new Set(F.o).size >= 3);
    return {v, e: [], f};
  }
  // um grupo (definição + instância no mesmo sítio) por peça; a instância original sai. Mantém forma, cor e material de cada face.
  // Perde os parâmetros (a definição nova não tem gen/params/tpl). Devolve os ids das instâncias novas (ou null).
  function explodeToGroups(m, id, opts) {
    opts = opts || {};
    const it = getInst(m, id); if (!it) return null;
    const d = m.defs[it.def]; if (!d || !d.geo) return null;
    const parts = partsOf(d); if (!parts.length) return null;
    const tag = 'g' + (m.meta.seq++), ids = [];
    parts.forEach((p, k) => {
      const geo = subGeo(d.geo, p.faces, it.c); if (!geo.f.length) return;
      const bb = geoBox(geo.v), org = [(bb[0][0] + bb[1][0]) / 2, bb[0][1], (bb[0][2] + bb[1][2]) / 2];
      geo.v = geo.v.map(q => sub(q, org).map(x => Math.round(x * 1e9) / 1e9));
      const name = (opts.names && p.key && opts.names(p.key)) || p.name || 'Peça ' + (k + 1);
      const defId = defFromGeo(m, {name, cat: 'peca', geo});
      m.defs[defId].piece = {of: d.name || 'Móvel', role: p.role, key: p.key};
      const nid = place(m, defId, M4.clean(M4.multiply(it.T, M4.translation(org[0], org[1], org[2]))));
      const ni = getInst(m, nid); ni.sep = tag;
      ids.push(nid);
    });
    removeInst(m, id);
    return ids;
  }
  // face de uma definição num ponto (coordenadas da definição) com a normal dada: a do plano certo que contém o ponto
  function defFaceAt(def, p, n) {
    const g = def && def.geo; if (!g) return -1;
    let best = -1, bd = Infinity;
    g.f.forEach((f, fi) => {
      const fn = K.newell(g, f.o); if (dot(fn, n) < 0.98) return;
      const dd = Math.abs(dot(sub(p, g.v[f.o[0]]), fn)); if (dd > 2e-3 || dd >= bd) return;
      const {u, v} = K.basis(fn), to2 = q => [dot(q, u), dot(q, v)], P = to2(p);
      const inside = L => { let c = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = to2(g.v[L[i]]), b = to2(g.v[L[j]]); if ((a[1] > P[1]) !== (b[1] > P[1]) && P[0] < (b[0] - a[0]) * (P[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
      if (inside(f.o) && !(f.h || []).some(inside)) { best = fi; bd = dd; }
    });
    return best;
  }
  // Puxar uma face de um grupo: a definição é copiada se outra instância a usar (só este grupo muda);
  // d em metros no mundo, ao longo da normal da face. Devolve o resultado do pushPull (ou {ok:false}).
  function pushPullInst(m, id, fi, d) {
    const it = getInst(m, id); if (!it) return {ok: false};
    let def = m.defs[it.def]; if (!def || !def.geo || !def.geo.f[fi]) return {ok: false};
    if (m.inst.some(o => o !== it && o.def === it.def)) {
      const nid = newId(m, 'd', x => !!m.defs[x]);
      def = m.defs[nid] = Object.assign(clone(def), {id: nid}); it.def = nid;
    }
    const tmp = K.create(); tmp.v = def.geo.v.map(p => p.slice()); tmp.e = (def.geo.e || []).map(e => e.slice()); tmp.f = clone(def.geo.f);
    const nL = K.newell(tmp, tmp.f[fi].o), s = len(M4.applyToDir(it.T, nL)) || 1;
    const r = K.pushPull(tmp, fi, d / s);
    if (!r || !r.ok) return r || {ok: false};
    def.geo = normGeo({v: tmp.v, e: tmp.e, f: tmp.f}); def.box = geoBox(def.geo.v);
    delete def.params; delete def.gen; delete def.tpl; delete def.parts;   // a forma já não segue medidas
    return r;
  }

  Object.assign(K, {M4, defFromGeo, place, moveInst, removeInst, rotateInst, purgeDefs, instBox, instGeo, explode, groupFromFaces, getInst, geoBox,
    partsOf, partLabel, explodeToGroups, defFaceAt, pushPullInst});
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
