/* Cama v2: colchão nas medidas portuguesas (90×190 a 200×200), base com pés, estrado, gavetas ou canapé,
   cabeceira lisa, estofada, de ripas ou sem; roupa de cama e mesas de cabeceira opcionais.
   Origem no centro da base, frente (pés da cama) para +Z, cabeceira em −Z.
   Referências: colchão a 55–60 cm do chão, cabeceira de 1,00–1,20 m, mesa de cabeceira 45 × 40 × 55. */
(function (root) {
  const SIZES = [
    {v: '90x190', label: '90 × 190', sub: 'Solteiro', w: 0.90, l: 1.90},
    {v: '135x190', label: '135 × 190', sub: 'Casal', w: 1.35, l: 1.90},
    {v: '150x200', label: '150 × 200', sub: 'Queen', w: 1.50, l: 2.00},
    {v: '160x200', label: '160 × 200', sub: 'Queen+', w: 1.60, l: 2.00},
    {v: '180x200', label: '180 × 200', sub: 'King', w: 1.80, l: 2.00},
    {v: '200x200', label: '200 × 200', sub: 'Super king', w: 2.00, l: 2.00}
  ];
  const list = k => '[' + SIZES.map(s => s[k]).join(', ') + ']';
  const idx = "colchao == '90x190' ? 0 : colchao == '135x190' ? 1 : colchao == '150x200' ? 2 : colchao == '160x200' ? 3 : colchao == '180x200' ? 4 : 5";
  const T = {
    v: 2, id: 'cama', rev: 1, name: 'Cama', cat: 'camas', mount: 'floor',
    dims: {w: {get: "mc ? Wt : Wt + (base == 'gavetas' ? 0.033 : 0)"}, d: {get: 'L'}, h: {key: 'hc', get: "max(cab == 'sem' ? 0 : hc, roupa ? hm + 0.15 : hm, mc ? nh : 0)"}},
    params: [
      {key: 'colchao', label: 'Colchão', type: 'choice', group: 'medidas', default: '150x200', choices: SIZES.map(s => ({v: s.v, label: s.label, sub: s.sub, ic: 'bed'})),
        help: 'Cama com {W:m} × {L:m} m'},
      {key: 'hm', label: 'Altura do colchão', type: 'len', default: 0.55, min: 0.35, max: 0.70, step: 0.01, group: 'medidas', presets: [0.45, 0.55, 0.60], help: '55–60 cm é o mais cómodo para sentar'},
      {key: 'ec', label: 'Espessura do colchão', type: 'len', default: 0.22, min: 0.14, max: 0.32, step: 0.01, group: 'medidas', part: ['colch']},
      {key: 'hc', label: 'Altura da cabeceira', type: 'len', default: 1.10, min: 0.75, max: 1.50, step: 0.01, group: 'medidas', part: ['cab', 'cabE', 'cabR', 'ripa'], help: 'Do chão ao topo · {hc - hm:cm} cm acima do colchão'},
      {key: 'cab', label: 'Cabeceira', type: 'choice', group: 'pecas', part: ['cab', 'cabE', 'cabR', 'ripa', 'trav'], default: 'estofada',
        choices: [{v: 'estofada', label: 'Estofada', sub: 'tecido', ic: 'hb-soft'}, {v: 'lisa', label: 'Lisa', sub: 'madeira', ic: 'hb-flat'}, {v: 'ripas', label: 'Ripas', sub: 'verticais', ic: 'hb-slat'}, {v: 'sem', label: 'Sem', sub: '—', ic: 'hb-none'}]},
      {key: 'base', label: 'Base', type: 'choice', group: 'pecas', part: ['lado', 'pe', 'caixa', 'gav', 'plinto'], default: 'pes',
        choices: [{v: 'pes', label: 'Pés', sub: 'estrutura', ic: 'leg-taper'}, {v: 'estrado', label: 'Estrado', sub: 'caixa', ic: 'plinth'}, {v: 'gavetas', label: 'Gavetas', sub: '2 por lado', ic: 'drawers'}, {v: 'canape', label: 'Canapé', sub: 'arrumação', ic: 'canape'}]},
      {key: 'mc', label: 'Mesas de cabeceira', type: 'bool', default: false, group: 'pecas', part: ['mesa']},
      {key: 'roupa', label: 'Roupa de cama', type: 'bool', default: true, group: 'pecas', part: ['edredao', 'dobra', 'alm']}
    ],
    constraints: [
      {if: "cab != 'sem' && hc < hm + 0.2", msg: 'Cabeceira mais baixa do que as almofadas: subi-a', fix: {hc: 'hm + 0.2'}},
      {if: 'hm - ec < 0.12', msg: 'Colchão demasiado alto para esta altura: baixei a espessura', fix: {ec: 'max(0.14, hm - 0.12)'}}
    ],
    vars: {
      W0: list('w'), L0: list('l'), k: idx, mW: 'W0[k]', mL: 'L0[k]',
      fr: 0.035, hbd: "cab == 'estofada' ? 0.09 : cab == 'sem' ? 0.035 : 0.045",
      W: 'mW + 2 * fr', L: 'mL + hbd + fr + 0.01',
      zh: '-L/2', zm0: 'zh + hbd + 0.005', zm1: 'zm0 + mL', yb: 'hm - ec',
      ylow: "base == 'pes' ? max(0.05, yb - 0.17) : 0.025",
      nw: 0.45, nd: 0.40, nh: 'max(0.45, min(0.62, hm))', gapN: 0.05,
      Wt: 'mc ? W + 2 * (gapN + nw) : W',
      np: 'mW >= 1.2 ? 2 : 1', pw: 'min(0.70, (mW - 0.08) / np - 0.04)'
    },
    slots: {
      estrutura: {label: 'Estrutura', mat: 'carvalho', sug: ['carvalho', 'carvalho-claro', 'nogueira', 'pinho', 'lacado']},
      cabeceira: {label: 'Cabeceira', mat: 'linho', tint: '#b9b2a6', sug: ['linho', 'boucle', 'veludo', 'pele', 'carvalho', 'nogueira']},
      colchao: {label: 'Colchão', mat: 'linho', tint: '#f3f1ec'},
      edredao: {label: 'Edredão', mat: 'linho', tint: '#9fb3c8'},
      almofadas: {label: 'Almofadas', mat: 'linho', tint: '#f6f4ef'},
      pes: {label: 'Pés', mat: 'nogueira', sug: ['nogueira', 'carvalho', 'metal-preto', 'latao']},
      mesas: {label: 'Mesas de cabeceira', mat: 'carvalho'},
      puxadores: {label: 'Puxadores', mat: 'latao'}
    },
    variants: [
      {name: 'Solteiro', sub: '90 × 190 · lisa', params: {colchao: '90x190', cab: 'lisa', base: 'pes', mc: false, hc: 0.95}},
      {name: 'Casal estofada', sub: '150 × 200', params: {colchao: '150x200', cab: 'estofada', base: 'pes', mc: true}},
      {name: 'King com canapé', sub: '180 × 200', params: {colchao: '180x200', cab: 'estofada', base: 'canape', mc: true, hc: 1.2}, slots: {cabeceira: {mat: 'boucle', tint: '#e8e2d6'}, estrutura: {mat: 'boucle', tint: '#e8e2d6'}}},
      {name: 'Ripas nórdica', sub: '160 × 200 · gavetas', params: {colchao: '160x200', cab: 'ripas', base: 'gavetas', mc: true}, slots: {estrutura: {mat: 'carvalho-claro'}, cabeceira: {mat: 'carvalho-claro'}}}
    ],
    parts: [
      /* estrutura: laterais e frente (pés) — na base «pés» são travessas; nas outras descem até ao plinto */
      {id: 'lado', name: 'Lateral da cama', role: 'estrutura', slot: 'estrutura', repeat: 2, shape: 'rbox', grain: 'z',
        geo: ['i == 0 ? -W/2 : W/2 - fr', 'i == 0 ? -W/2 + fr : W/2', 'ylow', 'yb + 0.05', 'zm0 - 0.005', 'L/2', 0.006, 'z', 2]},
      {id: 'peseira', name: 'Peseira', role: 'estrutura', slot: 'estrutura', shape: 'rbox', grain: 'x',
        geo: ['-W/2 + fr', 'W/2 - fr', 'ylow', 'yb + 0.05', 'L/2 - fr', 'L/2', 0.006, 'x', 2]},
      {id: 'estr', name: 'Estrado', role: 'estrutura', slot: 'estrutura', shape: 'box', geo: ['-W/2 + fr', 'W/2 - fr', 'yb - 0.03', 'yb', 'zm0', 'L/2 - fr']},
      {id: 'plinto', name: 'Plinto', role: 'rodape', slot: 'pes', hide: "base == 'pes'", shape: 'box', geo: ['-W/2 + 0.04', 'W/2 - 0.04', 0, 0.025, 'zm0 + 0.04', 'L/2 - 0.04']},
      {id: 'pe', name: 'Pé', role: 'pe', slot: 'pes', hide: "base != 'pes'", repeat: 'mW > 1.4 ? 6 : 4', shape: 'cyl',
        vars: {px: '(i % 2 == 0 ? -1 : 1) * (W/2 - 0.045)', pz: 'i < 2 ? zm0 + 0.06 : i < 4 && n == 6 ? (zm0 + L/2) / 2 : L/2 - 0.05'},
        geo: ['y', 'px', 'pz', 0.017, 0, 'ylow', 16, 1.35]},
      {id: 'gav', name: 'Gaveta', role: 'gaveta', slot: 'estrutura', hide: "base != 'gavetas'", repeat: 4,
        vars: {s: 'i % 2 == 0 ? -1 : 1', j: 'floor(i / 2)', za: 'zm0 + 0.25 + j * (mL - 0.45) / 2 + 0.004', zb2: 'zm0 + 0.25 + (j + 1) * (mL - 0.45) / 2 - 0.004', xo: 's * (W/2 + 0.0005)'},
        parts: [
          {id: 'frente', name: 'Frente de gaveta', role: 'gaveta', slot: 'estrutura', shape: 'box', geo: ['s < 0 ? xo - 0.004 : xo - 0.0005', 's < 0 ? xo + 0.0005 : xo + 0.004', 0.06, 'yb', 'za', 'zb2']},
          {id: 'pux', name: 'Puxador', role: 'puxador', slot: 'puxadores', shape: 'box', geo: ['s < 0 ? xo - 0.016 : xo + 0.004', 's < 0 ? xo - 0.004 : xo + 0.016', 'yb - 0.05', 'yb - 0.035', '(za + zb2)/2 - 0.08', '(za + zb2)/2 + 0.08']}
        ]},
      {id: 'canape', name: 'Junta do canapé', role: 'estrutura', slot: 'puxadores', hide: "base != 'canape'", shape: 'box',
        geo: ['-0.12', '0.12', 'yb - 0.045', 'yb - 0.025', 'L/2', 'L/2 + 0.004']},
      /* cabeceira */
      {id: 'cab', name: 'Cabeceira', role: 'estrutura', slot: 'estrutura', hide: "cab != 'lisa'", shape: 'rbox', grain: 'x', geo: ['-W/2', 'W/2', 0, 'hc', 'zh', 'zh + hbd', 0.008, 'x', 2]},
      {id: 'cabE', name: 'Cabeceira estofada', role: 'estofo', slot: 'cabeceira', hide: "cab != 'estofada'", shape: 'rbox', geo: ['-W/2', 'W/2', 'yb - 0.08', 'hc', 'zh + 0.02', 'zh + hbd', 0.035, 'z', 5]},
      {id: 'cabR', name: 'Costas da cabeceira', role: 'estrutura', slot: 'estrutura', hide: "cab != 'estofada'", shape: 'box', geo: ['-W/2 + 0.01', 'W/2 - 0.01', 'ylow', 'hc - 0.02', 'zh', 'zh + 0.02']},
      {id: 'ripa', name: 'Ripa', role: 'estrutura', slot: 'estrutura', hide: "cab != 'ripas'", repeat: 'floor((W + 0.02) / 0.07)', shape: 'rbox', grain: 'y',
        vars: {nr: 'floor((W + 0.02) / 0.07)', pitch: '(W - 0.045) / (nr - 1)', x: '-W/2 + i * pitch'}, geo: ['x', 'x + 0.045', 0, 'hc', 'zh + 0.012', 'zh + hbd', 0.004, 'y', 2]},
      {id: 'trav', name: 'Travessa da cabeceira', role: 'estrutura', slot: 'estrutura', hide: "cab != 'ripas'", shape: 'box', geo: ['-W/2', 'W/2', 'yb - 0.1', 'yb - 0.06', 'zh', 'zh + 0.012']},
      {id: 'cabS', name: 'Remate da cabeceira', role: 'estrutura', slot: 'estrutura', hide: "cab != 'sem'", shape: 'box', grain: 'x', geo: ['-W/2', 'W/2', 'ylow', 'yb + 0.08', 'zh', 'zh + hbd']},
      /* colchão e roupa */
      {id: 'colch', name: 'Colchão', role: 'almofada', slot: 'colchao', shape: 'rbox', geo: ['-mW/2 + 0.004', 'mW/2 - 0.004', 'yb', 'hm', 'zm0', 'zm1', 0.04, 'z', 4]},
      {id: 'edredao', name: 'Edredão', role: 'decor', slot: 'edredao', hide: '!roupa', shape: 'rbox',
        geo: ['-mW/2 - 0.024', 'mW/2 + 0.024', 'hm - 0.12', 'hm + 0.045', 'zm0 + 0.52', 'zm1 + 0.026', 0.03, 'z', 4]},
      {id: 'dobra', name: 'Dobra do lençol', role: 'decor', slot: 'almofadas', hide: '!roupa', shape: 'rbox',
        geo: ['-mW/2 - 0.026', 'mW/2 + 0.026', 'hm - 0.10', 'hm + 0.05', 'zm0 + 0.44', 'zm0 + 0.56', 0.03, 'x', 4]},
      {id: 'alm', name: 'Almofada', role: 'decor', slot: 'almofadas', hide: '!roupa', repeat: 'np', shape: 'ext',
        vars: {cx: '-mW/2 + (i + 0.5) * mW / np'},
        geo: ['x', [['zm0 + 0.06', 'hm'], ['zm0 + 0.40', 'hm'], ['zm0 + 0.38', 'hm + 0.09'], ['zm0 + 0.10', 'hm + 0.15'], ['zm0 + 0.05', 'hm + 0.12']], 'cx - pw/2', 'cx + pw/2']},
      /* mesas de cabeceira */
      {id: 'mesa', name: 'Mesa de cabeceira', role: 'estrutura', hide: '!mc', repeat: 2,
        vars: {s: 'i == 0 ? -1 : 1', cx: 's * (W/2 + gapN + nw/2)', x0: 'cx - nw/2', x1: 'cx + nw/2', z0: 'zh + 0.03', z1: 'z0 + nd', lh: 0.14},
        parts: [
          {id: 'corpo', name: 'Mesa de cabeceira', role: 'estrutura', slot: 'mesas', shape: 'rbox', grain: 'x', geo: ['x0', 'x1', 'lh', 'nh', 'z0', 'z1 - 0.019', 0.004, 'x', 2]},
          {id: 'frente', name: 'Gaveta', role: 'gaveta', slot: 'mesas', repeat: 2, shape: 'box', grain: 'x',
            vars: {gh: '(nh - lh - 0.02) / 2', y0: 'lh + 0.004 + i * gh', y1: 'lh + (i + 1) * gh - 0.002'}, geo: ['x0 + 0.003', 'x1 - 0.003', 'y0', 'y1', 'z1 - 0.019', 'z1']},
          {id: 'bot', name: 'Puxador', role: 'puxador', slot: 'puxadores', repeat: 2, shape: 'cyl',
            vars: {gh: '(nh - lh - 0.02) / 2'}, geo: ['z', 'cx', 'lh + (i + 0.5) * gh', 0.012, 'z1', 'z1 + 0.02', 16]},
          {id: 'peM', name: 'Pé', role: 'pe', slot: 'pes', repeat: 4, shape: 'cyl',
            vars: {px: 'cx + (i % 2 == 0 ? -1 : 1) * (nw/2 - 0.04)', pz: 'i < 2 ? z0 + 0.04 : z1 - 0.06'}, geo: ['y', 'px', 'pz', 0.011, 0, 'lh', 14, 1.35]}
        ]}
    ]
  };
  T.SIZES = SIZES;
  if (typeof module === 'object' && module.exports) module.exports = T; else (root.Furn2Defs = root.Furn2Defs || {}).cama = T;
})(this);
