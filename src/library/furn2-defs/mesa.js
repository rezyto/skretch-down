/* Mesa v2: tampo retangular/redondo/corrido (boleado), espessura e cantos; pés de 4 tipos.
   Ergonomia: altura 73–78 cm (75), 60 cm de frente por pessoa, 40 cm de fundo por pessoa. */
(function (root) {
  const T = {
    v: 2, id: 'mesa', name: 'Mesa', cat: 'mesas', mount: 'floor',
    rev: 1,
    dims: {w: 'W', d: 'D', h: 'H'},
    params: [
      {key: 'W', label: 'Comprimento', type: 'len', default: 1.80, min: 0.60, max: 3.20, step: 0.01, group: 'medidas', presets: [1.20, 1.60, 1.80, 2.20],
        help: '{forma == "redonda" ? floor(3.1416 * W / 0.6) : 2 * floor((W - (pes == "cavalete" ? 0.2 : 0)) / 0.6) + (D >= 0.8 ? 2 : 0)} lugares · 60 cm por pessoa'},
      {key: 'D', label: 'Largura', type: 'len', default: 0.90, min: 0.60, max: 1.40, step: 0.01, group: 'medidas', presets: [0.80, 0.90, 1.00], show: "forma != 'redonda'"},
      {key: 'H', label: 'Altura', type: 'len', default: 0.75, min: 0.40, max: 1.10, step: 0.005, group: 'medidas', presets: [0.45, 0.75, 0.90, 1.05], help: '75 jantar · 45 centro · 90 balcão · 105 bar'},
      {key: 'forma', label: 'Forma do tampo', type: 'choice', default: 'retangular', group: 'pecas', part: ['tampo', 'tampoR'],
        choices: [{v: 'retangular', label: 'Retangular', sub: 'cantos', ic: 'top-rect'}, {v: 'corrida', label: 'Corrida', sub: 'oval', ic: 'top-oval'}, {v: 'redonda', label: 'Redonda', sub: 'Ø', ic: 'top-round'}]},
      {key: 'et', label: 'Espessura do tampo', type: 'len', default: 0.035, min: 0.012, max: 0.08, step: 0.001, group: 'medidas', part: ['tampo', 'tampoR']},
      {key: 'rc', label: 'Raio dos cantos', type: 'len', default: 0.04, min: 0, max: 0.30, step: 0.005, group: 'medidas', part: ['tampo'], show: "forma == 'retangular'"},
      {key: 'pes', label: 'Pés', type: 'choice', default: 'conicos', group: 'pecas', part: ['pe', 'peC', 'cav', 'trav', 'central'],
        choices: [{v: 'retos', label: 'Retos', sub: 'quadrados', ic: 'leg-square'}, {v: 'conicos', label: 'Cónicos', sub: 'redondos', ic: 'leg-taper'}, {v: 'cavalete', label: 'Cavalete', sub: 'painéis', ic: 'trestle'}, {v: 'central', label: 'Central', sub: 'coluna', ic: 'pedestal'}]},
      {key: 'sp', label: 'Secção dos pés', type: 'len', default: 0.05, min: 0.025, max: 0.10, step: 0.005, group: 'medidas', part: ['pe', 'peC', 'central']},
      {key: 'rec', label: 'Recuo dos pés', type: 'len', default: 0.10, min: 0.02, max: 0.40, step: 0.01, group: 'medidas', part: ['pe', 'peC', 'cav']},
      {key: 'saia', label: 'Aro sob o tampo', type: 'bool', default: false, group: 'pecas', part: ['saia']}
    ],
    variants: [
      {name: 'Jantar 6 lugares', sub: '1,80 × 0,90', params: {W: 1.8, D: 0.9, forma: 'retangular', pes: 'conicos'}},
      {name: 'Corrida nórdica', sub: '2,00 × 0,95', params: {W: 2.0, D: 0.95, forma: 'corrida', pes: 'conicos', sp: 0.045}, slots: {tampo: {mat: 'nogueira'}, pes: {mat: 'metal-preto'}}},
      {name: 'Redonda de cozinha', sub: 'Ø 1,10', params: {W: 1.1, D: 1.1, forma: 'redonda', pes: 'central'}, slots: {tampo: {mat: 'marmore-branco'}, pes: {mat: 'metal-preto'}}},
      {name: 'Mesa de centro', sub: '1,10 × 0,60 × 0,42', params: {W: 1.1, D: 0.6, H: 0.42, forma: 'retangular', pes: 'retos', sp: 0.04, rec: 0.04}},
      {name: 'Cavalete', sub: '2,20 × 1,00', params: {W: 2.2, D: 1.0, forma: 'retangular', pes: 'cavalete', et: 0.045, rc: 0.005}}
    ],
    constraints: [
      {if: "forma == 'redonda' && (abs(W - D) > 0.001 || W > 1.4)", msg: 'Mesa redonda: diâmetro igual nos dois sentidos (até 1,40 m)', fix: {W: 'min(W, 1.4)', D: 'min(W, 1.4)'}},
      {if: "pes == 'cavalete' && rec > W/2 - 0.16", msg: 'Cavaletes demasiado recuados: aproximei-os das pontas', fix: {rec: 'max(0.02, W/2 - 0.16)'}},
      {if: 'rec > min(W, D)/2 - sp - 0.03', msg: 'Pés recuados demais para esta largura: aproximei-os dos cantos', fix: {rec: 'max(0.02, min(W, D)/2 - sp - 0.03)'}},
      {if: "forma == 'redonda' && (pes == 'cavalete')", msg: 'Cavalete não serve numa mesa redonda: pé central', fix: {pes: "'central'"}}
    ],
    vars: {yt: 'H - et', R: 'W / 2', lx: 'W/2 - rec - sp/2', lz: 'D/2 - rec - sp/2', sh: 0.08},
    slots: {
      tampo: {label: 'Tampo', mat: 'carvalho', sug: ['carvalho', 'carvalho-claro', 'carvalho-fumado', 'nogueira', 'pinho', 'marmore-branco', 'marmore-verde', 'quartzo-branco', 'granito-preto', 'betao']},
      pes: {label: 'Pés', mat: 'metal-preto'},
      aro: {label: 'Aro', mat: 'carvalho'}
    },
    parts: [
      {id: 'tampo', name: 'Tampo', role: 'tampo', slot: 'tampo', hide: "forma == 'redonda'", shape: 'rbox', grain: 'x',
        geo: ['-W/2', 'W/2', 'yt', 'H', '-D/2', 'D/2', "forma == 'corrida' ? D/2 : rc", 'y', "forma == 'corrida' ? 14 : 6"]},
      {id: 'tampoR', name: 'Tampo', role: 'tampo', slot: 'tampo', hide: "forma != 'redonda'", shape: 'cyl', grain: 'x', geo: ['y', 0, 0, 'R', 'yt', 'H', 64]},
      {id: 'saia', name: 'Aro', role: 'estrutura', slot: 'aro', hide: "!saia || forma == 'redonda' || pes == 'central' || pes == 'cavalete'", repeat: 4, shape: 'box',
        vars: {ax: 'lx - sp/2 - 0.01', az: 'lz - sp/2 - 0.01', lado: 'i >= 2', s: 'i % 2 == 0 ? -1 : 1'},
        geo: ['lado ? s * ax - 0.01 : -ax - 0.01', 'lado ? s * ax + 0.01 : ax + 0.01', 'yt - sh', 'yt', 'lado ? -az + 0.01 : s * az - 0.01', 'lado ? az - 0.01 : s * az + 0.01']},
      {id: 'pe', name: 'Pé', role: 'pe', slot: 'pes', repeat: 4, hide: "pes != 'retos'", shape: 'box',
        vars: {px: "forma == 'redonda' ? R * 0.55 * (i % 2 == 0 ? -1 : 1) : (i % 2 == 0 ? -lx : lx)", pz: "forma == 'redonda' ? R * 0.55 * (i < 2 ? -1 : 1) : (i < 2 ? -lz : lz)"}, geo: ['px - sp/2', 'px + sp/2', 0, 'yt', 'pz - sp/2', 'pz + sp/2']},
      {id: 'peC', name: 'Pé', role: 'pe', slot: 'pes', repeat: 4, hide: "pes != 'conicos'", shape: 'cyl',
        vars: {px: "forma == 'redonda' ? R * 0.55 * (i % 2 == 0 ? -1 : 1) : (i % 2 == 0 ? -lx : lx)", pz: "forma == 'redonda' ? R * 0.55 * (i < 2 ? -1 : 1) : (i < 2 ? -lz : lz)"},
        geo: ['y', 'px', 'pz', 'sp * 0.32', 0, 'yt', 16, 1.6]},
      {id: 'cav', name: 'Cavalete', role: 'pe', slot: 'pes', repeat: 2, hide: "pes != 'cavalete'", vars: {cx: '(i == 0 ? -1 : 1) * (W/2 - rec - 0.05)', cd: 'D/2 - 0.06'},
        parts: [
          {id: 'montante', name: 'Montante', role: 'pe', slot: 'pes', repeat: 2, shape: 'box', geo: ['cx - 0.02', 'cx + 0.02', 0.04, 'yt - 0.04', '(i == 0 ? -cd : cd - 0.04)', '(i == 0 ? -cd + 0.04 : cd)']},
          {id: 'topoC', name: 'Travessa', role: 'pe', slot: 'pes', shape: 'box', geo: ['cx - 0.02', 'cx + 0.02', 'yt - 0.04', 'yt', '-cd', 'cd']},
          {id: 'peCav', name: 'Sapata', role: 'pe', slot: 'pes', shape: 'box', geo: ['cx - 0.02', 'cx + 0.02', 0, 0.04, '-cd', 'cd']}
        ]},
      {id: 'trav', name: 'Travessa longitudinal', role: 'pe', slot: 'pes', hide: "pes != 'cavalete'", shape: 'box', geo: ['-(W/2 - rec - 0.05) + 0.02', 'W/2 - rec - 0.05 - 0.02', 'yt - 0.04', 'yt', '-0.015', '0.015']},
      {id: 'central', name: 'Pé central', role: 'pe', slot: 'pes', hide: "pes != 'central'", shape: 'rev',
        geo: [0, 0, [[0.22, 0], [0.22, 0.015], [0.18, 0.03], ['sp * 0.9', 0.06], ['sp * 0.7', 'yt - 0.06'], [0.12, 'yt - 0.01'], [0.12, 'yt']], 40]}
    ]
  };
  if (typeof module === 'object' && module.exports) module.exports = T; else (root.Furn2Defs = root.Furn2Defs || {}).mesa = T;
})(this);
