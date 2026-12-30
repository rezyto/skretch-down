/* Skretch Down — materiais da rua e do jardim para a cena da app (estilo «Esboço»): texturas desenhadas em canvas, à medida real,
   e o atlas de folhas da vegetação (exterior-veg.js). No «Realista» quem manda é o src/render, pelo userData.matId de cada malha.
   Funciona no Three r128 e no r182. window.ExtMats. */
(function (root) {
  'use strict';
  const T = () => root.THREE, cache = new Map();
  let seed = 1; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), rr = (a, b) => a + (b - a) * R();
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }, rgb = (h, k, a) => { const c = hex(h); return 'rgba(' + c.map(x => Math.max(0, Math.min(255, Math.round(x * k)))).join(',') + ',' + (a == null ? 1 : a) + ')'; };
  const cnv = (n, m) => { const c = document.createElement('canvas'); c.width = n; c.height = m || n; return c; };
  // desenha de forma repetível: o que passa a borda aparece do outro lado
  const wrap = (x, n, px, py, r, fn) => { for (const dx of [0, -n, n]) for (const dy of [0, -n, n]) if (px + dx > -r && px + dx < n + r && py + dy > -r && py + dy < n + r) { x.save(); x.translate(px + dx, py + dy); fn(); x.restore(); } };
  const speck = (x, n, k, a, b, r0, r1, al) => { for (let i = 0; i < k; i++) { const r = rr(r0, r1); x.fillStyle = R() < 0.5 ? rgb(a, rr(0.92, 1.08), al) : rgb(b, rr(0.92, 1.08), al); wrap(x, n, R() * n, R() * n, r + 1, () => { x.beginPath(); x.ellipse(0, 0, r, r * rr(0.6, 1), R() * 3, 0, 7); x.fill(); }); } };
  const stone = (x, w, h, c, j) => { const q = Math.min(w, h) * j, f = () => rr(-q, q); x.beginPath(); x.moveTo(-w / 2 + f(), -h / 2 + f()); x.lineTo(w / 2 + f(), -h / 2 + f()); x.lineTo(w / 2 + f(), h / 2 + f()); x.lineTo(-w / 2 + f(), h / 2 + f()); x.closePath(); x.fillStyle = c; x.fill(); };
  function cobble(x, n, k, dark) { x.fillStyle = '#a39d90'; x.fillRect(0, 0, n, n); const s = n / k; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const px = (i + 0.5 + (j % 2) * 0.5) * s, py = (j + 0.5) * s, d = dark && dark((px % n) / n, py / n); const c = d ? rgb('#5a5b5e', rr(0.85, 1.15)) : rgb('#e4e0d5', rr(0.93, 1.05)); wrap(x, n, px + rr(-1, 1), py + rr(-1, 1), s, () => { x.rotate(rr(-0.12, 0.12)); stone(x, s * 0.88, s * 0.86, c, 0.09); }); } }
  // tile = lado do desenho em metros
  const DRAW = {
    relva: [2, 512, (x, n) => { x.fillStyle = '#86a75a'; x.fillRect(0, 0, n, n); speck(x, n, 60, '#7d9f52', '#92b264', 30, 70, 0.18); x.lineCap = 'round'; for (let i = 0; i < 5200; i++) { x.strokeStyle = R() < 0.5 ? rgb('#6f9147', rr(0.9, 1.1), 0.55) : rgb('#a3c274', rr(0.9, 1.08), 0.5); x.lineWidth = rr(0.8, 1.6); const l = rr(4, 11), a = rr(-1.9, -1.2); wrap(x, n, R() * n, R() * n, 12, () => { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.stroke(); }); } }],
    calcada: [1.2, 512, (x, n) => cobble(x, n, 16)],
    ondas: [2.4, 512, (x, n) => cobble(x, n, 30, (u, v) => { const w = 0.11 * Math.sin(u * Math.PI * 4), q = ((v * 2 + w * 2) % 1 + 1) % 1; return q > 0.22 && q < 0.6; })],
    deck: [2.24, 512, (x, n) => { const k = 16, h = n / k; for (let j = 0; j < k; j++) { const f = rr(0.9, 1.08); x.fillStyle = rgb('#b0835a', f); x.fillRect(0, j * h, n, h); for (let i = 0; i < 26; i++) { x.strokeStyle = rgb('#7d5636', f, rr(0.06, 0.2)); x.lineWidth = rr(0.5, 1.4); const y = j * h + rr(2, h - 2); x.beginPath(); x.moveTo(0, y); x.lineTo(n, y); x.stroke(); } x.fillStyle = 'rgba(52,34,20,.75)'; x.fillRect(0, j * h, n, 2.4); } }],
    gravilha: [1, 512, (x, n) => { x.fillStyle = '#a79f8f'; x.fillRect(0, 0, n, n); for (let i = 0; i < 2600; i++) { const r = rr(4, 9), c = ['#d8d1c2', '#c6bdab', '#e4ded2', '#b0a692', '#cfc3b0'][i % 5]; wrap(x, n, R() * n, R() * n, 12, () => { x.rotate(R() * 3); x.fillStyle = 'rgba(70,62,50,.35)'; x.beginPath(); x.ellipse(0.9, 1.4, r, r * 0.72, 0, 0, 7); x.fill(); x.fillStyle = rgb(c, rr(0.93, 1.06)); x.beginPath(); x.ellipse(0, 0, r, r * 0.72, 0, 0, 7); x.fill(); }); } }],
    betao: [2.4, 256, (x, n) => { x.fillStyle = '#c1beb7'; x.fillRect(0, 0, n, n); speck(x, n, 90, '#b6b3ac', '#cbc8c1', 14, 40, 0.16); speck(x, n, 500, '#a9a69f', '#d3d0ca', 0.5, 1.2, 0.5); }],
    asfalto: [1.6, 256, (x, n) => { x.fillStyle = '#5b5d61'; x.fillRect(0, 0, n, n); speck(x, n, 4200, '#46484c', '#787a7e', 0.6, 1.5, 0.75); }],
    terra: [1.6, 256, (x, n) => { x.fillStyle = '#ab8867'; x.fillRect(0, 0, n, n); speck(x, n, 60, '#9b795a', '#b99674', 12, 34, 0.2); speck(x, n, 1500, '#84664a', '#c9a888', 0.6, 2.2, 0.55); }],
    corte: [1.6, 256, (x, n) => { x.fillStyle = '#9c7a5a'; x.fillRect(0, 0, n, n); speck(x, n, 900, '#7d6046', '#b8977a', 0.7, 3, 0.5); }],
    canteiro: [1, 256, (x, n) => { x.fillStyle = '#5a4233'; x.fillRect(0, 0, n, n); for (let i = 0; i < 1300; i++) { const c = ['#7d5a44', '#93694c', '#6a4b39', '#a37a58'][i % 4]; wrap(x, n, R() * n, R() * n, 12, () => { x.rotate(R() * 3); x.fillStyle = rgb(c, rr(0.85, 1.1)); x.fillRect(-rr(3, 8), -rr(1.2, 3), rr(6, 15), rr(2.4, 5)); }); } }],
    lajeta: [2, 256, (x, n) => { const k = 4, s = n / k; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { x.fillStyle = rgb('#d0c9bb', rr(0.95, 1.04)); x.fillRect(i * s, j * s, s, s); } speck(x, n, 700, '#bdb6a8', '#ddd7ca', 0.6, 1.6, 0.5); x.fillStyle = '#978f80'; for (let i = 0; i < k; i++) { x.fillRect(i * s, 0, 2.4, n); x.fillRect(0, i * s, n, 2.4); } }],
    pedra: [1, 256, (x, n) => { x.fillStyle = '#d6cfc1'; x.fillRect(0, 0, n, n); speck(x, n, 700, '#c4bcab', '#e6e0d4', 0.7, 2.4, 0.5); }],
    reboco: [1.2, 256, (x, n) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, n, n); speck(x, n, 2600, '#f1f1f1', '#fdfdfd', 0.7, 1.8, 0.8); speck(x, n, 260, '#e6e6e6', '#ececec', 0.6, 1.4, 0.6); }, true],
    'madeira-ext': [1.2, 512, (x, n) => { x.fillStyle = '#b58a60'; x.fillRect(0, 0, n, n); for (let i = 0; i < 420; i++) { const y = R() * n, a = rr(1, 4), p = Math.floor(rr(1, 3)), f = R() * 6; x.strokeStyle = R() < 0.6 ? rgb('#8a6240', rr(0.9, 1.1), rr(0.08, 0.3)) : rgb('#d0a77c', 1, rr(0.1, 0.25)); x.lineWidth = rr(0.6, 2.2); x.beginPath(); for (let q = 0; q <= n; q += 16) x.lineTo(q, y + Math.sin(q / n * Math.PI * 2 * p + f) * a); x.stroke(); } }, true],
    rede: [0.4, 128, (x, n) => { x.clearRect(0, 0, n, n); x.strokeStyle = '#5b7d63'; x.lineWidth = 3.4; const k = 8, s = n / k; for (let i = -k; i <= 2 * k; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s + n, n); x.stroke(); x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s - n, n); x.stroke(); } }],
    sebe: [0.9, 512, (x, n) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, n, n); x.fillStyle = '#6d7d55'; x.fillRect(0, 0, n, n); for (let i = 0; i < 2600; i++) { const v = i / 2600, r = rr(9, 17); wrap(x, n, R() * n, R() * n, 20, () => { x.rotate(R() * 6.28); const c = v < 0.35 ? '#5d7a3e' : R() < 0.5 ? '#86a856' : '#a4c26c'; x.fillStyle = rgb(c, rr(0.86, 1.08)); x.beginPath(); x.moveTo(-r, 0); x.quadraticCurveTo(0, -r * 0.62, r, 0); x.quadraticCurveTo(0, r * 0.62, -r, 0); x.fill(); x.strokeStyle = 'rgba(40,60,24,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-r, 0); x.lineTo(r, 0); x.stroke(); }); } }],
    agua: [3, 512, (x, n) => { x.fillStyle = '#8fd0dc'; x.fillRect(0, 0, n, n); x.lineCap = 'round'; for (let i = 0; i < 150; i++) { const r = rr(20, 52); x.strokeStyle = 'rgba(255,255,255,' + rr(0.12, 0.42) + ')'; x.lineWidth = rr(1, 3.6); wrap(x, n, R() * n, R() * n, 80, () => { x.beginPath(); const k = 6, f = []; for (let q = 0; q < k; q++) f.push([Math.cos(q / k * 6.283) * r * rr(0.7, 1.2), Math.sin(q / k * 6.283) * r * rr(0.6, 1.1)]); f.forEach((p, q) => { const z = f[(q + 1) % k], m = [(p[0] + z[0]) / 2, (p[1] + z[1]) / 2]; q ? x.quadraticCurveTo(p[0], p[1], m[0], m[1]) : x.moveTo(m[0], m[1]); }); x.quadraticCurveTo(f[0][0], f[0][1], (f[0][0] + f[1][0]) / 2, (f[0][1] + f[1][1]) / 2); x.stroke(); }); } }]
  };
  const pastilha = c => [0.6, 256, (x, n) => { x.fillStyle = 'rgba(255,255,255,1)'; x.fillRect(0, 0, n, n); const k = 12, s = n / k; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { x.fillStyle = rgb(c, rr(0.92, 1.07)); x.fillRect(i * s + 0.8, j * s + 0.8, s - 1.6, s - 1.6); } }];
  Object.assign(DRAW, {'p-azulejo': pastilha('#a6dbe8'), 'p-verde': pastilha('#b0dccb'), 'p-areia': pastilha('#e2d7be'), 'p-escuro': pastilha('#4a8fb0'), 'p-friso': pastilha('#3d7fa6')});
  // nomes em src/render/materials.js (Realista)
  const MATID = {ondas: 'calcada', canteiro: 'casca', corte: 'terra', 'madeira-ext': 'ripado', 'p-azulejo': 'pastilha', 'p-verde': 'pastilha', 'p-areia': 'pastilha', 'p-escuro': 'pastilha', 'p-friso': 'pastilha', sebe: null, rede: null, 'metal-verde': 'metal-preto', reboco: 'reboco'};
  const FLAT = {'metal-preto': ['#2b2c2f', 0.35], 'metal-verde': ['#3d6148', 0.2], inox: ['#c3c7cb', 0.7]};
  function tex(id) {
    const k = 't' + id; if (cache.has(k)) return cache.get(k); const D = DRAW[id]; if (!D) return null; seed = 11 + id.length * 977 + id.charCodeAt(0) * 31;
    const c = cnv(D[1]); D[2](c.getContext('2d'), D[1]); const Q = T(), t = new Q.CanvasTexture(c); t.wrapS = t.wrapT = Q.RepeatWrapping; t.anisotropy = 4; t.repeat.set(1 / D[0], 1 / D[0]); cache.set(k, t); return t;
  }
  // material da cena para uma malha do terreno
  function material(mat, tint) {
    const k = 'm' + mat + (tint || ''); if (cache.has(k)) return cache.get(k); const Q = T(), base = {side: Q.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1}; let m;
    if (FLAT[mat]) m = new Q.MeshPhongMaterial(Object.assign(base, {color: new Q.Color(FLAT[mat][0]), shininess: 40, specular: new Q.Color('#ffffff').multiplyScalar(FLAT[mat][1] * 0.4)}));
    else if (mat === 'agua') m = new Q.MeshPhongMaterial({map: tex('agua'), color: 0xffffff, transparent: true, opacity: 0.62, shininess: 120, specular: new Q.Color('#ffffff').multiplyScalar(0.35), depthWrite: false});
    else if (mat === 'rede') m = new Q.MeshLambertMaterial({map: tex('rede'), side: Q.DoubleSide, alphaTest: 0.35});
    else { m = new Q.MeshLambertMaterial(Object.assign(base, {map: tex(mat) || null, color: new Q.Color(tint && mat !== 'madeira-ext' && mat !== 'sebe' ? tint : '#ffffff')})); if (tint && (mat === 'madeira-ext' || mat === 'sebe')) m.color.set(tint).lerp(new Q.Color('#ffffff'), 0.25); }
    m.name = mat; m.userData.site = true; if (mat === 'agua') m.userData.world = true;   /* é do mundo: o «Realista» também a desenha */ cache.set(k, m); return m;
  }
  const matId = mat => (mat in MATID ? MATID[mat] : mat);

  /* ================= atlas de folhas (4 × 4 células de 256 px, quase cinzentas: a cor vem dos vértices) ================= */
  function leaf(x, l, w, c, vein) { x.fillStyle = c; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.25, -w, l * 0.7, -w * 0.9, l, 0); x.bezierCurveTo(l * 0.7, w * 0.9, l * 0.25, w, 0, 0); x.fill(); if (vein) { x.strokeStyle = vein; x.lineWidth = 1.4; x.beginPath(); x.moveTo(2, 0); x.lineTo(l * 0.9, 0); x.stroke(); } }
  const g = (k, a) => { const v = Math.round(255 * Math.min(1, k)); return 'rgba(' + v + ',' + v + ',' + Math.round(v * 0.96) + ',' + (a == null ? 1 : a) + ')'; };
  const sprig = (x, n, l, w, spread, f) => { for (let i = 0; i < n; i++) { x.save(); const t = i / n; x.translate(128 + (R() - 0.5) * spread * 2, 128 + (R() - 0.5) * spread * 2); x.rotate(R() * 6.283); x.translate(-l * 0.4, 0); leaf(x, l * rr(0.75, 1.1), w * rr(0.8, 1.15), g(rr(0.62, 0.8) + t * 0.24), g(0.62, 0.7)); if (f) f(); x.restore(); } };
  const CELL = [
    x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); },
    x => sprig(x, 24, 78, 21, 78), x => sprig(x, 46, 62, 7.5, 88),
    x => { x.lineCap = 'round'; for (let k = 0; k < 15; k++) { const cx = rr(46, 210), cy = rr(46, 210); for (let i = 0; i < 34; i++) { const a = R() * 6.283, l = rr(20, 46); x.strokeStyle = g(rr(0.6, 0.72) + k / 15 * 0.28); x.lineWidth = rr(2, 3.6); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); x.stroke(); } } },
    x => { x.lineCap = 'round'; for (let k = 0; k < 13; k++) { const bx = rr(60, 196), lean = (bx - 128) * 0.35, h = rr(130, 235); for (let i = 0; i < 26; i++) { const t = i / 26, y = 250 - h * t, px = bx + lean * t, w = 27 * (1 - t * 0.8); for (const s of [-1, 1]) { x.strokeStyle = g(rr(0.58, 0.98)); x.lineWidth = rr(4, 7); x.beginPath(); x.moveTo(px, y); x.lineTo(px + s * w * rr(0.6, 1), y - rr(10, 20)); x.stroke(); } } } },
    x => { x.save(); x.translate(128, 246); const n = 19; for (let i = 0; i < n; i++) { x.save(); x.rotate(-Math.PI / 2 + (i / (n - 1) - 0.5) * 2.5); leaf(x, 232 * (1 - Math.abs(i / (n - 1) - 0.5) * 0.35), 13, g(rr(0.72, 1)), g(0.6, 0.6)); x.restore(); } x.restore(); },
    x => { x.lineCap = 'round'; for (let i = 0; i < 46; i++) { const b = rr(70, 186), t = b + (b - 128) * rr(0.5, 1.4) + rr(-14, 14), h = rr(110, 246); x.fillStyle = g(rr(0.66, 1)); x.beginPath(); x.moveTo(b - 4, 256); x.quadraticCurveTo(b, 256 - h * 0.6, t, 256 - h); x.quadraticCurveTo(b + 7, 256 - h * 0.55, b + 5, 256); x.fill(); } },
    x => { for (const [bx, k] of [[70, 0.86], [128, 1], [188, 0.8], [100, 0.7], [160, 0.74]]) { const top = 256 - 246 * k; x.strokeStyle = g(0.78); x.lineWidth = 4; x.beginPath(); x.moveTo(128 + (bx - 128) * 0.5, 256); x.lineTo(bx, top + 90); x.stroke(); for (let i = 0; i < 62; i++) { const t = R(); x.fillStyle = g(rr(0.7, 1)); x.beginPath(); x.ellipse(bx + rr(-1, 1) * 17 * (1 - t * 0.6), top + 100 * (1 - t) + 4, 6.4, 8, 0, 0, 7); x.fill(); } } },
    x => { for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i / 90) * 104, px = 128 + Math.cos(a) * r, py = 128 + Math.sin(a) * r; x.save(); x.translate(px, py); x.rotate(R() * 6); for (let q = 0; q < 4; q++) { x.rotate(Math.PI / 2); x.fillStyle = g(rr(0.8, 1)); x.beginPath(); x.ellipse(9, 0, 10, 8, 0, 0, 7); x.fill(); } x.fillStyle = g(0.7); x.beginPath(); x.arc(0, 0, 2.6, 0, 7); x.fill(); x.restore(); } },
    x => { x.translate(128, 128); for (let k = 0; k < 4; k++) { const n = 9 - k, r = 112 - k * 27; for (let i = 0; i < n; i++) { x.save(); x.rotate(i / n * 6.283 + k * 0.5); x.fillStyle = g(0.98 - k * 0.09 - (i % 2) * 0.05); x.beginPath(); x.ellipse(r * 0.55, 0, r * 0.5, r * 0.34, 0, 0, 7); x.fill(); x.strokeStyle = g(0.62, 0.35); x.lineWidth = 2; x.stroke(); x.restore(); } } x.fillStyle = 'rgb(238,196,92)'; x.beginPath(); x.arc(0, 0, 14, 0, 7); x.fill(); },
    x => { x.save(); x.translate(128, 252); x.rotate(-Math.PI / 2); x.fillStyle = g(0.9); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(40, -122, 170, -118, 248, 0); x.bezierCurveTo(170, 118, 40, 122, 0, 0); x.fill(); x.strokeStyle = g(0.72, 0.8); x.lineWidth = 2; for (let i = 1; i < 15; i++) { const t = 12 + i * 15; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(t, 0); x.quadraticCurveTo(t + 24, s * 50, t + 40, s * 96 * Math.sin(Math.min(1, t / 250) * Math.PI) + s * 4); x.stroke(); } } x.strokeStyle = g(1); x.lineWidth = 6; x.beginPath(); x.moveTo(0, 0); x.lineTo(240, 0); x.stroke(); x.restore(); },
    x => sprig(x, 74, 40, 13.5, 92),
    x => { x.lineCap = 'round'; for (let i = 0; i < 620; i++) { const t = R(), y = 250 - t * 240, w = 60 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), px = 128 + rr(-1, 1) * w; x.strokeStyle = g(rr(0.78, 1), 0.95); x.lineWidth = rr(2, 3.8); x.beginPath(); x.moveTo(128 + (px - 128) * 0.4, y + 14); x.lineTo(px, y - rr(4, 16)); x.stroke(); } },
    x => { for (let i = 0; i < 44; i++) { x.save(); x.translate(rr(42, 214), rr(42, 214)); x.rotate(R() * 6); for (let q = 0; q < 3; q++) { x.rotate(2.094); leaf(x, 30, 17, g(rr(0.74, 1)), g(0.7, 0.5)); } x.restore(); } },
    x => { x.save(); const n = 17; for (let i = 0; i < n; i++) { const t = i / n, y = 252 - t * 246, l = 122 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)), 0.55); for (const s of [-1, 1]) { x.save(); x.translate(128, y); x.rotate(s > 0 ? -0.5 : Math.PI + 0.5); leaf(x, l, 5.6, g(rr(0.74, 1)), g(0.62, 0.4)); x.restore(); } } x.strokeStyle = g(0.86); x.lineWidth = 6; x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 6); x.stroke(); x.restore(); },
    x => { x.fillStyle = g(0.92); x.fillRect(0, 0, 256, 256); x.lineCap = 'round'; for (let i = 0; i < 260; i++) { const px = R() * 256, y = R() * 256, h = rr(18, 70); x.strokeStyle = g(R() < 0.6 ? rr(0.62, 0.8) : 1, rr(0.2, 0.55)); x.lineWidth = rr(1.4, 5); x.beginPath(); x.moveTo(px, y); x.quadraticCurveTo(px + rr(-6, 6), y + h / 2, px + rr(-4, 4), y + h); x.stroke(); } }
  ];
  function atlas() {
    if (cache.has('atlas')) return cache.get('atlas'); const c = cnv(1024), x = c.getContext('2d'); seed = 4242;
    // cor por baixo do alfa: sem ela, as mipmaps escurecem o contorno das folhas
    x.fillStyle = 'rgba(214,214,206,0.004)'; x.fillRect(0, 0, 1024, 1024);
    CELL.forEach((f, i) => { x.save(); x.beginPath(); x.rect((i % 4) * 256, (i >> 2) * 256, 256, 256); x.clip(); x.translate((i % 4) * 256, (i >> 2) * 256); f(x); x.restore(); });
    const im = x.getImageData(0, 0, 1024, 1024), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 10) { d[i] = 206; d[i + 1] = 208; d[i + 2] = 198; d[i + 3] = 1; } x.putImageData(im, 0, 0);
    const t = new (T().CanvasTexture)(c); t.anisotropy = 2; cache.set('atlas', t); return t;
  }
  // expande os #include e tira a inversão da normal nas costas dos cartões: a folhagem fica com luz de volume dos dois lados
  function twoSided(s) { const Q = T(), ex = t => t.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (m, k) => (Q.ShaderChunk[k] ? ex(Q.ShaderChunk[k]) : m)); s.fragmentShader = ex(s.fragmentShader).replace(/gl_FrontFacing/g, 'true'); }
  function veg() { if (cache.has('veg')) return cache.get('veg'); const Q = T(), m = new Q.MeshLambertMaterial({map: atlas(), vertexColors: true, side: Q.DoubleSide, alphaTest: 0.42}); m.onBeforeCompile = twoSided; m.name = 'folhagem'; m.userData.veg = true; cache.set('veg', m); return m; }
  function vegGeo(id, p) { const V = root.ExtVeg, g0 = V.build(id, p), Q = T(); if (g0.bg) return g0.bg; const b = new Q.BufferGeometry(); b.setAttribute('position', new Q.Float32BufferAttribute(g0.pos, 3)); b.setAttribute('normal', new Q.Float32BufferAttribute(g0.nor, 3)); b.setAttribute('uv', new Q.Float32BufferAttribute(g0.uv, 2)); b.setAttribute('color', new Q.Float32BufferAttribute(g0.col, 3)); b.setIndex(g0.idx); b.computeBoundingBox(); b.computeBoundingSphere(); b.userData.key = g0.key; return (g0.bg = b); }
  // planta de uma definição do projeto? {id, params} (o gen e os parâmetros chegam; a malha não se guarda)
  function vegSpec(def) { const V = root.ExtVeg; return V && def && def.gen && !def.v && V.has(def.gen) ? {id: def.gen, params: V.full(def.gen, def.params)} : null; }
  /* desenho por instâncias: uma malha por planta diferente, seja qual for o número de cópias. sync recebe [{id, v: {id, params}, T}] */
  function vegDraw(scene) {
    const G = new Map(), at = new Map(), Q = () => T(); let M = null, C = null;
    const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 1000; };
    function put(o, i, it) { M = M || new (Q().Matrix4)(); C = C || new (Q().Color)(); M.fromArray(it.T); o.mesh.setMatrixAt(i, M); const k = 0.93 + hash(it.id) * 0.13, w = hash(it.id + 'x') * 0.05; C.setRGB(k + w, k + 0.02, k - w); o.mesh.setColorAt(i, C); }
    return {
      sync(list) {
        const by = new Map(); at.clear(); list.forEach(it => { const g = vegGeo(it.v.id, it.v.params), k = g.userData.key; let b = by.get(k); if (!b) by.set(k, b = {g, L: []}); b.L.push(it); });
        G.forEach((o, k) => { if (!by.has(k) || by.get(k).L.length > o.cap || o.g !== by.get(k).g) { scene.remove(o.mesh); if (o.mesh.dispose) o.mesh.dispose(); G.delete(k); } });
        by.forEach((b, k) => { let o = G.get(k); if (!o) { const cap = Math.ceil(b.L.length * 1.4) + 2, mesh = new (Q().InstancedMesh)(b.g, veg(), cap); mesh.frustumCulled = false; mesh.userData.veg = true; mesh.userData.matId = null; mesh.raycast = () => {}; G.set(k, o = {mesh, cap, g: b.g}); scene.add(mesh); } o.mesh.count = b.L.length; b.L.forEach((it, i) => { put(o, i, it); at.set(it.id, [o, i]); }); o.mesh.instanceMatrix.needsUpdate = true; if (o.mesh.instanceColor) o.mesh.instanceColor.needsUpdate = true; });
      },
      setT(id, t) { const q = at.get(id); if (!q) return; M = M || new (Q().Matrix4)(); M.fromArray(t); q[0].mesh.setMatrixAt(q[1], M); q[0].mesh.instanceMatrix.needsUpdate = true; },
      stats() { let n = 0, t = 0; G.forEach(o => { n += o.mesh.count; t += o.mesh.count * o.g.index.count / 3; }); return {draws: G.size, plants: n, tris: t}; }
    };
  }
  // malha de uma peça do terreno (K.site.pieces → make())
  function partMesh(p) { const Q = T(), b = new Q.BufferGeometry(); b.setAttribute('position', new Q.Float32BufferAttribute(p.pos, 3)); b.setAttribute('normal', new Q.Float32BufferAttribute(p.nor, 3)); b.setAttribute('uv', new Q.Float32BufferAttribute(p.uv, 2)); const m = new Q.Mesh(b, material(p.mat, p.tint)); const id = matId(p.mat); if (id) m.userData.matId = id; if (p.tint) m.userData.tint = p.tint; m.userData.siteMat = p.mat; return m; }
  // mosaico de amostra para os cartões (dataURL)
  function swatch(id, px) { const k = 's' + id + px; if (cache.has(k)) return cache.get(k); const t = tex(id); if (!t) return ''; const c = cnv(px || 132), x = c.getContext('2d'), n = t.image.width, m = Math.min(1, ({relva: 0.6, ondas: 0.8, deck: 0.5, lajeta: 0.75, asfalto: 0.5}[id] || 0.45)); x.imageSmoothingQuality = 'high'; x.drawImage(t.image, 0, 0, n * m, n * m, 0, 0, c.width, c.height); const u = c.toDataURL('image/jpeg', 0.8); cache.set(k, u); return u; }
  root.ExtMats = {material, tex, atlas, veg, vegGeo, vegSpec, vegDraw, partMesh, swatch, matId, has: id => !!DRAW[id]};
})(typeof window !== 'undefined' ? window : this);
