/* Sofá modular v2: 2–4 lugares, chaise à esquerda/direita, braços e pés configuráveis.
   Ergonomia: assento a 40–45 cm (42 por defeito), profundidade útil 55–60 cm, encosto 80–90 cm. */
(function (root) {
  /* perfil de almofada (z,y) como paralelogramo boleado e inclinado para trás: devolve fórmulas em texto */
  function pillow(z0, y0, t, h, lean, r, seg) {
    // h pode ser número ou fórmula (p.ex. 'H - hs'): o perfil acompanha a altura do encosto
    const P = [], C = [[t - r, 0, r, -90], [t - r + lean, 1, -r, 0], [r + lean, 1, -r, 90], [r, 0, r, 180]];
    for (const [cz, top, dy, a0] of C) for (let k = 0; k <= seg; k++) {
      const a = (a0 + 90 * k / seg) * Math.PI / 180;
      P.push([z0 + ' + ' + (cz + r * Math.cos(a)).toFixed(4), y0 + (top ? ' + (' + h + ')' : '') + ' + ' + (dy + r * Math.sin(a)).toFixed(4)]);
    }
    return P;
  }
  const T = {
    v: 2, id: 'sofa-modular', name: 'Sofá modular', cat: 'sofas', mount: 'floor',
    rev: 1,
    dims: {w: {key: 'lw', get: 'W', inv: '(v - 2 * aw) / nL'}, d: {key: 'D', get: "chaise == 'sem' ? D : cl"}, h: 'H'},
    params: [
      {key: 'nL', label: 'Lugares', type: 'int', default: 3, min: 1, max: 4, group: 'pecas', part: ['assento', 'costas']},
      {key: 'lw', label: 'Largura por lugar', type: 'len', default: 0.72, min: 0.55, max: 0.95, step: 0.01, group: 'medidas', help: 'Sofá com {W:m} m · 60–75 cm por pessoa'},
      {key: 'D', label: 'Profundidade', type: 'len', default: 0.96, min: 0.80, max: 1.15, step: 0.01, group: 'medidas', help: 'Assento útil de {D - 0.14 - 0.19:cm} cm'},
      {key: 'H', label: 'Altura do encosto', type: 'len', default: 0.80, min: 0.65, max: 1.00, step: 0.01, group: 'medidas', presets: [0.72, 0.80, 0.90]},
      {key: 'hs', label: 'Altura do assento', type: 'len', default: 0.43, min: 0.38, max: 0.48, step: 0.005, group: 'medidas', presets: [0.40, 0.43, 0.45], help: '40–45 cm: 43 é o mais comum'},
      {key: 'chaise', label: 'Chaise', type: 'choice', default: 'direita', group: 'pecas', part: ['baseCh'],
        choices: [{v: 'sem', label: 'Sem'}, {v: 'esquerda', label: 'Esq.'}, {v: 'direita', label: 'Dir.'}]},
      {key: 'cl', label: 'Comprimento da chaise', type: 'len', default: 1.60, min: 1.30, max: 1.90, step: 0.01, group: 'medidas', part: ['baseCh'], show: "chaise != 'sem'"},
      {key: 'braco', label: 'Braços', type: 'choice', default: 'fino', group: 'pecas', part: ['braco'],
        choices: [{v: 'largo', label: 'Largo', sub: '22 cm', ic: 'arm-wide'}, {v: 'fino', label: 'Fino', sub: '12 cm', ic: 'arm-thin'}, {v: 'sem', label: 'Sem', sub: '0 cm', ic: 'arm-none'}]},
      {key: 'ha', label: 'Altura do braço', type: 'len', default: 0.63, min: 0.50, max: 0.85, step: 0.01, group: 'medidas', part: ['braco'], help: 'assento + {ah - hs:cm} cm', show: "braco != 'sem'"},
      {key: 'pes', label: 'Pés', type: 'choice', default: 'madeira', group: 'pecas', part: ['pe'],
        choices: [{v: 'madeira', label: 'Madeira', sub: 'cónicos', ic: 'leg-taper'}, {v: 'metal', label: 'Metal', sub: 'finos', ic: 'leg-metal'}, {v: 'sem', label: 'Sem', sub: 'rente', ic: 'hb-none'}]},
      {key: 'hp', label: 'Altura dos pés', type: 'len', default: 0.10, min: 0.04, max: 0.20, step: 0.01, group: 'medidas', part: ['pe'], show: "pes != 'sem'"},
      {key: 'almof', label: 'Almofadas', type: 'int', default: 2, min: 0, max: 4, group: 'pecas', part: ['deco'], help: 'decorativas'}
    ],
    variants: [
      {name: 'Sofá de 2 lugares', sub: '1,68 · braço largo', params: {nL: 2, lw: 0.62, chaise: 'sem', braco: 'largo', almof: 2}},
      {name: 'Sofá de 3 lugares', sub: '2,40 · braço fino', params: {nL: 3, lw: 0.72, chaise: 'sem', braco: 'fino'}},
      {name: 'Com chaise', sub: '2,40 × 1,60', params: {nL: 3, lw: 0.72, chaise: 'direita', braco: 'fino'}},
      {name: 'Poltrona', sub: '0,85 · braço largo', params: {nL: 1, lw: 0.62, chaise: 'sem', braco: 'largo', almof: 1, D: 0.9}},
      {name: 'Bouclé baixo', sub: 'sem pés · 4 lugares', params: {nL: 4, lw: 0.7, chaise: 'sem', braco: 'largo', pes: 'sem', H: 0.72, hs: 0.4, almof: 3}, slots: {tecido: {mat: 'boucle', tint: '#e8e2d6'}, almofadas: {mat: 'boucle', tint: '#e8e2d6'}}}
    ],
    vars: {
      aw: "braco == 'largo' ? 0.22 : braco == 'fino' ? 0.12 : 0",
      W: 'nL * lw + 2 * aw',
      lh: "pes == 'sem' ? 0 : hp",
      zb: '-D/2', zf: 'D/2', bd: 0.20,
      ah: 'max(hs + 0.05, min(ha, H - 0.02))',
      sb: 'hs - 0.15',                       // topo da base / base da almofada
      xi0: '-W/2 + aw', xi1: 'W/2 - aw',
      chR: "chaise == 'direita'", chL: "chaise == 'esquerda'",
      zc: 'zb + cl'                           // frente da chaise
    },
    slots: {
      tecido: {label: 'Tecido', mat: 'linho', tint: '#b9b2a6', sug: ['linho', 'boucle', 'veludo', 'pele']},
      almofadas: {label: 'Almofadas', mat: 'linho', tint: '#b9b2a6'},
      deco: {label: 'Almofadas decorativas', mat: 'veludo', tint: '#b06a3b'},
      pes: {label: 'Pés', mat: 'nogueira', sug: ['nogueira', 'carvalho', 'carvalho-fumado', 'metal-preto', 'latao', 'inox']}
    },
    parts: [
      {id: 'base', name: 'Estrutura', role: 'estrutura', slot: 'tecido', shape: 'rbox', geo: ['xi0', 'xi1', 'lh', 'sb', 'zb + 0.14', 'zf - 0.01', 0.02, 'x', 2]},
      {id: 'baseCh', name: 'Estrutura da chaise', role: 'estrutura', slot: 'tecido', shape: 'rbox', hide: "chaise == 'sem'",
        vars: {xa: 'chR ? xi1 - lw : xi0', xb: 'chR ? xi1 : xi0 + lw'}, geo: ['xa', 'xb', 'lh', 'sb', 'zf - 0.01', 'zc', 0.02, 'x', 2]},
      {id: 'encosto', name: 'Encosto', role: 'estrutura', slot: 'tecido', shape: 'rbox', geo: ['xi0', 'xi1', 'lh', 'H - 0.12', 'zb', 'zb + 0.14', 0.03, 'x', 3]},
      {id: 'braco', name: 'Braço', role: 'braco', slot: 'tecido', repeat: 2, hide: "braco == 'sem'", shape: 'rbox',
        vars: {xa: 'i == 0 ? -W/2 : xi1', zfr: '(i == 0 && chL) || (i == 1 && chR) ? zc : zf'},
        geo: ['xa', 'xa + aw', 'lh', 'ah', 'zb', 'zfr', "braco == 'largo' ? 0.06 : 0.04", 'z', 4]},
      {id: 'assento', name: 'Almofada de assento', role: 'almofada', slot: 'almofadas', repeat: 'nL', shape: 'rbox',
        vars: {xa: 'xi0 + i * lw + 0.004', xb: 'xi0 + (i + 1) * lw - 0.004', ext: '(chR && i == nL - 1) || (chL && i == 0)'},
        geo: ['xa', 'xb', 'sb', 'hs', 'zb + 0.14', 'ext ? zc : zf', 0.045, 'x', 5]},
      /* almofadas de encosto inclinadas: perfil extrudido em X (z,y) */
      {id: 'costas', name: 'Almofada de encosto', role: 'almofada', slot: 'almofadas', repeat: 'nL', shape: 'ext',
        vars: {xa: 'xi0 + i * lw + 0.006', xb: 'xi0 + (i + 1) * lw - 0.006', z0: 'zb + 0.21', t: 0.2},  // inclinada: em cima encosta à estrutura do encosto
        geo: ['x', pillow('z0', 'hs', 0.19, 'H - hs', -0.07, 0.05, 4), 'xa', 'xb']},
      {id: 'deco', name: 'Almofada decorativa', role: 'decor', slot: 'deco', repeat: 'min(almof, max(0, floor((xi1 - xi0 - 0.06) / 0.40)))', shape: 'ext',
        vars: {side: 'i % 2', k: 'floor(i / 2)', xa: 'side == 0 ? xi0 + 0.05 + k * 0.40 : xi1 - 0.43 - k * 0.40', z0: 'zb + 0.40', y0: 'hs + 0.005'},
        geo: ['x', pillow('z0', 'y0', 0.13, 'min(0.38, H - hs - 0.07)', -0.10, 0.045, 3), 'xa', 'xa + 0.38']},
      /* pés: lista de pontos calculada a partir da forma */
      {id: 'pe', name: 'Pé', role: 'pe', slot: 'pes', hide: "pes == 'sem'",
        vars: {pts: "chaise == 'sem' ? [[-W/2 + 0.06, zb + 0.08], [W/2 - 0.06, zb + 0.08], [-W/2 + 0.06, zf - 0.06], [W/2 - 0.06, zf - 0.06]] : chR ? [[-W/2 + 0.06, zb + 0.08], [W/2 - 0.06, zb + 0.08], [-W/2 + 0.06, zf - 0.06], [W/2 - 0.06, zc - 0.06], [xi1 - lw + 0.06, zc - 0.06]] : [[-W/2 + 0.06, zb + 0.08], [W/2 - 0.06, zb + 0.08], [W/2 - 0.06, zf - 0.06], [-W/2 + 0.06, zc - 0.06], [xi0 + lw - 0.06, zc - 0.06]]"},
        parts: [
          {id: 'p', name: 'Pé', role: 'pe', slot: 'pes', repeat: 'len(pts)', shape: 'cyl', geo: ['y', 'pts[i][0]', 'pts[i][1]', "pes == 'metal' ? 0.012 : 0.017", 0, 'lh', 14, "pes == 'metal' ? 1 : 1.35"]}
        ]}
    ]
  };
  if (typeof module === 'object' && module.exports) module.exports = T; else (root.Furn2Defs = root.Furn2Defs || {})['sofa-modular'] = T;
})(this);
