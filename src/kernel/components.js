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
    for (const k of ['v', 'tpl', 'slots', 'ov', 'parts', 'mats', 'alt']) if (o[k] != null) def[k] = clone(o[k]);  // v043: alt = versões A/B do editor de móveis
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

  Object.assign(K, {M4, defFromGeo, place, moveInst, removeInst, rotateInst, purgeDefs, instBox, instGeo, explode, groupFromFaces, getInst, geoBox});
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof self !== 'undefined' ? self : this);
