/* Skretch Down v0.4 — protótipo de 3 itens da biblioteca (não faz parte do repo).
   Segue o formato de Library.items: {id, name, cat, icon, params, mount, build(params) -> {geo, cut?, info?}, dims(params)}.
   Usa o construtor de geometria G da biblioteca atual (Library._G). Novidades propostas para a v0.4:
   - dims() pode devolver z0 (fundo assimétrico: peitoril e estore saem para fora, +Z = exterior nos vãos);
   - build() pode devolver info (texto curto para o painel, ex.: regra de Blondel na escada);
   - metadados novos: mount, snap {group, ...}, tags (pesquisa). */
(function (root, factory) {
  const Lib = typeof module === 'object' && module.exports ? require('/home/claude/skretch/src/library/library.js') : root.Library;
  const P = factory(Lib);
  if (typeof module === 'object' && module.exports) module.exports = P;
  if (typeof window !== 'undefined') window.ProtoLibrary = P;
})(typeof self !== 'undefined' ? self : this, function (Library) {
  'use strict';
  const G = Library._G;

  /* ---------- parâmetros (igual à biblioteca) ---------- */
  const num = (key, label, def, min, max, step) => ({key, label, type: 'number', default: def, min, max, step: step || 0.01});
  const ch = (key, label, choices, def) => ({key, label, type: 'choice', choices, default: def == null ? choices[0] : def});
  const col = (key, label, def) => ({key, label, type: 'color', default: def});
  function normalize(item, p) {
    p = p || {};
    const out = {};
    for (const d of item.params) {
      let v = p[d.key];
      if (d.type === 'number') {
        v = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
        if (v == null || !isFinite(v)) v = d.default;
        v = Math.min(d.max, Math.max(d.min, v));
      } else if (d.type === 'choice') {
        const isNum = typeof d.default === 'number';
        if (isNum) v = Number(v);
        if (!d.choices.some(c => (isNum ? Number(c) === v : c === v))) v = d.default;
      } else if (d.type === 'color') {
        if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) v = d.default;
      }
      out[d.key] = v;
    }
    return out;
  }
  const items = [];
  function def(it) {
    const item = {
      id: it.id, name: it.name, cat: it.cat, icon: '', params: it.params, mount: it.mount || 'floor',
      snap: it.snap || null, tags: it.tags || [],
      build(params) {
        const p = normalize(item, params), r = it.make(p);
        const res = {geo: r.g.out()};
        if (r.cut) res.cut = r.cut;
        if (r.info) res.info = r.info;
        return res;
      },
      dims(params) {
        const p = normalize(item, params), d = it.dims(p);
        return {w: d.w, d: d.d, h: d.h, y0: d.y0 || 0, z0: d.z0 == null ? -d.d / 2 : d.z0};
      }
    };
    items.push(item);
    return item;
  }
  // desloca todos os vértices (para recentrar)
  function shift(g, dx, dy, dz) { for (const v of g.v) { v[0] += dx; v[1] += dy; v[2] += dz; } return g; }
  const C = {white: '#f3f2ee', glass: '#bcd9e8', inox: '#c3c7cb', stone: '#e4dfd3', shutter: '#d9d8d2', guide: '#b9bcbf',
    oak: '#b07d4f', metal: '#a3a8ad', black: '#2a2c30', counter: '#e6e2da', dark: '#3a3d42'};

  /* =====================================================================
     1) Janela de correr 3 folhas com estore (monobloco) e peitoril de pedra
     Vão: x ∈ [−w/2, w/2], y ∈ [sill, sill+h]. A caixa do estore fica dentro do vão (em cima),
     como nas caixas «monobloco» portuguesas; o peitoril de pedra é a base do vão e sai para fora.
     ===================================================================== */
  const PROF = {'Alumínio': {fw: 0.045, sw: 0.055}, 'PVC': {fw: 0.065, sw: 0.075}, 'Madeira': {fw: 0.07, sw: 0.08}};
  const BOX_H = 0.18, BOX_D = 0.2, SILL_T = 0.03, SILL_OUT = 0.04, GUIDE = 0.04;
  function winLayout(p) {
    const fd = p.depth, hasBox = p.shutterBox === 'Caixa monobloco', hasSill = p.stoneSill === 'Sim';
    const zBack = -fd / 2;
    let zFront = fd / 2;
    if (hasBox) zFront = Math.max(zFront, zBack + BOX_D);
    if (hasSill) zFront = Math.max(zFront, fd / 2 + GUIDE + SILL_OUT);
    return {fd, hasBox, hasSill, zBack, zFront};
  }
  function frame4(g, x0, x1, y0, y1, za, zb, fw, c) {
    g.box(x0, x0 + fw, y0, y1, za, zb, c); g.box(x1 - fw, x1, y0, y1, za, zb, c);
    g.box(x0 + fw, x1 - fw, y0, y0 + fw, za, zb, c); g.box(x0 + fw, x1 - fw, y1 - fw, y1, za, zb, c);
  }
  function sash(g, x0, x1, y0, y1, za, zb, sw, c, bars) {
    frame4(g, x0, x1, y0, y1, za, zb, sw, c);
    const zm = (za + zb) / 2;
    g.box(x0 + sw, x1 - sw, y0 + sw, y1 - sw, zm - 0.003, zm + 0.003, C.glass);
    for (let k = 1; k <= bars; k++) {   // quadrículas (travessas horizontais coladas ao vidro)
      const y = y0 + sw + k * (y1 - y0 - 2 * sw) / (bars + 1);
      g.box(x0 + sw, x1 - sw, y - 0.01, y + 0.01, zm - 0.008, zm + 0.008, c);
    }
  }
  def({
    id: 'janela-correr-3-estore', name: 'Janela de correr (3 folhas) com estore', cat: 'janelas', mount: 'opening',
    tags: ['janela', 'correr', 'estore', 'persiana', 'caixilharia', 'alumínio', 'pvc'],
    snap: {group: 'opening', wallSide: '+Z exterior'},
    params: [num('width', 'Largura', 2.4, 1.5, 4.0), num('height', 'Altura (com caixa)', 1.4, 0.8, 2.6), num('sill', 'Peitoril (altura ao chão)', 0.9, 0, 1.6),
      num('depth', 'Espessura do caixilho', 0.07, 0.05, 0.12), ch('material', 'Caixilharia', ['Alumínio', 'PVC', 'Madeira']),
      ch('bars', 'Quadrículas (travessas por folha)', [0, 1, 2], 0), ch('shutterBox', 'Estore', ['Caixa monobloco', 'Sem estore']),
      num('closed', 'Estore descido (0–1)', 0.3, 0, 1, 0.05), ch('stoneSill', 'Peitoril de pedra', ['Sim', 'Não']),
      col('color', 'Cor do caixilho', C.white), col('color2', 'Cor do estore', C.shutter)],
    dims: p => { const L = winLayout(p); return {w: p.width, h: p.height, y0: p.sill, d: L.zFront - L.zBack, z0: L.zBack}; },
    make: p => {
      const g = new G(), w = p.width, h = p.height, s = p.sill, L = winLayout(p), fd = L.fd;
      const {fw, sw} = PROF[p.material], c = p.color;
      const yS = L.hasSill ? s + SILL_T : s;                 // o caixilho assenta no peitoril
      const yT = L.hasBox ? s + h - BOX_H : s + h;            // e fica por baixo da caixa
      if (L.hasSill) g.box(-w / 2, w / 2, s, s + SILL_T, L.zBack, L.zFront, C.stone);
      if (L.hasBox) {
        g.box(-w / 2, w / 2, yT, s + h, L.zBack, L.zBack + BOX_D, c);                 // caixa
        const gz0 = fd / 2, gz1 = fd / 2 + GUIDE;                                       // calhas laterais
        g.box(-w / 2, -w / 2 + GUIDE, yS, yT, gz0, gz1, C.guide);
        g.box(w / 2 - GUIDE, w / 2, yS, yT, gz0, gz1, C.guide);
        const drop = p.closed * (yT - yS);                                             // pano de lâminas
        if (drop > 0.02) {
          const zc = (gz0 + gz1) / 2, n = Math.max(1, Math.round(drop / 0.05)), lh = drop / n;
          for (let k = 0; k < n; k++) {
            const y1 = yT - k * lh, y0 = y1 - lh + 0.004;
            g.box(-w / 2 + GUIDE * 0.5, w / 2 - GUIDE * 0.5, y0, y1, zc - 0.006, zc + 0.006, p.color2);
          }
        }
      }
      // aro
      frame4(g, -w / 2 + (L.hasBox ? GUIDE : 0), w / 2 - (L.hasBox ? GUIDE : 0), yS, yT, -fd / 2, fd / 2, fw, c);
      const x0 = -w / 2 + (L.hasBox ? GUIDE : 0) + fw, x1 = w / 2 - (L.hasBox ? GUIDE : 0) - fw, y0 = yS + fw, y1 = yT - fw;
      // 3 folhas em 3 calhas, com sobreposição de 5 cm
      const ov = 0.05, lw = (x1 - x0 + 2 * ov) / 3, tz = (fd * 0.8) / 3;
      for (let k = 0; k < 3; k++) {
        const a = x0 + k * (lw - ov), za = -fd * 0.4 + k * tz;
        sash(g, a, a + lw, y0, y1, za + 0.002, za + tz - 0.002, sw, c, p.bars);
        // puxador de concha
        const hx = k === 0 ? a + 0.02 : a + lw - 0.035, ym = (y0 + y1) / 2, hl = Math.min(0.18, (y1 - y0) * 0.3);
        g.box(hx, hx + 0.015, ym - hl / 2, ym + hl / 2, za + tz - 0.002, Math.min(fd / 2, za + tz + 0.012), C.inox);
      }
      return {g, cut: {w, h, sill: s}};
    }
  });

  /* =====================================================================
     2) Escada em L paramétrica (com patamar, regra de Blondel e guarda)
     Constrói-se com a lança 1 ao longo de +X e a lança 2 ao longo de +Z e depois roda-se: a entrada fica virada
     para a frente (+Z), a lança 1 sobe para −Z e a lança 2 vira à direita (+X); «Esquerda» espelha em X.
     N.º de espelhos = ceil(altura / espelho máx.); cobertor = 0,63 − 2·espelho (limitado a 0,25–0,32).
     ===================================================================== */
  function stairLayout(p) {
    const H = p.height, n = Math.max(4, Math.ceil(H / p.maxRiser - 1e-9)), r = H / n;
    const g = Math.min(0.32, Math.max(0.25, 0.63 - 2 * r)), w = p.width;
    const f = p.landing === 'A meio' ? 0.5 : p.landing === 'Mais abaixo' ? 0.33 : 0.67;
    const treads = n - 2;                     // n espelhos: n1 degraus + patamar + n2 degraus + chegada
    const n1 = Math.max(1, Math.min(treads - 1, Math.round(treads * f))), n2 = treads - n1;
    const ext1 = n1 * g + w, ext2 = w + n2 * g;
    const guard = p.guard !== 'Sem guarda';
    return {H, n, r, g, w, n1, n2, ext1, ext2, guard, top: guard ? H + p.guardH : (n - 1) * r + (p.type === 'Degraus soltos' && n2 > 0 ? 0.21 : 0)};
  }
  def({
    id: 'escada-l', name: 'Escada em L (com patamar)', cat: 'estrutura', mount: 'floor',
    tags: ['escada', 'patamar', 'degraus', 'guarda', 'corrimão'], snap: {group: 'structure', toFloorAbove: true},
    params: [num('height', 'Altura entre pisos', 2.8, 1.5, 3.6), num('width', 'Largura da lança', 0.9, 0.7, 1.4),
      num('maxRiser', 'Espelho máximo', 0.18, 0.15, 0.2, 0.005), ch('landing', 'Patamar', ['A meio', 'Mais abaixo', 'Mais acima']),
      ch('turn', 'Viragem', ['Esquerda', 'Direita']), ch('type', 'Tipo', ['Maciça', 'Degraus soltos']),
      ch('guard', 'Guarda', ['Lado de fora', 'Dos dois lados', 'Sem guarda']), num('guardH', 'Altura da guarda', 1.0, 0.9, 1.2),
      col('color', 'Cor dos degraus', C.oak), col('color2', 'Cor da estrutura e guarda', C.dark)],
    dims: p => { const L = stairLayout(p); return {w: L.ext2, d: L.ext1, h: L.top}; },
    make: p => {
      const L = stairLayout(p), {r, g: t, w, n1, n2} = L, g = new G(), c = p.color, c2 = p.color2;
      const solid = p.type === 'Maciça', TT = 0.04, X1 = n1 * t;
      const tread = (x0, x1, z0, z1, top) => solid ? g.box(x0, x1, 0, top, z0, z1, c) : g.box(x0, x1, top - TT, top, z0, z1, c);
      for (let i = 0; i < n1; i++) tread(i * t, (i + 1) * t, 0, w, (i + 1) * r);
      tread(X1, X1 + w, 0, w, (n1 + 1) * r);                                         // patamar
      for (let j = 0; j < n2; j++) tread(X1, X1 + w, w + j * t, w + (j + 1) * t, (n1 + 2 + j) * r);
      if (!solid) {                                                                    // vigas (perfis inclinados)
        const S = 0.25, sb = 0.05;
        for (const z of [0, w - sb]) g.prism('z', [[0, 0], [X1, n1 * r], [X1, n1 * r + S - TT], [0, S - TT]], z, z + sb, c2);
        g.box(X1, X1 + w, (n1 + 1) * r - TT - 0.2, (n1 + 1) * r - TT, 0, w, c2);       // laje do patamar
        g.box(X1 + w - 0.1, X1 + w, 0, (n1 + 1) * r - TT - 0.2, 0, 0.1, c2);          // pilarete do patamar
        if (n2 > 0) for (const x of [X1, X1 + w - sb]) g.prism('x', [[w, (n1 + 1) * r - TT - 0.2], [w + n2 * t, (n1 + 1 + n2) * r], [w + n2 * t, (n1 + 1 + n2) * r + S - TT], [w, (n1 + 1) * r]], x, x + sb, c2);
      }
      if (L.guard) {
        const gh = p.guardH, hr = 0.05, ht = 0.04, b = 0.02, step = 0.11;          // vãos ≤ 9 cm (NP 4491)
        // lança 1 (ao longo de X), linha de bocel y = r·(1 + x/t)
        const rail1 = (z0) => {
          g.prism('z', [[0, r + gh - hr], [X1, (n1 + 1) * r + gh - hr], [X1, (n1 + 1) * r + gh], [0, r + gh]], z0, z0 + ht, c2);
          for (let x = 0.03; x < X1 - 0.01; x += step) {
            const i = Math.min(n1 - 1, Math.floor(x / t)), yb = solid ? (i + 1) * r : (i + 1) * r;
            g.box(x - b / 2, x + b / 2, yb, r * (1 + x / t) + gh - hr + 0.02, z0 + ht / 2 - b / 2, z0 + ht / 2 + b / 2, c2);
          }
        };
        const rail2 = (x0) => {
          if (n2 <= 0) return;
          const yA = (n1 + 2) * r, Z0 = w, Z1 = w + n2 * t;
          g.prism('x', [[Z0, yA + gh - hr], [Z1, yA + n2 * r + gh - hr], [Z1, yA + n2 * r + gh], [Z0, yA + gh]], x0, x0 + ht, c2);
          for (let z = Z0 + 0.03; z < Z1 - 0.01; z += step) {
            const j = Math.min(n2 - 1, Math.floor((z - Z0) / t));
            g.box(x0 + ht / 2 - b / 2, x0 + ht / 2 + b / 2, (n1 + 2 + j) * r, yA + (z - Z0) / t * r + gh - hr + 0.02, z - b / 2, z + b / 2, c2);
          }
        };
        const yP = (n1 + 1) * r;                                                       // guarda do patamar (horizontal)
        const landRail = () => {
          g.box(X1, X1 + w, yP + gh - hr, yP + gh, 0, ht, c2);
          g.box(X1 + w - ht, X1 + w, yP + gh - hr, yP + gh, ht, w, c2);
          for (let x = X1 + 0.03; x < X1 + w - ht; x += step) g.box(x - b / 2, x + b / 2, yP, yP + gh - hr + 0.01, ht / 2 - b / 2, ht / 2 + b / 2, c2);
          for (let z = ht + 0.07; z < w - 0.01; z += step) g.box(X1 + w - ht / 2 - b / 2, X1 + w - ht / 2 + b / 2, yP, yP + gh - hr + 0.01, z - b / 2, z + b / 2, c2);
        };
        rail1(0); landRail(); rail2(X1 + w - ht);
        if (p.guard === 'Dos dois lados') { rail1(w - ht); rail2(X1); }
      }
      // recentra: origem no centro da base; frente para +Z
      // roda 90°: a lança 1 sobe para −Z (entrada virada para a frente, +Z) e a lança 2 vira à direita (+X)
      for (const v of g.v) { const x = v[0]; v[0] = v[2]; v[2] = -x; }
      if (p.turn === 'Esquerda') g.mirrorX();
      const xs = g.v.map(v => v[0]), zs = g.v.map(v => v[2]);
      shift(g, -(Math.min(...xs) + Math.max(...xs)) / 2, 0, -(Math.min(...zs) + Math.max(...zs)) / 2);
      const f2 = v => v.toFixed(3).replace('.', ',');
      return {g, info: L.n + ' espelhos de ' + f2(L.r) + ' m · cobertor ' + f2(L.g) + ' m · 2e+c = ' + f2(2 * L.r + L.g) + ' m' + (L.r > 0.193 ? ' · ATENÇÃO: espelho acima de 0,193 m (RGEU)' : '')};
    }
  });

  /* =====================================================================
     3) Cozinha em L configurável (módulos de 60, canto 90×90, torre de frigorífico, tampo contínuo)
     Parede A ao longo de X (costas em −Z), parede B ao longo de Z (costas em −X). Canto em (−X, −Z).
     ===================================================================== */
  const PL = 0.1, FT = 0.02, CORNER = 0.9;
  function fillRun(len) {          // divide um troço em módulos: 60 cm + um módulo 30–60 ou um remate
    const mods = [];
    let n = Math.floor((len + 1e-9) / 0.6), rest = len - n * 0.6;
    for (let i = 0; i < n; i++) mods.push({w: 0.6});
    if (rest >= 0.3 - 1e-9) mods.push({w: rest}); else if (rest > 0.005) mods.push({w: rest, filler: true});
    return mods;
  }
  function kitchenLayout(p) {
    const tower = p.fridge !== 'Sem torre', endA = tower ? p.width - 0.6 : p.width;
    const modsA = fillRun(endA - CORNER), modsB = fillRun(p.depth - CORNER);
    const tagRun = (mods, wantSink, wantHob) => {
      const real = mods.map((m, i) => i).filter(i => !mods[i].filler && mods[i].w >= 0.6 - 1e-9);
      const mid = real[Math.floor(real.length / 2)];
      if (wantHob && mid != null) mods[mid].kind = 'hob';
      if (wantSink && mid != null) { mods[mid].kind = 'sink'; const nb = real.find(i => Math.abs(i - mid) === 1); if (nb != null) mods[nb].kind = 'dishwasher'; }
      mods.forEach(m => { if (m.filler) m.kind = 'filler'; else if (!m.kind) m.kind = 'doors'; });
      if (!wantHob && !wantSink && real.length) mods[real[0]].kind = 'drawers';
    };
    // a placa fica na parede A; se o lava-loiça também for na A, a placa passa para a B
    const sinkA = p.sink === 'Parede A';
    tagRun(modsA, sinkA, !sinkA);
    tagRun(modsB, !sinkA, sinkA);
    const has = k => modsA.concat(modsB).some(m => m.kind === k);
    return {modsA, modsB, tower, endA, hasSink: has('sink'), hasHob: has('hob')};
  }
  def({
    id: 'cozinha-l', name: 'Cozinha em L (configurável)', cat: 'cozinha', mount: 'floor',
    tags: ['cozinha', 'L', 'bancada', 'módulos', 'conjunto'], snap: {group: 'kitchen', corner: true, backToWall: true},
    params: [num('width', 'Comprimento parede A', 3.0, 1.8, 5.0), num('depth', 'Comprimento parede B', 2.2, 1.5, 4.0),
      num('counterH', 'Altura da bancada', 0.9, 0.85, 0.95), num('cabD', 'Profundidade dos módulos', 0.6, 0.55, 0.65),
      ch('fridge', 'Torre de frigorífico', ['No fim da parede A', 'Sem torre']), ch('uppers', 'Armários superiores', ['Sim', 'Não']),
      num('top', 'Topo das colunas e superiores', 2.15, 2.0, 2.4), ch('sink', 'Lava-loiça', ['Parede B', 'Parede A']),
      col('color', 'Cor das frentes', C.white), col('color2', 'Cor do tampo', '#7d7a74')],
    dims: p => { const K = kitchenLayout(p); return {w: p.width, d: p.depth, h: (p.uppers === 'Sim' || K.tower) ? p.top : p.counterH + (K.hasSink ? 0.3 : K.hasHob ? 0.009 : 0)}; },
    make: p => {
      const g = new G(), D = p.cabD, H = p.counterH, TT = 0.03, fc = p.color, tc = p.color2, hc = C.metal;
      const LA = p.width, LB = p.depth, tower = p.fridge !== 'Sem torre', endA = tower ? LA - 0.6 : LA;
      // put(eixo, a0, a1, y0, y1, d0, d1): a = ao longo da parede, d = distância à parede
      const put = (side, a0, a1, y0, y1, d0, d1, c) => side === 'A' ? g.box(a0, a1, y0, y1, d0, d1, c) : g.box(d0, d1, y0, y1, a0, a1, c);
      const vbar = (side, a, y0, y1, d) => put(side, a - 0.006, a + 0.006, y0, y1, d, d + 0.015, hc);
      const hbar = (side, a0, a1, y, d) => put(side, a0, a1, y - 0.006, y + 0.006, d, d + 0.015, hc);
      const yb = PL, yt = H - TT;
      function baseModule(side, a0, a1, kind) {
        const w = a1 - a0;
        put(side, a0, a1, 0, PL, 0, D - 0.06, C.dark);                                  // rodapé recuado
        put(side, a0, a1, yb, yt, 0, D - FT, '#e9e7e2');                                // caixa
        const f0 = D - FT, g2 = 0.002;
        if (kind === 'filler') { put(side, a0, a1, yb, yt, f0, D, fc); return; }
        if (kind === 'drawers' || kind === 'hob') {
          const hs = [0.18, 0.27, (yt - yb) - 0.45];
          let y = yt;
          for (const hh of hs) { put(side, a0 + g2, a1 - g2, y - hh + g2, y - g2, f0, D, fc); hbar(side, a0 + w * 0.3, a1 - w * 0.3, y - 0.04, D); y -= hh; }
        } else if (kind === 'dishwasher') {
          put(side, a0 + g2, a1 - g2, yb + g2, yt - g2, f0, D, fc); hbar(side, a0 + w * 0.3, a1 - w * 0.3, yt - 0.04, D);
        } else {
          const nd = w > 0.5 ? 2 : 1, dw = w / nd;
          for (let k = 0; k < nd; k++) {
            const b0 = a0 + k * dw + g2, b1 = a0 + (k + 1) * dw - g2;
            put(side, b0, b1, yb + g2, yt - g2, f0, D, fc);
            vbar(side, nd === 1 ? b1 - 0.035 : (k === 0 ? b1 - 0.035 : b0 + 0.035), yt - 0.2, yt - 0.04, D);
          }
        }
      }
      // canto 90×90 (caixa em L, duas portas nas faces interiores)
      g.prism('y', [[0, 0], [CORNER, 0], [CORNER, D - FT], [D - FT, D - FT], [D - FT, CORNER], [0, CORNER]], yb, yt, '#e9e7e2');
      g.prism('y', [[0, 0], [CORNER, 0], [CORNER, D - 0.06], [D - 0.06, D - 0.06], [D - 0.06, CORNER], [0, CORNER]], 0, PL, C.dark);
      put('A', D + 0.002, CORNER - 0.002, yb + 0.002, yt - 0.002, D - FT, D, fc); vbar('A', D + 0.04, yt - 0.2, yt - 0.04, D);
      put('B', D + 0.002, CORNER - 0.002, yb + 0.002, yt - 0.002, D - FT, D, fc);
      const {modsA, modsB} = kitchenLayout(p);
      const fixtures = [];
      for (const [side, mods] of [['A', modsA], ['B', modsB]]) {
        let a = CORNER;
        for (const m of mods) { baseModule(side, a, a + m.w, m.kind); if (m.kind === 'hob' || m.kind === 'sink') fixtures.push({side, a0: a, a1: a + m.w, kind: m.kind}); a += m.w; }
      }
      // tampo contínuo em L (2 cm de balanço)
      const DT = D + 0.02;
      g.prism('y', [[0, 0], [endA, 0], [endA, DT], [DT, DT], [DT, LB], [0, LB]], yt, H, tc);
      // placa e lava-loiça sobre o tampo
      for (const fx of fixtures) {
        const am = (fx.a0 + fx.a1) / 2, dm = DT / 2 + 0.02;
        if (fx.kind === 'hob') {
          put(fx.side, am - 0.29, am + 0.29, H, H + 0.006, dm - 0.25, dm + 0.25, C.black);
          for (const [da, dd] of [[-0.14, -0.11], [0.14, -0.11], [-0.14, 0.12], [0.14, 0.12]]) put(fx.side, am + da - 0.06, am + da + 0.06, H + 0.006, H + 0.009, dm + dd - 0.06, dm + dd + 0.06, '#555a60');
        } else {
          put(fx.side, am - 0.25, am + 0.25, H, H + 0.006, dm - 0.2, dm + 0.2, C.inox);
          put(fx.side, am - 0.21, am + 0.21, H + 0.006, H + 0.008, dm - 0.16, dm + 0.17, '#9ea3a8');
          put(fx.side, am - 0.015, am + 0.015, H, H + 0.3, 0.04, 0.07, C.inox);           // torneira
          put(fx.side, am - 0.012, am + 0.012, H + 0.27, H + 0.3, 0.07, 0.25, C.inox);
        }
      }
      // torre de frigorífico
      if (tower) {
        const a0 = endA, a1 = LA, top = p.top;
        put('A', a0, a1, 0, PL, 0, D - 0.06, C.dark);
        put('A', a0, a1, PL, top, 0, D - FT, '#e9e7e2');
        put('A', a0 + 0.002, a1 - 0.002, PL + 0.002, PL + 1.15, D - FT, D, fc);
        put('A', a0 + 0.002, a1 - 0.002, PL + 1.154, top - 0.42, D - FT, D, fc);
        put('A', a0 + 0.002, a1 - 0.002, top - 0.416, top - 0.002, D - FT, D, fc);
        vbar('A', a0 + 0.04, PL + 0.85, PL + 1.1, D); vbar('A', a0 + 0.04, PL + 1.2, PL + 1.45, D); vbar('A', a0 + 0.04, top - 0.2, top - 0.05, D);
      }
      // armários superiores (35 cm, base a 1,45 m ou 55 cm acima da bancada) e exaustor sobre a placa
      if (p.uppers === 'Sim') {
        const ub = H + 0.55, ut = p.top, UD = 0.35, hob = fixtures.find(f => f.kind === 'hob');
        const upRun = (side, s0, s1) => {
          const segs = [];
          if (hob && hob.side === side) { segs.push([s0, hob.a0], [hob.a1, s1]); } else segs.push([s0, s1]);
          for (const [a0, a1] of segs) {
            if (a1 - a0 < 0.15) continue;
            put(side, a0, a1, ub, ut, 0, UD - FT, '#e9e7e2');
            const n = Math.max(1, Math.round((a1 - a0) / 0.4)), dw = (a1 - a0) / n;
            for (let k = 0; k < n; k++) {
              const b0 = a0 + k * dw + 0.002, b1 = a0 + (k + 1) * dw - 0.002;
              put(side, b0, b1, ub + 0.002, ut - 0.002, UD - FT, UD, fc);
              vbar(side, k % 2 ? b0 + 0.035 : b1 - 0.035, ub + 0.04, ub + 0.2, UD);
            }
          }
        };
        upRun('A', 0, endA); upRun('B', UD, LB);
        if (hob) {
          const am = (hob.a0 + hob.a1) / 2;
          put(hob.side, am - 0.3, am + 0.3, H + 0.65, H + 0.72, 0, 0.5, C.inox);
          put(hob.side, am - 0.13, am + 0.13, H + 0.72, ut, 0, 0.25, C.inox);
        }
      }
      shift(g, -LA / 2, 0, -LB / 2);
      return {g, info: modsA.length + 1 + ' + ' + modsB.length + ' módulos' + (tower ? ' + torre' : '')};
    }
  });

  return {items, normalize};
});
