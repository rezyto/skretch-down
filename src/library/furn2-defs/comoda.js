/* Cómoda v2: colunas × filas de gavetas (frentes sobrepostas com folga de 3 mm), tampo próprio,
   base com pés cónicos, rodapé recuado ou pés de metal; puxador barra, botão ou perfil gola.
   Medidas de referência: altura 75–95 cm, fundo 40–50 cm, gavetas de 14–22 cm, pés de 10–15 cm. */
(function (root) {
  const T = {
    v: 2, id: 'comoda', rev: 1, name: 'Cómoda', cat: 'armarios', mount: 'floor',
    dims: {w: 'W', d: 'D', h: 'H'},
    params: [
      {key: 'W', label: 'Largura', type: 'len', default: 1.20, min: 0.40, max: 1.80, step: 0.01, group: 'medidas', presets: [0.80, 1.00, 1.20, 1.60],
        help: '{cols} {cols == 1 ? "coluna" : "colunas"} de {W/cols:cm} cm'},
      {key: 'H', label: 'Altura', type: 'len', default: 0.85, min: 0.45, max: 1.30, step: 0.01, group: 'medidas', presets: [0.55, 0.85, 1.10],
        help: 'Gavetas de {fh:cm} cm · tampo a {H:m} m'},
      {key: 'D', label: 'Profundidade', type: 'len', default: 0.45, min: 0.32, max: 0.60, step: 0.01, group: 'medidas', help: '40–50 cm é o habitual'},
      {key: 'cols', label: 'Colunas', type: 'int', default: 2, min: 1, max: 3, group: 'pecas', part: ['col']},
      {key: 'rows', label: 'Gavetas', type: 'int', default: 3, min: 1, max: 6, group: 'pecas', part: ['col'], help: 'por coluna'},
      {key: 'base', label: 'Base', type: 'choice', group: 'pecas', part: ['pe', 'rod', 'pm'], default: 'pes',
        choices: [{v: 'pes', label: 'Pés', sub: 'madeira', ic: 'leg-taper'}, {v: 'rodape', label: 'Rodapé', sub: 'recuado', ic: 'plinth'}, {v: 'metal', label: 'Metal', sub: 'fino', ic: 'leg-metal'}]},
      {key: 'hb', label: 'Altura da base', type: 'len', default: 0.12, min: 0.03, max: 0.25, step: 0.005, group: 'medidas', part: ['pe', 'rod', 'pm']},
      {key: 'puxador', label: 'Puxador', type: 'choice', group: 'pecas', part: ['pux', 'bot2', 'haste', 'gola'], default: 'barra',
        choices: [{v: 'barra', label: 'Barra', sub: '16 cm', ic: 'h-bar'}, {v: 'botao', label: 'Botão', sub: 'Ø 3 cm', ic: 'h-knob'}, {v: 'gola', label: 'Gola', sub: 'sem puxador', ic: 'h-gola'}]},
      {key: 'et', label: 'Espessura do tampo', type: 'len', default: 0.025, min: 0.012, max: 0.05, step: 0.001, group: 'medidas', part: ['tampo']}
    ],
    constraints: [
      {if: 'W / cols < 0.3', msg: 'Gavetas demasiado estreitas: menos colunas', fix: {cols: 'max(1, floor(W / 0.3))'}},
      {if: '(H - et - hb) / rows < 0.1', msg: 'Gavetas com menos de 10 cm: tirei uma fila', fix: {rows: 'max(1, floor((H - et - hb) / 0.1))'}}
    ],
    vars: {
      esp: 0.018, ft: 0.019, gap: 0.0025,
      zb: '-D/2', zf: 'D/2 - ft', yb: 'hb', yt: 'H - et',
      fh: '(yt - yb) / rows', cw: 'W / cols'
    },
    slots: {
      corpo: {label: 'Corpo', mat: 'carvalho', sug: ['carvalho', 'carvalho-claro', 'nogueira', 'lacado', 'melamina']},
      frentes: {label: 'Gavetas', mat: 'carvalho'},
      tampo: {label: 'Tampo', mat: 'carvalho', sug: ['carvalho', 'nogueira', 'marmore-branco', 'marmore-verde', 'quartzo-branco']},
      puxadores: {label: 'Puxadores', mat: 'latao'},
      pes: {label: 'Pés', mat: 'nogueira'}
    },
    variants: [
      {name: 'Cómoda clássica', sub: '1,20 · 2 × 3 gavetas', params: {W: 1.2, H: 0.85, cols: 2, rows: 3, base: 'pes', puxador: 'barra'}},
      {name: 'Alta de 5 gavetas', sub: '0,80 × 1,20', params: {W: 0.8, H: 1.2, cols: 1, rows: 5, base: 'rodape', puxador: 'botao'}},
      {name: 'Mesa de cabeceira', sub: '0,45 · 2 gavetas', params: {W: 0.45, H: 0.55, D: 0.40, cols: 1, rows: 2, base: 'pes', hb: 0.14, puxador: 'botao'}},
      {name: 'Baixa nórdica', sub: '1,60 · pés de metal', params: {W: 1.6, H: 0.65, cols: 3, rows: 2, base: 'metal', hb: 0.18, puxador: 'gola'}, slots: {corpo: {mat: 'lacado', tint: '#f1f0ec'}, frentes: {mat: 'lacado', tint: '#f1f0ec'}, tampo: {mat: 'carvalho-claro'}}}
    ],
    parts: [
      {id: 'tampo', name: 'Tampo', role: 'tampo', slot: 'tampo', shape: 'rbox', grain: 'x', geo: ['-W/2', 'W/2', 'yt', 'H', 'zb', 'D/2', 0.004, 'x', 2]},
      {id: 'lat', name: 'Lateral', role: 'estrutura', slot: 'corpo', repeat: 2, shape: 'box', grain: 'y',
        geo: ['i == 0 ? -W/2 : W/2 - esp', 'i == 0 ? -W/2 + esp : W/2', 'yb', 'yt', 'zb', 'zf']},
      {id: 'fundo', name: 'Fundo', role: 'estrutura', slot: 'corpo', shape: 'box', geo: ['-W/2 + esp', 'W/2 - esp', 'yb', 'yb + esp', 'zb', 'zf']},
      {id: 'costas', name: 'Costas', role: 'estrutura', slot: 'corpo', shape: 'box', grain: 'y', geo: ['-W/2 + esp', 'W/2 - esp', 'yb + esp', 'yt', 'zb', 'zb + 0.006']},
      {id: 'div', name: 'Divisória', role: 'estrutura', slot: 'corpo', repeat: 'cols - 1', shape: 'box', grain: 'y',
        vars: {x: '-W/2 + (i + 1) * cw'}, geo: ['x - esp/2', 'x + esp/2', 'yb + esp', 'yt', 'zb + 0.006', 'zf']},
      {id: 'col', name: 'Coluna de gavetas', repeat: 'cols', vars: {x0: '-W/2 + i * cw + gap', x1: '-W/2 + (i + 1) * cw - gap', xm: '(x0 + x1) / 2'},
        parts: [
          {id: 'gav', name: 'Gaveta', role: 'gaveta', repeat: 'rows', vars: {y0: 'yb + i * fh + gap', y1: 'yb + (i + 1) * fh - gap'},
            parts: [
              {id: 'frente', name: 'Frente de gaveta', role: 'gaveta', slot: 'frentes', shape: 'box', grain: 'x', geo: ['x0', 'x1', 'y0', 'y1', 'zf', 'D/2']},
              {id: 'pux', name: 'Puxador', role: 'puxador', slot: 'puxadores', hide: "puxador != 'barra'",
                vars: {hl: 'min(0.16, (x1 - x0) * 0.45)', yh: 'y1 - min(0.06, (y1 - y0) / 2)'},
                parts: [
                  {id: 'barra', name: 'Puxador', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['x', 'D/2 + 0.026', 'yh', 0.006, 'xm - hl/2', 'xm + hl/2', 12]},
                  {id: 'apoio', name: 'Apoio', role: 'puxador', slot: 'puxadores', repeat: 2, shape: 'cyl', geo: ['z', 'xm + (i == 0 ? -1 : 1) * (hl/2 - 0.012)', 'yh', 0.0045, 'D/2', 'D/2 + 0.026', 10]}
                ]},
              {id: 'bot2', name: 'Botão', role: 'puxador', slot: 'puxadores', hide: "puxador != 'botao'", shape: 'cyl',
                geo: ['z', 'xm', '(y0 + y1) / 2', 0.016, 'D/2 + 0.012', 'D/2 + 0.024', 18]},
              {id: 'haste', name: 'Haste do botão', role: 'puxador', slot: 'puxadores', hide: "puxador != 'botao'", shape: 'cyl',
                geo: ['z', 'xm', '(y0 + y1) / 2', 0.006, 'D/2', 'D/2 + 0.012', 12, 1.6]},
              {id: 'gola', name: 'Perfil gola', role: 'puxador', slot: 'puxadores', hide: "puxador != 'gola'", shape: 'box',
                geo: ['x0 + 0.002', 'x1 - 0.002', 'y1 - 0.028', 'y1 - 0.004', 'D/2 - 0.0005', 'D/2']}
            ]}
        ]},
      /* base */
      {id: 'pe', name: 'Pé', role: 'pe', slot: 'pes', repeat: 4, hide: "base != 'pes'", shape: 'cyl',
        vars: {px: '(i % 2 == 0 ? -1 : 1) * (W/2 - 0.05)', pz: '(i < 2 ? -1 : 1) * (D/2 - 0.05)'}, geo: ['y', 'px', 'pz', 0.013, 0, 'yb', 16, 1.45]},
      {id: 'rod', name: 'Rodapé', role: 'rodape', slot: 'corpo', hide: "base != 'rodape'", shape: 'box', geo: ['-W/2 + 0.02', 'W/2 - 0.02', 0, 'yb', 'zb + 0.02', 'zf - 0.03']},
      {id: 'pm', name: 'Pé de metal', role: 'pe', slot: 'pes', repeat: 4, hide: "base != 'metal'", shape: 'box',
        vars: {px: '(i % 2 == 0 ? -1 : 1) * (W/2 - 0.04)', pz: '(i < 2 ? -1 : 1) * (D/2 - 0.05)'}, geo: ['px - 0.009', 'px + 0.009', 0, 'yb', 'pz - 0.009', 'pz + 0.009']}
    ]
  };
  T.slots.pes.sug = ['nogueira', 'carvalho', 'metal-preto', 'latao'];
  if (typeof module === 'object' && module.exports) module.exports = T; else (root.Furn2Defs = root.Furn2Defs || {}).comoda = T;
})(this);
