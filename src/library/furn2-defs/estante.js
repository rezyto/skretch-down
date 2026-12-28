/* Estante v2: grelha de colunas × prateleiras, costas opcionais, base com rodapé recuado, pés ou suspensa;
   fila de baixo aberta, com portas ou com gavetas; livros e objetos para dar escala (decoração).
   Referências: prateleiras de 18–25 mm, vão ≤ 80 cm (madeira maciça) para não empenar, fundo 30–40 cm. */
(function (root) {
  const T = {
    v: 2, id: 'estante', rev: 1, name: 'Estante', cat: 'armarios', mount: 'floor',
    dims: {w: 'W', d: 'D', h: 'H'},
    params: [
      {key: 'W', label: 'Largura', type: 'len', default: 1.20, min: 0.40, max: 3.60, step: 0.01, group: 'medidas', presets: [0.80, 1.20, 1.60, 2.40],
        help: '{nC} {nC == 1 ? "coluna" : "colunas"} de {cw:cm} cm{cw > 0.8 ? " · vão grande: pode empenar" : ""}'},
      {key: 'H', label: 'Altura', type: 'len', default: 1.90, min: 0.60, max: 2.80, step: 0.01, group: 'medidas', presets: [0.90, 1.90, 'teto'],
        help: '{nR} níveis de {ch:cm} cm'},
      {key: 'D', label: 'Profundidade', type: 'len', default: 0.35, min: 0.20, max: 0.50, step: 0.01, group: 'medidas', presets: [0.30, 0.35, 0.40], help: '30 cm chega para livros; 40 cm para dossiês'},
      {key: 'nC', label: 'Colunas', type: 'int', default: 3, min: 1, max: 6, group: 'pecas', part: ['div', 'col']},
      {key: 'nR', label: 'Níveis', type: 'int', default: 5, min: 2, max: 9, group: 'pecas', part: ['prat']},
      {key: 'esp', label: 'Espessura das prateleiras', type: 'len', default: 0.022, min: 0.016, max: 0.045, step: 0.001, group: 'medidas', part: ['prat', 'lat', 'topo']},
      {key: 'baixo', label: 'Fila de baixo', type: 'choice', group: 'pecas', part: ['porta', 'gav'], default: 'portas',
        choices: [{v: 'aberto', label: 'Aberta', sub: 'prateleira', ic: 'shelf-open'}, {v: 'portas', label: 'Portas', sub: 'com botão', ic: 'door'}, {v: 'gavetas', label: 'Gavetas', sub: '1 por coluna', ic: 'drawers'}]},
      {key: 'base', label: 'Base', type: 'choice', group: 'pecas', part: ['rod', 'pe'], default: 'rodape',
        choices: [{v: 'rodape', label: 'Rodapé', sub: 'recuado', ic: 'plinth'}, {v: 'pes', label: 'Pés', sub: 'madeira', ic: 'leg-taper'}, {v: 'sem', label: 'Sem', sub: 'até ao chão', ic: 'hb-none'}]},
      {key: 'costas', label: 'Costas', type: 'bool', default: true, group: 'pecas', part: ['costas']},
      {key: 'livros', label: 'Livros e objetos', type: 'bool', default: true, group: 'pecas', part: ['liv', 'deit', 'vaso']}
    ],
    constraints: [
      {if: 'cw < 0.2', msg: 'Colunas com menos de 20 cm: tirei uma', fix: {nC: 'max(1, floor((W - esp) / (0.2 + esp)))'}},
      {if: 'ch < 0.16', msg: 'Níveis com menos de 16 cm: tirei um', fix: {nR: 'max(2, floor((H - yB - esp) / (0.16 + esp)))'}}
    ],
    vars: {
      yB: "base == 'rodape' ? 0.07 : base == 'pes' ? 0.12 : 0", zb: '-D/2', zf: 'D/2', ct: 'costas ? 0.008 : 0',
      cw: '(W - (nC + 1) * esp) / nC', yIn0: 'yB + esp', yIn1: 'H - esp', ch: '(yIn1 - yIn0 - (nR - 1) * esp) / nR'
    },
    slots: {
      corpo: {label: 'Estrutura', mat: 'carvalho', sug: ['carvalho', 'carvalho-claro', 'nogueira', 'pinho', 'lacado', 'melamina']},
      costas: {label: 'Costas', mat: 'carvalho'},
      frentes: {label: 'Portas', mat: 'carvalho'},
      puxadores: {label: 'Puxadores', mat: 'latao'},
      pes: {label: 'Pés', mat: 'nogueira'},
      livro1: {label: 'Livros', mat: 'lacado', tint: '#7a2e2e', decor: true},
      livro2: {label: 'Livros', mat: 'lacado', tint: '#2e4f7a', decor: true},
      livro3: {label: 'Livros', mat: 'lacado', tint: '#d9c7a0', decor: true},
      livro4: {label: 'Livros', mat: 'lacado', tint: '#3f6b4a', decor: true},
      livro5: {label: 'Livros', mat: 'lacado', tint: '#e8e2d4', decor: true},
      vaso: {label: 'Vaso', mat: 'lacado', tint: '#c06a45', decor: true}
    },
    variants: [
      {name: 'Biblioteca', sub: '2,40 × 2,20 · 4 colunas', params: {W: 2.4, H: 2.2, nC: 4, nR: 6, baixo: 'portas', base: 'rodape'}},
      {name: 'Estante baixa', sub: '1,60 × 0,90', params: {W: 1.6, H: 0.9, nC: 4, nR: 2, baixo: 'aberto', base: 'pes'}},
      {name: 'Coluna estreita', sub: '0,45 × 1,90', params: {W: 0.45, H: 1.9, nC: 1, nR: 6, baixo: 'gavetas', base: 'rodape'}},
      {name: 'Branca aberta', sub: 'sem costas', params: {W: 1.2, H: 1.9, nC: 3, nR: 5, baixo: 'aberto', costas: false}, slots: {corpo: {mat: 'lacado', tint: '#f1f0ec'}, costas: {mat: 'lacado', tint: '#f1f0ec'}}}
    ],
    parts: [
      {id: 'lat', name: 'Lateral', role: 'estrutura', slot: 'corpo', repeat: 2, shape: 'box', grain: 'y', geo: ['i == 0 ? -W/2 : W/2 - esp', 'i == 0 ? -W/2 + esp : W/2', "base == 'pes' ? yB : 0", 'H - esp', 'zb', 'zf']},
      {id: 'topo', name: 'Tampo', role: 'estrutura', slot: 'corpo', shape: 'box', grain: 'x', geo: ['-W/2', 'W/2', 'H - esp', 'H', 'zb', 'zf']},
      {id: 'fundo', name: 'Prateleira de baixo', role: 'prateleira', slot: 'corpo', shape: 'box', grain: 'x', geo: ['-W/2 + esp', 'W/2 - esp', 'yB', 'yB + esp', 'zb', 'zf']},
      {id: 'costas', name: 'Costas', role: 'estrutura', slot: 'costas', hide: '!costas', shape: 'box', grain: 'y', geo: ['-W/2 + esp', 'W/2 - esp', 'yIn0', 'yIn1', 'zb', 'zb + ct']},
      {id: 'rod', name: 'Rodapé', role: 'rodape', slot: 'corpo', hide: "base != 'rodape'", shape: 'box', geo: ['-W/2 + esp', 'W/2 - esp', 0, 'yB', 'zb + 0.02', 'zf - 0.03']},
      {id: 'pe', name: 'Pé', role: 'pe', slot: 'pes', hide: "base != 'pes'", repeat: 4, shape: 'cyl',
        vars: {px: '(i % 2 == 0 ? -1 : 1) * (W/2 - 0.04)', pz: '(i < 2 ? -1 : 1) * (D/2 - 0.045)'}, geo: ['y', 'px', 'pz', 0.012, 0, 'yB', 14, 1.4]},
      {id: 'div', name: 'Divisória', role: 'estrutura', slot: 'corpo', repeat: 'nC - 1', shape: 'box', grain: 'y',
        vars: {x: '-W/2 + esp + (i + 1) * cw + i * esp'}, geo: ['x', 'x + esp', 'yIn0', 'yIn1', 'zb + ct', 'zf']},
      {id: 'col', name: 'Coluna', repeat: 'nC', vars: {ci: 'i', x0: '-W/2 + esp + i * (cw + esp)', x1: 'x0 + cw', xm: '(x0 + x1) / 2'},
        parts: [
          {id: 'prat', name: 'Prateleira', role: 'prateleira', slot: 'corpo', repeat: 'nR - 1', shape: 'box', grain: 'x',
            vars: {y: 'yIn0 + (i + 1) * ch + i * esp'}, geo: ['x0', 'x1', 'y', 'y + esp', 'zb + ct', 'zf - 0.004']},
          /* fila de baixo: portas (2 se a coluna passar de 60 cm) ou uma gaveta */
          {id: 'porta', name: 'Porta', role: 'porta', slot: 'frentes', hide: "baixo != 'portas'", repeat: 'cw > 0.6 ? 2 : 1', shape: 'box', grain: 'y',
            vars: {dw: 'cw / n', a: 'x0 + i * dw + 0.002', b: 'x0 + (i + 1) * dw - 0.002'}, geo: ['a', 'b', 'yIn0 + 0.002', 'yIn0 + ch - 0.002', 'zf - 0.019', 'zf'],
            pivot: ['i == 0 ? a : b', 0, 'zf']},
          {id: 'bot', name: 'Botão', role: 'puxador', slot: 'puxadores', hide: "baixo != 'portas'", repeat: 'cw > 0.6 ? 2 : 1', shape: 'cyl',
            vars: {dw: 'cw / n', bx: 'n == 1 ? x1 - 0.045 : (i == 0 ? x0 + dw - 0.04 : x0 + dw + 0.04)'}, geo: ['z', 'bx', 'yIn0 + ch - 0.06', 0.011, 'zf', 'zf + 0.02', 14]},
          {id: 'gav', name: 'Gaveta', role: 'gaveta', slot: 'frentes', hide: "baixo != 'gavetas'", shape: 'box', grain: 'x', geo: ['x0 + 0.002', 'x1 - 0.002', 'yIn0 + 0.002', 'yIn0 + ch - 0.002', 'zf - 0.019', 'zf']},
          {id: 'gavP', name: 'Puxador', role: 'puxador', slot: 'puxadores', hide: "baixo != 'gavetas'", shape: 'cyl',
            geo: ['x', 'zf + 0.022', 'yIn0 + ch - 0.05', 0.005, 'xm - min(0.08, cw * 0.3)', 'xm + min(0.08, cw * 0.3)', 10]},
          /* livros em pé: larguras e alturas variam por índice; algumas células ficam com livros deitados ou um vaso */
          {id: 'nivel', name: 'Nível', repeat: 'nR', vars: {ri: 'i', yl: 'yIn0 + i * (ch + esp)', kind: '(ci * 2 + i * 3) % 4', hmax: 'min(0.30, ch - 0.03)'},
            parts: [
              {id: 'liv', name: 'Livro', role: 'decor', slot: "=choose((i * 7 + ci + ri * 3) % 5, 'livro1', 'livro2', 'livro3', 'livro4', 'livro5')", shape: 'box',
                hide: "!livros || kind == 3 || (ri == 0 && baixo != 'aberto') || hmax < 0.12", repeat: 'max(0, floor(cw * (kind == 1 ? 0.45 : 0.7) / 0.03))',
                vars: {bw: 'choose(i % 5, 0.026, 0.034, 0.022, 0.03, 0.04)', xb: 'x0 + 0.015 + i * 0.03 + (kind == 2 ? cw * 0.28 : 0)', bh: 'hmax * choose(i % 6, 0.92, 0.8, 1, 0.86, 0.74, 0.95)', bd: 'min(D - 0.06, choose(i % 3, 0.17, 0.2, 0.15))'},
                geo: ['xb', 'xb + min(bw, 0.028)', 'yl', 'yl + bh', 'zb + ct + 0.02', 'zb + ct + 0.02 + bd']},
              {id: 'deit', name: 'Livros deitados', role: 'decor', slot: "=choose((i + ci) % 5, 'livro3', 'livro5', 'livro2', 'livro1', 'livro4')", shape: 'box',
                hide: "!livros || kind != 3 || (ri == 0 && baixo != 'aberto') || cw < 0.3 || hmax < 0.12", repeat: 3,
                vars: {lw: 'choose(i, 0.24, 0.22, 0.2)', yy: 'yl + i * 0.03'}, geo: ['x0 + 0.03', 'x0 + 0.03 + lw', 'yy', 'yy + 0.028', 'zb + ct + 0.03', 'zb + ct + 0.19']},
              {id: 'vaso', name: 'Vaso', role: 'decor', slot: 'vaso', hide: "!livros || kind != 3 || (ri == 0 && baixo != 'aberto') || cw < 0.42 || hmax < 0.16", shape: 'rev',
                geo: ['x1 - 0.1', 'zb + ct + 0.12', [[0.035, 'yl'], [0.055, 'yl + 0.05'], [0.05, 'yl + min(0.16, hmax - 0.02)'], [0.03, 'yl + min(0.18, hmax)']], 18]}
            ]}
        ]}
    ]
  };
  if (typeof module === 'object' && module.exports) module.exports = T; else (root.Furn2Defs = root.Furn2Defs || {}).estante = T;
})(this);
