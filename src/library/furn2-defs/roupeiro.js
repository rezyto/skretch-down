/* Roupeiro modular v2: 2–4 portas (batente ou correr), interior configurável por coluna.
   Medidas de referência: PAX 50/75/100 × 58 × 201/236 cm; cabide comprido ≥ 1,50 m livre; prateleiras a ~25 cm. */
(function (root) {
  const T = {
    v: 2, id: 'roupeiro', name: 'Roupeiro', cat: 'armarios', mount: 'floor',
    rev: 1, doors: true, interior: 'col',
    dims: {w: 'W', d: 'D', h: 'H'},
    params: [
      {key: 'W', label: 'Largura', type: 'len', default: 2.00, min: 0.8, max: 4.0, step: 0.01, group: 'medidas', presets: [1.00, 1.50, 2.00, 2.50],
        help: '{nP} portas de {W/nP:cm} cm · máx. 4,00 m'},
      {key: 'H', label: 'Altura', type: 'len', default: 2.36, min: 1.8, max: 2.7, step: 0.01, group: 'medidas', presets: [2.01, 2.36, 'teto'], help: 'Até ao teto: {teto:m} m'},
      {key: 'D', label: 'Profundidade', type: 'len', default: 0.60, min: 0.45, max: 0.70, step: 0.01, group: 'medidas', presets: [0.58, 0.60], help: '{D >= 0.58 ? "58–60 cm para cabides" : "Pouco fundo: cabides só de frente"}'},
      {key: 'nP', label: 'Portas', type: 'int', default: 3, min: 2, max: 4, group: 'pecas', part: ['porta', 'correr']},
      {key: 'abertura', label: 'Abertura', type: 'choice', default: 'batente', group: 'pecas', part: ['porta', 'correr', 'calha'],
        choices: [{v: 'batente', label: 'Batente', sub: 'abre para fora', ic: 'door'}, {v: 'correr', label: 'Correr', sub: 'sobrepostas', ic: 'slide'}]},
      {key: 'puxador', label: 'Puxador', type: 'choice', default: 'barra', group: 'pecas', part: ['pux', 'botao', 'gola'],
        choices: [{v: 'barra', label: 'Barra', sub: '44 cm', ic: 'h-bar'}, {v: 'botao', label: 'Botão', sub: 'Ø 3 cm', ic: 'h-knob'}, {v: 'gola', label: 'Gola', sub: 'perfil', ic: 'h-gola'}]},
      {key: 'rod', label: 'Rodapé', type: 'len', default: 0.08, min: 0, max: 0.15, step: 0.01, group: 'medidas', part: ['rodape']},
      {key: 'col', label: 'Interior por coluna', type: 'list', default: ['cabide', 'gavetas', 'cabide2', 'prateleiras'], group: 'interior',
        of: [{v: 'cabide', label: 'Cabide', sub: 'roupa comprida', ic: 'hanger'}, {v: 'cabide2', label: 'Cabide duplo', sub: 'camisas', ic: 'hanger2'}, {v: 'prateleiras', label: 'Prateleiras', sub: 'dobrada', ic: 'shelves'}, {v: 'gavetas', label: 'Gavetas', sub: '+ prateleiras', ic: 'drawers'}]},
      {key: 'nPr', label: 'Prateleiras', type: 'int', default: 5, min: 2, max: 8, group: 'interior'},
      {key: 'nG', label: 'Gavetas', type: 'int', default: 3, min: 1, max: 5, group: 'interior'},
      {key: 'roupa', label: 'Mostrar roupa', type: 'bool', default: false, group: 'interior'}
    ],
    variants: [
      {name: 'Batente 3 portas', sub: '1,50 × 2,36', params: {W: 1.5, H: 2.36, nP: 3, abertura: 'batente', puxador: 'barra'}},
      {name: 'Correr 2 folhas', sub: '2,00 × 2,36', params: {W: 2.0, H: 2.36, nP: 2, abertura: 'correr'}},
      {name: 'Embutido teto a teto', sub: '2,40 × teto', params: {W: 2.4, H: 'teto', nP: 4, abertura: 'batente', puxador: 'gola', rod: 0.06}, slots: {frentes: {mat: 'lacado', tint: '#f1f0ec'}}},
      {name: 'Quarto de criança', sub: '1,00 × 2,01', params: {W: 1.0, H: 2.01, nP: 2, puxador: 'botao', col: ['prateleiras', 'cabide2']}, slots: {frentes: {mat: 'lacado', tint: '#7f8b74'}, puxadores: {mat: 'carvalho'}}}
    ],
    constraints: [
      {if: 'cw < 0.3', msg: 'Portas demasiado estreitas: menos portas ou mais largura', fix: {nP: 'max(2, floor((W - esp) / (0.3 + esp)))'}},
      {if: 'cw > 1.0', msg: 'Portas com mais de 1 m: acrescentei uma', fix: {nP: 'min(4, ceil(W / 1.0))'}}
    ],
    vars: {
      esp: 0.018, ft: 0.019, gap: 0.003, cos: 0.008,
      zb: '-D/2', zf: 'D/2 - ft',
      cw: '(W - (nP + 1) * esp) / nP',
      yIn0: 'rod + esp', yIn1: 'H - esp', hIn: 'yIn1 - yIn0'
    },
    slots: {
      corpo: {label: 'Corpo', mat: 'lacado', tint: '#efeeea', sug: ['lacado', 'melamina', 'carvalho', 'carvalho-claro', 'nogueira']},
      frentes: {label: 'Portas', mat: 'carvalho', tint: null, sug: ['carvalho', 'carvalho-claro', 'nogueira', 'lacado', 'lacado-brilho', 'vidro-fumado']},
      puxadores: {label: 'Puxadores', mat: 'metal-preto'},
      interior: {label: 'Interior', mat: 'carvalho-claro'},
      varao: {label: 'Varão', mat: 'inox'},
      roupa1: {label: 'Roupa', mat: 'linho', tint: '#46536a', decor: true},
      roupa2: {label: 'Roupa', mat: 'linho', tint: '#e2d8c6', decor: true},
      roupa3: {label: 'Roupa', mat: 'linho', tint: '#8a8f84', decor: true}
    },
    parts: [
      {id: 'rodape', name: 'Rodapé', role: 'rodape', slot: 'corpo', shape: 'box', hide: 'rod < 0.005', geo: ['-W/2 + esp', 'W/2 - esp', 0, 'rod', 'zb + 0.02', 'zf - 0.04']},
      {id: 'lat', name: 'Lateral', role: 'estrutura', slot: 'corpo', repeat: 2, shape: 'box', grain: 'y', geo: ['i==0 ? -W/2 : W/2 - esp', 'i==0 ? -W/2 + esp : W/2', 0, 'H', 'zb', 'zf']},
      {id: 'div', name: 'Divisória', role: 'estrutura', slot: 'interior', repeat: 'nP - 1', shape: 'box', grain: 'y', vars: {x: '-W/2 + esp + (i + 1) * cw + i * esp'}, geo: ['x', 'x + esp', 'yIn0', 'yIn1', 'zb + cos', 'zf']},
      {id: 'topo', name: 'Tampo', role: 'estrutura', slot: 'corpo', shape: 'box', geo: ['-W/2 + esp', 'W/2 - esp', 'H - esp', 'H', 'zb', 'zf']},
      {id: 'base', name: 'Base', role: 'estrutura', slot: 'interior', shape: 'box', geo: ['-W/2 + esp', 'W/2 - esp', 'rod', 'rod + esp', 'zb', 'zf']},
      {id: 'costas', name: 'Costas', role: 'estrutura', slot: 'interior', shape: 'box', grain: 'y', geo: ['-W/2 + esp', 'W/2 - esp', 'yIn0', 'yIn1', 'zb', 'zb + cos']},
      /* ---- interior: um grupo por coluna, com o tipo vindo da lista `col` ---- */
      {id: 'coluna', name: 'Coluna', repeat: 'nP', vars: {c: 'at(col, i)', ci: 'i', x0: '-W/2 + esp + i * (cw + esp)', x1: 'x0 + cw', zi0: 'zb + cos', zi1: 'zf - 0.01'},
        parts: [
          {id: 'chapeleiro', name: 'Prateleira superior', role: 'prateleira', slot: 'interior', shape: 'box', hide: "c == 'prateleiras'", geo: ['x0', 'x1', 'yIn1 - 0.30', 'yIn1 - 0.30 + esp', 'zi0', 'zi1']},
          {id: 'varao', name: 'Varão', role: 'varao', slot: 'varao', shape: 'cyl', hide: "c != 'cabide' && c != 'cabide2'", repeat: "c == 'cabide2' ? 2 : 1",
            vars: {yv: 'i == 0 ? yIn1 - 0.36 : yIn0 + (yIn1 - yIn0) * 0.42'}, geo: ['x', 0, 0, 0.0125, 0, 0, 16]  /* substituído abaixo */},
          {id: 'meio', name: 'Prateleira do meio', role: 'prateleira', slot: 'interior', shape: 'box', hide: "c != 'cabide2'", geo: ['x0', 'x1', 'yIn0 + (yIn1 - yIn0) * 0.42 + 0.06', 'yIn0 + (yIn1 - yIn0) * 0.42 + 0.06 + esp', 'zi0', 'zi1']},
          {id: 'prat', name: 'Prateleira', role: 'prateleira', slot: 'interior', shape: 'box', hide: "c != 'prateleiras'", repeat: 'nPr',
            vars: {y: 'yIn0 + (i + 1) * hIn / (nPr + 1)'}, geo: ['x0', 'x1', 'y', 'y + esp', 'zi0', 'zi1']},
          /* gavetas interiores: bloco de nG gavetas com 18 cm cada, prateleiras por cima */
          {id: 'gav', name: 'Gaveta', role: 'gaveta', slot: 'interior', hide: "c != 'gavetas'", repeat: 'nG',
            vars: {gh: 0.18, y0: 'yIn0 + 0.02 + i * gh', zf2: 'zf - 0.03'},
            parts: [
              {id: 'frente', name: 'Frente de gaveta', role: 'gaveta', slot: 'frentes', shape: 'box', geo: ['x0 + 0.004', 'x1 - 0.004', 'y0 + 0.004', 'y0 + gh - 0.004', 'zf2 - 0.016', 'zf2']},
              {id: 'caixa', name: 'Caixa de gaveta', role: 'gaveta', slot: 'interior', shape: 'box', geo: ['x0 + 0.02', 'x1 - 0.02', 'y0 + 0.01', 'y0 + gh - 0.05', 'zi0 + 0.04', 'zf2 - 0.016']},
              {id: 'pux', name: 'Puxador de gaveta', role: 'puxador', slot: 'puxadores', shape: 'box', geo: ['(x0+x1)/2 - 0.06', '(x0+x1)/2 + 0.06', 'y0 + gh - 0.035', 'y0 + gh - 0.025', 'zf2', 'zf2 + 0.012']}
            ]},
          {id: 'pratG', name: 'Prateleira', role: 'prateleira', slot: 'interior', shape: 'box', hide: "c != 'gavetas'", repeat: 3,
            vars: {yb: 'yIn0 + 0.02 + nG * 0.18 + 0.03', y: 'yb + i * (yIn1 - 0.32 - yb) / 3'}, geo: ['x0', 'x1', 'y', 'y + esp', 'zi0', 'zi1']},
          /* roupa pendurada (decoração, só para a vista do interior) */
          {id: 'peca', name: 'Roupa', role: 'decor', slot: "=choose(i % 3, 'roupa1', 'roupa2', 'roupa3')", shape: 'rbox',
            hide: "!roupa || (c != 'cabide' && c != 'cabide2')", repeat: 'floor(cw / 0.06)',
            vars: {xr: 'x0 + 0.03 + i * (cw - 0.06) / max(1, floor(cw / 0.06) - 1)', len: "c == 'cabide' ? (choose(i % 4, 1.05, 0.95, 1.25, 0.8)) : choose(i % 3, 0.78, 0.7, 0.85)"},
            geo: ['xr - 0.016', 'xr + 0.016', 'yIn1 - 0.39 - len', 'yIn1 - 0.39', 'zi0 + 0.05 + (i % 2) * 0.015', 'zi1 - 0.05 - ((i + 1) % 2) * 0.015', 0.014, 'y', 3]},
          {id: 'peca2', name: 'Roupa', role: 'decor', slot: "=choose((i + 1) % 3, 'roupa1', 'roupa2', 'roupa3')", shape: 'rbox',
            hide: "!roupa || c != 'cabide2'", repeat: 'floor(cw / 0.065)',
            vars: {xr: 'x0 + 0.03 + i * (cw - 0.06) / max(1, floor(cw / 0.065) - 1)', yv2: 'yIn0 + (yIn1 - yIn0) * 0.42', len: 'choose(i % 3, 0.62, 0.55, 0.66)'},
            geo: ['xr - 0.016', 'xr + 0.016', 'yv2 - 0.03 - len', 'yv2 - 0.03', 'zi0 + 0.05 + (i % 2) * 0.015', 'zi1 - 0.05 - ((i + 1) % 2) * 0.015', 0.014, 'y', 3]},
          {id: 'dobrada', name: 'Roupa dobrada', role: 'decor', slot: "=choose(i % 3, 'roupa2', 'roupa1', 'roupa3')", shape: 'rbox',
            hide: "!roupa || c != 'prateleiras'", repeat: 'nPr',
            vars: {y: 'yIn0 + (i + 1) * hIn / (nPr + 1) + esp'}, geo: ['x0 + 0.05', 'x1 - 0.05', 'y', 'y + 0.12', 'zi0 + 0.08', 'zi1 - 0.04', 0.02, 'x', 3]}
        ]},
      /* ---- portas ---- */
      {id: 'porta', name: 'Porta', role: 'porta', slot: 'frentes', repeat: 'nP', hide: "abertura != 'batente'", shape: 'box', grain: 'y',
        vars: {dw: 'W / nP', a: '-W/2 + i * dw + gap', b: '-W/2 + (i + 1) * dw - gap'},
        geo: ['a', 'b', 'rod + gap', "puxador == 'gola' ? H - 0.035 : H - gap", 'zf', 'zf + ft'], pivot: ['i % 2 == 0 && i != n - 1 ? a : b', 0, 'zf + ft']},
      {id: 'correr', name: 'Porta de correr', role: 'porta', slot: 'frentes', repeat: 'nP', hide: "abertura != 'correr'", shape: 'box',
        vars: {lw: '(W - 2*esp + (nP - 1) * 0.03) / nP', a: '-W/2 + esp + i * (lw - 0.03)', zc: 'i % 2 == 0 ? zf + 0.026 : zf + 0.002'},  // duas calhas à frente do corpo
        geo: ['a', 'a + lw', 'rod + esp + 0.004', 'H - esp - 0.024', 'zc', 'zc + ft']},
      {id: 'pux', name: 'Puxador', role: 'puxador', slot: 'puxadores', repeat: 'nP', hide: "abertura != 'batente' || puxador != 'barra'",
        vars: {dw: 'W / nP', hx: 'i % 2 == 0 && i != n - 1 ? -W/2 + (i + 1) * dw - 0.045 : -W/2 + i * dw + 0.045', zp: 'zf + ft'},
        parts: [
          {id: 'barra', name: 'Puxador', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['y', 'hx', 'zp + 0.028', 0.007, 0.86, 1.30, 12]},
          {id: 'apoio', name: 'Apoio', role: 'puxador', slot: 'puxadores', repeat: 2, shape: 'cyl', geo: ['z', 'hx', 'i == 0 ? 0.9 : 1.26', 0.005, 'zp', 'zp + 0.028', 10]}
        ]},
      {id: 'botao', name: 'Botão', role: 'puxador', slot: 'puxadores', repeat: 'nP', hide: "abertura != 'batente' || puxador != 'botao'", shape: 'cyl',
        vars: {dw: 'W / nP', hx: 'i % 2 == 0 && i != n - 1 ? -W/2 + (i + 1) * dw - 0.05 : -W/2 + i * dw + 0.05'}, geo: ['z', 'hx', 1.05, 0.016, 'zf + ft', 'zf + ft + 0.022', 16]},
      {id: 'gola', name: 'Perfil gola', role: 'puxador', slot: 'puxadores', hide: "puxador != 'gola' || abertura != 'batente'", shape: 'box', geo: ['-W/2 + esp', 'W/2 - esp', 'H - 0.035', 'H - esp', 'zf - 0.002', 'zf']},
      {id: 'calha', name: 'Calha', role: 'estrutura', slot: 'puxadores', hide: "abertura != 'correr'", shape: 'box', geo: ['-W/2 + esp', 'W/2 - esp', 'H - esp - 0.02', 'H - esp', 'zf', 'zf + 0.048']}
    ]
  };
  // o varão é um cilindro ao longo de X: ['x', cz, cy, r, x0, x1]
  T.parts.find(p => p.id === 'coluna').parts.find(p => p.id === 'varao').geo = ['x', '(zi0 + zi1) / 2', 'yv', 0.0125, 'x0', 'x1', 16];
  if (typeof module === 'object' && module.exports) module.exports = T; else (root.Furn2Defs = root.Furn2Defs || {}).roupeiro = T;
})(this);
