/* Skretch Down — biblioteca de materiais para mobília (protótipo).
   Cada material: tipo, cor base, rugosidade, metalicidade, tamanho real do padrão (tile, em metros),
   se aceita tingimento (tint) e o gerador procedimental da textura. Compatível com o pipeline PBR
   planeado (3d-realista.md §5): quando houver texturas ambientCG, troca-se só `tex` por ficheiros KTX2/WebP.
   No node só exporta a tabela; no browser também gera texturas (canvas) e miniaturas de amostra. */
(function (root, factory) {
  const M = factory();
  if (typeof module === 'object' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.FurnMat = M;
})(this, function () {
  'use strict';
  const LIB = {
    // madeiras (o veio segue o lado comprido da peça)
    'carvalho': {name: 'Carvalho', kind: 'madeira', color: '#c7a27a', rough: 0.55, tile: 1.2, tex: 'wood', dark: '#8f6a48', tint: false},
    'carvalho-claro': {name: 'Carvalho claro', kind: 'madeira', color: '#ddc6a4', rough: 0.6, tile: 1.2, tex: 'wood', dark: '#b39675', tint: false},
    'carvalho-fumado': {name: 'Carvalho fumado', kind: 'madeira', color: '#6b5442', rough: 0.55, tile: 1.2, tex: 'wood', dark: '#3f2f24', tint: false},
    'nogueira': {name: 'Nogueira', kind: 'madeira', color: '#6f4b33', rough: 0.5, tile: 1.2, tex: 'wood', dark: '#4a3122', tint: false},
    'pinho': {name: 'Pinho', kind: 'madeira', color: '#e2c491', rough: 0.6, tile: 1.0, tex: 'wood', dark: '#b88f55', tint: false, knots: true},
    // lacados (cor livre)
    'lacado': {name: 'Lacado mate', kind: 'lacado', color: '#f1f0ec', rough: 0.42, tile: 1, tex: 'lacquer', tint: true},
    'lacado-brilho': {name: 'Lacado brilho', kind: 'lacado', color: '#f1f0ec', rough: 0.12, tile: 1, tex: 'lacquer', tint: true},
    'melamina': {name: 'Melamina', kind: 'lacado', color: '#efefec', rough: 0.5, tile: 1, tex: 'lacquer', tint: true},
    // metais
    'metal-preto': {name: 'Metal preto', kind: 'metal', color: '#232427', rough: 0.45, metal: 0.55, tile: 0.5, tex: 'powder', tint: false},
    'inox': {name: 'Inox escovado', kind: 'metal', color: '#c5c8cc', rough: 0.32, metal: 1, tile: 0.3, tex: 'brushed', tint: false},
    'inox-escuro': {name: 'Inox (sombra)', kind: 'metal', color: '#8c9196', rough: 0.4, metal: 1, tile: 0.3, tex: 'brushed', tint: false},
    'latao': {name: 'Latão', kind: 'metal', color: '#c7a25c', rough: 0.3, metal: 1, tile: 0.3, tex: 'brushed', tint: false},
    'aluminio': {name: 'Alumínio', kind: 'metal', color: '#b9bcc0', rough: 0.4, metal: 1, tile: 0.3, tex: 'brushed', tint: false},
    // vidros
    'vidro': {name: 'Vidro', kind: 'vidro', color: '#dfeff2', rough: 0.05, tile: 1, tex: null, opacity: 0.28, tint: true},
    'vidro-fumado': {name: 'Vidro fumado', kind: 'vidro', color: '#5b5e62', rough: 0.05, tile: 1, tex: null, opacity: 0.55, tint: false},
    'vidro-preto': {name: 'Vidro preto', kind: 'vidro', color: '#111214', rough: 0.06, tile: 1, tex: null, tint: false},
    'vidro-zona': {name: 'Zona da placa', kind: 'vidro', color: '#2c2e33', rough: 0.25, tile: 1, tex: null, tint: false},
    // tecidos e pele (cor livre)
    'linho': {name: 'Linho', kind: 'tecido', color: '#b9b2a6', rough: 0.92, tile: 0.14, tex: 'linen', tint: true},
    'boucle': {name: 'Bouclé', kind: 'tecido', color: '#e8e2d6', rough: 0.98, tile: 0.12, tex: 'boucle', tint: true},
    'veludo': {name: 'Veludo', kind: 'tecido', color: '#5a6b5b', rough: 0.75, tile: 0.25, tex: 'velvet', tint: true},
    'pele': {name: 'Pele', kind: 'tecido', color: '#7b4a2e', rough: 0.48, tile: 0.25, tex: 'leather', tint: true},
    // pedras
    'marmore-branco': {name: 'Mármore branco', kind: 'pedra', color: '#eeece8', rough: 0.18, tile: 1.2, tex: 'marble', tint: false},
    'marmore-verde': {name: 'Mármore verde', kind: 'pedra', color: '#2f4a3e', rough: 0.15, tile: 1.2, tex: 'marble', tint: false, vein: '#cfd8cf'},
    'quartzo-branco': {name: 'Quartzo branco', kind: 'pedra', color: '#efede8', rough: 0.22, tile: 0.6, tex: 'quartz', tint: false},
    'granito-preto': {name: 'Granito preto', kind: 'pedra', color: '#26272a', rough: 0.2, tile: 0.6, tex: 'quartz', tint: false},
    'betao': {name: 'Microcimento', kind: 'pedra', color: '#a8a49c', rough: 0.8, tile: 1.5, tex: 'concrete', tint: true},
    // especiais
    'led': {name: 'LED', kind: 'luz', color: '#fff1d6', rough: 1, tile: 1, tex: null, emissive: '#ffd9a0', tint: false}
  };
  const GROUPS = [
    {id: 'madeira', name: 'Madeiras'}, {id: 'lacado', name: 'Lacados'}, {id: 'tecido', name: 'Tecidos e pele'},
    {id: 'metal', name: 'Metais'}, {id: 'pedra', name: 'Pedras'}, {id: 'vidro', name: 'Vidros'}
  ];
  // paleta de lacados/tecidos com nome (pt-PT), para o seletor de cor
  const TINTS = [
    {name: 'Branco giz', c: '#f1f0ec'}, {name: 'Areia', c: '#ddd2bf'}, {name: 'Pedra', c: '#b9b2a6'}, {name: 'Verde salva', c: '#7f8b74'},
    {name: 'Verde garrafa', c: '#2f4a3e'}, {name: 'Azul petróleo', c: '#2d4b5a'}, {name: 'Azul ganga', c: '#4f6a8a'}, {name: 'Terracota', c: '#b06a3b'},
    {name: 'Mostarda', c: '#c79a3a'}, {name: 'Rosa velho', c: '#c49a92'}, {name: 'Grafite', c: '#3a3d42'}, {name: 'Preto', c: '#1d1e20'}
  ];

  /* ---------- texturas procedimentais (browser) ---------- */
  function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  // ruído de valor periódico (tileável) com período P células
  function vnoise(x, y, Px, Py, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const mx = a => ((a % Px) + Px) % Px, my = a => ((a % Py) + Py) % Py;
    const a = hash(mx(xi), my(yi), s), b = hash(mx(xi + 1), my(yi), s), c = hash(mx(xi), my(yi + 1), s), d = hash(mx(xi + 1), my(yi + 1), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // ruído fractal tileável em [0,1]²: ax/ay células inteiras por eixo (anisotrópico → fibras, veio)
  function fbm(u, v, ax, ay, s, oct) { let t = 0, amp = 0.5, f = 1, n = 0; for (let o = 0; o < (oct || 4); o++) { t += amp * vnoise(u * ax * f, v * ay * f, ax * f, ay * f, s + o); n += amp; amp *= 0.5; f *= 2; } return t / n; }
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  const CACHE = {};
  // devolve {map, bump} como canvas 512×512 (o veio da madeira corre ao longo de u)
  function textures(id) {
    if (CACHE[id]) return CACHE[id];
    const m = LIB[id]; if (!m || !m.tex || typeof document === 'undefined') return (CACHE[id] = {});
    const N = m.tex === 'linen' || m.tex === 'boucle' ? 256 : 512;
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const bc = document.createElement('canvas'); bc.width = bc.height = N;
    const cx = cv.getContext('2d'), bx = bc.getContext('2d');
    const img = cx.createImageData(N, N), bmp = bx.createImageData(N, N);
    const base = hex(m.color), dark = hex(m.dark || '#000000'), white = [255, 255, 255];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N; let col, h = 0.5;
      switch (m.tex) {
        case 'wood': {
          // folheado de veio direito: linhas de lenho tardio quase paralelas a u, ligeiramente onduladas,
          // fibras finas e variação larga de tom (como uma tábua real); o veio corre ao longo de u
          const w = fbm(u, v, 2, 3, 7, 4), wide = fbm(u, v, 1.0, 2, 19, 3);
          const ph = v * 18 + w * 1.3 + Math.sin(u * Math.PI * 2) * 0.12;
          const ring = Math.pow(0.5 + 0.5 * Math.sin(ph * Math.PI * 2), 5);
          const fib = fbm(u, v, 3, 220, 5, 2);
          let t = ring * 0.26 + (fib - 0.5) * 0.16 + (wide - 0.5) * 0.4 + 0.12;
          if (m.knots) { const k = fbm(u, v, 3, 3, 11, 2); if (k > 0.74) t += (k - 0.74) * 2.5; }
          t = Math.max(0, Math.min(1, t));
          col = mix(base, dark, t); h = 1 - ring; break;
        }
        case 'lacquer': { const n = fbm(u, v, 8, 8, 5, 3); col = mix(white, [236, 236, 236], n * 0.5); h = n; break; }
        case 'powder': { const n = hash(x, y, 9); col = mix(base, [60, 60, 64], n * 0.25); h = n; break; }
        case 'brushed': { const n = fbm(u, v, 2, 160, 4, 3); col = mix(base, white, (n - 0.5) * 0.35 + 0.1); h = n; break; }
        case 'linen': {
          const wx = Math.sin(u * N * Math.PI * 0.5) * 0.5 + 0.5, wy = Math.sin(v * N * Math.PI * 0.5) * 0.5 + 0.5;
          const slub = fbm(u, v, 6, 40, 2, 3), slub2 = fbm(u, v, 40, 6, 8, 3);
          const t = ((x + y) % 4 < 2 ? wx : wy) * 0.5 + slub * 0.3 + slub2 * 0.3;
          col = mix([255, 255, 255], [196, 196, 196], t); h = t; break;
        }
        case 'boucle': { const n = fbm(u, v, 32, 32, 6, 3), d = hash(x >> 1, y >> 1, 3); const t = n * 0.7 + d * 0.3; col = mix([255, 255, 255], [190, 188, 182], t); h = 1 - t; break; }
        case 'velvet': { const n = fbm(u, v, 3, 3, 6, 4), d = hash(x, y, 2); col = mix([255, 255, 255], [205, 205, 205], n * 0.7 + d * 0.08); h = n; break; }
        case 'leather': {
          const n = fbm(u, v, 14, 14, 4, 2), cell = Math.abs(fbm(u, v, 28, 28, 9, 1) - 0.5) * 2;
          col = mix([255, 255, 255], [200, 196, 192], n * 0.4 + (cell < 0.12 ? 0.3 : 0)); h = cell; break;
        }
        case 'marble': {
          const n = fbm(u, v, 3, 3, 21, 5);
          const vein = Math.pow(1 - Math.abs(Math.sin((u * 2 + v * 1 + n * 2.6) * Math.PI)), 14);
          const vein2 = Math.pow(1 - Math.abs(Math.sin((u * 5 - v * 3 + n * 4) * Math.PI)), 30) * 0.5;
          const vc = m.vein ? hex(m.vein) : [128, 126, 124];
          col = mix(mix(base, [225, 222, 218], n * 0.4), vc, Math.min(1, vein * 0.6 + vein2)); h = 0.5; break;
        }
        case 'quartz': { const n = fbm(u, v, 6, 6, 13, 3), s = hash(x, y, 5); const dk = m.color < '#5' ? [70, 72, 76] : [170, 166, 160]; col = mix(base, dk, (s > 0.985 ? 0.6 : 0) + n * 0.12); h = 0.5; break; }
        case 'concrete': { const n = fbm(u, v, 5, 5, 17, 5), s = hash(x, y, 1); col = mix([255, 255, 255], [200, 198, 194], n * 0.8 + (s > 0.993 ? 0.4 : 0)); h = n; break; }
        default: col = base;
      }
      const k = (y * N + x) * 4;
      img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
      const hb = Math.round(Math.max(0, Math.min(1, h)) * 255); bmp.data[k] = bmp.data[k + 1] = bmp.data[k + 2] = hb; bmp.data[k + 3] = 255;
    }
    cx.putImageData(img, 0, 0); bx.putImageData(bmp, 0, 0);
    return (CACHE[id] = {map: cv, bump: bc});
  }
  // a cor final de uma ranhura (para o renderizador «Esboço» atual: f.c)
  function flatColor(slot) {
    const m = LIB[slot.mat] || LIB.lacado;
    return slot.tint && m.tint ? slot.tint : m.color;
  }
  // miniatura redonda de amostra (dataURL), com sombreado esférico suave
  function swatch(id, tint, size) {
    size = size || 96; const m = LIB[id]; if (typeof document === 'undefined' || !m) return '';
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
    const t = textures(id);
    x.save(); x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.clip();
    if (t.map) { x.drawImage(t.map, 0, 0, t.map.width * (m.kind === 'tecido' ? 0.35 : 0.6), t.map.height * (m.kind === 'tecido' ? 0.35 : 0.6), 0, 0, size, size); } else { x.fillStyle = m.color; x.fillRect(0, 0, size, size); }
    if (m.tint && tint) { x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, size, size); x.globalCompositeOperation = 'source-over'; }
    else if (m.tint && !t.map) { x.fillStyle = m.color; x.fillRect(0, 0, size, size); }
    else if (m.tint) { x.globalCompositeOperation = 'multiply'; x.fillStyle = m.color; x.fillRect(0, 0, size, size); x.globalCompositeOperation = 'source-over'; }
    const g = x.createRadialGradient(size * 0.34, size * 0.3, size * 0.05, size / 2, size / 2, size * 0.62);
    const gloss = m.kind === 'metal' || m.kind === 'vidro' || m.rough < 0.3 ? 0.55 : 0.28;
    g.addColorStop(0, 'rgba(255,255,255,' + gloss + ')'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)');
    x.fillStyle = g; x.fillRect(0, 0, size, size); x.restore();
    return c.toDataURL();
  }
  // já gerada? (a fábrica de materiais gera as que faltam fora do fotograma)
  const ready = id => !!CACHE[id];
  return {LIB, GROUPS, TINTS, textures, flatColor, swatch, ready};
});
