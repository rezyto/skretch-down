/* Migração v1 → v2 (protótipo). Uma definição v1 guarda {gen: id do item, params} e a geometria já gerada.
   Regra de ouro: NUNCA se regenera um objeto v1 ao abrir um projeto (a geometria guardada é a verdade).
   A migração só corre quando o utilizador abre «Editar móvel» num objeto v1 que tenha equivalente v2;
   até lá, o objeto mostra-se e exporta-se exatamente como antes. Sem equivalente → devolve null
   e o editor mostra só o «Medidas» antigo. */
(function (root, factory) {
  const M = factory();
  if (typeof module === 'object' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.Furn2Migrate = M;
})(this, function () {
  'use strict';
  const lc = s => String(s || '').toLowerCase();
  const MAP = {
    'roupeiro': p => ({tpl: 'roupeiro', params: {W: p.width, D: p.depth, H: p.height, nP: Math.max(2, p.doors || 2), abertura: lc(p.kind) === 'correr' ? 'correr' : 'batente', puxador: 'barra', rod: 0.08},
      slots: {corpo: {mat: 'lacado', tint: p.color}, frentes: {mat: 'lacado', tint: p.color}, puxadores: {mat: 'metal-preto', tint: p.color2}}}),
    'sofa-2': p => sofa(p, 2), 'sofa-3': p => sofa(p, 3), 'poltrona': p => sofa(p, 1),
    'sofa-chaise': p => { const r = sofa(p, (p.width || 2.6) >= 2.4 ? 3 : 2); r.params.chaise = lc(p.side) === 'esquerda' ? 'esquerda' : 'direita'; r.params.D = p.seatDepth || 0.95; return r; },
    'mesa-jantar': p => ({tpl: 'mesa', params: {W: p.width, D: p.depth, H: p.height, forma: 'retangular', pes: lc(p.base).startsWith('pain') ? 'cavalete' : 'retos', rc: 0.01, et: 0.04},
      slots: {tampo: {mat: 'carvalho', tint: p.color}, pes: {mat: 'carvalho', tint: p.color}}, note: p.chairs === 'Sim' ? 'As cadeiras passam a peças separadas (Cadeira de jantar ×' + (p.seats || 6) + ')' : null}),
    'mesa-cozinha-redonda': p => ({tpl: 'mesa', params: {W: p.width, D: p.width, H: p.height, forma: 'redonda', pes: 'central'},
      slots: {tampo: {mat: 'lacado', tint: p.color}, pes: {mat: 'metal-preto', tint: p.color2}}}),
    'mesa-centro': p => ({tpl: 'mesa', params: {W: p.width, D: lc(p.shape) === 'redonda' ? p.width : p.depth, H: p.height, forma: lc(p.shape) === 'redonda' ? 'redonda' : 'retangular', pes: 'retos', sp: 0.04},
      slots: {tampo: {mat: 'nogueira', tint: p.color}, pes: {mat: 'nogueira', tint: p.color}}})
  };
  function sofa(p, n) {
    const arm = 0.2, lw = Math.max(0.55, Math.min(0.95, ((p.width || 2) - 2 * arm) / n));
    return {tpl: 'sofa-modular', params: {nL: n, lw, D: p.depth, H: p.height, chaise: 'sem', braco: 'largo', pes: lc(p.legs) === 'metal' ? 'metal' : lc(p.legs) === 'sem pernas' ? 'sem' : 'madeira', almof: 0},
      slots: {tecido: {mat: 'linho', tint: p.color}, almofadas: {mat: 'linho', tint: p.color}}};
  }
  // def v1 ({gen, params}) → {tpl, params, slots, note} ou null
  function fromV1(def) { const f = def && MAP[def.gen]; return f ? f(def.params || {}) : null; }
  return {fromV1, supported: Object.keys(MAP)};
});
