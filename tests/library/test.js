/* Testes da biblioteca: node tests/library/test.js */
'use strict';
const path = require('path');
const L = require(path.join(__dirname, '../../src/library/library.js'));

let fails = 0, checks = 0;
const errs = [];
function ok(cond, msg) { checks++; if (!cond) { fails++; if (errs.length < 60) errs.push(msg); } }

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);
function newell(P) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
  return [x, y, z];
}

// verificação geométrica de um geo; devolve bbox
function checkGeo(geo, tag) {
  ok(Array.isArray(geo.v) && Array.isArray(geo.e) && Array.isArray(geo.f), tag + ': formato');
  const V = geo.v;
  ok(V.every(p => p.length === 3 && p.every(Number.isFinite)), tag + ': números finitos');
  ok(geo.f.length > 0, tag + ': sem faces');
  const bb = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  V.forEach(p => { for (let k = 0; k < 3; k++) { bb[0][k] = Math.min(bb[0][k], p[k]); bb[1][k] = Math.max(bb[1][k], p[k]); } });
  const scale = Math.max(1, ...bb[1].map((v, k) => Math.abs(v - bb[0][k])));
  // faces
  const directed = new Map(), faceEdges = new Set();
  geo.f.forEach((f, fi) => {
    ok(Array.isArray(f.o) && f.o.length >= 3 && Array.isArray(f.h), tag + ': face ' + fi + ' formato');
    ok(typeof f.c === 'string' && /^#[0-9a-f]{6}$/i.test(f.c), tag + ': face ' + fi + ' cor ' + f.c);
    ok(new Set(f.o).size === f.o.length, tag + ': face ' + fi + ' vértices repetidos');
    const P = f.o.map(i => V[i]);
    const n = newell(P), area = len(n) / 2;
    ok(area > 1e-8, tag + ': face ' + fi + ' degenerada (área ' + area + ')');
    const nu = n.map(x => x / (2 * area || 1));
    const d0 = dot(nu, P[0]);
    let dev = 0; P.forEach(p => { dev = Math.max(dev, Math.abs(dot(nu, p) - d0)); });
    ok(dev / scale < 1e-9, tag + ': face ' + fi + ' não plana (' + dev + ')');
    for (let i = 0; i < f.o.length; i++) {
      const a = f.o[i], b = f.o[(i + 1) % f.o.length], k = a + '>' + b;
      ok(len(sub(V[a], V[b])) > 1e-7, tag + ': face ' + fi + ' aresta nula');
      directed.set(k, (directed.get(k) || 0) + 1);
      faceEdges.add(a < b ? a + '_' + b : b + '_' + a);
    }
  });
  // arestas = contornos das faces, sem repetidos
  const es = new Set();
  geo.e.forEach(e => { const k = e[0] < e[1] ? e[0] + '_' + e[1] : e[1] + '_' + e[0]; ok(!es.has(k), tag + ': aresta repetida'); es.add(k); });
  ok(es.size === faceEdges.size && [...faceEdges].every(k => es.has(k)), tag + ': arestas != contornos das faces');
  // peças fechadas e bem orientadas: cada aresta dirigida aparece 1 vez e a inversa 1 vez
  let manifold = true;
  directed.forEach((c, k) => { const [a, b] = k.split('>'); if (c !== 1 || directed.get(b + '>' + a) !== 1) manifold = false; });
  ok(manifold, tag + ': peça aberta ou orientação inconsistente');
  // volume por peça (componentes ligados por vértices)
  const parent = V.map((_, i) => i), find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  geo.f.forEach(f => f.o.forEach(i => { const a = find(i), b = find(f.o[0]); if (a !== b) parent[a] = b; }));
  const vol = new Map();
  geo.f.forEach(f => {
    const r = find(f.o[0]), P = f.o.map(i => V[i]);
    let s = 0; for (let i = 1; i < P.length - 1; i++) s += dot(P[0], cross(P[i], P[i + 1]));
    vol.set(r, (vol.get(r) || 0) + s / 6);
  });
  let minVol = Infinity; vol.forEach(v => { minVol = Math.min(minVol, v); });
  ok(minVol > 0, tag + ': peça com volume <= 0 (' + minVol + ')');
  return bb;
}

const near = (a, b) => Math.abs(a - b) <= 0.001;
function checkItem(it, params, tag) {
  const t0 = process.hrtime.bigint();
  let r;
  try { r = it.build(params); } catch (e) { ok(false, tag + ': erro ' + e.message); return 0; }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  ok(ms < 20, tag + ': lento ' + ms.toFixed(1) + ' ms');
  const bb = checkGeo(r.geo, tag), dm = it.dims(params);
  ok(near(bb[0][0], -dm.w / 2) && near(bb[1][0], dm.w / 2), tag + ': largura/centro x ' + bb[0][0].toFixed(4) + '..' + bb[1][0].toFixed(4) + ' esperado ±' + (dm.w / 2).toFixed(4));
  ok(near(bb[0][2], -dm.d / 2) && near(bb[1][2], dm.d / 2), tag + ': profundidade z ' + bb[0][2].toFixed(4) + '..' + bb[1][2].toFixed(4) + ' esperado ±' + (dm.d / 2).toFixed(4));
  ok(near(bb[0][1], dm.y0) && near(bb[1][1], dm.y0 + dm.h), tag + ': altura y ' + bb[0][1].toFixed(4) + '..' + bb[1][1].toFixed(4) + ' esperado ' + dm.y0.toFixed(3) + '..' + (dm.y0 + dm.h).toFixed(3));
  if (it.cat === 'janelas' || it.cat === 'portas') {
    const c = r.cut;
    ok(c && c.w > 0 && c.h > 0 && c.sill >= 0, tag + ': sem cut');
    if (c) {
      const p = Object.assign({}, ...it.params.map(d => ({[d.key]: d.default})), params);
      ok(near(c.w, +p.width) && near(c.h, +p.height), tag + ': cut não bate com os parâmetros');
      ok(it.cat === 'portas' ? c.sill === 0 : near(c.sill, +p.sill), tag + ': peitoril do cut');
      ok(bb[0][0] >= -c.w / 2 - 1e-9 && bb[1][0] <= c.w / 2 + 1e-9 && bb[0][1] >= c.sill - 1e-9 && bb[1][1] <= c.sill + c.h + 1e-9, tag + ': caixilho fora do vão');
    }
  }
  return ms;
}

// --- catálogo ---
ok(L.items.length >= 45, 'menos de 45 itens: ' + L.items.length);
const ids = new Set(), catIds = new Set(L.cats.map(c => c.id));
for (const it of L.items) {
  ok(!ids.has(it.id), 'id repetido ' + it.id); ids.add(it.id);
  ok(catIds.has(it.cat), it.id + ': categoria desconhecida ' + it.cat);
  ok(typeof it.name === 'string' && it.name.length > 2, it.id + ': nome');
  ok(typeof it.icon === 'string' && /^<svg[^>]*viewBox="0 0 24 24"/.test(it.icon) && it.icon.length < 1200, it.id + ': ícone');
  for (const p of it.params) {
    ok(p.key && p.label && ['number', 'choice', 'color'].includes(p.type) && p.default != null, it.id + ': parâmetro ' + p.key);
    if (p.type === 'number') ok(p.min <= p.default && p.default <= p.max, it.id + ': default fora de min/max ' + p.key);
    if (p.type === 'choice') ok(p.choices.includes(p.default), it.id + ': default fora das escolhas ' + p.key);
  }
}
ok(L.materials.length >= 12 && L.materials.every(m => m.id && m.name && /^#[0-9a-f]{6}$/i.test(m.color) && ['wood', 'tile', 'stone', 'carpet', 'plain'].includes(m.pattern) && m.scale > 0), 'materiais');

// --- itens: omissão + 20 aleatórios por item ---
let maxMs = 0, builds = 0;
for (const it of L.items) {
  maxMs = Math.max(maxMs, checkItem(it, {}, it.id + '[omissão]')); builds++;
  const R = rng(it.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  for (let k = 0; k < 20; k++) {
    const p = {};
    for (const d of it.params) {
      if (d.type === 'number') { const st = d.step || 0.01; p[d.key] = Math.round((d.min + R() * (d.max - d.min)) / st) * st; p[d.key] = Math.min(d.max, Math.max(d.min, +p[d.key].toFixed(6))); }
      else if (d.type === 'choice') p[d.key] = d.choices[Math.floor(R() * d.choices.length)];
      else p[d.key] = '#' + Math.floor(R() * 0xffffff).toString(16).padStart(6, '0');
    }
    if (k === 0) for (const d of it.params) if (d.type === 'number') p[d.key] = d.min;
    if (k === 1) for (const d of it.params) if (d.type === 'number') p[d.key] = d.max;
    maxMs = Math.max(maxMs, checkItem(it, p, it.id + '[' + k + ' ' + JSON.stringify(p) + ']')); builds++;
  }
}
// valores em texto (como vêm de <select>) e lixo
checkItem(L.get('porta-simples'), {width: '0.9'}, 'porta texto');
checkItem(L.get('sofa-3'), {width: 'abc', color: 'red'}, 'sofa lixo');

// --- televisão: 16:9 a partir da diagonal ---
{
  const it = L.get('televisao'), r = it.build({inch: 55, mount: 'Parede'}), bb = checkGeo(r.geo, 'tv');
  const scr = r.geo.f.filter(f => f.c === '#15181c').map(f => f.o.map(i => r.geo.v[i]));
  const xs = scr.flat().map(p => p[0]), ys = scr.flat().map(p => p[1]);
  const sw = Math.max(...xs) - Math.min(...xs), sh = Math.max(...ys) - Math.min(...ys);
  ok(Math.abs(sw / sh - 16 / 9) < 1e-6, 'tv: ecrã não é 16:9');
  ok(Math.abs(Math.hypot(sw, sh) - 55 * 0.0254) < 1e-6, 'tv: diagonal errada ' + Math.hypot(sw, sh));
}

// --- rodapé ---
{
  const sq = [[0, 0, 0], [4, 0, 0], [4, 0, 3], [0, 0, 3]];
  for (const pts of [sq, sq.slice().reverse()]) {
    const g = L.skirting(pts, {height: 0.08, thickness: 0.015, closed: true});
    const bb = checkGeo(g, 'rodapé quadrado');
    ok(g.f.length === 4 * 6, 'rodapé: 4 tiras');
    ok(near(bb[0][0], 0) && near(bb[1][0], 4) && near(bb[0][2], 0) && near(bb[1][2], 3) && near(bb[1][1], 0.08), 'rodapé: dentro do contorno ' + JSON.stringify(bb));
    // fica do lado de dentro: todos os vértices dentro do retângulo
    ok(g.v.every(p => p[0] >= -1e-9 && p[0] <= 4 + 1e-9 && p[2] >= -1e-9 && p[2] <= 3 + 1e-9), 'rodapé: vértices fora da divisão');
    // meia-esquadria: há vértices em (0.015, 0.015)
    ok(g.v.some(p => Math.abs(p[0] - 0.015) < 1e-9 && Math.abs(p[2] - 0.015) < 1e-9), 'rodapé: canto em meia-esquadria');
  }
  // vãos e segmentos nulos
  const g2 = L.skirting([[0, 0], [4, 0], [4, 0], [4, 3], [0, 3]], {closed: true, gaps: [[1, 1.8], [13.5, 14.5]]});
  checkGeo(g2, 'rodapé com vãos');
  ok(g2.f.length === 5 * 6, 'rodapé com vãos: 5 tiras (tem ' + g2.f.length / 6 + ')');
  ok(!g2.v.some(p => Math.abs(p[2]) < 0.02 && p[0] < 0.499), 'rodapé: vão que passa pelo 1.º ponto não ficou livre');
  ok(!g2.v.some(p => Math.abs(p[2]) < 0.02 && p[0] > 1.001 && p[0] < 1.799), 'rodapé: vão da porta não ficou livre');
  // forma em L, aberta, ângulo agudo
  checkGeo(L.skirting([[0, 0], [6, 0], [6, 2], [3, 2], [3, 5], [0, 5]], {closed: true, height: 0.1, thickness: 0.02}), 'rodapé L');
  checkGeo(L.skirting([[0, 0], [3, 0], [0, 0.3]], {closed: false}), 'rodapé agudo aberto');
  ok(L.skirting([[0, 0]], {}).f.length === 0, 'rodapé: um ponto');
}

console.log(`biblioteca: ${L.items.length} itens, ${builds} construções, maior tempo ${maxMs.toFixed(2)} ms, ${checks} verificações, ${fails} falhas`);
if (fails) { console.log(errs.join('\n')); process.exit(1); }
