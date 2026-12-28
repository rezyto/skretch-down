/* Skretch Down — sistema de módulos (cozinha linear) sobre o motor Furn2.
   Uma «corrida» (run) é uma lista de módulos encostados a uma parede, da esquerda para a direita.
   O gerador produz um template Furn2 com:
     • um grupo por módulo (com a sua largura w e as suas peças);
     • peças automáticas da corrida: bancada contínua (partida nas colunas), rodapé contínuo,
       frente entre bancada e armários (opcional), armários superiores e exaustor alinhados, remates.
   Medidas por defeito (Europa/Portugal): rodapé 10, corpo 76, bancada 4 → 90 cm; fundo 60;
   superiores 35 de fundo, base a 1,45 m, 72 de altura (topo 2,17 = topo das colunas). */
(function (root, factory) {
  const K = factory();
  if (typeof module === 'object' && module.exports) module.exports = K;
  if (typeof window !== 'undefined') window.Kitchen = K;
})(this, function () {
  'use strict';
  const STD = {widths: [0.15, 0.20, 0.30, 0.40, 0.45, 0.50, 0.60, 0.80, 0.90, 1.00, 1.20], rod: 0.10, hc: 0.76, bt: 0.04, D: 0.60, ws: 1.45, wh: 0.72, wd: 0.35, tall: 2.17};

  /* catálogo de módulos: cada um devolve peças em coordenadas locais (x ∈ [-w/2, w/2], costas em z = -D/2) */
  const MOD = {
    'base-portas': {name: 'Base com portas', kind: 'base', widths: [0.30, 0.40, 0.45, 0.50, 0.60, 0.80, 0.90, 1.00], parts: [
      carcass('rod', 'rod + hc'),
      {id: 'porta', name: 'Porta', role: 'porta', slot: 'frentes', repeat: 'w > 0.5 ? 2 : 1', shape: 'box', vars: {dw: 'w / n'}, geo: ['-w/2 + i * dw + 0.002', '-w/2 + (i + 1) * dw - 0.002', 'rod + 0.002', 'rod + hc - 0.002', 'zf', 'zf + 0.019']},
      handle('n2', "w > 0.5 ? 2 : 1", 'rod + hc - 0.06', true)
    ]},
    'base-gavetas': {name: 'Gaveteiro', kind: 'base', widths: [0.30, 0.40, 0.45, 0.50, 0.60, 0.80, 0.90], parts: [
      carcass('rod', 'rod + hc'),
      {id: 'gaveta', name: 'Gaveta', role: 'gaveta', slot: 'frentes', repeat: 3, shape: 'box', vars: {hs: '[0.30, 0.28, 0.18]', y0: 'rod + acc(hs, i)'}, geo: ['-w/2 + 0.002', 'w/2 - 0.002', 'y0 + 0.002', 'y0 + hs[i] - 0.002', 'zf', 'zf + 0.019']},
      {id: 'puxG', name: 'Puxador', role: 'puxador', slot: 'puxadores', repeat: 3, hide: "pux != 'barra'", shape: 'box', vars: {hs: '[0.30, 0.28, 0.18]', yp: 'rod + acc(hs, i + 1) - 0.045'}, geo: ['-min(0.16, w * 0.3)', 'min(0.16, w * 0.3)', 'yp - 0.006', 'yp + 0.006', 'zf + 0.019', 'zf + 0.042']}
    ]},
    'lava': {name: 'Lava-loiça', kind: 'base', widths: [0.60, 0.80, 0.90, 1.00, 1.20], parts: [
      carcass('rod', 'rod + hc'),
      {id: 'porta', name: 'Porta', role: 'porta', slot: 'frentes', repeat: 2, shape: 'box', vars: {dw: 'w / 2'}, geo: ['-w/2 + i * dw + 0.002', '-w/2 + (i + 1) * dw - 0.002', 'rod + 0.002', 'rod + hc - 0.002', 'zf', 'zf + 0.019']},
      handle('n2', 2, 'rod + hc - 0.06', true),
      {id: 'cuba', name: 'Cuba', role: 'eletro', slot: 'inox', shape: 'rbox', geo: ['-0.25', '0.17', 'yb', 'yb + 0.004', '-0.22', '0.20', 0.03, 'y', 4]},
      {id: 'cubaIn', name: 'Fundo da cuba', role: 'eletro', slot: 'cuba', shape: 'rbox', geo: ['-0.23', '0.15', 'yb + 0.004', 'yb + 0.006', '-0.20', '0.18', 0.025, 'y', 4]},
      {id: 'escorredor', name: 'Escorredor', role: 'eletro', slot: 'inox', shape: 'rbox', geo: ['0.17', '0.36', 'yb', 'yb + 0.003', '-0.22', '0.20', 0.02, 'y', 3]},
      {id: 'torneira', name: 'Torneira', role: 'eletro', slot: 'inox', parts: [
        {id: 'corpoT', name: 'Torneira', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['y', '-0.04', '-0.26', 0.016, 'yb', 'yb + 0.33', 16]},
        {id: 'bica', name: 'Bica', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['z', '-0.04', 'yb + 0.32', 0.012, '-0.27', '-0.06', 14]},
        {id: 'bicaV', name: 'Bica', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['y', '-0.04', '-0.07', 0.011, 'yb + 0.25', 'yb + 0.33', 14]},
        {id: 'manipulo', name: 'Manípulo', role: 'eletro', slot: 'inox', shape: 'box', geo: ['-0.01', '0.06', 'yb + 0.16', 'yb + 0.175', '-0.268', '-0.252']}
      ]}
    ]},
    'placa-forno': {name: 'Forno + placa', kind: 'base', widths: [0.60, 0.90], parts: [
      carcass('rod', 'rod + hc'),
      {id: 'forno', name: 'Forno', role: 'eletro', slot: 'vidro-preto', shape: 'box', geo: ['-w/2 + 0.002', 'w/2 - 0.002', 'rod + 0.16', 'rod + hc - 0.002', 'zf', 'zf + 0.022']},
      {id: 'fornoPainel', name: 'Painel do forno', role: 'eletro', slot: 'inox', shape: 'box', geo: ['-w/2 + 0.002', 'w/2 - 0.002', 'rod + hc - 0.09', 'rod + hc - 0.002', 'zf + 0.022', 'zf + 0.026']},
      {id: 'fornoPux', name: 'Puxador do forno', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['x', 'zf + 0.06', 'rod + hc - 0.13', 0.009, '-w/2 + 0.06', 'w/2 - 0.06', 12]},
      {id: 'fornoApoio', name: 'Apoio', role: 'eletro', slot: 'inox', repeat: 2, shape: 'box', geo: ['(i == 0 ? -1 : 1) * (w/2 - 0.08) - 0.006', '(i == 0 ? -1 : 1) * (w/2 - 0.08) + 0.006', 'rod + hc - 0.136', 'rod + hc - 0.124', 'zf + 0.022', 'zf + 0.06']},
      {id: 'gavetaF', name: 'Gaveta', role: 'gaveta', slot: 'frentes', shape: 'box', geo: ['-w/2 + 0.002', 'w/2 - 0.002', 'rod + 0.002', 'rod + 0.156', 'zf', 'zf + 0.019']},
      {id: 'placa', name: 'Placa', role: 'eletro', slot: 'vidro-preto', shape: 'box', geo: ['-0.29', '0.29', 'yb', 'yb + 0.006', '-0.25', '0.25']},
      {id: 'zona', name: 'Zona', role: 'eletro', slot: 'zona', repeat: 4, shape: 'cyl', vars: {zx: 'i % 2 == 0 ? -0.14 : 0.14', zz: 'i < 2 ? -0.11 : 0.11', zr: 'i == 1 || i == 2 ? 0.095 : 0.075'}, geo: ['y', 'zx', 'zz', 'zr', 'yb + 0.006', 'yb + 0.0068', 40]}
    ]},
    'maquina-loica': {name: 'Máquina da loiça (encastre)', kind: 'base', widths: [0.45, 0.60], parts: [
      {id: 'painel', name: 'Frente integrada', role: 'porta', slot: 'frentes', shape: 'box', geo: ['-w/2 + 0.002', 'w/2 - 0.002', 'rod + 0.002', 'rod + hc - 0.002', 'zf', 'zf + 0.019']},
      {id: 'corpoM', name: 'Máquina', role: 'eletro', slot: 'inox', shape: 'box', geo: ['-w/2 + 0.003', 'w/2 - 0.003', 'rod', 'rod + hc - 0.01', '-D/2 + 0.04', 'zf']},
      handle('n1', 1, 'rod + hc - 0.06', false)
    ]},
    'coluna-frigo': {name: 'Coluna frigorífico', kind: 'tall', widths: [0.60], parts: [
      carcass('rod', 'tall'),
      {id: 'portaF', name: 'Porta do frigorífico', role: 'porta', slot: 'frentes', shape: 'box', geo: ['-w/2 + 0.002', 'w/2 - 0.002', 'rod + 0.79', 'tall - 0.002', 'zf', 'zf + 0.019']},
      {id: 'portaC', name: 'Porta do congelador', role: 'porta', slot: 'frentes', shape: 'box', geo: ['-w/2 + 0.002', 'w/2 - 0.002', 'rod + 0.002', 'rod + 0.786', 'zf', 'zf + 0.019']},
      {id: 'puxF', name: 'Puxador', role: 'puxador', slot: 'puxadores', repeat: 2, hide: "pux != 'barra'", shape: 'box', vars: {yc: 'i == 0 ? rod + 0.62 : rod + 0.98'}, geo: ['w/2 - 0.05', 'w/2 - 0.038', 'yc - 0.14', 'yc + 0.14', 'zf + 0.019', 'zf + 0.042']}
    ]},
    'filler': {name: 'Remate', kind: 'base', widths: [0.03, 0.05, 0.10, 0.15], parts: [
      {id: 'remate', name: 'Remate', role: 'remate', slot: 'frentes', shape: 'box', geo: ['-w/2', 'w/2', 'rod', 'rod + hc', 'zf - 0.02', 'zf + 0.019']}
    ]}
  };
  const WALL = {
    'sup': {name: 'Armário superior', parts: [
      {id: 'corpoS', name: 'Corpo superior', role: 'estrutura', slot: 'corpo', shape: 'box', geo: ['-w/2', 'w/2', 'ws', 'ws + wh', '-D/2', '-D/2 + wd - 0.02']},
      {id: 'portaS', name: 'Porta superior', role: 'porta', slot: 'frentes', repeat: 'w > 0.5 ? 2 : 1', shape: 'box', vars: {dw: 'w / n'}, geo: ['-w/2 + i * dw + 0.002', '-w/2 + (i + 1) * dw - 0.002', 'ws + 0.002', 'ws + wh - 0.002', '-D/2 + wd - 0.02', '-D/2 + wd - 0.001']},
      {id: 'puxS', name: 'Puxador', role: 'puxador', slot: 'puxadores', repeat: 'w > 0.5 ? 2 : 1', hide: "pux != 'barra'", shape: 'box',
        vars: {dw: 'w / n', hx: 'n == 1 ? w/2 - 0.04 : (i == 0 ? -0.04 : 0.04)'}, geo: ['hx - 0.006', 'hx + 0.006', 'ws + 0.03', 'ws + 0.17', '-D/2 + wd - 0.001', '-D/2 + wd + 0.022']},
      {id: 'led', name: 'Luz LED', role: 'luz', slot: 'led', shape: 'box', geo: ['-w/2 + 0.02', 'w/2 - 0.02', 'ws - 0.004', 'ws', '-D/2 + wd - 0.07', '-D/2 + wd - 0.05']}
    ]},
    'exaustor': {name: 'Exaustor de chaminé', parts: [
      {id: 'campanula', name: 'Exaustor', role: 'eletro', slot: 'inox', shape: 'ext', geo: ['x', [['-D/2', 'ws + 0.17'], ['-D/2 + 0.50', 'ws + 0.17'], ['-D/2 + 0.50', 'ws + 0.23'], ['-D/2 + 0.30', 'ws + 0.30'], ['-D/2', 'ws + 0.30']], '-w/2 + 0.01', 'w/2 - 0.01']},
      {id: 'chamine', name: 'Chaminé', role: 'eletro', slot: 'inox', shape: 'box', geo: ['-0.13', '0.13', 'ws + 0.30', 'tall + 0.25', '-D/2', '-D/2 + 0.25']}
    ]}
  };
  function carcass(y0, y1) {
    return {id: 'corpo', name: 'Corpo', role: 'estrutura', slot: 'corpo', shape: 'box', geo: ['-w/2 + 0.001', 'w/2 - 0.001', y0, y1, '-D/2', 'zf']};
  }
  function handle(id, n, y, vertical) {
    return {id: 'pux', name: 'Puxador', role: 'puxador', slot: 'puxadores', repeat: n, hide: "pux != 'barra'", shape: 'box',
      vars: {dw: 'w / n', hx: 'n == 1 ? w/2 - 0.05 : (i == 0 ? -0.04 : 0.04)'},
      geo: vertical ? ['hx - 0.006', 'hx + 0.006', y + ' - 0.14', y, 'zf + 0.019', 'zf + 0.042'] : ['-0.12', '0.12', y + ' - 0.006', y + ' + 0.006', 'zf + 0.019', 'zf + 0.042']};
  }

  /* corrida → template Furn2 */
  function run(spec) {
    const L = spec.L || 3.0, mods = spec.modules || [];
    const total = mods.reduce((s, m) => s + m.w, 0);
    const warnings = [];
    const list = mods.slice();
    const gap = L - total;
    // folga pequena (≤ 15 cm) → remate automático; maior → aviso e sugestão de módulo que cabe
    if (gap > 0.001 && gap <= 0.15 && spec.autoFill !== false) list.push({type: 'filler', w: +gap.toFixed(3), auto: true});
    else if (gap > 0.15) warnings.push('Faltam ' + gap.toFixed(2) + ' m: cabe um módulo de ' + (STD.widths.filter(x => x <= gap + 1e-6).pop() || 0).toFixed(2) + ' m');
    if (total > L + 0.001) warnings.push('Os módulos somam ' + total.toFixed(2) + ' m e a parede tem ' + L.toFixed(2) + ' m');
    let x = -L / 2;
    const parts = [], spans = [];
    list.forEach((m, k) => {
      const def = MOD[m.type]; if (!def) throw new Error('Módulo desconhecido ' + m.type);
      const cx = x + m.w / 2;
      parts.push({id: 'm' + k, name: def.name, role: 'modulo', at: [cx, 0, 0], vars: {w: m.w}, parts: def.parts});
      if (def.kind === 'base') { const s = spans[spans.length - 1]; if (s && Math.abs(s[1] - x) < 1e-6) s[1] = x + m.w; else spans.push([x, x + m.w]); }
      // armários superiores: por cima dos módulos baixos (exaustor por cima da placa), salvo wall:false
      if (def.kind === 'base' && m.wall !== false && m.type !== 'filler') {
        const wt = m.wall || (m.type === 'placa-forno' ? 'exaustor' : 'sup');
        parts.push({id: 'w' + k, name: WALL[wt].name, role: 'modulo', at: [cx, 0, 0], vars: {w: m.w}, parts: WALL[wt].parts});
      }
      x += m.w;
    });
    // bancada contínua por troços (partida nas colunas), com 2 cm de saliência
    spans.forEach((s, k) => parts.push({id: 'bancada' + k, name: 'Bancada', role: 'tampo', slot: 'bancada', shape: 'box', auto: true, grain: 'x',
      geo: [s[0], s[1], 'rod + hc', 'yb', '-D/2', 'D/2 + 0.02']}));
    // frente entre bancada e superiores (salpico)
    if (spec.splash !== 'sem') spans.forEach((s, k) => parts.push({id: 'salpico' + k, name: 'Frente de bancada', role: 'revestimento', slot: 'salpico', shape: 'box', auto: true,
      geo: [s[0], s[1], 'yb', spec.splash === 'baixo' ? 'yb + 0.10' : 'ws', '-D/2', '-D/2 + 0.012']}));
    // rodapé contínuo, recuado 5 cm
    parts.push({id: 'rodape', name: 'Rodapé', role: 'rodape', slot: 'rodape', shape: 'box', auto: true, geo: [-L / 2, L / 2, 0, 'rod', '-D/2 + 0.04', 'zf - 0.05']});
    const tpl = {
      v: 2, id: 'cozinha-linear', name: 'Cozinha linear', cat: 'cozinha',
      params: [{key: 'pux', label: 'Puxadores', type: 'choice', choices: ['barra', 'gola'], default: spec.pux || 'barra'}],
      vars: {rod: STD.rod, hc: STD.hc, bt: STD.bt, yb: STD.rod + STD.hc + STD.bt, D: STD.D, zf: STD.D / 2 - 0.019, ws: STD.ws, wh: STD.wh, wd: STD.wd, tall: STD.tall},
      slots: Object.assign({
        corpo: {label: 'Corpo', mat: 'lacado', tint: '#f1f0ec'},
        frentes: {label: 'Frentes', mat: 'lacado', tint: '#7f8b74'},
        puxadores: {label: 'Puxadores', mat: 'latao'},
        bancada: {label: 'Bancada', mat: 'quartzo-branco'},
        salpico: {label: 'Frente de bancada', mat: 'quartzo-branco'},
        rodape: {label: 'Rodapé', mat: 'lacado', tint: '#6f7a65'},
        inox: {label: 'Inox', mat: 'inox'}, 'vidro-preto': {label: 'Vidro preto', mat: 'vidro-preto'},
        cuba: {label: 'Cuba', mat: 'inox-escuro'}, zona: {label: 'Zonas', mat: 'vidro-zona'}, led: {label: 'LED', mat: 'led'}
      }, spec.slots || {}),
      parts
    };
    return {tpl, warnings, total, list};
  }
  return {STD, MOD, WALL, run};
});
