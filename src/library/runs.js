/* Skretch Down — Mobília v2 F3: corridas de módulos (cozinha, roupeiro, estante) sobre o motor Furn2.
   Uma «corrida» é uma fila de módulos encostada a uma face de parede (âncora), da esquerda para a direita
   (de frente para a parede). Cada corrida gera um modelo Furn2 normal (peças com nome, papel e ranhura de
   material), por isso o editor, o mapa de peças, os materiais e o «Separar» funcionam sem código especial.

   Cozinha: linear, em L (canto cego), em U e ilha. Peças automáticas: bancada contínua com recortes da cuba e
   da placa (partida nas colunas), rodapé contínuo recuado, superiores a 1,45 m (sem passar à frente de janelas),
   exaustor por cima da placa, fita LED, frente de bancada, remates (≤ 15 cm) e painéis de topo.
   Roupeiro: corpos de 50/75/100 com laterais partilhadas, interior por coluna, portas de batente ou de correr.
   Estante: colunas com prateleiras, base aberta/portas/gavetas, costas opcionais.

   Medidas por defeito (Europa/Portugal): rodapé 10, corpo 76, bancada 4 → 90 cm; fundo 60; superiores 35 de
   fundo, base a 1,45 m, 72 de altura (topo 2,17 = topo das colunas); placa ≥ 65 cm abaixo do exaustor.
   window.Runs (e window.Kitchen, nome antigo) no browser; module.exports no node. Sem dependências do DOM. */
