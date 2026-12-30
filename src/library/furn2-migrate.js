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
  /* cor v1 → material v2: madeira parecida (se houver) ou lacado tingido; kinds limita as famílias */
  function lib() { try { return typeof window !== 'undefined' && window.FurnMat ? window.FurnMat.LIB : require('./furn-materials.js').LIB; } catch (e) { return null; } }
  function rgb(h) { const n = parseInt(String(h || '#888888').slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function nearMat(hex, fallback, kinds) {
    const L = lib(); if (!hex || !L) return {mat: fallback || 'lacado', tint: hex || undefined};
    const c = rgb(hex); let best = null, bd = 1e9;
    for (const id in L) { const m = L[id]; if (!(kinds || ['madeira']).includes(m.kind) || m.tint) continue; const q = rgb(m.color), d = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]); if (d < bd) { bd = d; best = id; } }
    return bd < 48 ? {mat: best} : {mat: fallback || 'lacado', tint: hex};
  }
  const BEDS = [[0.90, 1.90, '90x190'], [1.35, 1.90, '135x190'], [1.50, 2.00, '150x200'], [1.60, 2.00, '160x200'], [1.80, 2.00, '180x200'], [2.00, 2.00, '200x200']];
  function bed(p) {
    const w = p.width || 1.46, d = p.depth || 2.06; let best = BEDS[2], bs = 1e9;
    for (const b of BEDS) { const s = Math.abs(w - (b[0] + 0.07)) + 0.5 * Math.abs(d - (b[1] + 0.17)); if (s < bs) { bs = s; best = b; } }
    return {tpl: 'cama', params: {colchao: best[2], hc: Math.max(0.75, Math.min(1.5, p.height || 1.0)), cab: 'lisa', base: 'pes', mc: false, roupa: true, hm: 0.55},
      slots: {estrutura: nearMat(p.color, 'lacado'), cabeceira: nearMat(p.color, 'lacado'), edredao: {mat: 'linho', tint: p.color2 || '#9fb3c8'}}};
  }
  Object.assign(MAP, {
    'cama-solteiro': bed, 'cama-casal': bed, 'cama-king': bed,
    'comoda': p => ({tpl: 'comoda', params: {W: p.width, D: p.depth, H: p.height, rows: +p.rows || 4, cols: +p.cols || 1, base: 'pes', hb: 0.08, puxador: 'barra'},
      slots: {corpo: nearMat(p.color), frentes: nearMat(p.color), tampo: nearMat(p.color), puxadores: nearMat(p.color2, 'metal-preto', ['metal'])}}),
    'mesa-cabeceira': p => ({tpl: 'comoda', params: {W: p.width, D: p.depth, H: p.height, rows: +p.drawers || 2, cols: 1, base: p.legs === 'Não' ? 'rodape' : 'pes', hb: p.legs === 'Não' ? 0.03 : 0.12, puxador: 'botao'},
      slots: {corpo: nearMat(p.color), frentes: nearMat(p.color), tampo: nearMat(p.color)}}),
    'estante': p => { const n = +p.shelves || 5, w = p.width || 0.8;
      return {tpl: 'estante', params: {W: w, D: p.depth, H: p.height, nR: Math.max(2, n), nC: w > 1.0 ? 2 : 1, costas: p.back !== 'Não', livros: p.books !== 'Não', baixo: 'aberto', base: 'rodape', esp: 0.018},
        slots: {corpo: nearMat(p.color), costas: nearMat(p.color)}}; }
  });
  // v060: peças que passaram a ter modelo v2 (furn2-defs/interior.js); mesmas medidas da caixa
  const BR = '#f7f7f4', loica = c => ({mat: 'lacado-brilho', tint: c || BR});
  Object.assign(MAP, {
    'cadeira-jantar': p => ({tpl: 'cadeira', params: {W: p.width, D: p.depth, H: p.height, hs: 0.46, pes: 'retos', costas: 'ripas', almofada: true}, slots: {estrutura: nearMat(p.color), encosto: nearMat(p.color), assento: {mat: 'linho', tint: p.color2 || '#5d6168'}}}),
    'sanita': p => ({tpl: 'sanita', params: {W: p.width, D: p.depth, H: p.height, tipo: 'cisterna'}, slots: {loica: loica(p.color), tampo: loica(p.color)}}),
    'lavatorio': p => ({tpl: 'movel-wc', params: {W: p.width, D: p.depth, H: p.height, frente: lc(p.fronts) === 'gavetas' ? 'gavetas' : 'portas', susp: false}, slots: {corpo: nearMat(p.color), frentes: nearMat(p.color)}}),
    'banheira': p => ({tpl: 'banheira', params: {W: p.width, D: p.depth, H: p.height, tipo: 'encosto'}, slots: {cuba: loica(p.color), painel: loica(p.color)}}),
    'base-duche': p => ({tpl: 'duche', params: {W: p.width, D: p.depth, H: p.height, vidro: lc(p.screen) === 'canto' ? 'canto' : lc(p.screen).startsWith('sem') ? 'sem' : 'frontal'}, slots: {base: {mat: 'lacado', tint: p.color || BR}}}),
    'secretaria': p => ({tpl: 'secretaria', params: {W: p.width, D: p.depth, H: p.height, bloco: /esquerda/i.test(p.drawers || '') ? 'esquerda' : /sem/i.test(p.drawers || '') ? 'sem' : 'direita'}, slots: {tampo: nearMat(p.color, 'melamina'), pes: nearMat(p.color2), bloco: nearMat(p.color2), frentes: nearMat(p.color2)}}),
    'movel-tv': p => { const n = (p.width || 1.8) > 2.2 ? 4 : 3, f = lc(p.fronts) === 'gavetas' ? 'gaveta' : 'porta'; return {tpl: 'movel-tv', params: {W: p.width, D: p.depth, H: p.height, nm: n, mod: n === 4 ? [f, 'nicho', 'nicho', f] : [f, 'nicho', f], base: p.legs === 'Não' ? 'rodape' : 'pes', hb: p.legs === 'Não' ? 0.05 : 0.12}, slots: {corpo: nearMat(p.color), frentes: nearMat(p.color), nicho: nearMat(p.color2)}}; }
  });
  function sofa(p, n) {
    const arm = 0.2, lw = Math.max(0.55, Math.min(0.95, ((p.width || 2) - 2 * arm) / n));
    return {tpl: 'sofa-modular', params: {nL: n, lw, D: p.depth, H: p.height, chaise: 'sem', braco: 'largo', pes: lc(p.legs) === 'metal' ? 'metal' : lc(p.legs) === 'sem pernas' ? 'sem' : 'madeira', almof: 0},
      slots: {tecido: {mat: 'linho', tint: p.color}, almofadas: {mat: 'linho', tint: p.color}}};
  }
  // def v1 ({gen, params}) → {tpl, params, slots, note} ou null
  function fromV1(def) { const f = def && MAP[def.gen]; return f ? f(def.params || {}) : null; }
  return {fromV1, supported: Object.keys(MAP)};
});
