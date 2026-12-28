/* Mesa v2: tampo retangular/redondo/corrido (boleado), espessura e cantos; pés de 4 tipos.
   Ergonomia: altura 73–78 cm (75), 60 cm de frente por pessoa, 40 cm de fundo por pessoa. */
(function (root) {
  const T = {
    v: 2, id: 'mesa', name: 'Mesa', cat: 'mesas', mount: 'floor',
    params: [
      {key: 'W', label: 'Comprimento', type: 'len', default: 1.80, min: 0.60, max: 3.20, step: 0.01, group: 'medidas', presets: [1.20, 1.40, 1.60, 1.80, 2.00, 2.40]},
      {key: 'D', label: 'Largura', type: 'len', default: 0.90, min: 0.60, max: 1.40, step: 0.01, group: 'medidas', presets: [0.80, 0.90, 1.00]},
      {key: 'H', label: 'Altura', type: 'len', default: 0.75, min: 0.40, max: 1.10, step: 0.005, group: 'medidas', presets: [0.45, 0.75, 0.90, 1.05]},
      {key: 'forma', label: 'Forma do tampo', type: 'choice', choices: ['retangular', 'corrida', 'redonda'], default: 'retangular', group: 'pecas'},
      {key: 'et', label: 'Espessura do tampo', type: 'len', default: 0.035, min: 0.012, max: 0.08, step: 0.001, group: 'medidas'},
      {key: 'rc', label: 'Raio dos cantos', type: 'len', default: 0.04, min: 0, max: 0.30, step: 0.005, group: 'medidas'},
      {key: 'pes', label: 'Pés', type: 'choice', choices: ['retos', 'conicos', 'cavalete', 'central'], default: 'conicos', group: 'pecas'},
      {key: 'sp', label: 'Secção dos pés', type: 'len', default: 0.05, min: 0.025, max: 0.10, step: 0.005, group: 'medidas'},
      {key: 'rec', label: 'Recuo dos pés', type: 'len', default: 0.10, min: 0.02, max: 0.40, step: 0.01, group: 'medidas'},
      {key: 'saia', label: 'Aro sob o tampo', type: 'bool', default: false, group: 'pecas'}
    ],
    constraints: [
      {if: "forma == 'redonda' && abs(W - D) > 0.001", msg: 'Mesa redonda: largura igual ao comprimento', fix: {D: 'W'}},
      {if: "forma == 'redonda' && (pes == 'cavalete')", msg: 'Cavalete não serve numa mesa redonda: pé central', fix: {pes: "'central'"}}
    ],
    vars: {yt: 'H - et', R: 'W / 2', lx: 'W/2 - rec - sp/2', lz: 'D/2 - rec - sp/2', sh: 0.08},
    slots: {
      tampo: {label: 'Tampo', mat: 'carvalho'},
      pes: {label: 'Pés', mat: 'metal-preto'},
      aro: {label: 'Aro', mat: 'carvalho'}
    },
    parts: [
      {id: 'tampo', name: 'Tampo', role: 'tampo', slot: 'tampo', hide: "forma == 'redonda'", shape: 'rbox', grain: 'x',
        geo: ['-W/2', 'W/2', 'yt', 'H', '-D/2', 'D/2', "forma == 'corrida' ? D/2 : rc", 'y', "forma == 'corrida' ? 14 : 6"]},
      {id: 'tampoR', name: 'Tampo', role: 'tampo', slot: 'tampo', hide: "forma != 'redonda'", shape: 'cyl', grain: 'x', geo: ['y', 0, 0, 'R', 'yt', 'H', 64]},
      {id: 'saia', name: 'Aro', role: 'estrutura', slot: 'aro', hide: "!saia || forma == 'redonda' || pes == 'central'", repeat: 4, shape: 'box',
        vars: {ax: 'lx - sp/2', az: 'lz - sp/2', lado: 'i >= 2', s: 'i % 2 == 0 ? -1 : 1'},
        geo: ['lado ? s * ax - 0.01 : -ax', 'lado ? s * ax + 0.01 : ax', 'yt - sh', 'yt', 'lado ? -az : s * az - 0.01', 'lado ? az : s * az + 0.01']},
      {id: 'pe', name: 'Pé', role: 'pe', slot: 'pes', repeat: 4, hide: "pes != 'retos' || forma == 'redonda'", shape: 'box',
        vars: {px: 'i % 2 == 0 ? -lx : lx', pz: 'i < 2 ? -lz : lz'}, geo: ['px - sp/2', 'px + sp/2', 0, 'yt', 'pz - sp/2', 'pz + sp/2']},
      {id: 'peC', name: 'Pé', role: 'pe', slot: 'pes', repeat: 4, hide: "pes != 'conicos'", shape: 'cyl',
        vars: {px: "forma == 'redonda' ? R * 0.55 * (i % 2 == 0 ? -1 : 1) : (i % 2 == 0 ? -lx : lx)", pz: "forma == 'redonda' ? R * 0.55 * (i < 2 ? -1 : 1) : (i < 2 ? -lz : lz)"},
        geo: ['y', 'px', 'pz', 'sp * 0.32', 0, 'yt', 16, 1.6]},
      {id: 'cav', name: 'Cavalete', role: 'pe', slot: 'pes', repeat: 2, hide: "pes != 'cavalete'", vars: {cx: '(i == 0 ? -1 : 1) * (W/2 - rec - 0.05)', cd: 'D/2 - 0.06'},
        parts: [
          {id: 'montante', name: 'Montante', role: 'pe', slot: 'pes', repeat: 2, shape: 'box', geo: ['cx - 0.02', 'cx + 0.02', 0, 'yt', '(i == 0 ? -cd : cd - 0.04)', '(i == 0 ? -cd + 0.04 : cd)']},
          {id: 'topoC', name: 'Travessa', role: 'pe', slot: 'pes', shape: 'box', geo: ['cx - 0.02', 'cx + 0.02', 'yt - 0.04', 'yt', '-cd', 'cd']},
          {id: 'peCav', name: 'Sapata', role: 'pe', slot: 'pes', shape: 'box', geo: ['cx - 0.02', 'cx + 0.02', 0, 0.04, '-cd', 'cd']}
        ]},
      {id: 'trav', name: 'Travessa longitudinal', role: 'pe', slot: 'pes', hide: "pes != 'cavalete'", shape: 'box', geo: ['-(W/2 - rec - 0.05)', 'W/2 - rec - 0.05', 'yt - 0.04', 'yt', '-0.015', '0.015']},
      {id: 'central', name: 'Pé central', role: 'pe', slot: 'pes', hide: "pes != 'central'", shape: 'rev',
        geo: [0, 0, [[0.22, 0], [0.22, 0.015], [0.18, 0.03], ['sp * 0.9', 0.06], ['sp * 0.7', 'yt - 0.06'], [0.12, 'yt - 0.01'], [0.12, 'yt']], 40]}
    ]
  };
  if (typeof module === 'object' && module.exports) module.exports = T; else (root.Furn2Defs = root.Furn2Defs || {}).mesa = T;
})(this);