(function (root, factory) {
  const R = factory();
  if (typeof module === 'object' && module.exports) module.exports = R;
  if (typeof window !== 'undefined') { window.Runs = R; window.Kitchen = R; }
})(this, function () {
  'use strict';
  const F2 = () => (typeof window !== 'undefined' && window.Furn2) || (typeof require === 'function' ? require('./furn2.js') : null);
  const r3 = x => Math.round(x * 1000) / 1000;
  const clone = o => JSON.parse(JSON.stringify(o));
  const STD = {widths: [0.15, 0.20, 0.30, 0.40, 0.45, 0.50, 0.60, 0.80, 0.90, 1.00, 1.20], rod: 0.10, hc: 0.76, bt: 0.04, D: 0.60, ws: 1.45, wh: 0.72, wd: 0.35, tall: 2.17,
    over: 0.02, fillMax: 0.15, aisle: 1.10, islandBack: 0.30, cornerFill: 0.05};
  const ft = 0.019, gp = 0.0015;

  /* ======================================================================= peças-tipo (fórmulas) */
  // puxador: barra (cilindro + 2 apoios), botão ou nada (gola). xc/yc são fórmulas; v = vertical
  function pull(xc, yc, len, vertical) {
    const L = String(len);
    return [
      {id: 'pux', name: 'Puxador', role: 'puxador', slot: 'puxadores', hide: "pux != 'barra'", parts: vertical ? [
        {id: 'barra', name: 'Puxador', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['y', xc, 'zF + 0.032', 0.0055, `${yc} - ${L}/2`, `${yc} + ${L}/2`, 12]},
        {id: 'apoio', name: 'Apoio', role: 'puxador', slot: 'puxadores', repeat: 2, shape: 'cyl', geo: ['z', xc, `${yc} + (i == 0 ? -1 : 1) * (${L}/2 - 0.02)`, 0.004, 'zF', 'zF + 0.032', 10]}
      ] : [
        {id: 'barra', name: 'Puxador', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['x', 'zF + 0.032', yc, 0.0055, `${xc} - ${L}/2`, `${xc} + ${L}/2`, 12]},
        {id: 'apoio', name: 'Apoio', role: 'puxador', slot: 'puxadores', repeat: 2, shape: 'cyl', geo: ['z', `${xc} + (i == 0 ? -1 : 1) * (${L}/2 - 0.02)`, yc, 0.004, 'zF', 'zF + 0.032', 10]}
      ]},
      {id: 'botao', name: 'Botão', role: 'puxador', slot: 'puxadores', hide: "pux != 'botao'", shape: 'cyl', geo: ['z', xc, yc, 0.013, 'zF', 'zF + 0.024', 16]}
    ];
  }
  const box = (id, name, role, slot, geo, x) => Object.assign({id, name, role, slot, shape: 'box', geo}, x || {});
  // corpo de um módulo baixo/coluna (lateral à vista só nos topos; o resto fica atrás das frentes)
  const carcass = (y0, y1) => box('corpo', 'Corpo', 'estrutura', 'corpo', ['-w/2 + 0.0005', 'w/2 - 0.0005', y0, y1, '-D/2', 'zf'], {grain: 'y'});
  // n portas lado a lado entre y0 e y1, puxador perto de yh (fórmula) — hand: 0 → puxador à direita numa porta só
  function doors(n, y0, y1, yh, opts) {
    opts = opts || {};
    return {id: opts.id || 'porta', name: opts.name || 'Porta', role: 'porta', repeat: n,
      vars: {dw: 'w / n', a: '-w/2 + i * dw + g', b: '-w/2 + (i + 1) * dw - g', hx: 'n == 1 ? (hand == 1 ? a + 0.035 : b - 0.035) : (i == 0 ? b - 0.035 : a + 0.035)'},
      parts: [box('frente', opts.name || 'Porta', 'porta', opts.slot || 'frentes', ['a', 'b', `${y0} + g`, `${y1} - g`, 'zf', 'zF'], {grain: 'y', pivot: ['n == 1 ? (hand == 1 ? b : a) : (i == 0 ? a : b)', 0, 'zF']})]
        .concat(opts.noPull ? [] : pull('hx', yh, opts.pl || 0.16, true))};
  }
  // gavetas com alturas por lista (de baixo para cima), puxador horizontal no topo de cada frente
  function drawers(hs, y0) {
    return {id: 'gaveta', name: 'Gaveta', role: 'gaveta', repeat: `len(${hs})`, vars: {hh: `at(${hs}, i)`, ya: `${y0} + acc(${hs}, i)`, yt: `ya + hh - (i == n - 1 ? gola : 0)`},
      parts: [box('frente', 'Frente de gaveta', 'gaveta', 'frentes', ['-w/2 + g', 'w/2 - g', 'ya + g', 'yt - g', 'zf', 'zF'], {grain: 'x'})]
        .concat(pull('0', 'yt - 0.045', 'min(0.32, w * 0.55)', false))};
  }
  const golaRail = y => box('gola', 'Perfil gola', 'puxador', 'puxadores', ['-w/2', 'w/2', `${y} - 0.035`, `${y} - 0.004`, 'zf - 0.022', 'zf'], {hide: "pux != 'gola'"});
  // cuba: aro de inox (placa com furo) + paredes e fundo da cuba, abaixo do tampo; ralo
  function basin(id, x0, x1, z0, z1, deep) {
    return {id, name: 'Cuba', role: 'eletro', parts: [
      box('parede', 'Cuba', 'eletro', 'inox', [x0, x1, `yb - ${deep}`, 'yb - 0.001', z0, `${z0} + 0.0012`]),
      box('parede2', 'Cuba', 'eletro', 'inox', [x0, x1, `yb - ${deep}`, 'yb - 0.001', `${z1} - 0.0012`, z1]),
      box('parede3', 'Cuba', 'eletro', 'inox', [x0, `${x0} + 0.0012`, `yb - ${deep}`, 'yb - 0.001', z0, z1]),
      box('parede4', 'Cuba', 'eletro', 'inox', [`${x1} - 0.0012`, x1, `yb - ${deep}`, 'yb - 0.001', z0, z1]),
      box('fundo', 'Fundo da cuba', 'eletro', 'cuba', [x0, x1, `yb - ${deep} - 0.0012`, `yb - ${deep}`, z0, z1]),
      {id: 'ralo', name: 'Ralo', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['y', `(${x0} + ${x1}) / 2`, `(${z0} + ${z1}) / 2 + 0.06`, 0.03, `yb - ${deep}`, `yb - ${deep} + 0.003`, 20]}
    ]};
  }
  const tap = x => ({id: 'torneira', name: 'Torneira', role: 'eletro', slot: 'inox', parts: [
    {id: 'base', name: 'Torneira', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['y', x, 'zt', 0.024, 'yb', 'yb + 0.02', 20]},
    {id: 'corpoT', name: 'Torneira', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['y', x, 'zt', 0.0145, 'yb + 0.02', 'yb + 0.33', 16]},
    {id: 'bica', name: 'Bica', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['z', x, 'yb + 0.322', 0.011, 'zt', 'zt + 0.21', 14]},
    {id: 'bicaV', name: 'Bica', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['y', x, 'zt + 0.205', 0.0105, 'yb + 0.25', 'yb + 0.327', 14]},
    box('manipulo', 'Manípulo', 'eletro', 'inox', [`${x} + 0.012`, `${x} + 0.075`, 'yb + 0.17', 'yb + 0.184', 'zt - 0.007', 'zt + 0.007'])
  ]});

  /* ======================================================================= catálogo: cozinha */
  // kind: base (por baixo da bancada), tall (coluna, parte a bancada), wall (superior), filler, panel
  const MOD = {
    'base-1p': {name: 'Base 1 porta', short: 'Base 1 p.', kind: 'base', icon: 'door1', widths: [0.30, 0.40, 0.45, 0.50, 0.60], w: 0.45, parts: [
      carcass('rod', 'rod + hc'), doors(1, 'rod', 'dtop', 'dtop - 0.1'), golaRail('rod + hc')]},
    'base-2p': {name: 'Base 2 portas', short: 'Base 2 p.', kind: 'base', icon: 'door2', widths: [0.60, 0.80, 0.90, 1.00], w: 0.80, parts: [
      carcass('rod', 'rod + hc'), doors(2, 'rod', 'dtop', 'dtop - 0.1'), golaRail('rod + hc')]},
    'gav-2': {name: 'Gaveteiro 2 gavetas', short: '2 gavetas', kind: 'base', icon: 'drawer2', widths: [0.40, 0.45, 0.50, 0.60, 0.80, 0.90], w: 0.60, parts: [
      carcass('rod', 'rod + hc'), drawers('[hc / 2, hc / 2]', 'rod'), golaRail('rod + hc')]},
    'gav-3': {name: 'Gaveteiro 3 gavetas', short: '3 gavetas', kind: 'base', icon: 'drawer', widths: [0.30, 0.40, 0.45, 0.50, 0.60, 0.80, 0.90], w: 0.40, parts: [
      carcass('rod', 'rod + hc'), drawers('[0.30, 0.28, hc - 0.58]', 'rod'), golaRail('rod + hc')]},
    'gav-4': {name: 'Gaveteiro 4 gavetas', short: '4 gavetas', kind: 'base', icon: 'drawer4', widths: [0.30, 0.40, 0.45, 0.50, 0.60], w: 0.45, parts: [
      carcass('rod', 'rod + hc'), drawers('[0.22, 0.20, 0.18, hc - 0.60]', 'rod'), golaRail('rod + hc')]},
    'placa-forno': {name: 'Forno + placa', short: 'Forno', kind: 'base', icon: 'oven', widths: [0.60, 0.90], w: 0.60, hob: true,
      cut: w => [[-Math.min(0.28, w / 2 - 0.02) - (w > 0.7 ? 0.14 : 0), Math.min(0.28, w / 2 - 0.02) + (w > 0.7 ? 0.14 : 0), -0.245, 0.245]], parts: [
        carcass('rod', 'rod + hc'),
        box('gavetaF', 'Gaveta', 'gaveta', 'frentes', ['-w/2 + g', 'w/2 - g', 'rod + g', 'rod + 0.155', 'zf', 'zF'], {grain: 'x'}),
        ...pull('0', 'rod + 0.11', 'min(0.32, w * 0.55)', false),
        {id: 'forno', name: 'Forno', role: 'eletro', parts: [
          box('vidro', 'Porta do forno', 'eletro', 'vidro-preto', ['-w/2 + 0.004', 'w/2 - 0.004', 'rod + 0.16', 'rod + 0.755', 'zf', 'zF + 0.004']),
          box('painel', 'Painel do forno', 'eletro', 'inox', ['-w/2 + 0.004', 'w/2 - 0.004', 'rod + 0.665', 'rod + 0.755', 'zF + 0.004', 'zF + 0.007']),
          box('visor', 'Visor', 'eletro', 'vidro-zona', ['0.03', '0.13', 'rod + 0.695', 'rod + 0.725', 'zF + 0.007', 'zF + 0.008']),
          {id: 'botaoF', name: 'Botão do forno', role: 'eletro', slot: 'inox-escuro', repeat: 2, shape: 'cyl', geo: ['z', 'i == 0 ? -w/2 + 0.08 : w/2 - 0.08', 'rod + 0.71', 0.017, 'zF + 0.007', 'zF + 0.03', 20]},
          {id: 'puxF', name: 'Puxador do forno', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['x', 'zF + 0.045', 'rod + 0.62', 0.009, '-w/2 + 0.07', 'w/2 - 0.07', 14]},
          {id: 'apoioF', name: 'Apoio', role: 'eletro', slot: 'inox', repeat: 2, shape: 'cyl', geo: ['z', '(i == 0 ? -1 : 1) * (w/2 - 0.09)', 'rod + 0.62', 0.006, 'zF + 0.004', 'zF + 0.045', 10]}
        ]},
        {id: 'placa', name: 'Placa', role: 'eletro', parts: [
          box('vidroP', 'Placa', 'eletro', 'vidro-preto', ['-0.29 - (w > 0.7 ? 0.15 : 0)', '0.29 + (w > 0.7 ? 0.15 : 0)', 'yb - 0.004', 'yb + 0.005', '-0.26', '0.26']),
          {id: 'zona', name: 'Zona', role: 'eletro', slot: 'zona', repeat: 'w > 0.7 ? 5 : 4', shape: 'cyl',
            vars: {zx: "n == 5 ? choose(i, -0.31, -0.31, 0, 0.31, 0.31) : (i % 2 == 0 ? -0.14 : 0.14)", zz: "n == 5 ? choose(i, -0.12, 0.12, 0, -0.12, 0.12) : (i < 2 ? -0.11 : 0.11)", zr: "n == 5 ? (i == 2 ? 0.13 : 0.085) : (i == 1 || i == 2 ? 0.1 : 0.08)"},
            geo: ['y', 'zx', 'zz', 'zr', 'yb + 0.005', 'yb + 0.0058', 40]},
          box('comando', 'Comandos', 'eletro', 'vidro-zona', ['-0.1', '0.1', 'yb + 0.005', 'yb + 0.0058', '0.205', '0.235'])
        ]}
      ]},
    'lava': {name: 'Lava-loiça', short: 'Lava', kind: 'base', icon: 'sink', widths: [0.60, 0.80, 0.90, 1.00, 1.20], w: 0.80, sink: 1,
      cut: w => { const s = sinkDims(w, 1); return [[s.b0, s.b1, -0.2, 0.2]]; }, parts: [
        carcass('rod', 'rod + hc'), doors('w > 0.5 ? 2 : 1', 'rod', 'dtop', 'dtop - 0.1'), golaRail('rod + hc'),
        {id: 'lavatorio', name: 'Lava-loiça', role: 'eletro', vars: {u0: 'sk0', u1: 'sk1', b0: 'sb0', b1: 'sb1', zt: '-0.255'}, parts: [
          {id: 'aro', name: 'Aro da cuba', role: 'eletro', slot: 'inox', shape: 'slab', geo: ['u0', 'u1', 'yb', 'yb + 0.003', '-0.235', '0.235', '[[b0, b1, -0.2, 0.2]]']},
          {id: 'escorredor', name: 'Escorredor', role: 'eletro', slot: 'inox-escuro', repeat: 'u1 - b1 > 0.15 ? 7 : 0', shape: 'box', vars: {sx: 'b1 + 0.04 + i * (u1 - b1 - 0.08) / 6.5'}, geo: ['sx', 'sx + 0.012', 'yb + 0.003', 'yb + 0.0042', '-0.17', '0.17']},
          basin('cuba', 'b0', 'b1', '-0.2', '0.2', 0.19),
          tap('(b0 + b1) / 2')
        ]}
      ]},
    'lava-dupla': {name: 'Lava-loiça cuba dupla', short: 'Lava 2', kind: 'base', icon: 'sink2', widths: [0.80, 0.90, 1.00, 1.20], w: 1.00, sink: 2,
      cut: w => { const s = sinkDims(w, 2); return [[s.b0, s.b1, -0.2, 0.2], [s.c0, s.c1, -0.2, 0.2]]; }, parts: [
        carcass('rod', 'rod + hc'), doors(2, 'rod', 'dtop', 'dtop - 0.1'), golaRail('rod + hc'),
        {id: 'lavatorio', name: 'Lava-loiça', role: 'eletro', vars: {u0: 'sk0', u1: 'sk1', b0: 'sb0', b1: 'sb1', c0: 'sc0', c1: 'sc1', zt: '-0.255'}, parts: [
          {id: 'aro', name: 'Aro da cuba', role: 'eletro', slot: 'inox', shape: 'slab', geo: ['u0', 'u1', 'yb', 'yb + 0.003', '-0.235', '0.235', '[[b0, b1, -0.2, 0.2], [c0, c1, -0.2, 0.2]]']},
          basin('cuba', 'b0', 'b1', '-0.2', '0.2', 0.19), basin('cuba2', 'c0', 'c1', '-0.2', '0.2', 0.15),
          tap('b1 + 0.01')
        ]}
      ]},
    'maquina-loica': {name: 'Máquina da loiça integrada', short: 'Loiça', kind: 'base', icon: 'dish', widths: [0.45, 0.60], w: 0.60, parts: [
      box('maquina', 'Máquina da loiça', 'eletro', 'inox', ['-w/2 + 0.003', 'w/2 - 0.003', 'rod', 'rod + hc - 0.01', '-D/2 + 0.04', 'zf']),
      box('frente', 'Frente integrada', 'porta', 'frentes', ['-w/2 + g', 'w/2 - g', 'rod + g', 'dtop - g', 'zf', 'zF'], {grain: 'y'}),
      ...pull('0', 'dtop - 0.06', 'min(0.32, w * 0.55)', false), golaRail('rod + hc')]},
    'maq-roupa': {name: 'Máquina de lavar roupa', short: 'Roupa', kind: 'base', icon: 'washer', widths: [0.60], w: 0.60, noPlinth: true, parts: [
      box('caixa', 'Máquina de lavar', 'eletro', 'eletro-branco', ['-w/2 + 0.005', 'w/2 - 0.005', '0.01', 'rod + hc - 0.02', '-D/2 + 0.02', 'zF - 0.01']),
      box('painelM', 'Painel', 'eletro', 'eletro-branco', ['-w/2 + 0.005', 'w/2 - 0.005', 'rod + hc - 0.14', 'rod + hc - 0.02', 'zF - 0.01', 'zF - 0.004']),
      {id: 'aroM', name: 'Porta da máquina', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['z', 0, 'rod + 0.31', 0.175, 'zF - 0.01', 'zF + 0.012', 40]},
      {id: 'vigia', name: 'Vigia', role: 'eletro', slot: 'vidro-fumado', shape: 'cyl', geo: ['z', 0, 'rod + 0.31', 0.135, 'zF + 0.012', 'zF + 0.02', 40]},
      box('gavetaD', 'Gaveta do detergente', 'eletro', 'eletro-branco', ['-w/2 + 0.03', '-w/2 + 0.2', 'rod + hc - 0.12', 'rod + hc - 0.05', 'zF - 0.004', 'zF']),
      {id: 'botaoM', name: 'Programas', role: 'eletro', slot: 'inox-escuro', shape: 'cyl', geo: ['z', 'w/2 - 0.12', 'rod + hc - 0.08', 0.028, 'zF - 0.004', 'zF + 0.014', 24]}]},
    'canto': {name: 'Canto cego', short: 'Canto', kind: 'base', icon: 'corner', widths: [1.00, 1.10, 1.20], w: 1.10, corner: true, parts: [
      carcass('rod', 'rod + hc'),
      {id: 'portaC', name: 'Porta', role: 'porta', vars: {a: 'blind == 1 ? -w/2 + g : -w/2 + 0.65 + g', b: 'blind == 1 ? w/2 - 0.65 - g : w/2 - g', hx: 'blind == 1 ? b - 0.035 : a + 0.035'}, parts: [
        box('frente', 'Porta', 'porta', 'frentes', ['a', 'b', 'rod + g', 'dtop - g', 'zf', 'zF'], {grain: 'y'}), ...pull('hx', 'dtop - 0.1', 0.16, true)]},
      box('remateC', 'Remate de canto', 'remate', 'frentes', ['blind == 1 ? w/2 - 0.65 : -w/2 + 0.6', 'blind == 1 ? w/2 - 0.6 : -w/2 + 0.65', 'rod', 'rod + hc', 'zf', 'zF + 0.03']),
      golaRail('rod + hc')]},
    'coluna-frigo': {name: 'Frigorífico encastrado', short: 'Frigo', kind: 'tall', icon: 'fridge', widths: [0.60], w: 0.60, parts: [
      carcass('rod', 'tall'),
      box('portaC', 'Porta do congelador', 'porta', 'frentes', ['-w/2 + g', 'w/2 - g', 'rod + g', 'rod + 0.73 - g', 'zf', 'zF'], {grain: 'y'}),
      box('portaF', 'Porta do frigorífico', 'porta', 'frentes', ['-w/2 + g', 'w/2 - g', 'rod + 0.73 + g', 'tall - g', 'zf', 'zF'], {grain: 'y'}),
      {id: 'puxC', name: 'Puxador', role: 'puxador', parts: pull('w/2 - 0.035', 'rod + 0.58', 0.22, true)},
      {id: 'puxFr', name: 'Puxador', role: 'puxador', parts: pull('w/2 - 0.035', 'rod + 0.93', 0.30, true)}]},
    'frigo-livre': {name: 'Frigorífico livre', short: 'Frigo livre', kind: 'tall', icon: 'fridge2', widths: [0.60, 0.70, 0.90], w: 0.60, noPlinth: true, appliance: true, vars: {fh: 'w > 0.8 ? 1.78 : 1.85'}, parts: [
      box('caixaF', 'Frigorífico', 'eletro', 'inox', ['-w/2 + 0.01', 'w/2 - 0.01', '0.012', 'fh', '-D/2 + 0.04', 'D/2 + 0.04']),
      {id: 'pes', name: 'Pé', role: 'pe', slot: 'inox-escuro', repeat: 2, shape: 'box', geo: ['(i == 0 ? -1 : 1) * (w/2 - 0.06) - 0.03', '(i == 0 ? -1 : 1) * (w/2 - 0.06) + 0.03', 0, '0.012', '0.18', '0.26']},
      box('junta', 'Junta das portas', 'eletro', 'inox-escuro', ['w > 0.8 ? -0.003 : -w/2 + 0.01', 'w > 0.8 ? 0.003 : w/2 - 0.01', 'w > 0.8 ? 0.02 : 0.70', 'w > 0.8 ? fh : 0.706', 'D/2 + 0.04', 'D/2 + 0.042']),
      {id: 'pegaF', name: 'Pega', role: 'eletro', slot: 'inox-escuro', repeat: 'w > 0.8 ? 2 : 2', shape: 'box',
        vars: {px: 'w > 0.8 ? (i == 0 ? -0.04 : 0.025) : w/2 - 0.06', py0: 'w > 0.8 ? 0.75 : (i == 0 ? 0.45 : 0.85)', py1: 'w > 0.8 ? 1.35 : (i == 0 ? 0.65 : 1.25)'},
        geo: ['px', 'px + 0.015', 'py0', 'py1', 'D/2 + 0.042', 'D/2 + 0.07']},
      box('dispensador', 'Dispensador', 'eletro', 'vidro-preto', ['-0.2', '-0.06', '1.0', '1.25', 'D/2 + 0.04', 'D/2 + 0.046'], {hide: 'w < 0.8'})]},
    'coluna-forno': {name: 'Coluna forno + micro-ondas', short: 'Forno col.', kind: 'tall', icon: 'tallOven', widths: [0.60], w: 0.60, parts: [
      carcass('rod', 'tall'),
      drawers('[0.33, 0.33]', 'rod'),
      {id: 'forno', name: 'Forno', role: 'eletro', parts: [
        box('vidro', 'Porta do forno', 'eletro', 'vidro-preto', ['-w/2 + 0.004', 'w/2 - 0.004', 'rod + 0.665', 'rod + 1.26', 'zf', 'zF + 0.004']),
        box('painel', 'Painel do forno', 'eletro', 'inox', ['-w/2 + 0.004', 'w/2 - 0.004', 'rod + 1.17', 'rod + 1.26', 'zF + 0.004', 'zF + 0.007']),
        {id: 'puxF', name: 'Puxador do forno', role: 'eletro', slot: 'inox', shape: 'cyl', geo: ['x', 'zF + 0.045', 'rod + 1.125', 0.009, '-w/2 + 0.07', 'w/2 - 0.07', 14]},
        {id: 'apoioF', name: 'Apoio', role: 'eletro', slot: 'inox', repeat: 2, shape: 'cyl', geo: ['z', '(i == 0 ? -1 : 1) * (w/2 - 0.09)', 'rod + 1.125', 0.006, 'zF + 0.004', 'zF + 0.045', 10]}]},
      {id: 'micro', name: 'Micro-ondas', role: 'eletro', parts: [
        box('vidroM', 'Micro-ondas', 'eletro', 'vidro-preto', ['-w/2 + 0.004', 'w/2 - 0.004', 'rod + 1.265', 'rod + 1.645', 'zf', 'zF + 0.004']),
        box('aroM', 'Aro', 'eletro', 'inox', ['w/2 - 0.13', 'w/2 - 0.004', 'rod + 1.265', 'rod + 1.645', 'zF + 0.004', 'zF + 0.006'])]},
      box('portaS', 'Porta de cima', 'porta', 'frentes', ['-w/2 + g', 'w/2 - g', 'rod + 1.65 + g', 'tall - g', 'zf', 'zF'], {grain: 'y'}),
      {id: 'puxS', name: 'Puxador', role: 'puxador', parts: pull('w/2 - 0.035', 'rod + 1.65 + 0.12', 0.16, true)}]},
    'despenseiro': {name: 'Coluna despensa', short: 'Despensa', kind: 'tall', icon: 'pantry', widths: [0.30, 0.40, 0.45, 0.50, 0.60], w: 0.50, parts: [
      carcass('rod', 'tall'),
      doors('w > 0.5 ? 2 : 1', 'rod', 'rod + 0.76', 'rod + 0.66', {id: 'portaB', name: 'Porta de baixo'}),
      doors('w > 0.5 ? 2 : 1', 'rod + 0.76', 'tall', 'rod + 0.88', {id: 'portaA', name: 'Porta de cima'})]},
    'filler': {name: 'Remate', short: 'Remate', kind: 'filler', icon: 'filler', widths: [0.03, 0.05, 0.10, 0.15], w: 0.05, parts: [
      box('remate', 'Remate', 'remate', 'frentes', ['-w/2', 'w/2', 'rod', 'rod + hc', 'zf - 0.02', 'zF'], {grain: 'y'})]},
    'filler-tall': {name: 'Remate alto', short: 'Remate', kind: 'filler', icon: 'filler', widths: [0.03, 0.05, 0.10, 0.15], w: 0.05, tallFill: true, parts: [
      box('remate', 'Remate', 'remate', 'frentes', ['-w/2', 'w/2', 'rod', 'tall', 'zf - 0.02', 'zF'], {grain: 'y'})]}
  };
  // superiores (por cima de cada módulo baixo, «auto» escolhe pela largura; por cima da placa, exaustor)
  const WALL = {
    'sup-1p': {name: 'Superior 1 porta', short: 'Sup. 1 p.', icon: 'wall1', parts: [
      box('corpoS', 'Corpo superior', 'estrutura', 'corpo', ['-w/2 + 0.0005', 'w/2 - 0.0005', 'ws', 'ws + wh', '-D/2', 'zw']),
      doors(1, 'ws', 'ws + wh', 'ws + 0.1', {id: 'portaS', name: 'Porta superior', pl: 0.14})]},
    'sup-2p': {name: 'Superior 2 portas', short: 'Sup. 2 p.', icon: 'wall2', parts: [
      box('corpoS', 'Corpo superior', 'estrutura', 'corpo', ['-w/2 + 0.0005', 'w/2 - 0.0005', 'ws', 'ws + wh', '-D/2', 'zw']),
      doors(2, 'ws', 'ws + wh', 'ws + 0.1', {id: 'portaS', name: 'Porta superior', pl: 0.14})]},
    'sup-bas': {name: 'Superior basculante', short: 'Basculante', icon: 'flap', parts: [
      box('corpoS', 'Corpo superior', 'estrutura', 'corpo', ['-w/2 + 0.0005', 'w/2 - 0.0005', 'ws', 'ws + wh', '-D/2', 'zw']),
      {id: 'aba', name: 'Porta basculante', role: 'porta', repeat: 2, vars: {ya: 'ws + i * wh / 2', yt: 'ya + wh / 2'}, parts: [
        box('frente', 'Porta basculante', 'porta', 'frentes', ['-w/2 + g', 'w/2 - g', 'ya + g', 'yt - g', 'zf', 'zF'], {grain: 'x'}),
        ...pull('0', 'ya + 0.04', 'min(0.32, w * 0.55)', false)]}]},
    'sup-vidro': {name: 'Superior de vidro', short: 'Vidro', icon: 'glass', parts: [
      box('corpoS', 'Corpo superior', 'estrutura', 'interior', ['-w/2 + 0.0005', 'w/2 - 0.0005', 'ws', 'ws + wh', '-D/2', 'zw'], {grain: 'x'}),
      {id: 'pratV', name: 'Prateleira', role: 'prateleira', slot: 'interior', repeat: 2, shape: 'box', geo: ['-w/2 + 0.02', 'w/2 - 0.02', 'ws + (i + 1) * wh / 3', 'ws + (i + 1) * wh / 3 + 0.018', '-D/2 + 0.01', 'zw - 0.002']},
      {id: 'portaV', name: 'Porta de vidro', role: 'porta', repeat: 'w > 0.5 ? 2 : 1', vars: {dw: 'w / n', a: '-w/2 + i * dw + g', b: '-w/2 + (i + 1) * dw - g'}, parts: [
        box('aroE', 'Caixilho', 'porta', 'frentes', ['a', 'a + 0.05', 'ws + g', 'ws + wh - g', 'zw', 'zw + 0.019']),
        box('aroD', 'Caixilho', 'porta', 'frentes', ['b - 0.05', 'b', 'ws + g', 'ws + wh - g', 'zw', 'zw + 0.019']),
        box('aroB', 'Caixilho', 'porta', 'frentes', ['a + 0.05', 'b - 0.05', 'ws + g', 'ws + 0.05', 'zw', 'zw + 0.019']),
        box('aroC', 'Caixilho', 'porta', 'frentes', ['a + 0.05', 'b - 0.05', 'ws + wh - 0.05', 'ws + wh - g', 'zw', 'zw + 0.019']),
        box('vidro', 'Vidro', 'porta', 'vidro', ['a + 0.05', 'b - 0.05', 'ws + 0.05', 'ws + wh - 0.05', 'zw + 0.007', 'zw + 0.011'])]}]},
    'sup-aberto': {name: 'Superior aberto', short: 'Aberto', icon: 'open', parts: [
      box('fundoA', 'Costas', 'estrutura', 'interior', ['-w/2', 'w/2', 'ws', 'ws + wh', '-D/2', '-D/2 + 0.008']),
      {id: 'latA', name: 'Lateral', role: 'estrutura', slot: 'frentes', repeat: 2, shape: 'box', geo: ['i == 0 ? -w/2 : w/2 - 0.019', 'i == 0 ? -w/2 + 0.019 : w/2', 'ws', 'ws + wh', '-D/2', 'zw + 0.019']},
      {id: 'pratA', name: 'Prateleira', role: 'prateleira', slot: 'frentes', repeat: 4, shape: 'box', vars: {y: 'ws + i * (wh - 0.019) / 3'}, geo: ['-w/2 + 0.019', 'w/2 - 0.019', 'y', 'y + 0.019', '-D/2 + 0.008', 'zw + 0.019']}]},
    'exaustor': {name: 'Exaustor de chaminé', short: 'Exaustor', icon: 'hood', hood: true, parts: [
      {id: 'campanula', name: 'Exaustor', role: 'eletro', slot: 'inox', shape: 'ext', geo: ['x', [['-D/2', 'hy'], ['-D/2 + 0.50', 'hy'], ['-D/2 + 0.50', 'hy + 0.05'], ['-D/2 + 0.30', 'hy + 0.12'], ['-D/2', 'hy + 0.12']], 'max(-w/2 + 0.01, -0.45)', 'min(w/2 - 0.01, 0.45)']},
      box('filtro', 'Filtro', 'eletro', 'inox-escuro', ['max(-w/2 + 0.03, -0.43)', 'min(w/2 - 0.03, 0.43)', 'hy - 0.002', 'hy', '-D/2 + 0.04', '-D/2 + 0.46']),
      box('luzH', 'Luz', 'luz', 'led', ['-0.12', '0.12', 'hy - 0.003', 'hy - 0.002', '-D/2 + 0.40', '-D/2 + 0.44']),
      box('chamine', 'Chaminé', 'eletro', 'inox', ['-0.13', '0.13', 'hy + 0.12', 'ceil', '-D/2', '-D/2 + 0.25'])]},
    'exaustor-enc': {name: 'Exaustor encastrado', short: 'Exaust. enc.', icon: 'hood2', hood: true, parts: [
      box('corpoS', 'Corpo superior', 'estrutura', 'corpo', ['-w/2 + 0.0005', 'w/2 - 0.0005', 'ws', 'ws + wh', '-D/2', 'zw']),
      doors('w > 0.5 ? 2 : 1', 'ws + 0.06', 'ws + wh', 'ws + 0.16', {id: 'portaS', name: 'Porta superior', pl: 0.14}),
      box('extrator', 'Extrator', 'eletro', 'inox', ['-w/2 + 0.01', 'w/2 - 0.01', 'ws', 'ws + 0.06', '-D/2 + 0.02', 'zw + 0.05'])]},
    'prateleira': {name: 'Prateleira de parede', short: 'Prateleira', icon: 'shelf', parts: [
      box('tabua', 'Prateleira', 'prateleira', 'frentes', ['-w/2 + 0.01', 'w/2 - 0.01', 'ws + 0.30', 'ws + 0.33', '-D/2', '-D/2 + 0.25'], {grain: 'x'}),
      {id: 'suporte', name: 'Suporte', role: 'estrutura', slot: 'puxadores', repeat: 2, shape: 'box', geo: ['(i == 0 ? -1 : 1) * (w/2 - 0.12) - 0.006', '(i == 0 ? -1 : 1) * (w/2 - 0.12) + 0.006', 'ws + 0.17', 'ws + 0.30', '-D/2', '-D/2 + 0.2']}]},
    'filler': {name: 'Remate superior', short: 'Remate', icon: 'filler', parts: [
      box('remateS', 'Remate superior', 'remate', 'frentes', ['-w/2', 'w/2', 'ws', 'ws + wh', 'zw - 0.02', 'zw + 0.019'], {grain: 'y'})]},
    'nenhum': {name: 'Sem superior', short: 'Nada', icon: 'none', parts: []}
  };
  // nomes antigos (protótipo) → tipos novos
  const ALIAS = {'base-portas': m => (m.w > 0.5 ? 'base-2p' : 'base-1p'), 'base-gavetas': () => 'gav-3', 'sup': m => (m.w > 0.5 ? 'sup-2p' : 'sup-1p')};
  const typeOf = m => (ALIAS[m.type] ? ALIAS[m.type](m) : m.type);
  function sinkDims(w, nb) {
    const u = Math.min(w - 0.08, 1.0), u0 = -u / 2, u1 = u / 2;
    if (nb === 2) { const bw = Math.min(0.36, (u - 0.06) / 2 - 0.02); return {u0, u1, b0: -bw - 0.02, b1: -0.02, c0: 0.02, c1: 0.02 + bw * 0.8}; }
    const bw = Math.min(0.42, u - 0.08); const b0 = u >= 0.7 ? u0 + 0.05 : -bw / 2; return {u0, u1, b0, b1: b0 + bw};
  }

  /* ======================================================================= roupeiro e estante */
  const WARD = {
    'corpo': {name: 'Corpo', short: 'Corpo', kind: 'base', icon: 'ward', widths: [0.50, 0.75, 1.00], w: 1.00},
    'filler': {name: 'Remate', short: 'Remate', kind: 'filler', icon: 'filler', widths: [0.03, 0.05, 0.07, 0.10, 0.15], w: 0.07}
  };
  const INTERIOR = {
    cabide: {name: 'Cabide alto', icon: 'hang'}, cabide2: {name: 'Cabide duplo', icon: 'hang2'}, prateleiras: {name: 'Prateleiras', icon: 'shelves'},
    gavetas: {name: 'Gavetas', icon: 'drawers'}, sapateira: {name: 'Sapateira', icon: 'shoes'}
  };
  const SHELF = {
    'coluna': {name: 'Coluna', short: 'Coluna', kind: 'base', icon: 'bookcase', widths: [0.40, 0.50, 0.60, 0.80, 1.00], w: 0.80},
    'filler': {name: 'Remate', short: 'Remate', kind: 'filler', icon: 'filler', widths: [0.03, 0.05, 0.10, 0.15], w: 0.05}
  };
  const BASES = {aberto: 'Aberta', portas: 'Portas', gavetas: 'Gavetas', vidro: 'Vidro'};
  const CATALOG = {cozinha: MOD, roupeiro: WARD, estante: SHELF};

  /* ======================================================================= predefinições */
  const DEF_SLOTS = {
    cozinha: {
      corpo: {label: 'Corpo', mat: 'melamina', tint: '#f1f0ec'},
      frentes: {label: 'Frentes', mat: 'lacado', tint: '#7f8b74'},
      puxadores: {label: 'Puxadores', mat: 'latao'},
      bancada: {label: 'Bancada', mat: 'quartzo-branco'},
      salpico: {label: 'Frente de bancada', mat: 'quartzo-branco'},
      rodape: {label: 'Rodapé', mat: 'lacado', tint: '#6f7a65'},
      interior: {label: 'Interior', mat: 'carvalho-claro'},
      inox: {label: 'Inox', mat: 'inox'}, 'inox-escuro': {label: 'Inox escuro', mat: 'inox-escuro'}, 'vidro-preto': {label: 'Vidro preto', mat: 'vidro-preto'},
      vidro: {label: 'Vidro', mat: 'vidro'}, 'vidro-fumado': {label: 'Vidro fumado', mat: 'vidro-fumado'}, 'eletro-branco': {label: 'Eletrodoméstico', mat: 'lacado-brilho', tint: '#f4f4f2'},
      cuba: {label: 'Cuba', mat: 'inox-escuro'}, zona: {label: 'Zonas', mat: 'vidro-zona'}, led: {label: 'LED', mat: 'led'}
    },
    roupeiro: {
      corpo: {label: 'Corpo', mat: 'lacado', tint: '#efeeea'},
      frentes: {label: 'Portas', mat: 'carvalho'},
      puxadores: {label: 'Puxadores', mat: 'metal-preto'},
      interior: {label: 'Interior', mat: 'carvalho-claro'},
      varao: {label: 'Varão', mat: 'aluminio'},
      espelho: {label: 'Espelho', mat: 'vidro', tint: '#dfe6ea'},
      roupa1: {label: 'Roupa', mat: 'linho', tint: '#46536a', decor: true}, roupa2: {label: 'Roupa', mat: 'linho', tint: '#e2d8c6', decor: true}, roupa3: {label: 'Roupa', mat: 'linho', tint: '#8a8f84', decor: true}
    },
    estante: {
      corpo: {label: 'Estrutura', mat: 'carvalho'},
      frentes: {label: 'Frentes', mat: 'lacado', tint: '#2f4a3e'},
      interior: {label: 'Costas', mat: 'lacado', tint: '#ece8e0'},
      puxadores: {label: 'Puxadores', mat: 'latao'},
      vidro: {label: 'Vidro', mat: 'vidro'},
      livro1: {label: 'Livros', mat: 'linho', tint: '#b06a3b', decor: true}, livro2: {label: 'Livros', mat: 'linho', tint: '#2d4b5a', decor: true}, livro3: {label: 'Livros', mat: 'linho', tint: '#d9cdb8', decor: true}
    }
  };
  const DEF_AUTO = {
    cozinha: {bancada: true, superiores: true, rodape: true, led: true, salpico: 'sem', remates: true, paineis: true},
    roupeiro: {rodape: true, remates: true, portas: 'batente', roupa: false, sobre: true},
    estante: {rodape: true, remates: true, costas: true, livros: false}
  };
  const DEF_OPTS = {
    cozinha: {bt: 0.04, pux: 'barra', ws: 1.45, H: 2.17},
    roupeiro: {H: 2.36, D: 0.60, pux: 'barra', esp: 0.018},
    estante: {H: 2.00, D: 0.35, esp: 0.025, pux: 'botao'}
  };
  // corridas prontas (ponto de partida ao escolher a parede)
  function preset(type, L) {
    L = L || 3;
    if (type === 'roupeiro') {
      // combinação de corpos de 100/75/50 que mais enche a parede (o resto, ≤ 15 cm, vai para remate)
      let best = null;
      for (let a = 0; a <= 8; a++) for (let b = 0; b <= 2; b++) for (let c = 0; c <= 2; c++) {
        const sum = a + b * 0.75 + c * 0.5; if (sum > L + 1e-6 || a + b + c === 0 || a + b + c > 8) continue;
        const sc = sum * 10 - (b + c) * 0.01; if (!best || sc > best.sc) best = {a, b, c, sc};
      }
      if (!best) best = {a: 0, b: 0, c: 1};
      const ws = [];
      for (let k = 0; k < best.a; k++) ws.push(1.00);
      if (best.c) ws.splice(1, 0, ...Array(best.c).fill(0.50));
      if (best.b) ws.push(...Array(best.b).fill(0.75));
      const ints = ['cabide', 'gavetas', 'cabide2', 'prateleiras', 'cabide', 'sapateira'];
      return ws.map((w, i) => ({type: 'corpo', w, int: ints[i % ints.length], nPr: 4, nG: 3}));
    }
    if (type === 'estante') {
      const ws = []; let left = L; while (left > 0.79 && ws.length < 8) { ws.push(0.80); left -= 0.80; } if (left > 0.39) ws.push(left >= 0.6 ? 0.60 : 0.40);
      return ws.map((w, i) => ({type: 'coluna', w, nPr: 4, base: i % 2 ? 'gavetas' : 'portas'}));
    }
    // cozinha: frigo + gavetas + lava + loiça + forno, encolhida para caber
    const all = [{type: 'coluna-frigo', w: 0.60}, {type: 'gav-3', w: 0.40}, {type: 'lava', w: 0.80}, {type: 'maquina-loica', w: 0.60}, {type: 'placa-forno', w: 0.60}, {type: 'base-2p', w: 0.80}, {type: 'gav-3', w: 0.60}];
    const out = []; let s = 0;
    for (const m of all) { if (s + m.w <= L + 1e-6) { out.push(Object.assign({}, m)); s += m.w; } }
    if (!out.length) out.push({type: 'base-1p', w: Math.max(0.3, Math.floor(L * 20) / 20)});
    return out;
  }

  /* ======================================================================= disposição (larguras, remates, avisos) */
  const catOf = type => CATALOG[type] || MOD;
  const nm = (n, d) => (Math.round(n * 100) / 100).toFixed(d == null ? 2 : d).replace('.', ',');
  // env: {L, reserve:[a,b] (m reservados no início/fim, canto), ends:{left,right} ('parede'|'livre'), openings:[{u0,u1,v0,v1,kind}], corner:{start,end} (cantos em L)}
  function layout(spec, run, env) {
    const type = spec.type || 'cozinha', C = catOf(type), A = Object.assign({}, DEF_AUTO[type], spec.auto);
    const L = env.L, res = env.reserve || [0, 0];
    const warnings = [], notes = [], list = [];
    const mods = (run.modules || []).map(m => Object.assign({}, m, {type: type === 'cozinha' ? typeOf(m) : m.type}));
    // remate fixo de 5 cm junto a um canto (as portas do módulo do canto abrem sem bater nos puxadores)
    const cf = env.corner || {};
    const start = res[0], end = L - res[1];
    let x = start;
    const put = (m, auto) => { const def = C[m.type] || MOD[m.type]; list.push(Object.assign({}, m, {x0: r3(x), x1: r3(x + m.w), auto: !!auto, kind: def ? def.kind : 'base'})); x += m.w; };
    if (cf.startFill) put({type: 'filler', w: STD.cornerFill, fixed: true}, true);
    const endFill = cf.endFill ? STD.cornerFill : 0;
    const userStart = x;
    const total = mods.reduce((s, m) => s + m.w, 0);
    const avail = end - userStart - endFill;
    const gap = r3(avail - total);
    const fillMax = STD.fillMax;
    // folga pequena (≤ 15 cm): remate junto à parede; maior: aviso e sugestão; a mais: aviso
    let fillAt = null;
    if (gap > 0.001 && gap <= fillMax + 1e-9 && A.remates !== false) {
      const ends = env.ends || {left: 'parede', right: 'parede'};
      fillAt = ends.right === 'livre' && ends.left !== 'livre' ? 'start' : 'end';
    }
    const fillType = () => (type === 'cozinha' && mods.length && (fillAt === 'start' ? catKind(type, mods[0]) : catKind(type, mods[mods.length - 1])) === 'tall' ? 'filler-tall' : 'filler');
    if (fillAt === 'start') put({type: fillType(), w: gap}, true);
    mods.forEach((m, i) => put(Object.assign({}, m, {i}), false));
    if (fillAt === 'end') put({type: fillType(), w: gap}, true);
    if (cf.endFill) put({type: 'filler', w: STD.cornerFill, fixed: true}, true);
    let fit = {total: r3(total), avail: r3(avail), gap, state: 'exato', fill: fillAt ? gap : 0};
    if (Math.abs(gap) <= 0.001) fit.state = 'exato';
    else if (fillAt) fit.state = 'remate';
    else if (gap > 0) {
      fit.state = 'folga';
      const fits = (C === MOD ? STD.widths : (C.corpo || C.coluna).widths).filter(v => v <= gap + 1e-6 && v >= 0.3);
      fit.suggest = fits.length ? fits[fits.length - 1] : null;
      // parede muito mais comprida do que a corrida (cozinha aberta para a sala): não é um erro, fica uma nota
      if (gap > 1.25 && total > 0 && L >= 4.5) notes.push({k: 'livre', msg: 'Ficam ' + nm(gap) + ' m de parede livres a seguir à corrida'});
      else warnings.push({k: 'folga', msg: 'Faltam ' + nm(gap) + ' m' + (fit.suggest ? ': cabe um módulo de ' + nm(fit.suggest) + ' m' : '')});
    } else { fit.state = 'excesso'; warnings.push({k: 'excesso', msg: 'Os módulos somam ' + nm(total) + ' m e só há ' + nm(avail) + ' m: tira ' + nm(-gap) + ' m'}); }
    // relação com portas e janelas da parede (coordenada u ao longo da parede, desde a ponta esquerda da corrida)
    const ops = env.openings || [];
    list.forEach(m => {
      m.over = m.x1 > end + 0.001;
      const def = catOf(type)[m.type] || MOD[m.type] || {};
      for (const o of ops) {
        const ov = Math.min(m.x1, o.u1) - Math.max(m.x0, o.u0); if (ov <= 0.01) continue;
        const nmM = def.name || 'Módulo';
        if (o.kind === 'porta' && m.kind !== 'filler') warnings.push({k: 'porta', i: m.i, msg: nmM + ' fica à frente da porta'});
        if (o.kind === 'janela') {
          const topM = m.kind === 'tall' ? (type === 'cozinha' ? STD.tall : spec.opts && spec.opts.H || 2) : type === 'cozinha' ? STD.rod + STD.hc + (spec.opts && spec.opts.bt || STD.bt) : (type === 'roupeiro' ? 2.0 : 1.0);
          if (m.kind === 'tall' && type === 'cozinha' && o.v0 < topM) warnings.push({k: 'janela', i: m.i, msg: nmM + ' tapa a janela'});
          else if (type !== 'cozinha' && m.kind !== 'filler' && o.v0 < (spec.opts && spec.opts.H || 2) - 0.05) warnings.push({k: 'janela', i: m.i, msg: nmM + ' tapa a janela'});
          else if (m.kind === 'base' && type === 'cozinha' && o.v0 < topM - 0.01) notes.push({k: 'peitoril', i: m.i, msg: 'O peitoril da janela fica abaixo da bancada'});
        }
      }
    });
    if (type === 'cozinha' && run.cornerAt) {
      const want = run.cornerAt === 'end' ? list.filter(m => !m.fixed).slice(-1)[0] : list.filter(m => !m.fixed)[0];
      if (want && want.kind !== 'filler' && want.type !== 'canto') warnings.push({k: 'canto', msg: 'Falta o módulo de canto: as portas do ' + ((MOD[want.type] || {}).name || 'módulo').toLowerCase() + ' ficam presas no canto'});
    }
    return {list, fit, warnings, notes, start, end, L};
  }
  function catKind(type, m) { const d = catOf(type)[m.type] || MOD[m.type]; return d ? d.kind : 'base'; }

  /* ======================================================================= modelo Furn2 de uma corrida */
  function sinkVars(m) {
    const def = MOD[m.type]; if (!def || !def.sink) return {};
    const s = sinkDims(m.w, def.sink);
    return {sk0: s.u0, sk1: s.u1, sb0: s.b0, sb1: s.b1, sc0: s.c0 || 0, sc1: s.c1 || 0};
  }
  function spans(list, pred) {
    const out = [];
    list.forEach(m => { if (!pred(m)) return; const s = out[out.length - 1]; if (s && Math.abs(s[1] - m.x0) < 1e-6) s[1] = m.x1; else out.push([m.x0, m.x1]); });
    return out;
  }
  // corta [a,b] pelos intervalos dados (janelas) → troços
  function minus(a, b, cuts) {
    let segs = [[a, b]];
    for (const c of cuts) segs = segs.flatMap(([s, e]) => (c[1] <= s || c[0] >= e) ? [[s, e]] : [[s, Math.min(e, c[0])], [Math.max(s, c[1]), e]].filter(q => q[1] - q[0] > 0.02));
    return segs;
  }
  function kitchenTpl(spec, run, env, lay) {
    const A = Object.assign({}, DEF_AUTO.cozinha, spec.auto), O = Object.assign({}, DEF_OPTS.cozinha, spec.opts);
    const L = env.L, X = u => r3(u - L / 2), island = run.role === 'ilha';
    const bt = O.bt, rod = STD.rod, hc = STD.hc, yb = rod + hc + bt, ws = O.ws, wh = STD.tall - ws > 0.3 ? STD.tall - ws : STD.wh;
    const ceil = env.ceil || 2.6;
    const parts = [], warnings = lay.warnings.slice(), notes = lay.notes.slice();
    const ops = (env.openings || []).filter(o => o.kind === 'janela');
    const winX = ops.filter(o => o.v1 > ws + 0.02 && o.v0 < ws + wh - 0.02).map(o => [o.u0 - 0.01, o.u1 + 0.01]);
    lay.list.forEach((m, k) => {
      const def = MOD[m.type]; if (!def) throw new Error('Módulo desconhecido ' + m.type);
      const cx = X((m.x0 + m.x1) / 2);
      const vars = Object.assign({w: m.w, hand: m.hand === 'esq' ? 1 : 0, blind: m.blind === 'esq' ? 1 : 0}, sinkVars(m), def.vars || {});
      parts.push({id: 'm' + k, name: def.name, role: 'modulo', at: [cx, 0, 0], vars, parts: def.parts});
      // superior: auto (pela largura), escolhido, ou nenhum; nunca à frente de janelas
      if (island || A.superiores === false || def.kind === 'tall') return;
      let wt = m.wall && m.wall !== 'auto' ? m.wall : def.kind === 'filler' ? 'filler' : def.hob ? 'exaustor' : (m.w > 0.5 ? 'sup-2p' : 'sup-1p');
      if (def.corner && (!m.wall || m.wall === 'auto')) wt = m.w > 0.5 ? 'sup-2p' : 'sup-1p';
      if (wt === 'nenhum' || !WALL[wt]) return;
      const hitsWin = winX.some(c => Math.min(m.x1, c[1]) - Math.max(m.x0, c[0]) > 0.01);
      if (hitsWin) {
        if (WALL[wt].hood) warnings.push({k: 'janela', i: m.i, msg: 'O exaustor fica à frente da janela'});
        else { if (def.kind !== 'filler') notes.push({k: 'janela-sup', i: m.i, msg: 'Sem armário superior por cima da janela'}); return; }
      }
      const hy = Math.max(yb + 0.65, ws + 0.17);
      parts.push({id: 'w' + k, name: WALL[wt].name, role: 'modulo', at: [cx, 0, 0], vars: {w: m.w, hy, hand: m.hand === 'esq' ? 1 : 0, zf: 'zw', zF: 'zw + 0.019'}, parts: WALL[wt].parts});
      if (A.led && !WALL[wt].hood && wt !== 'prateleira' && def.kind !== 'filler')
        parts.push(box('led' + k, 'Fita LED', 'luz', 'led', [X(m.x0 + 0.02), X(m.x1 - 0.02), ws - 0.004, ws, -STD.D / 2 + STD.wd - 0.075, -STD.D / 2 + STD.wd - 0.055]));
    });
    // bancada contínua por troços (partida nas colunas e nos eletrodomésticos livres), com recortes
    const isUnder = m => m.kind === 'base' || (m.kind === 'filler' && !(MOD[m.type] || {}).tallFill);
    const tw = spans(lay.list, isUnder);
    const front = STD.D / 2 + STD.over, back = island ? -STD.D / 2 - STD.islandBack : -STD.D / 2;
    if (A.bancada !== false) tw.forEach((s, k) => {
      let a = s[0], b = s[1];
      if (env.trim && Math.abs(a - lay.start) < 1e-6) a += env.trim[0] || 0;
      if (env.trim && Math.abs(b - lay.end) < 1e-6) b -= env.trim[1] || 0;
      const holes = [];
      lay.list.forEach(m => { const d = MOD[m.type]; if (m.x0 < s[0] - 1e-6 || m.x1 > s[1] + 1e-6 || !d || !d.cut) return; const cx = X((m.x0 + m.x1) / 2); d.cut(m.w).forEach(h => holes.push([r3(cx + h[0]), r3(cx + h[1]), h[2], h[3]])); });
      parts.push({id: 'bancada' + k, name: 'Bancada', role: 'tampo', slot: 'bancada', shape: 'slab', grain: 'x', auto: true, geo: [X(a), X(b), yb - bt, yb, back, front, holes]});
    });
    // frente entre bancada e superiores (salpico): sem / 10 cm / total, sem tapar janelas
    if (!island && A.salpico && A.salpico !== 'sem') tw.forEach((s, k) => {
      const top = A.salpico === 'baixo' ? yb + 0.10 : ws;
      const cuts = A.salpico === 'baixo' ? ops.filter(o => o.v0 < yb + 0.1).map(o => [o.u0, o.u1]) : ops.filter(o => o.v0 < ws).map(o => [o.u0, o.u1]);
      minus(s[0], s[1], cuts).forEach((q, j) => parts.push(box('salpico' + k + '_' + j, 'Frente de bancada', 'revestimento', 'salpico', [X(q[0]), X(q[1]), yb, top, -STD.D / 2, -STD.D / 2 + 0.012], {auto: true})));
    });
    // rodapé contínuo, recuado 5 cm (na ilha: dos dois lados)
    if (A.rodape !== false) spans(lay.list, m => !(MOD[m.type] || {}).noPlinth).forEach((s, k) => {
      let a = s[0], b = s[1];
      if (env.plinthExt && Math.abs(a - lay.start) < 1e-6) a -= env.plinthExt[0] || 0;
      if (env.plinthExt && Math.abs(b - lay.end) < 1e-6) b += env.plinthExt[1] || 0;
      parts.push(box('rodape' + k, 'Rodapé', 'rodape', 'rodape', [X(a), X(b), 0, rod - 0.002, STD.D / 2 - 0.05 - 0.016, STD.D / 2 - 0.05], {auto: true, grain: 'x'}));
      if (island) parts.push(box('rodapeT' + k, 'Rodapé', 'rodape', 'rodape', [X(a), X(b), 0, rod - 0.002, -STD.D / 2 + 0.03, -STD.D / 2 + 0.046], {auto: true, grain: 'x'}));
    });
    // painéis: costas da ilha e topos livres
    if (island) parts.push(box('costasI', 'Painel traseiro', 'revestimento', 'frentes', [X(lay.start), X(lay.end), rod - 0.002, yb - bt, -STD.D / 2 - 0.019, -STD.D / 2], {auto: true, grain: 'x'}));
    if (A.paineis !== false) {
      const ends = env.ends || {};
      const first = lay.list[0], last = lay.list[lay.list.length - 1];
      const ph = m => (m && m.kind === 'tall' ? STD.tall : yb - bt);
      if (first && (ends.left === 'livre' || island)) parts.push(box('painelE', 'Painel de topo', 'revestimento', 'frentes', [X(first.x0) - 0.019, X(first.x0), 0, ph(first), island ? -STD.D / 2 - 0.019 : -STD.D / 2, STD.D / 2], {auto: true, grain: 'y'}));
      if (last && (ends.right === 'livre' || island)) parts.push(box('painelD', 'Painel de topo', 'revestimento', 'frentes', [X(last.x1), X(last.x1) + 0.019, 0, ph(last), island ? -STD.D / 2 - 0.019 : -STD.D / 2, STD.D / 2], {auto: true, grain: 'y'}));
    }
    const tpl = {
      v: 2, id: island ? 'cozinha-ilha' : 'cozinha-corrida', rev: 1, name: island ? 'Ilha de cozinha' : 'Cozinha', cat: 'cozinha',
      params: [{key: 'pux', label: 'Puxadores', type: 'choice', choices: ['barra', 'botao', 'gola'], default: O.pux}],
      vars: {rod, hc, bt, yb, D: STD.D, zf: STD.D / 2 - ft, zF: STD.D / 2, g: gp, ws, wh, wd: STD.wd, zw: -STD.D / 2 + STD.wd - ft, tall: STD.tall, ceil, gola: "pux == 'gola' ? 0.035 : 0", dtop: "rod + hc - gola"},
      slots: Object.assign({}, clone(DEF_SLOTS.cozinha), spec.slots || {}),
      parts
    };
    // exaustor ≥ 65 cm acima da placa
    if (yb + 0.65 > ws + 0.17 + 1e-6) notes.push({k: 'exaustor', msg: 'Exaustor a 65 cm da placa (mais alto do que os superiores)'});
    return {tpl, warnings, notes};
  }

  function wardrobeTpl(spec, run, env, lay) {
    const A = Object.assign({}, DEF_AUTO.roupeiro, spec.auto), O = Object.assign({}, DEF_OPTS.roupeiro, spec.opts);
    const L = env.L, X = u => r3(u - L / 2), esp = O.esp, D = O.D, rod = A.rodape === false ? 0 : 0.08;
    const ceil = env.ceil || 2.6;
    let H = O.H === 'teto' ? Math.min(2.36, ceil - 0.005) : Math.min(+O.H || 2.36, ceil - 0.005);
    const over = O.H === 'teto' && A.sobre !== false && ceil - H >= 0.25 ? ceil - 0.005 - H : 0;
    const zb = -D / 2, zf = D / 2 - ft - (A.portas === 'correr' ? 0.06 : 0.002), zi0 = zb + 0.008, zi1 = zf - 0.01;
    const parts = [], warnings = lay.warnings.slice(), notes = lay.notes.slice();
    const bodies = lay.list.filter(m => m.kind !== 'filler');
    const xs = []; bodies.forEach(m => { if (!xs.length || Math.abs(xs[xs.length - 1] - m.x0) > 1e-6) xs.push(m.x0); xs.push(m.x1); });
    // laterais partilhadas nas fronteiras dos corpos
    const uniq = [...new Set(xs.map(r3))];
    uniq.forEach((u, k) => {
      const first = k === 0, last = k === uniq.length - 1;
      const a = first ? u : last ? u - esp : u - esp / 2;
      parts.push(box('lat' + k, first || last ? 'Lateral' : 'Divisória', 'estrutura', first || last ? 'corpo' : 'interior', [X(a), X(a + esp), 0, H, zb, zf], {grain: 'y'}));
    });
    const lab = 'ABCDEFGHIJKLMNOP';
    bodies.forEach((m, k) => {
      const kk = lay.list.indexOf(m), a = m.x0, b = m.x1;
      const x0 = X(Math.abs(a - uniq[0]) < 1e-6 ? a + esp : a + esp / 2), x1 = X(Math.abs(b - uniq[uniq.length - 1]) < 1e-6 ? b - esp : b - esp / 2);
      const cw = x1 - x0, y0 = rod + esp, y1 = H - esp, hIn = y1 - y0, it = m.int || 'cabide', nPr = m.nPr || 4, nG = m.nG || 3;
      const P = [];
      P.push(box('base', 'Base', 'estrutura', 'interior', [x0, x1, rod, rod + esp, zb, zf], {grain: 'x'}));
      P.push(box('topo', 'Tampo', 'estrutura', 'corpo', [x0, x1, H - esp, H, zb, zf], {grain: 'x'}));
      P.push(box('costas', 'Costas', 'estrutura', 'interior', [x0, x1, y0, y1, zb, zb + 0.008], {grain: 'y'}));
      const shelf = (id, y, name) => P.push(box(id, name || 'Prateleira', 'prateleira', 'interior', [x0, x1, y, y + esp, zi0, zi1], {grain: 'x'}));
      const rail = (id, y) => P.push({id, name: 'Varão', role: 'varao', slot: 'varao', shape: 'cyl', geo: ['x', (zi0 + zi1) / 2, y, 0.0125, x0, x1, 16]});
      const clothes = (id, ytop, lens) => { if (!A.roupa) return; const nC = Math.max(1, Math.floor(cw / 0.065)); for (let i = 0; i < nC; i++) { const xr = x0 + 0.035 + i * (cw - 0.07) / Math.max(1, nC - 1), len = lens[i % lens.length]; P.push({id: id + i, name: 'Roupa', role: 'decor', slot: ['roupa1', 'roupa2', 'roupa3'][i % 3], shape: 'rbox', geo: [xr - 0.016, xr + 0.016, ytop - len, ytop, zi0 + 0.06 + (i % 2) * 0.015, zi1 - 0.06 - ((i + 1) % 2) * 0.015, 0.014, 'y', 3]}); } };
      let free = 0;
      if (it === 'cabide') {
        const ys = y1 - 0.30; shelf('chapeleiro', ys, 'Prateleira superior'); rail('varao', ys - 0.055); free = ys - 0.055 - y0;
        clothes('roupa', ys - 0.075, [1.05, 0.95, 1.25, 0.8, 1.1]);
        if (free < 1.50) warnings.push({k: 'cabide', i: m.i, msg: 'Coluna ' + lab[k] + ': só ' + nm(free) + ' m livres para cabide (vestidos compridos precisam de 1,50 m)'});
        else notes.push({k: 'cabide-ok', i: m.i, msg: 'Coluna ' + lab[k] + ': ' + nm(free) + ' m livres para cabide (vestidos e casacos compridos)'});
      } else if (it === 'cabide2') {
        const ys = y1 - 0.30, ym = y0 + hIn * 0.47; shelf('chapeleiro', ys, 'Prateleira superior'); rail('varao', ys - 0.055); shelf('meio', ym, 'Prateleira do meio'); rail('varao2', ym - 0.055);
        clothes('roupa', ys - 0.075, [0.78, 0.7, 0.85]); clothes('roupaB', ym - 0.075, [0.62, 0.55, 0.66]);
        if (H < 2.1) warnings.push({k: 'cabide2', i: m.i, msg: 'Coluna ' + lab[k] + ': cabide duplo precisa de 2,10 m de altura'});
        if (ym - 0.055 - y0 < 0.85) warnings.push({k: 'cabide2', i: m.i, msg: 'Coluna ' + lab[k] + ': o cabide de baixo fica sem altura para camisas'});
      } else if (it === 'prateleiras') {
        for (let i = 0; i < nPr; i++) { const y = y0 + (i + 1) * hIn / (nPr + 1); shelf('prat' + i, y);
          if (A.roupa) P.push({id: 'dobrada' + i, name: 'Roupa dobrada', role: 'decor', slot: ['roupa2', 'roupa1', 'roupa3'][i % 3], shape: 'rbox', geo: [x0 + 0.05, x1 - 0.05, y + esp, y + esp + Math.min(0.14, hIn / (nPr + 1) - 0.06), zi0 + 0.08, zi1 - 0.04, 0.02, 'x', 3]}); }
      } else if (it === 'gavetas') {
        const gh = 0.18, zg = zf - 0.03;
        for (let i = 0; i < nG; i++) {
          const ya = y0 + 0.02 + i * gh;
          P.push(box('gaveta' + i, 'Frente de gaveta', 'gaveta', 'frentes', [x0 + 0.004, x1 - 0.004, ya + 0.004, ya + gh - 0.004, zg - 0.016, zg], {grain: 'x'}));
          P.push(box('caixa' + i, 'Caixa de gaveta', 'gaveta', 'interior', [x0 + 0.02, x1 - 0.02, ya + 0.01, ya + gh - 0.05, zi0 + 0.04, zg - 0.016]));
          P.push(box('puxG' + i, 'Puxador de gaveta', 'puxador', 'puxadores', [(x0 + x1) / 2 - 0.06, (x0 + x1) / 2 + 0.06, ya + gh - 0.035, ya + gh - 0.025, zg, zg + 0.012]));
        }
        const ytop = y0 + 0.02 + nG * gh;
        if (ytop > 1.2) warnings.push({k: 'gavetas', i: m.i, msg: 'Coluna ' + lab[k] + ': gavetas acima de 1,20 m ficam fora de alcance'});
        const yb2 = ytop + 0.03, n3 = Math.max(1, m.nPr || 3);
        shelf('tampoG', ytop + 0.01, 'Tampo das gavetas');
        for (let i = 0; i < n3; i++) shelf('prat' + i, yb2 + (i + 1) * (y1 - yb2) / (n3 + 1));
        notes.push({k: 'prat', i: m.i, msg: 'Coluna ' + lab[k] + ': prateleiras a ' + Math.round((y1 - yb2) / (n3 + 1) * 100) + ' cm'});
      } else if (it === 'sapateira') {
        const n = Math.min(8, Math.max(3, m.nPr || 6)), top = Math.min(y1 - 0.3, y0 + n * 0.2);
        for (let i = 0; i < n; i++) {
          const y = y0 + 0.04 + i * (top - y0) / n;
          P.push({id: 'sapato' + i, name: 'Prateleira inclinada', role: 'prateleira', slot: 'interior', shape: 'ext', geo: ['x', [[zi0 + 0.04, y + 0.08], [zi1 - 0.02, y], [zi1 - 0.02, y + esp], [zi0 + 0.04, y + 0.08 + esp]], x0, x1]});
          P.push(box('barra' + i, 'Barra', 'varao', 'varao', [x0, x1, y + esp, y + esp + 0.03, zi1 - 0.03, zi1 - 0.02]));
        }
        shelf('chapeleiro', y1 - 0.30, 'Prateleira superior');
      }
      if (D - 0.02 < 0.58 && (it === 'cabide' || it === 'cabide2')) warnings.push({k: 'fundo', i: m.i, msg: 'Fundo interior abaixo de 58 cm: cabides só de frente'});
      parts.push({id: 'm' + kk, name: 'Corpo ' + lab[k] + ' · ' + (INTERIOR[it] || {}).name, role: 'modulo', parts: P, free});
      // portas de batente: 1 por corpo de 50, 2 por corpo de 75/100
      if (A.portas === 'batente') {
        const nP = m.w > 0.55 ? 2 : 1, dw = (b - a) / nP;
        for (let i = 0; i < nP; i++) {
          const pa = X(a + i * dw) + gp, pb = X(a + (i + 1) * dw) - gp, hx = nP === 1 ? (k % 2 ? pa + 0.045 : pb - 0.045) : (i === 0 ? pb - 0.045 : pa + 0.045);
          const zF = zf + ft;
          parts.push({id: 'porta' + kk + '_' + i, name: 'Porta', role: 'porta', parts: [
            box('frente', 'Porta', 'porta', m.espelho && i === 0 ? 'espelho' : 'frentes', [pa, pb, rod + gp, H - gp, zf, zF], {grain: 'y', pivot: [nP === 1 ? (k % 2 ? pb : pa) : (i === 0 ? pa : pb), 0, zF]}),
            {id: 'pux', name: 'Puxador', role: 'puxador', slot: 'puxadores', hide: false, parts: O.pux === 'barra' ? [
              {id: 'barra', name: 'Puxador', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['y', hx, zF + 0.03, 0.007, 0.86, 1.30, 12]},
              {id: 'apoio0', name: 'Apoio', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['z', hx, 0.89, 0.005, zF, zF + 0.03, 10]},
              {id: 'apoio1', name: 'Apoio', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['z', hx, 1.27, 0.005, zF, zF + 0.03, 10]}
            ] : O.pux === 'botao' ? [{id: 'botao', name: 'Botão', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['z', hx, 1.05, 0.016, zF, zF + 0.022, 16]}] : []}
          ]});
        }
      }
    });
    // remates (altura toda)
    lay.list.filter(m => m.kind === 'filler').forEach((m, k) => parts.push(box('remate' + k, 'Remate', 'remate', 'frentes', [X(m.x0), X(m.x1), 0, H + over, zb + 0.02, zf + ft], {grain: 'y', auto: true})));
    const bx0 = X(uniq[0]), bx1 = X(uniq[uniq.length - 1]);
    if (rod > 0) parts.push(box('rodape', 'Rodapé', 'rodape', 'corpo', [bx0 + esp, bx1 - esp, 0, rod, zb + 0.02, zf - 0.04], {auto: true, grain: 'x'}));
    if (A.portas === 'correr' && bodies.length) {
      const W = bx1 - bx0, nL = W > 2.2 ? 3 : 2, lw = (W - 2 * esp + (nL - 1) * 0.04) / nL;
      for (let i = 0; i < nL; i++) {
        const a = bx0 + esp + i * (lw - 0.04), zc = i % 2 === 0 ? zf + 0.035 : zf + 0.002;
        parts.push(box('correr' + i, 'Porta de correr', 'porta', i === 1 && bodies.some(m => m.espelho) ? 'espelho' : 'frentes', [a, a + lw, rod + esp + 0.004, H - esp - 0.004, zc, zc + ft], {grain: 'y'}));
        parts.push(box('pegaC' + i, 'Pega embutida', 'puxador', 'puxadores', i % 2 === 0 ? [a + lw - 0.03, a + lw - 0.012, 0.9, 1.3, zc + ft, zc + ft + 0.004] : [a + 0.012, a + 0.03, 0.9, 1.3, zc + ft, zc + ft + 0.004]));
      }
      parts.push(box('calha', 'Calha', 'estrutura', 'puxadores', [bx0 + esp, bx1 - esp, H - esp - 0.02, H - esp, zf, zf + 0.06]));
      parts.push(box('calhaB', 'Calha inferior', 'estrutura', 'puxadores', [bx0 + esp, bx1 - esp, rod + esp - 0.004, rod + esp + 0.002, zf, zf + 0.06]));
    }
    // sobre-roupeiro até ao teto
    if (over > 0 && bodies.length) {
      const y0o = H, y1o = H + over;
      parts.push(box('sobreCorpo', 'Sobre-roupeiro', 'estrutura', 'corpo', [bx0, bx1, y0o, y1o, zb, zf], {grain: 'x'}));
      const nO = Math.max(2, Math.round((bx1 - bx0) / 0.5)), dw = (bx1 - bx0) / nO;
      for (let i = 0; i < nO; i++) parts.push(box('sobrePorta' + i, 'Porta do sobre-roupeiro', 'porta', 'frentes', [bx0 + i * dw + gp, bx0 + (i + 1) * dw - gp, y0o + gp, y1o - gp, A.portas === 'correr' ? zf + 0.035 : zf, (A.portas === 'correr' ? zf + 0.035 : zf) + ft], {grain: 'y'}));
    }
    const tpl = {v: 2, id: 'roupeiro-corrida', rev: 1, name: 'Roupeiro', cat: 'armarios', params: [], vars: {}, slots: Object.assign({}, clone(DEF_SLOTS.roupeiro), spec.slots || {}), parts};
    return {tpl, warnings, notes, H: H + over};
  }

  function shelfTpl(spec, run, env, lay) {
    const A = Object.assign({}, DEF_AUTO.estante, spec.auto), O = Object.assign({}, DEF_OPTS.estante, spec.opts);
    const L = env.L, X = u => r3(u - L / 2), esp = O.esp, D = O.D, zb = -D / 2, zf = D / 2;
    const ceil = env.ceil || 2.6, H = O.H === 'teto' ? ceil - 0.005 : Math.min(+O.H || 2.0, ceil - 0.005), rod = A.rodape === false ? 0 : 0.06;
    const parts = [], warnings = lay.warnings.slice(), notes = lay.notes.slice();
    const bodies = lay.list.filter(m => m.kind !== 'filler');
    const xs = []; bodies.forEach(m => { if (!xs.length || Math.abs(xs[xs.length - 1] - m.x0) > 1e-6) xs.push(m.x0); xs.push(m.x1); });
    const uniq = [...new Set(xs.map(r3))];
    uniq.forEach((u, k) => { const first = k === 0, last = k === uniq.length - 1, a = first ? u : last ? u - esp : u - esp / 2; parts.push(box('mont' + k, first || last ? 'Lateral' : 'Montante', 'estrutura', 'corpo', [X(a), X(a + esp), 0, H, zb, zf], {grain: 'y'})); });
    const bx0 = X(uniq[0]), bx1 = X(uniq[uniq.length - 1]);
    if (uniq.length) {
      parts.push(box('topo', 'Tampo', 'estrutura', 'corpo', [bx0 + esp, bx1 - esp, H - esp, H, zb, zf], {grain: 'x'}));
      if (rod) parts.push(box('rodape', 'Rodapé', 'rodape', 'corpo', [bx0 + esp, bx1 - esp, 0, rod, zf - 0.04, zf - 0.02], {auto: true, grain: 'x'}));
    }
    bodies.forEach((m, k) => {
      const kk = lay.list.indexOf(m), a = m.x0, b = m.x1;
      const x0 = X(Math.abs(a - uniq[0]) < 1e-6 ? a + esp : a + esp / 2), x1 = X(Math.abs(b - uniq[uniq.length - 1]) < 1e-6 ? b - esp : b - esp / 2);
      const P = [], nPr = Math.max(0, Math.min(10, m.nPr == null ? 4 : m.nPr)), base = m.base || 'aberto';
      P.push(box('baseE', 'Base', 'estrutura', 'corpo', [x0, x1, rod, rod + esp, zb, zf], {grain: 'x'}));
      if (A.costas !== false) P.push(box('costas', 'Costas', 'estrutura', 'interior', [x0, x1, rod + esp, H - esp, zb, zb + 0.008], {grain: 'y'}));
      const bh = base === 'aberto' ? 0 : Math.min(0.42, (H - rod) * 0.4);
      const yb0 = rod + esp, yb1 = yb0 + bh;
      if (bh > 0) {
        P.push(box('tampoB', 'Prateleira', 'prateleira', 'corpo', [x0, x1, yb1, yb1 + esp, zb, zf], {grain: 'x'}));
        if (base === 'portas' || base === 'vidro') {
          const nP = x1 - x0 > 0.5 ? 2 : 1, dw = (x1 - x0) / nP;
          for (let i = 0; i < nP; i++) {
            const pa = x0 + i * dw + gp, pb = x0 + (i + 1) * dw - gp, hx = nP === 1 ? pb - 0.04 : (i === 0 ? pb - 0.04 : pa + 0.04);
            P.push(box('porta' + i, base === 'vidro' ? 'Porta de vidro' : 'Porta', 'porta', base === 'vidro' ? 'vidro' : 'frentes', [pa, pb, yb0 + gp, yb1 - gp, zf - ft, zf - 0.001], {grain: 'y'}));
            P.push({id: 'pux' + i, name: 'Puxador', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['z', hx, yb1 - 0.06, 0.012, zf - 0.001, zf + 0.02, 16]});
          }
        } else {
          const nG = bh > 0.3 ? 2 : 1, gh = bh / nG;
          for (let i = 0; i < nG; i++) {
            const ya = yb0 + i * gh;
            P.push(box('gaveta' + i, 'Gaveta', 'gaveta', 'frentes', [x0 + gp, x1 - gp, ya + gp, ya + gh - gp, zf - ft, zf - 0.001], {grain: 'x'}));
            P.push({id: 'puxG' + i, name: 'Puxador', role: 'puxador', slot: 'puxadores', shape: 'cyl', geo: ['z', (x0 + x1) / 2, ya + gh / 2, 0.012, zf - 0.001, zf + 0.02, 16]});
          }
        }
      }
      const y0 = (bh > 0 ? yb1 + esp : yb0), y1 = H - esp, sp = (y1 - y0) / (nPr + 1);
      for (let i = 0; i < nPr; i++) {
        const y = y0 + (i + 1) * sp - esp / 2;
        P.push(box('prat' + i, 'Prateleira', 'prateleira', 'corpo', [x0, x1, y, y + esp, zb + 0.008, zf - 0.005], {grain: 'x'}));
        if (A.livros) { const nb = Math.floor((x1 - x0 - 0.1) / 0.03 * 0.55); let bx = x0 + 0.03; for (let j = 0; j < nb; j++) { const bw = 0.022 + ((j * 7) % 5) * 0.004, bhh = Math.min(sp - 0.05, 0.2 + ((j * 13) % 7) * 0.015); P.push(box('livro' + i + '_' + j, 'Livro', 'decor', ['livro1', 'livro2', 'livro3'][(j + i) % 3], [bx, bx + bw, y + esp, y + esp + bhh, zb + 0.04, zb + 0.04 + 0.16 + ((j * 3) % 4) * 0.02])); bx += bw + 0.002; if (j % 9 === 8) bx += 0.08; } }
      }
      if (sp < 0.2 && nPr > 0) warnings.push({k: 'prat', i: m.i, msg: 'Coluna ' + 'ABCDEFGH'[k] + ': prateleiras a ' + Math.round(sp * 100) + ' cm (livros precisam de 25 cm)'});
      if (x1 - x0 > 0.9) notes.push({k: 'vao', i: m.i, msg: 'Coluna ' + 'ABCDEFGH'[k] + ': vão de ' + Math.round((x1 - x0) * 100) + ' cm, prateleiras de 25 mm para não vergarem'});
      parts.push({id: 'm' + kk, name: 'Coluna ' + 'ABCDEFGH'[k], role: 'modulo', parts: P});
    });
    lay.list.filter(m => m.kind === 'filler').forEach((m, k) => parts.push(box('remate' + k, 'Remate', 'remate', 'corpo', [X(m.x0), X(m.x1), 0, H, zb + 0.02, zf], {grain: 'y', auto: true})));
    const tpl = {v: 2, id: 'estante-corrida', rev: 1, name: 'Estante', cat: 'armarios', params: [], vars: {}, slots: Object.assign({}, clone(DEF_SLOTS.estante), spec.slots || {}), parts};
    return {tpl, warnings, notes, H};
  }

  /* corrida → {tpl, warnings, notes, layout}. spec = cozinha inteira; run = uma das corridas; env = medidas da parede */
  function template(spec, run, env) {
    env = Object.assign({L: run.L || spec.L || 3}, env || {});
    const type = spec.type || 'cozinha';
    const lay = layout(spec, run, env);
    const r = type === 'roupeiro' ? wardrobeTpl(spec, run, env, lay) : type === 'estante' ? shelfTpl(spec, run, env, lay) : kitchenTpl(spec, run, env, lay);
    const mo = modOv(lay);
    for (const k in mo.slots) r.tpl.slots[k] = mo.slots[k];
    return Object.assign(r, {layout: lay, ov: mo.ov});
  }
  /* «Editar módulo ao pormenor»: o editor trabalha num módulo sozinho (moduleTpl → peças m0/…, w0/…, porta0_…);
     na corrida o módulo é o k-ésimo da disposição, por isso as chaves (e as ranhuras próprias «p:m0/…») passam a mk/….
     Só objetos simples vindos de JSON; nunca chaves que mexam no protótipo. */
  const BAD_KEY = k => k === '__proto__' || k === 'constructor' || k === 'prototype';
  function modOv(lay) {
    const ov = {}, slots = {};
    lay.list.forEach((m, k) => {
      const mov = m.ov && typeof m.ov === 'object' ? m.ov : null, msl = m.slots && typeof m.slots === 'object' ? m.slots : null;
      if (!mov && !msl) return;
      const rk = s => String(s).replace(/^(p:)?([a-zA-Z]+)0(?=[_/#]|$)/, (x, p, a) => (p || '') + a + k);
      let n = 0;
      if (mov) for (const key of Object.keys(mov)) {
        if (++n > 400 || BAD_KEY(key) || key.length > 160) continue;
        const v = mov[key]; if (!v || typeof v !== 'object') continue;
        const o = {}; if (v.hide === true) o.hide = true; if (typeof v.slot === 'string' && v.slot.length < 160) o.slot = v.slot.startsWith('p:') ? rk(v.slot) : v.slot;
        if (Object.keys(o).length) ov[rk(key)] = o;
      }
      if (msl) for (const key of Object.keys(msl)) {
        const v = msl[key]; if (BAD_KEY(key) || !key.startsWith('p:') || !v || typeof v !== 'object' || typeof v.mat !== 'string') continue;
        const o = {mat: v.mat, own: true}; ['tint', 'fin', 'grain', 'label'].forEach(f => { if (typeof v[f] === 'string') o[f] = v[f].slice(0, 60); });
        slots[rk(key)] = o;
      }
    });
    return {ov, slots};
  }
  // compatível com o protótipo: Kitchen.run({L, modules, splash, slots, pux, autoFill}) → {tpl, warnings (texto), total, list}
  function run(o) {
    const spec = {type: 'cozinha', auto: {salpico: o.splash || 'sem', remates: o.autoFill !== false, paineis: false, led: true}, opts: {pux: o.pux || 'barra'}, slots: o.slots};
    const r = template(spec, {modules: o.modules || []}, {L: o.L || 3, ends: {left: 'parede', right: 'parede'}});
    return {tpl: r.tpl, warnings: r.warnings.map(w => w.msg), total: r.layout.fit.total, list: r.layout.list.map(m => ({type: m.type, w: m.w, auto: m.auto})), layout: r.layout};
  }
  // um módulo sozinho (miniaturas, «editar módulo»): modelo Furn2 com o parâmetro w
  function moduleTpl(type, w, o) {
    o = o || {};
    if (o.kind === 'roupeiro' || o.kind === 'estante') {
      const spec = {type: o.kind, auto: Object.assign({remates: false, roupa: !!o.roupa, livros: !!o.livros}, o.auto), opts: o.opts, slots: o.slots};
      return template(spec, {modules: [Object.assign({type, w}, o.mod)]}, {L: w, ends: {left: 'livre', right: 'livre'}, ceil: 3}).tpl;
    }
    const spec = {type: 'cozinha', auto: {salpico: 'sem', remates: false, paineis: false, led: false, superiores: !!o.wall}, opts: o.opts, slots: o.slots};
    return template(spec, {modules: [Object.assign({type, w}, o.mod)]}, {L: w, ends: {left: 'parede', right: 'parede'}, ceil: o.wall ? 2.4 : 2.2}).tpl;
  }

  /* ======================================================================= paredes (faces do modelo) */
  const V = {sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2])};
  function newell(m, L) { let x = 0, y = 0, z = 0; for (let i = 0; i < L.length; i++) { const a = m.v[L[i]], b = m.v[L[(i + 1) % L.length]]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
  function inPoly(p, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  // parede inteligente (K.sw): uma parede direita vem partida em troços (f.w) onde outra lhe toca do lado de lá; para os móveis à medida
  // conta a parede inteira. Devolve as faces do mesmo lado, seguidas e no mesmo plano
  function sideRun(m, fi, n) {
    const f = m.f[fi], out = [fi]; if (!f.w || (f.ws !== 'L' && f.ws !== 'R')) return out;
    const d = V.dot(n, m.v[f.o[0]]), C = [], keys = g => { const s = []; [g.o, ...(g.h || [])].forEach(L => L.forEach((a, i) => { const b = L[(i + 1) % L.length]; s.push(a < b ? a * 1048576 + b : b * 1048576 + a); })); return s; };
    m.f.forEach((g, i) => { if (i === fi || !g.w || (g.ws !== 'L' && g.ws !== 'R') || Math.abs(V.dot(n, m.v[g.o[0]]) - d) > 1e-5 || V.dot(newell(m, g.o), n) < 1 - 1e-7) return; C.push({i, k: keys(g)}); });
    const seen = new Set(keys(f)); let go = C.length > 0;
    while (go) { go = false; for (let j = 0; j < C.length; j++) { if (!C[j].k.some(k => seen.has(k))) continue; C[j].k.forEach(k => seen.add(k)); out.push(C[j].i); C.splice(j--, 1); go = true; } }
    return out;
  }
  // contorno e buracos da união de faces vizinhas no mesmo plano (as arestas comuns anulam-se)
  function joinFaces(m, R, u) {
    const nx = new Map(); R.forEach(i => { const f = m.f[i]; [f.o, ...(f.h || [])].forEach(L => L.forEach((a, k) => { const b = L[(k + 1) % L.length], r = nx.get(b), j = r ? r.indexOf(a) : -1; if (j >= 0) { r.splice(j, 1); return; } if (nx.has(a)) nx.get(a).push(b); else nx.set(a, [b]); })); });
    const loops = []; for (const a of nx.keys()) while (nx.get(a).length) { const L = []; let x = a, g = 0; do { L.push(x); const l = nx.get(x); if (!l || !l.length || g++ > 1e4) return m.f[R[0]]; x = l.pop(); } while (x !== a); loops.push(L); }
    const ar = L => { let s = 0; L.forEach((a, i) => { const p = m.v[a], q = m.v[L[(i + 1) % L.length]], x = p[0] * u[0] + p[2] * u[2], y = q[0] * u[0] + q[2] * u[2]; s += x * q[1] - y * p[1]; }); return Math.abs(s); };
    loops.sort((a, b) => ar(b) - ar(a)); return loops.length ? {o: loops[0], h: loops.slice(1)} : m.f[R[0]];
  }
  // referencial da face de parede: u para a direita (de frente para a parede), v para cima
  function frameOf(m, fi) {
    const f = m.f[fi]; if (!f) return null;
    const n = newell(m, f.o); if (Math.abs(n[1]) > 0.02) return null;
    const h = Math.hypot(n[0], n[2]), nn = [n[0] / h, 0, n[2] / h], u = [nn[2], 0, -nn[0]];
    const R = sideRun(m, fi, n), J = R.length > 1 ? joinFaces(m, R, u) : f;
    const P = J.o.map(i => m.v[i]);
    const U = p => p[0] * u[0] + p[2] * u[2];
    const umin = Math.min(...P.map(U)), umax = Math.max(...P.map(U)), ymin = Math.min(...P.map(p => p[1])), ymax = Math.max(...P.map(p => p[1]));
    const d = V.dot(nn, P[0]);
    const pt = (uu, y) => [nn[0] * d + u[0] * uu, y, nn[2] * d + u[2] * uu];
    return {fi, run: R, n: nn, u, d, umin, umax, ymin, ymax, L: umax - umin, h: ymax - ymin, pt,
      outer: P.map(p => [U(p) - umin, p[1] - ymin]), holes: (J.h || []).map(H => H.map(i => [U(m.v[i]) - umin, m.v[i][1] - ymin]))};
  }
  function isWall(fr) { return fr && fr.h > 0.9 && fr.L > 0.4; }
  function anchorOf(m, fi) {
    const fr = frameOf(m, fi); if (!isWall(fr)) return null;
    return {p0: fr.pt(fr.umin, fr.ymin).map(r3e), p1: fr.pt(fr.umax, fr.ymin).map(r3e), n: fr.n.map(r3e), h: r3e(fr.h)};
  }
  const r3e = x => Math.round(x * 1e6) / 1e6;
  // face que corresponde a uma âncora guardada (a parede pode ter sido mexida: procura a mais parecida)
  function findFace(m, an) {
    if (!an) return null;
    const n = an.n, u = [n[2], 0, -n[0]], d0 = V.dot(n, an.p0);
    const U = p => p[0] * u[0] + p[2] * u[2], a0 = U(an.p0), a1 = U(an.p1);
    let best = null;
    m.f.forEach((f, fi) => {
      const nf = newell(m, f.o); if (Math.abs(nf[1]) > 0.02 || nf[0] * n[0] + nf[2] * n[2] < 0.999) return;
      const fr = frameOf(m, fi); if (!isWall(fr)) return;
      const dd = Math.abs(fr.d - d0); if (dd > 1.5) return;
      if (Math.abs(fr.ymin - an.p0[1]) > 0.05) return;
      const ov = Math.min(fr.umax, a1) - Math.max(fr.umin, a0); if (ov <= 0.05) return;
      const score = ov - dd * 4 - Math.abs(fr.L - (a1 - a0)) * 0.5;
      if (!best || score > best.score) best = {fi, fr, score};
    });
    return best;
  }
  // portas (entalhes do contorno a partir do chão) e janelas (furos) da face, em u desde a ponta esquerda
  function openingsOf(fr) {
    const out = [];
    fr.holes.forEach(H => { const us = H.map(q => q[0]), vs = H.map(q => q[1]); const v0 = Math.min(...vs); out.push({u0: r3(Math.min(...us)), u1: r3(Math.max(...us)), v0: r3(v0), v1: r3(Math.max(...vs)), kind: v0 < 0.05 ? 'porta' : 'janela'}); });
    // entalhes: amostrar o contorno a 2 cm do chão
    let a = null; const step = 0.01;
    for (let x = step / 2; x <= fr.L; x += step) {
      const inside = inPoly([x, 0.02], fr.outer);
      if (!inside && a == null) a = x - step / 2; else if (inside && a != null) { push(a, x - step / 2); a = null; }
    }
    if (a != null) push(a, fr.L);
    function push(u0, u1) {
      if (u1 - u0 < 0.3) return; const mid = (u0 + u1) / 2; let v1 = 0.02; while (v1 < fr.h && !inPoly([mid, v1], fr.outer)) v1 += 0.01;
      out.push({u0: r3(u0), u1: r3(u1), v0: 0, v1: r3(Math.min(v1, fr.h)), kind: 'porta'});
    }
    return out.sort((p, q) => p.u0 - q.u0);
  }
  // paredes candidatas (faces verticais). inside: a face olha para outra parede (dá para uma divisão, não para a rua)
  function walls(m) {
    const fr = [], dup = new Set(); m.f.forEach((f, fi) => { if (dup.has(fi)) return; const q = frameOf(m, fi); if (!isWall(q)) return; q.run.forEach(i => dup.add(i)); fr.push(q); });
    const all = []; m.f.forEach((f, fi) => { const q = frameOf(m, fi); if (q && q.h > 0.3) all.push(q); });
    const sees = q => {
      const p = q.pt(q.umin + q.L / 2, q.ymin + Math.min(1.0, q.h / 2));
      return all.some(o => {
        if (o.fi === q.fi || o.n[0] * q.n[0] + o.n[2] * q.n[2] > -0.5) return false;
        const den = o.n[0] * q.n[0] + o.n[2] * q.n[2], t = (o.d - (o.n[0] * p[0] + o.n[2] * p[2])) / den; if (!(t > 0.05 && t < 40)) return false;
        const x = [p[0] + q.n[0] * t, p[1], p[2] + q.n[2] * t], uu = x[0] * o.u[0] + x[2] * o.u[2] - o.umin;
        return inPoly([uu, x[1] - o.ymin], o.outer);
      });
    };
    return fr.map(q => ({fi: q.fi, L: r3(q.L), h: r3(q.h), n: q.n, name: wallName(q.n), inside: sees(q), anchor: anchorOf(m, q.fi)}))
      .sort((a, b) => (b.inside - a.inside) || b.L - a.L);
  }
  // a parede fica do lado contrário à normal (a face olha para dentro da divisão); −Z = norte, +X = este
  function wallName(n) {
    const a = Math.atan2(-n[0], n[2]) * 180 / Math.PI;
    const k = Math.round(((a % 360) + 360) % 360 / 45) % 8;
    return 'Parede ' + ['norte', 'nordeste', 'este', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'][k];
  }
  // paredes vizinhas em canto interior: à direita (a sua ponta esquerda toca na nossa direita) e à esquerda
  function neighbors(m, an) {
    const out = {left: null, right: null}; if (!an) return out;
    const r = [an.n[2], 0, -an.n[0]];
    walls(m).forEach(w => {
      const b = w.anchor; if (!b || !w.inside) return;
      if (Math.abs(b.p0[1] - an.p0[1]) > 0.05) return;
      if (V.len(V.sub(b.p0, an.p1)) < 0.03 && V.dot(b.n, r) < -0.999) out.right = out.right || b;
      if (V.len(V.sub(b.p1, an.p0)) < 0.03 && V.dot(b.n, r) > 0.999) out.left = out.left || b;
    });
    return out;
  }
  // medidas atuais da parede de uma âncora (L, altura, aberturas); null se a parede desapareceu
  function wallEnv(m, an) {
    const b = findFace(m, an); if (!b) return null;
    const fr = b.fr;
    return {fi: b.fi, anchor: {p0: fr.pt(fr.umin, fr.ymin).map(r3e), p1: fr.pt(fr.umax, fr.ymin).map(r3e), n: fr.n.map(r3e), h: r3e(fr.h)}, L: r3(fr.L), h: r3(fr.h), openings: openingsOf(fr)};
  }

  /* pontas da parede ocupadas por outros objetos (caixas no mundo): devolve [início, fim] em metros e os do meio */
  function occupied(m, an, skip, depth) {
    const out = {reserve: [0, 0], middle: []}; if (!m || !an) return out;
    const we = wallEnv(m, an); if (!we) return out;
    const a = we.anchor, n = a.n, u = [n[2], 0, -n[0]], L = we.L, dep = depth || 0.6;
    (m.inst || []).forEach(it => {
      if (skip && skip.includes(it.id)) return;
      const d = m.defs[it.def]; if (!d || !d.box || d.cut) return;
      const [mn, mx] = d.box, T = it.T; let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity, y0 = Infinity;
      for (let i = 0; i < 8; i++) {
        const p = [i & 1 ? mx[0] : mn[0], i & 2 ? mx[1] : mn[1], i & 4 ? mx[2] : mn[2]];
        const q = [T[0] * p[0] + T[4] * p[1] + T[8] * p[2] + T[12] - a.p0[0], T[1] * p[0] + T[5] * p[1] + T[9] * p[2] + T[13] - a.p0[1], T[2] * p[0] + T[6] * p[1] + T[10] * p[2] + T[14] - a.p0[2]];
        const uu = q[0] * u[0] + q[2] * u[2], ww = q[0] * n[0] + q[2] * n[2]; u0 = Math.min(u0, uu); u1 = Math.max(u1, uu); w0 = Math.min(w0, ww); w1 = Math.max(w1, ww); y0 = Math.min(y0, q[1]);
      }
      if (w1 < 0.02 || w0 > dep - 0.02 || y0 > 2.0 || u1 < 0.02 || u0 > L - 0.02) return;
      if (u0 <= 0.05) out.reserve[0] = Math.max(out.reserve[0], r3(Math.min(L, u1)));
      else if (u1 >= L - 0.05) out.reserve[1] = Math.max(out.reserve[1], r3(Math.min(L, L - u0)));
      else out.middle.push({id: it.id, name: d.name, u0: r3(u0), u1: r3(u1)});
    });
    return out;
  }

  /* ======================================================================= cozinha inteira → peças no modelo */
  // spec.runs[i] = {role: 'main'|'left'|'right'|'ilha'|'livre', anchor, modules, cornerAt?, island:{len, aisle, off}, free:{L, T}}
  function envFor(m, spec, i) {
    const run = spec.runs[i], type = spec.type || 'cozinha';
    const ceil = m && m.meta && m.meta.settings && m.meta.settings.wallHeight || 2.7;
    if (run.role === 'ilha') {
      const main = spec.runs.find(r => r.role === 'main'); const me = main && m ? wallEnv(m, main.anchor) : null;
      return {L: run.L || 2.4, openings: [], ends: {left: 'livre', right: 'livre'}, ceil: me ? me.h : ceil, island: true, mainEnv: me};
    }
    if (run.role === 'livre' || !run.anchor) return {L: run.L || 3, openings: [], ends: {left: 'livre', right: 'livre'}, ceil, free: true};

    const we = m ? wallEnv(m, run.anchor) : null;
    const L = we ? we.L : (run.L || 3), h = we ? we.h : ceil;
    const env = {L, ceil: h, openings: we ? we.openings : (run.openings || []), ends: {left: 'parede', right: 'parede'}, anchor: we ? we.anchor : run.anchor, lost: !we};
    // cantos: o corredor principal fica com o canto; as laterais reservam o fundo (0,60) + remate de 5 cm
    const hasL = spec.runs.some(r => r.role === 'left'), hasR = spec.runs.some(r => r.role === 'right');
    const D = type === 'cozinha' ? STD.D : (spec.opts && spec.opts.D) || 0.6;
    if (run.role === 'right') { env.reserve = [D, 0]; env.corner = {startFill: type === 'cozinha'}; env.trim = [STD.over, 0]; env.plinthExt = [0.05, 0]; }
    if (run.role === 'left') { env.reserve = [0, D]; env.corner = {endFill: type === 'cozinha'}; env.trim = [0, STD.over]; env.plinthExt = [0, 0.05]; }
    if (run.role === 'main') { run.cornerAt = hasR && hasL ? 'both' : hasR ? 'end' : hasL ? 'start' : null; }
    // espaço já ocupado por outros móveis nas pontas da parede (p. ex. a cozinha da parede ao lado)
    if (run.reserve) env.reserve = [Math.max((env.reserve || [0, 0])[0], run.reserve[0] || 0), Math.max((env.reserve || [0, 0])[1], run.reserve[1] || 0)];
    if (run.ends) Object.assign(env.ends, run.ends);
    return env;
  }
  // matriz (coluna-major) que põe a corrida no sítio: costas encostadas à parede, frente para dentro
  function transformFor(spec, i, env) {
    const run = spec.runs[i], type = spec.type || 'cozinha';
    const D = type === 'cozinha' ? STD.D : (spec.opts && spec.opts.D) || DEF_OPTS[type].D;
    const rot = (nx, nz) => { const a = Math.atan2(nx, nz), c = Math.cos(a), s = Math.sin(a); const k = x => (Math.abs(x) < 1e-12 ? 0 : x); return [k(c), 0, k(-s), 0, 0, 1, 0, 0, k(s), 0, k(c), 0]; };
    if (env.free) { const T = run.T ? run.T.slice() : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; return T; }
    if (env.island) {
      const main = spec.runs.find(r => r.role === 'main'), me = env.mainEnv, an = me ? me.anchor : main && main.anchor;
      if (!an) return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
      const n = an.n, r = [n[2], 0, -n[0]], Lm = me ? me.L : main.L || 3;
      const isl = run.island || {}, dist = STD.D + STD.over + (isl.aisle || STD.aisle) + STD.over + STD.D / 2;
      const along = Lm / 2 + (isl.off || 0);
      const c = [an.p0[0] + r[0] * along + n[0] * dist, an.p0[1], an.p0[2] + r[2] * along + n[2] * dist];
      const R = rot(-n[0], -n[2]);
      return R.concat([c[0], c[1], c[2], 1]).map(x => r3e(x));
    }
    const an = env.anchor || run.anchor, n = an.n, r = [n[2], 0, -n[0]];
    const mid = env.L / 2;
    const c = [an.p0[0] + r[0] * mid + n[0] * D / 2, an.p0[1], an.p0[2] + r[2] * mid + n[2] * D / 2];
    return rot(n[0], n[2]).concat([c[0], c[1], c[2], 1]).map(x => r3e(x));
  }
  // constrói todas as corridas: [{i, res (Furn2), T, warnings, notes, layout, env, tpl}]
  function realize(m, spec, opts) {
    opts = opts || {};
    const F = F2();
    return spec.runs.map((run, i) => {
      const env = envFor(m, spec, i);
      const r = template(spec, run, env);
      const ov = Object.assign({}, r.ov); if (run.ov && typeof run.ov === 'object') for (const k of Object.keys(run.ov)) if (!BAD_KEY(k)) ov[k] = run.ov[k];
      const res = F.build(r.tpl, {pux: (spec.opts && spec.opts.pux) || 'barra'}, {hideRoles: opts.hideRoles, parts: ov});
      const T = transformFor(spec, i, env);
      const warnings = r.warnings.concat(env.lost ? [{k: 'parede', msg: 'A parede desta corrida desapareceu'}] : []);
      return {i, run, res, T, env, tpl: r.tpl, layout: r.layout, warnings, notes: r.notes};
    });
  }
  // mapa de peças por intervalo de faces (§2.2)
  // [chave, f0, f1, papel, ranhura, veio]: com a ranhura, a casa desenha cada peça com o seu material (furn-matfactory)
  const grainOf = p => { if (p.grain) return p.grain; const e = [0, 1, 2].map(a => p.box[1][a] - p.box[0][a]); return 'xyz'[e.indexOf(Math.max(...e))]; };
  const partMap = res => res.parts.map(p => [p.key, p.f0, p.f1, p.role || '', p.slot || '', grainOf(p)]);
  const FMat = () => (typeof window !== 'undefined' && window.FurnMat) || (typeof require === 'function' ? (() => { try { return require('./furn-materials.js'); } catch (e) { return null; } })() : null);
  function slotSpecs(slots) {
    const out = {};
    for (const k in slots) { const s = slots[k] || {}, o = {mat: s.mat || 'lacado'}; ['tint', 'fin', 'grain'].forEach(f => { if (s[f]) o[f] = s[f]; }); if (s.own) { o.own = true; if (s.label) o.label = s.label; } out[k] = o; }
    return out;
  }
  // faces com material e cor plana (estilo «Esboço», miniaturas e APKs antigas)
  function geoOf(res, slots) {
    const fm = FMat(), f = res.geo.f.map(F => ({o: F.o, h: F.h || [], c: F.c}));
    for (const p of res.parts) { const sp = slots[p.slot] || {mat: 'lacado'}, c = fm ? fm.flatColor(sp) : null; for (let k = p.f0; k < p.f1; k++) { f[k].mat = sp.mat; if (c) f[k].c = c; } }
    f.forEach(F => { if (F.c == null) delete F.c; });
    return {v: res.geo.v, e: res.geo.e, f};
  }
  const NAMES = {cozinha: 'Cozinha', roupeiro: 'Roupeiro', estante: 'Estante'};
  function defName(spec, r) {
    const base = NAMES[spec.type || 'cozinha'];
    if (r.run.role === 'ilha') return 'Ilha de cozinha';
    return base + (r.env.anchor ? ' · ' + wallName(r.env.anchor.n).replace('Parede ', 'parede ') : '');
  }
  // grava a cozinha no modelo (sem histórico: quem chama faz o commit). Reaproveita as instâncias de uma edição.
  // K = kernel (defFromGeo, place). Devolve os ids das instâncias.
  function apply(m, K, spec, prev) {
    const built = realize(m, spec);
    spec = clone(spec);
    if (!spec.kid) { const used = new Set(Object.keys(kitchens(m))); let n = 1; while (used.has('k' + n)) n++; spec.kid = 'k' + n; }
    built.forEach(r => { if (r.env.anchor && spec.runs[r.i].role !== 'ilha') spec.runs[r.i].anchor = r.env.anchor; spec.runs[r.i].L = r.env.L; spec.runs[r.i].sig = envSig(r.env); });
    const old = (m.inst || []).filter(it => { const d = m.defs[it.def]; return d && d.run && d.run.kid === (prev || spec.kid); }).sort((a, b) => m.defs[a.def].run.idx - m.defs[b.def].run.idx);
    const ids = [];
    built.forEach((r, k) => {
      const slots = slotSpecs(r.res.slots), geo = geoOf(r.res, slots);
      const runInfo = clone(spec); runInfo.idx = r.i;
      const o = {name: defName(spec, r), cat: spec.type === 'cozinha' ? 'cozinha' : 'armarios', geo, gen: 'run', v: 2, tpl: r.tpl.id + '@' + r.tpl.rev, slots, parts: partMap(r.res)};
      const reuse = old[k];
      if (reuse) {
        const d = m.defs[reuse.def];
        const nd = K.defFromGeo(m, Object.assign({id: reuse.def + 'x'}, o));
        // mesma definição (o id fica): trocar o conteúdo
        const fresh = m.defs[nd]; delete m.defs[nd];
        Object.keys(d).forEach(key => { if (key !== 'id') delete d[key]; });
        Object.assign(d, fresh, {id: reuse.def}); d.run = runInfo;
        reuse.T = r.T.slice(); ids.push(reuse.id);
      } else {
        const id = K.defFromGeo(m, o); m.defs[id].run = runInfo;
        ids.push(K.place(m, id, r.T));
      }
    });
    // corridas que deixaram de existir (p. ex. tirou-se a ilha)
    old.slice(built.length).forEach(it => { m.inst = m.inst.filter(x => x !== it); });
    return {ids, spec, built};
  }
  const envSig = env => JSON.stringify([env.L, env.anchor && env.anchor.p0, env.anchor && env.anchor.p1, env.openings]);
  // cozinhas do modelo: {kid: {spec, insts:[...]}}
  function kitchens(m) {
    const out = {};
    (m.inst || []).forEach(it => { const d = m.defs && m.defs[it.def]; if (!d || !d.run || !d.run.kid) return; const k = d.run.kid; (out[k] = out[k] || {spec: d.run, insts: []}).insts.push(it); });
    Object.values(out).forEach(o => { o.insts.sort((a, b) => m.defs[a.def].run.idx - m.defs[b.def].run.idx); const s = clone(o.spec); delete s.idx; o.spec = s; });
    return out;
  }
  // depois de mexer nas paredes: volta a calcular as corridas cuja parede mudou (mantém a ordem dos módulos)
  function refresh(m, K) {
    const changed = [];
    const ks = kitchens(m);
    Object.keys(ks).forEach(kid => {
      const spec = ks[kid].spec;
      let dirty = false;
      spec.runs.forEach((run, i) => {
        if (run.role === 'livre' || run.role === 'ilha' || !run.anchor) return;
        const we = wallEnv(m, run.anchor); if (!we) return;   // parede apagada: fica como está
        const env = Object.assign({}, we, {anchor: we.anchor});
        if (envSig(env) !== (run.sig || envSig({L: run.L, anchor: run.anchor, openings: we.openings}))) dirty = true;
      });
      if (!dirty) return;
      const r = apply(m, K, spec, kid);
      changed.push({kid, warnings: [].concat(...r.built.map(b => b.warnings))});
    });
    return changed;
  }

  return {STD, MOD, WALL, WARD, SHELF, INTERIOR, BASES, CATALOG, DEF_SLOTS, DEF_AUTO, DEF_OPTS, ALIAS,
    run, template, layout, moduleTpl, preset, sinkDims,
    frameOf, anchorOf, findFace, openingsOf, walls, wallName, neighbors, wallEnv, occupied,
    envFor, transformFor, realize, apply, kitchens, refresh, partMap, catOf, modOv};
});
