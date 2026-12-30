/* Skretch Down — Mobília v2: catálogo de modelos e ponte para as definições do projeto.
   - tpl(id): modelo v2 (sofá modular, roupeiro, mesa, cómoda, cama, estante);
   - forLib(libId, v1params): o modelo v2 que corresponde a um item do catálogo v1 (via Furn2Migrate);
   - build(tpl, params, {slots, ov, teto}): gera com «teto» resolvido (altura até ao teto);
   - payload(tpl, res, extra): os campos de uma definição v2 para K.defFromGeo
     ({name, cat, geo, v:2, tpl:'id@rev', params, slots, ov, parts}). A geometria leva em cada face
     f.mat (material) e f.c = cor plana do material (o que o estilo «Esboço» e uma APK antiga desenham).
   window.Furn2Catalog no browser, module.exports no node. */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const dep = isNode ? {
    F: require('./furn2.js'), M: require('./furn-materials.js'), MIG: require('./furn2-migrate.js'),
    D: {'sofa-modular': require('./furn2-defs/sofa.js'), roupeiro: require('./furn2-defs/roupeiro.js'), mesa: require('./furn2-defs/mesa.js'),
      comoda: require('./furn2-defs/comoda.js'), cama: require('./furn2-defs/cama.js'), estante: require('./furn2-defs/estante.js'), ...require('./furn2-defs/interior.js'), ...require('./furn2-defs/exterior.js')}, S: require('./furn2-shapes.js')
  } : null;
  const C = factory(dep);
  if (isNode) module.exports = C;
  if (typeof window !== 'undefined') window.Furn2Catalog = C;
})(this, function (dep) {
  'use strict';
  const g = typeof window !== 'undefined' ? window : {};
  const F = () => (dep ? dep.F : g.Furn2), M = () => (dep ? dep.M : g.FurnMat), MIG = () => (dep ? dep.MIG : g.Furn2Migrate);
  const defs = () => (dep ? dep.D : (g.Furn2Defs || {}));
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const IDS = ['sofa-modular', 'roupeiro', 'mesa', 'comoda', 'cama', 'estante'];

  function tpl(id) { if (!id || typeof id !== 'string') return null; id = id.split('@')[0]; const D = defs(); return Object.prototype.hasOwnProperty.call(D, id) ? D[id] : null; }  // só modelos da app (nunca um vindo de um ficheiro)
  function tplRef(t) { return t.id + '@' + (t.rev || 1); }

  // itens do catálogo v1 com equivalente v2 (para «Editar móvel» e «Personalizar antes de colocar»)
  function forLib(libId, v1params) {
    const own = !dep && g.Library && g.Library.get(libId); if (own && own.toTpl) return own.toTpl(v1params || {});   // v060: peças de rua (já nascem v2)
    const mig = MIG(); if (!mig) return null;
    const r = mig.fromV1({gen: libId, params: v1params || {}});
    if (!r || !tpl(r.tpl)) return null;
    return r;
  }
  function libSupported(libId) { const mig = MIG(), own = !dep && g.Library && g.Library.get(libId); return !!(own && own.toTpl && !own.cutOf) || !!(mig && mig.supported.includes(libId)); }

  // «teto» nas predefinições/variantes → altura das paredes, dentro dos limites do parâmetro
  function resolveTeto(t, params, teto) {
    const p = Object.assign({}, params || {});
    for (const d of t.params) if (p[d.key] === 'teto') p[d.key] = Math.max(d.min ?? 0, Math.min(d.max ?? 99, teto || d.default));
    return p;
  }
  function build(t, params, o) {
    o = o || {};
    return F().build(t, resolveTeto(t, params, o.teto), {slots: o.slots, parts: o.ov});
  }

  // eixo do veio de uma peça: o indicado no modelo ou o lado mais comprido
  function grainOf(p) {
    if (p.grain) return p.grain;
    const e = [0, 1, 2].map(a => p.box[1][a] - p.box[0][a]);
    return 'xyz'[e.indexOf(Math.max(...e))];
  }
  // só o que interessa ao material (sem rótulos nem sugestões)
  function slotSpec(s) {
    const o = {mat: s.mat || 'lacado'};
    if (s.tint) o.tint = s.tint;
    if (s.fin) o.fin = s.fin;
    if (s.grain) o.grain = s.grain;
    if (s.label && s.own) { o.label = s.label; o.own = true; }
    return o;
  }
  function flat(spec) { const m = M(); return m ? m.flatColor(spec) : (spec.tint || '#d9d4c8'); }

  /* campos de uma definição v2 a partir do resultado do motor */
  function payload(t, res, extra) {
    extra = extra || {};
    const slots = {}; for (const k in res.slots) slots[k] = slotSpec(res.slots[k]);
    const r5 = res.geo.f.length > 300 ? x => Math.round(x * 1e5) / 1e5 : x => x, geo = {v: res.geo.v.map(p => p.map(r5)), e: res.geo.e.map(e => e.slice()), f: []};
    const parts = [];
    for (const p of res.parts) {
      const sp = slots[p.slot] || {mat: 'lacado'};
      const c = flat(sp);
      for (let k = p.f0; k < p.f1; k++) { const f = res.geo.f[k]; geo.f.push({o: f.o.slice(), h: (f.h || []).map(L => L.slice()), c, mat: sp.mat}); }
      parts.push([p.key, p.f0, p.f1, p.role || '', p.slot || '', grainOf(p)]);
    }
    const out = {name: extra.name || t.name, cat: t.cat, geo, v: 2, tpl: tplRef(t), params: clone(res.params), slots, parts};
    if (t.lamp) out.lamp = lampOf(t, res.params);
    if (extra.ov && Object.keys(extra.ov).length) out.ov = clone(extra.ov);
    if (extra.alt && extra.alt.length) out.alt = clone(extra.alt);
    return out;
  }

  // luz do objeto (v060): {pos: [x, y, z], cor, lm, alcance}, ou null se estiver desligada nos parâmetros
  function lampOf(t, params) { const s = F().scopeOf(t, params), L = t.lamp; if (L.if != null && !F().evalIn(L.if, s)) return null; return {pos: L.pos.map(x => F().evalIn(x, s)), cor: L.cor, lm: F().evalIn(L.lm, s), alcance: F().evalIn(L.alcance, s)}; }

  // a definição já é v2 e o modelo existe?
  function isV2(def) { return !!(def && def.v === 2 && tpl(def.tpl)); }
  // ranhuras guardadas numa definição → sobreposições para o motor
  function slotsFromDef(def) { return clone(def && def.slots) || {}; }

  return {IDS, tpl, tplRef, forLib, libSupported, resolveTeto, build, payload, isV2, slotsFromDef, grainOf, slotSpec, lampOf};
});
