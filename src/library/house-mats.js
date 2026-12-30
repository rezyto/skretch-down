/* Skretch Down — materiais de telhados, lajes e escadas para a fábrica da mobília v2 (furn-matfactory.js), com os mesmos ids de
   src/render/materials.js. Aqui só está o que falta à biblioteca da mobília: cor, tamanho real do padrão e textura procedimental. */
(function (root) {
  'use strict';
  const FM = root.FurnMat; if (!FM || !FM.LIB) return; const L = FM.LIB;
  const add = (id, o) => { if (!L[id]) L[id] = Object.assign({kind: 'casa', rough: 0.85, tile: 1.6, tex: 'casa', tint: false}, o); };
  add('telha', {name: 'Telha', color: '#b9623f', a: '#c87350', b: '#97472c', draw: 'telha'});
  add('telha-preta', {name: 'Antracite', color: '#4b4c4f', a: '#5c5d61', b: '#3b3c3f', draw: 'telha'});
  add('ardosia', {name: 'Ardósia', color: '#4c5157', a: '#5a6067', b: '#3a3f45', draw: 'ardosia'});
  add('zinco', {name: 'Zinco', color: '#7f868b', a: '#939a9f', b: '#7b8287', draw: 'zinco', tile: 2});
  add('reboco', {name: 'Reboco', color: '#efeae0', tint: true, draw: 'reboco'}); add('tinta-branca', {name: 'Branco', color: '#f4f2ec', tint: true, tex: null});
  add('gravilha', {name: 'Godo', color: '#bab4a8', a: '#d3cdc1', b: '#8b857a', draw: 'godo', tile: 1}); add('tijoleira', {name: 'Tijoleira', color: '#b9704b', a: '#c17a53', b: '#a15a38', j: '#cbb9a2', draw: 'mosaico', n: 4, tile: 1.2});
  add('lajeta', {name: 'Lajeta', color: '#bdb9b0', a: '#c6c2b9', b: '#b3afa5', j: '#8a857b', draw: 'mosaico', n: 4, tile: 2}); add('marmore', Object.assign({}, L['marmore-branco'], {kind: 'casa', name: 'Mármore'}));
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), rnd = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const N = 512, C = {};
  function paint(m) {
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d'), I = cx.createImageData(N, N), a = hex(m.a || '#ffffff'), b = hex(m.b || '#e9e9e9'), j = hex(m.j || '#888888');
    const f = {
      // telha: canal arredondado, sombra na sobreposição de cada fiada, tom diferente de telha para telha (v desce para o beiral)
      telha: (u, v) => { const n = 8, r = 4, y = v * r, row = Math.floor(y), fy = y - row, x = u * n, c = Math.floor(x), fx = x - c, t = rnd(c % n, row % r), s = Math.sin(fx * Math.PI * 2) * 0.5 + 0.5; let k = mix(a, b, 0.15 + t * 0.55), z = 0.72 + 0.34 * s - (fx > 0.86 ? 0.16 : 0); z *= 0.94 + 0.1 * fy; if (fy < 0.07) z *= 0.5 + fy * 6; if (fy > 0.95) z *= 1.08; return k.map(q => q * z); },
      ardosia: (u, v) => { const r = 8, y = v * r, row = Math.floor(y), fy = y - row, x = u * 6 + (row % 2) * 0.5, c = Math.floor(x), fx = x - c, t = rnd(((c % 6) + 6) % 6, row), k = mix(a, b, t); let z = 0.95 + 0.1 * fy; if (fy < 0.08) z *= 0.6; if (fx < 0.03) z *= 0.62; return k.map(q => q * z); },
      zinco: (u, v, X, Y) => { const x = u * 4, fx = x - Math.floor(x), k = mix(a, b, 0.35 + 0.3 * rnd(Math.floor(x), 3) + 0.08 * rnd(X, 1)); const z = fx < 0.03 ? 1.22 : fx < 0.055 ? 0.62 : 1; return k.map(q => q * z); },
      reboco: (u, v, X, Y) => { const z = 0.975 + 0.035 * rnd(X, Y) - 0.02 * rnd(X >> 3, Y >> 3); return [255 * z, 255 * z, 255 * z]; },
      godo: (u, v, X, Y) => { const c = 10, x = X / c, y = Y / c, i = Math.floor(x), q = Math.floor(y); let d = 9, t = 0; for (let p = -1; p < 2; p++) for (let o = -1; o < 2; o++) { const P = Math.floor(N / c) + 1, gx = ((i + p) % P + P) % P, gy = ((q + o) % P + P) % P, e = Math.hypot(i + p + rnd(gx, gy) - x, q + o + rnd(gy, gx + 7) - y); if (e < d) { d = e; t = rnd(gx + 3, gy); } } return mix(a, b, t * 0.8).map(k => k * (1.08 - d * 0.5)); },
      mosaico: (u, v) => { const n = m.n || 4, x = u * n, y = v * n, i = Math.floor(x), q = Math.floor(y), fx = x - i, fy = y - q, w = 0.012; if (fx < w || fy < w) return j; return mix(a, b, rnd(i, q)); }
    }[m.draw];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = f((x + 0.5) / N, 1 - (y + 0.5) / N, x, y), i = (y * N + x) * 4; I.data[i] = Math.min(255, c[0]); I.data[i + 1] = Math.min(255, c[1]); I.data[i + 2] = Math.min(255, c[2]); I.data[i + 3] = 255; }
    cx.putImageData(I, 0, 0); return {map: cv, bump: null};
  }
  const tx0 = FM.textures, rd0 = FM.ready;
  FM.textures = id => { const m = L[id]; if (!m || !m.draw) return tx0(id); return C[id] || (C[id] = typeof document === 'undefined' ? {} : paint(m)); };
  if (rd0) FM.ready = id => L[id] && L[id].draw ? !!C[id] : rd0(id);
})(typeof window !== 'undefined' ? window : this);
