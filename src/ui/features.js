/* Skretch Down — ferramentas extra: Parede, Biblioteca/Colocar, Rodar, Chão, Rodapé, Definições, componentes */
{
const A = window.SkretchApp;
if (!A) throw new Error('SkretchApp em falta');
const {K, THREE, scene, T3, A3} = A;
const {sub, add, mul, dot, norm, len, dist, cross} = K.v3;
const $ = id => document.getElementById(id);
const L = () => window.Library || null;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* ================= definições ================= */
const SKEY = 'skretch.settings';
const DEF_SET = {wallHeight: 2.7, wallThickness: 0.15, wallAlign: 'center', wallTop: true, skirtHeight: 0.08, skirtThickness: 0.015, loupe: true, haptics: false, orbit: 1, snapAxes: true, snapPoints: true, fingerDrawsWithPen: false, panSpeed: 1, zoomSpeed: 1, invertOrbit: false, invertWheel: false, tapSlop: 8, palmReject: true, dblTapFit: true, zoomToPoint: true, theme: 'auto', units: 'm',
  ui: 'normal', density: 'normal', toolLabels: true};
let S = Object.assign({}, DEF_SET);
try { Object.assign(S, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) {}
window.SkretchSettings = S;
function saveSet() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} applyTheme(); try { dispatchEvent(new CustomEvent('skretch:settings', {detail: S})); } catch (e) {} }
// aspeto: tema (auto/claro/escuro), interface (normal/minimal), tamanho e nomes das ferramentas — tudo ao vivo, sem recarregar
function applyTheme() {
  const r = document.documentElement;
  if (S.theme === 'light' || S.theme === 'dark') r.dataset.theme = S.theme; else delete r.dataset.theme;
  r.dataset.ui = S.ui === 'minimal' ? 'minimal' : 'normal';
  r.dataset.density = ['compact', 'large'].includes(S.density) ? S.density : 'normal';
  r.dataset.labels = S.toolLabels === false ? 'off' : 'on';
  const dark = S.theme === 'dark' || (S.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = dark ? '#141517' : '#ffffff';
}
applyTheme();
/* Lista das definições (o ecrã é gerado a partir daqui).
   Campos: k, label, type ('bool' | 'number' | 'range' | 'choice' | 'segmented' | 'info' | 'action'), group (secção),
   note (texto pequeno por baixo), min/max/step, unit, choices [[valor, texto]…], fmt(v) para o valor mostrado.
   Também se aceitam entradas antigas {sec: 'Nome'}, que mudam a secção das seguintes. */
const SET_GROUPS = ['Aparência', 'S Pen e toque', 'Desenho', 'Paredes e rodapé', 'Ajuda', 'Sobre'];
const SEC_ALIAS = {'Aspeto': 'Aparência', 'Paredes': 'Paredes e rodapé', 'Rodapé': 'Paredes e rodapé', 'Navegação': 'S Pen e toque', 'Toque': 'S Pen e toque', 'Toque e navegação': 'S Pen e toque'};
const dec = (v, n) => v.toFixed(n).replace('.', ',');
/* ic = ícone do sprite (#i-…), tint = cor do mosaico (classe t-…), vis = segmentado com pré-visualização */
const SET_FIELDS = [
  {sec: 'Aparência'},
  {k: 'ui', label: 'Interface', type: 'segmented', vis: 'layout', choices: [['normal', 'Normal', 'Doca com nomes'], ['minimal', 'Minimal', 'Só o modelo, para quem já sabe']]},
  {k: 'theme', label: 'Tema', type: 'segmented', vis: 'swatch', choices: [['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Sistema']]},
  {k: 'density', label: 'Tamanho dos ícones e texto', type: 'segmented', choices: [['compact', 'Compacto'], ['normal', 'Normal'], ['large', 'Grande']]},
  {k: 'toolLabels', label: 'Nomes nas ferramentas', note: 'Desliga para uma doca só com ícones', type: 'bool', ic: 'text', tint: 'grey'},
  {sec: 'S Pen e toque'},
  {k: 'fingerDrawsWithPen', label: 'Desenhar também com o dedo', note: 'Por omissão a caneta desenha e os dedos navegam', type: 'bool', ic: 'pen', tint: 'acc'},
  {k: 'palmReject', label: 'Ignorar a palma da mão', type: 'bool', ic: 'hand', tint: 'navy'},
  {k: 'orbit', label: 'Rodar a vista', type: 'range', step: 0.1, min: 0.3, max: 3, fmt: v => dec(v, 1) + '×', ic: 'rotate', tint: 'green', ends: ['Lento', 'Rápido']},
  {k: 'panSpeed', label: 'Deslocar a vista', type: 'range', step: 0.1, min: 0.3, max: 3, fmt: v => dec(v, 1) + '×', ic: 'pan', tint: 'teal', ends: ['Lento', 'Rápido']},
  {k: 'zoomSpeed', label: 'Zoom com dois dedos', type: 'range', step: 0.1, min: 0.3, max: 3, fmt: v => dec(v, 1) + '×', ic: 'zoom', tint: 'brown', ends: ['Lento', 'Rápido']},
  {k: 'tapSlop', label: 'Distância para começar a arrastar', type: 'range', step: 1, min: 4, max: 20, fmt: v => Math.round(v) + ' px', ic: 'gesture', tint: 'violet', ends: ['Sensível', 'Firme']},
  {k: 'zoomToPoint', label: 'Zoom para o ponto tocado', type: 'bool', ic: 'zoom', tint: 'grey'},
  {k: 'dblTapFit', label: 'Toque duplo para ver tudo', type: 'bool', ic: 'fit', tint: 'grey'},
  {k: 'invertOrbit', label: 'Inverter rotação', type: 'bool', ic: 'reset', tint: 'grey'},
  {k: 'invertWheel', label: 'Inverter zoom da roda', note: 'Rato ou trackpad (DeX)', type: 'bool', ic: 'reset', tint: 'grey'},
  {k: 'haptics', label: 'Vibrar ao encaixar', type: 'bool', ic: 'vibe', tint: 'amber'},
  {sec: 'Desenho'},
  {k: 'units', label: 'Unidades', type: 'info', value: () => 'Metros', note: 'No teclado também podes escrever cm ou mm', ic: 'tape', tint: 'navy'},
  {k: 'snapAxes', label: 'Prender aos eixos', type: 'bool', ic: 'axes', tint: 'red'},
  {k: 'snapPoints', label: 'Encaixar em pontos e arestas', type: 'bool', ic: 'magnet', tint: 'acc'},
  {k: 'loupe', label: 'Lupa ao desenhar', type: 'bool', ic: 'search', tint: 'teal'},
  {sec: 'Paredes'},
  {k: 'wallHeight', label: 'Altura das paredes', type: 'number', unit: 'm', step: 0.05, min: 0.5, max: 10, ic: 'wall', tint: 'ink'},
  {k: 'wallThickness', label: 'Espessura das paredes', type: 'number', unit: 'm', step: 0.01, min: 0.05, max: 1, ic: 'offset', tint: 'ink'},
  {k: 'wallTop', label: 'Desenhar paredes de cima', note: 'A vista passa a planta enquanto desenhas e volta a 3D no fim', type: 'bool', ic: 'plan', tint: 'acc'},
  {k: 'wallAlign', label: 'Parede em relação à linha', type: 'segmented', choices: [['left', 'À esquerda'], ['center', 'Ao centro'], ['right', 'À direita']]},
  {k: 'skirtHeight', label: 'Altura do rodapé', type: 'number', unit: 'm', step: 0.01, min: 0.02, max: 0.3, ic: 'skirt', tint: 'brown'},
  {k: 'skirtThickness', label: 'Espessura do rodapé', type: 'number', unit: 'm', step: 0.005, min: 0.005, max: 0.05, ic: 'skirt', tint: 'brown'},
  {sec: 'Ajuda'},
  {k: 'tour', label: 'Academia', note: 'Lições do básico ao avançado, num treino à parte', type: 'action', ic: 'learn', tint: 'acc', run: () => { closeSet(); window.SkretchAcademy && window.SkretchAcademy.open({top: true}); }},
  {k: 'project', label: 'Projeto e ficheiros', note: 'Novo, abrir, exportar', type: 'action', ic: 'folder', tint: 'green', run: () => { closeSet(); $('menuSheet').classList.add('show'); }},
  {sec: 'Sobre'},
  {k: 'version', label: 'Versão', type: 'info', value: () => verText(), ic: 'info', tint: 'grey'},
  {k: 'update', label: 'Verificar atualizações', type: 'action', run: checkUpdates, ic: 'update', tint: 'acc'},
  {k: 'reset', label: 'Repor valores de origem', type: 'action', danger: true, ic: 'reset', tint: 'red', run: () => {
    const keep = {ui: S.ui, theme: S.theme}; Object.assign(S, DEF_SET, keep); saveSet(); buildSettings(); A.toast('Definições repostas'); }}
];
let appVer = null;
function verText() {
  const P = window.SkretchPlatform || {};
  const v = appVer || P.version || '—';
  return v + (P.nativeVersion && P.nativeVersion !== v ? ' · app ' + P.nativeVersion : '');
}
function checkUpdates() {
  const P = window.SkretchPlatform;
  if (!P || !P.checkForUpdate) { A.toast('Atualizações indisponíveis aqui'); return; }
  A.toast('A procurar atualizações…');
  P.checkForUpdate({force: true}).then(r => {
    const st = r && r.status;
    if (st === 'current') A.toast('Tens a versão mais recente');
    else if (st === 'web' || st === 'native') { /* o atualizador mostra a janela */ }
    else if (st === 'skipped') A.toast('A última atualização falhou antes; tenta mais tarde');
    else A.toast('Não consegui verificar (sem rede?)');
  }).catch(() => A.toast('Não consegui verificar (sem rede?)'));
}
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
function setFields() {
  // agrupa por secção (campo group, ou {sec} antigo) e ordena as secções
  const by = new Map(); let cur = 'Desenho';
  SET_FIELDS.forEach(f => {
    if (f.sec) { cur = SEC_ALIAS[f.sec] || f.sec; return; }
    const g = SEC_ALIAS[f.group] || f.group || cur;
    if (!by.has(g)) by.set(g, []); by.get(g).push(f);
  });
  const order = [...SET_GROUPS.filter(g => by.has(g)), ...[...by.keys()].filter(g => !SET_GROUPS.includes(g))];
  return order.map(g => [g, by.get(g)]);
}
function numText(f, v) { return f.fmt ? f.fmt(v) : A.fmt(v).replace(/(,\d*?)0+$/, '$1').replace(/,$/, '') + (f.unit ? ' ' + f.unit : ''); }
function icTile(f) { if (!f.ic) return null; const t = el('span', 'sIc t-' + (f.tint || 'acc')); t.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-' + f.ic + '"/></svg>'; return t; }
const LP = {normal: '<span class="lp"><span class="lp-top"></span><span class="lp-h"></span><span class="lp-dock"><i></i><i></i><i class="a"></i><i></i><i></i></span></span>',
  minimal: '<span class="lp"><span class="lp-top"></span><span class="lp-col"><i class="a"></i><i></i><i></i><i></i></span><span class="lp-h"></span></span>'};
function setRow(f) {
  const id = 'set_' + f.k, lab = el('span', 'sLab'); lab.append(el('span', 'sT', f.label)); if (f.note) lab.append(el('small', 'sN', f.note));
  const ic = icTile(f);
  let row;
  if (f.type === 'bool') {
    row = el('label', 'setRow sBool'); const inp = el('input'); inp.type = 'checkbox'; inp.setAttribute('role', 'switch'); inp.id = id; inp.checked = !!S[f.k];
    inp.onchange = () => { S[f.k] = inp.checked; saveSet(); }; if (ic) row.append(ic); row.append(lab, inp);
  } else if (f.type === 'segmented') {
    row = el('div', 'setRow sStack'); lab.id = id + '_l'; const seg = el('div', 'seg' + (f.vis === 'layout' ? ' vis' : f.vis === 'swatch' ? ' sw' : '')); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-labelledby', lab.id); seg.id = id;
    f.choices.forEach(([v, t, sub]) => { const b = el('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = v;
      if (f.vis === 'layout') b.innerHTML = (LP[v] || '') + '<b>' + esc(t) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '');
      else if (f.vis === 'swatch') b.innerHTML = '<span class="swc ' + esc(v) + '"></span>' + esc(t);
      else b.textContent = t;
      const on = String(S[f.k]) === String(v); b.setAttribute('aria-checked', on); if (on) b.classList.add('on');
      b.onclick = () => { S[f.k] = v; saveSet(); seg.querySelectorAll('button').forEach(x => { const o = x === b; x.classList.toggle('on', o); x.setAttribute('aria-checked', o); }); }; seg.append(b); });
    if (f.vis) lab.classList.add('vh');
    row.append(f.vis ? seg : lab, ...(f.vis ? [] : [seg]));
    if (f.vis) seg.setAttribute('aria-label', f.label);
  } else if (f.type === 'range') {
    row = el('div', 'setRow sStack sRange'); const top = el('div', 'sTop'); const out = el('output', 'sVal', numText(f, S[f.k] ?? f.min)); if (ic) top.append(ic); top.append(lab, out);
    const wrap = el('div', 'rWrap');
    const inp = el('input'); inp.type = 'range'; inp.id = id; inp.min = f.min; inp.max = f.max; inp.step = f.step || 'any'; inp.value = S[f.k] ?? f.min; inp.setAttribute('aria-label', f.label);
    const pct = v => ((v - f.min) / ((f.max - f.min) || 1) * 100);
    const paint = () => inp.style.setProperty('--p', pct(inp.value) + '%'); paint();
    let last = +inp.value;
    inp.oninput = () => { out.textContent = numText(f, +inp.value); paint(); if (+inp.value !== last) { last = +inp.value; if (A.buzz && S.haptics) try { A.buzz('selection'); } catch (e) {} } };
    inp.onchange = () => { S[f.k] = +inp.value; saveSet(); };
    wrap.append(inp);
    if (DEF_SET[f.k] != null) { const tk = el('i', 'rTick'); tk.style.left = 'calc(15px + (100% - 30px) * ' + (pct(DEF_SET[f.k]) / 100) + ')'; tk.title = 'Valor de origem'; wrap.append(tk); }
    row.append(top, wrap);
    if (f.ends) { const e2 = el('div', 'rEnds'); e2.append(el('span', '', f.ends[0]), el('span', '', f.ends[1])); row.append(e2); }
  } else if (f.type === 'choice') {
    row = el('label', 'setRow'); const inp = el('select'); inp.id = id; f.choices.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; inp.append(o); }); inp.value = S[f.k];
    inp.onchange = () => { S[f.k] = inp.value; saveSet(); }; if (ic) row.append(ic); row.append(lab, inp);
  } else if (f.type === 'info') {
    row = el('div', 'setRow sInfo'); row.id = id; if (ic) row.append(ic); row.append(lab, el('span', 'sVal', f.value ? f.value() : String(S[f.k] ?? '')));
  } else if (f.type === 'action') {
    row = el('button', 'setRow sAct' + (f.danger ? ' danger' : '')); row.type = 'button'; row.id = id; if (ic) row.append(ic); row.append(lab); row.onclick = () => f.run && f.run();
  } else {
    row = el('label', 'setRow sNum'); const box = el('span', 'numBox'); const inp = el('input'); inp.type = 'number'; inp.inputMode = 'decimal'; inp.id = id;
    if (f.step != null) inp.step = f.step; if (f.min != null) inp.min = f.min; if (f.max != null) inp.max = f.max; inp.value = S[f.k];
    inp.onchange = () => { const v = parseFloat(String(inp.value).replace(',', '.')); if (isFinite(v)) { S[f.k] = Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, v)); inp.value = S[f.k]; saveSet(); } };
    box.append(inp); if (f.unit) box.append(el('i', '', f.unit)); if (ic) row.append(ic); row.append(lab, box);
  }
  row.dataset.k = f.k;
  return row;
}
function buildSettings() {
  const box = $('setBody'); box.innerHTML = '';
  setFields().forEach(([g, fs]) => {
    const sec = el('section', 'setSec'); sec.append(el('h3', '', g));
    const card = el('div', 'setCard'); fs.forEach(f => { try { card.append(setRow(f)); } catch (e) { console.warn(e); } });
    sec.append(card); box.append(sec);
  });
}
function closeSet() { $('setSheet').classList.remove('show'); }
function openSettings(k) {
  buildSettings(); $('setSheet').classList.add('show');
  if (k) requestAnimationFrame(() => { const r = $('setBody').querySelector('[data-k="' + k + '"]'); if (r) { r.scrollIntoView({block: 'center'}); r.classList.add('flash'); } });
  if (!appVer && location.protocol !== 'file:') fetch('version.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(j => { if (j && j.version) { appVer = j.version; const r = $('set_version'); if (r) r.querySelector('.sVal').textContent = verText(); } }).catch(() => {});
}
$('settingsBtn').onclick = () => openSettings();
$('setClose').onclick = closeSet;

/* ================= componentes: desenho e escolha ================= */
const instGroup = new THREE.Group(); scene.add(instGroup); A.EXT.instGroup = instGroup;
const defCache = new Map(); // defId -> {key, mesh geometry, edges geometry}
const instFront = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
const instEdge = new THREE.LineBasicMaterial({color: 0x2a2b2e, transparent: true, opacity: 0.55});
const selBoxMat = new THREE.LineBasicMaterial({color: 0x1c64d1, depthTest: false});
A.EXT.onTheme.push(v => selBoxMat.color.set(v('--sd-3d-sel', '#1a6fe0')));
if (A.applyTheme) A.applyTheme();
const selInst = new Set();
function geoTris(geo) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  (geo.f || []).forEach(f => {
    const n = K.newell(geo, f.o), {u, v} = K.basis(n);
    const p2 = i => new THREE.Vector2(dot(geo.v[i], u), dot(geo.v[i], v));
    let tris; try { tris = THREE.ShapeUtils.triangulateShape(f.o.map(p2), (f.h || []).map(H => H.map(p2))); } catch (e) { return; }
    const all = [...f.o, ...(f.h || []).flat()];
    const mat = f.mat && L() ? (L().materials || []).find(mm => mm.id === f.mat) : null;
    c.set(f.c || (mat && mat.color) || '#d9d4c8');
    tris.forEach(t => {
      let tri = t.map(k => all[k]);
      const a = geo.v[tri[0]], b = geo.v[tri[1]], cc = geo.v[tri[2]];
      if (dot(cross(sub(b, a), sub(cc, a)), n) < 0) tri = [tri[0], tri[2], tri[1]];
      tri.forEach(i => { pos.push(...geo.v[i]); nor.push(...n); col.push(c.r, c.g, c.b); });
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function geoEdges(geo) {
  const seg = [], seen = new Set(), n = new Map();
  // só arestas "vincadas" (entre faces não coplanares), para não encher de riscos as peças facetadas
  const fn = (geo.f || []).map(f => K.newell(geo, f.o));
  (geo.f || []).forEach((f, fi) => [f.o, ...(f.h || [])].forEach(Lp => Lp.forEach((a, i) => { const b = Lp[(i + 1) % Lp.length], k = a < b ? a + '_' + b : b + '_' + a; (n.get(k) || n.set(k, []).get(k)).push(fi); })));
  n.forEach((fs, k) => {
    if (seen.has(k)) return; seen.add(k);
    if (fs.length === 2 && Math.abs(dot(fn[fs[0]], fn[fs[1]])) > 0.97) return;
    const [a, b] = k.split('_').map(Number); seg.push(...geo.v[a], ...geo.v[b]);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); return g;
}
// impressão digital barata da geometria: depois de desfazer, um id de definição (d7…) pode ser reutilizado
// por outra geometria com o mesmo n.º de vértices/faces e os mesmos parâmetros (ex.: rodapé de outra divisão)
function geoHash(geo) {
  let h = 0;
  for (let i = 0; i < geo.v.length; i++) { const p = geo.v[i]; h = (h * 31 + Math.round(p[0] * 1e4) * 3 + Math.round(p[1] * 1e4) * 7 + Math.round(p[2] * 1e4) * 11) | 0; }
  for (let i = 0; i < geo.f.length; i++) { const f = geo.f[i]; h = (h * 17 + f.o.length + (f.h ? f.h.length * 5 : 0)) | 0; if (f.c) for (let k = 0; k < f.c.length; k++) h = (h * 33 + f.c.charCodeAt(k)) | 0; }
  return h;
}
function defGeom(id, def) {
  let c = defCache.get(id);
  // o mesmo objeto de definição que da última vez (nada o mudou): não é preciso calcular a impressão digital
  if (c && c.def === def) return c;
  // v043 mobília v2: móveis v2 desenham-se com materiais por face (furn-matfactory.js); a chave inclui as ranhuras
  const FMF = def.v === 2 && window.FurnMatFactory;
  // v060 plantas: a malha cheia desenha-se por instâncias (ExtMats.vegDraw); aqui fica só a silhueta invisível para tocar e medir
  const VG = window.ExtMats && ExtMats.vegSpec(def);
  const key = (def.geo.v.length) + ':' + (def.geo.f.length) + ':' + JSON.stringify(def.params || {}) + ':' + geoHash(def.geo) + (FMF ? ':m' + JSON.stringify(def.slots || {}) : '');
  if (!c || c.key !== key) {
    if (c) { c.g.dispose(); c.e.dispose(); }
    if (VG) { c = {key, g: geoTris(def.geo), mats: VEG_HIDE, e: NO_EDGES, bb: null, veg: VG}; c.bb = ExtMats.vegGeo(VG.id, VG.params).boundingBox; }
    else if (FMF) { const r = FMF.forDef(def, 'main'); c = {key, g: r.g, mats: r.mats, e: FMF.edges(r.g), bb: null}; }
    else c = {key, g: geoTris(def.geo), e: geoEdges(def.geo), bb: null};
    defCache.set(id, c);
  }
  c.def = def;
  return c;
}
/* objetos desenhados de forma incremental (R-14): cada instância guarda os seus Object3D e só se criam ou
   apagam quando a instância aparece, desaparece ou muda de definição; o resto é copiar a matriz */
const VEG_HIDE = new THREE.MeshBasicMaterial({visible: false}), NO_EDGES = new THREE.BufferGeometry(); NO_EDGES.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
const vegDraw = window.ExtMats ? ExtMats.vegDraw(scene) : null;
const instObjs = new Map(); // instId -> {c, mesh, ed, bh}
function dropObjs(o) { instGroup.remove(o.mesh, o.ed); if (o.bh) { instGroup.remove(o.bh); o.bh.geometry.dispose(); } }
function setObjT(o, T) {
  for (const ob of [o.mesh, o.ed, o.bh]) { if (!ob) continue; ob.matrix.fromArray(T); if (ob.userData.local) ob.matrix.multiply(ob.userData.local); ob.matrixWorld.copy(ob.matrix); ob.matrixWorldNeedsUpdate = true; }
}
// mover/rodar um objeto na pré-visualização: só muda a matriz (sem rebuild)
function setInstT(id, T) { const o = instObjs.get(id); if (o) { setObjT(o, T); if (o.c.veg) vegDraw.setT(id, T); A.req(); } }
function drawInsts(opts) {
  // pré-visualização da geometria solta (push/pull, mover vértices): os objetos não mudaram
  if (!(opts && opts.geom)) {
    const m = A.model, seen = new Set();
    (m.inst || []).forEach(it => {
      const def = m.defs && m.defs[it.def]; if (!def || !def.geo) return;
      const c = defGeom(it.def, def);
      let o = instObjs.get(it.id);
      if (o && o.c !== c) { dropObjs(o); o = null; }
      if (!o) {
        const mesh = new THREE.Mesh(c.g, c.mats || instFront); mesh.matrixAutoUpdate = false; mesh.userData.inst = it.id; mesh.userData.c = c; // c: geometria e definição (src/render faz daqui a versão realista)
        const ed = new THREE.LineSegments(c.e, instEdge); ed.matrixAutoUpdate = false;
        if (c.veg) mesh.visible = ed.visible = false;
        o = {c, mesh, ed, bh: null}; instGroup.add(mesh, ed); instObjs.set(it.id, o);
      }
      const want = selInst.has(it.id);
      if (want && !o.bh) {
        if (!c.bb) c.bb = new THREE.Box3().setFromBufferAttribute(c.g.attributes.position);
        const bh = new THREE.Box3Helper(c.bb, 0x1c64d1); bh.material.dispose(); bh.material = selBoxMat; bh.userData.own = true; bh.matrixAutoUpdate = false;
        // o Box3Helper é um cubo ±1: com a matriz manual tem de levar o centro e a meia-medida da caixa (senão desenhava um cubo de 2 m)
        bh.userData.local = new THREE.Matrix4().compose(c.bb.getCenter(new THREE.Vector3()), new THREE.Quaternion(), c.bb.getSize(new THREE.Vector3()).multiplyScalar(0.5)); bh.renderOrder = 6;
        o.bh = bh; instGroup.add(bh);
      } else if (!want && o.bh) { instGroup.remove(o.bh); o.bh.geometry.dispose(); o.bh = null; }
      setObjT(o, it.T);
      { const sh = !A.EXT.instVis || A.EXT.instVis(it); o.mesh.visible = o.ed.visible = sh; if (o.bh) o.bh.visible = sh && def.gen !== 'casa-telhado'; }   // v060-casa: pisos escondidos
      seen.add(it.id);
    });
    instObjs.forEach((o, id) => { if (!seen.has(id)) { dropObjs(o); instObjs.delete(id); } });
    if (vegDraw) vegDraw.sync((m.inst || []).map(it => { const o = instObjs.get(it.id); return o && o.c.veg ? {id: it.id, v: o.c.veg, T: it.T} : null; }).filter(Boolean));
    // definições que já não existem no modelo: libertar a geometria da cache
    if (defCache.size > 64) defCache.forEach((c, id) => { if (!m.defs || !m.defs[id]) { c.g.dispose(); c.e.dispose(); defCache.delete(id); } });
    selBar();
  }
  // faces com material (chão): camada com textura
  drawMaterials();
}
A.EXT.onRebuild.push(drawInsts);
const ray = new THREE.Raycaster();
function pickInst(x, y) {
  A.setRay(x, y);
  const r = A.cv.getBoundingClientRect();
  ray.setFromCamera({x: (x - r.left) / r.width * 2 - 1, y: -(y - r.top) / r.height * 2 + 1}, A.camera);
  const hits = ray.intersectObjects(instGroup.children.filter(o => o.isMesh && o.visible && o.userData.inst && !(A.EXT.instPick && !A.EXT.instPick(o.userData.inst))), false);
  return hits.length ? {id: hits[0].object.userData.inst, p: A3(hits[0].point), dist: hits[0].distance} : null;
}
function faceDist(x, y) { const h = A.hitFace(x, y); return h ? h.dist : Infinity; }
const instById = id => (A.model.inst || []).find(i => i.id === id);

/* matrizes */
const M4 = T => new THREE.Matrix4().fromArray(T);
function instCenterBase(it) { const def = A.model.defs[it.def]; const bb = def.box || [[0, 0, 0], [0, 0, 0]]; const c = new THREE.Vector3((bb[0][0] + bb[1][0]) / 2, bb[0][1], (bb[0][2] + bb[1][2]) / 2); return c.applyMatrix4(M4(it.T)); }
/* vão das janelas/portas: segue o objeto. O motor fecha o vão antigo, abre o novo e centra a caixilharia na parede */
let holeWarn = null;
const lowFirst = t => t ? t[0].toLowerCase() + t.slice(1) : t;
function followHole(it, T0) {
  const def = A.model.defs[it.def];
  if (!K.reopenForInst || !def || (!def.cut && !it.opening)) return;
  const r = K.reopenForInst(A.model, it.id, T0 ? {T: T0} : {});
  // só avisa se havia vão (um objeto que nunca abriu vão pode andar à vontade fora das paredes)
  if (r && r.ok === false && (r.closed || !('closed' in r))) holeWarn = r.closed ? 'Vão fechado: ' + lowFirst(r.reason || 'não consegui abrir o vão aqui.') : (r.reason || 'Não consegui mexer no vão');
}
function closeHole(it) {
  const def = A.model.defs[it.def];
  if (!K.closeOpening || !def || (!def.cut && !it.opening)) return;
  const r = K.closeOpening(A.model, it.id);
  if (r && r.ok === false) holeWarn = r.reason;
}
function rotateInst(it, ang) {
  const T0 = it.T.slice(), c = instCenterBase(it);
  const R = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationY(ang)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  it.T = R.multiply(M4(it.T)).toArray();
  if (K.moveInst) K.moveInst(A.model, it.id, it.T);
  followHole(it, T0);
}

/* inspetor do objeto selecionado (#instBar): tabela de propriedades no modo Normal, popover junto ao objeto no Minimal */
const f2 = x => A.fmt(Math.abs(x) < 5e-4 ? 0 : x).replace('-', '−');
function instSize(it) { const def = A.model.defs[it.def], bb = (def && def.box) || [[0, 0, 0], [0, 0, 0]]; return [bb[1][0] - bb[0][0], bb[1][2] - bb[0][2], bb[1][1] - bb[0][1]]; }
function instAngle(it) { let a = Math.round(Math.atan2(-it.T[2], it.T[0]) * 180 / Math.PI); if (a < 0) a += 360; return a % 360; }
let popAt = null;  // caixa do objeto selecionado no mundo (8 cantos), para ancorar o menu de contexto
/* miniatura do objeto (renderizada uma vez por definição, a partir da própria geometria) */
let thumbR = null; const thumbCache = new Map();
function thumbOf(defId, def) {
  if (!def || !def.geo) return null;
  const SL = window.SkretchLibrary;
  // objetos do catálogo: a miniatura do catálogo (a mesma que se viu ao escolher)
  if (SL && typeof SL.thumbUrl === 'function' && def.gen && L() && L().items.some(i => i.id === def.gen)) { try { const u = SL.thumbUrl(def.gen); if (u) return u; } catch (e) {} }
  const c = defGeom(defId, def); if (thumbCache.has(c.key)) return thumbCache.get(c.key);
  try {
    if (window.SkretchStudio && window.SkretchStudio.can) { const u = window.SkretchStudio.thumb(def, 160); thumbCache.set(c.key, u); return u; }
    if (!thumbR) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 160;
      const r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true}); r.outputColorSpace = THREE.LinearSRGBColorSpace;
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x9aa0a8, 0.85 * Math.PI)); const dl = new THREE.DirectionalLight(0xffffff, 0.55 * Math.PI); dl.position.set(3, 5, 4); sc.add(dl);
      thumbR = {r, sc, cv, cam: new THREE.PerspectiveCamera(30, 1, 0.01, 100)};
    }
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(c.g, c.mats || instFront), new THREE.LineSegments(c.e, instEdge)); thumbR.sc.add(grp);
    if (!c.bb) c.bb = new THREE.Box3().setFromBufferAttribute(c.g.attributes.position);
    const sp = c.bb.getBoundingSphere(new THREE.Sphere());
    thumbR.cam.position.copy(sp.center).add(new THREE.Vector3(1, 0.75, 1.35).normalize().multiplyScalar(sp.radius / Math.sin(Math.PI * 30 / 360) * 1.02)); thumbR.cam.lookAt(sp.center);
    thumbR.r.setClearColor(0x000000, 0); thumbR.r.render(thumbR.sc, thumbR.cam); thumbR.sc.remove(grp);
    const url = thumbR.cv.toDataURL('image/png'); thumbCache.set(c.key, url); return url;
  } catch (e) { thumbCache.set(c.key, null); return null; }
}
const tabLay = () => document.documentElement.dataset.lay === 'tab';
function selBar() {
  const bar = $('instBar'); const ids = [...selInst].filter(id => instById(id));
  if (!ids.length || (A.EXT.houseSel && A.EXT.houseSel(ids))) { bar.classList.remove('more'); bar.style.display = 'none'; popAt = null; shownSel = ''; return; }
  const wasHidden = bar.style.display !== 'flex';
  bar.style.display = 'flex';
  const it = instById(ids[0]), def = A.model.defs[it.def], one = ids.length === 1;
  $('instName').textContent = one ? (def ? def.name : 'Objeto') : ids.length + ' objetos';
  const sz = instSize(it);
  $('instSub').textContent = one ? f2(sz[0]) + ' × ' + f2(sz[1]) + ' × ' + f2(sz[2]) + ' m' : 'Seleção múltipla';
  const th = $('instThumb'), url = one ? thumbOf(it.def, def) : null;
  th.style.backgroundImage = url ? 'url("' + url + '")' : ''; th.innerHTML = url ? '' : '<svg class="i" aria-hidden="true"><use href="#i-objects"/></svg>';
  const item = def && L() && L().items.find(i => i.id === def.gen), cp = item && (item.params || []).find(q => q.type === 'color');
  $('instColor').style.display = one && cp ? '' : 'none';
  // v043 mobília v2: móveis v2 → o botão «Medidas» passa a «Editar móvel»; v1 com modelo v2 → «Editar móvel» no menu Mais e na tabela
  // v042: um só botão para editar — «Editar móvel» (editor de ecrã inteiro: v2, v1 com modelo v2 migra, v1 sem modelo abre só Medidas),
  // «Editar cozinha/roupeiro/estante» nas corridas (run-builder.js apanha o toque), «Medidas» nas janelas/portas/rodapés
  const feOk = one && window.FurnitureEditor && window.FurnitureEditor.canEdit(it.id), isRun = one && def && def.run;
  { const b = $('instEdit'), sp = b.querySelector('span'), us = b.querySelector('use');
    if (sp) sp.textContent = isRun ? 'Editar ' + ({roupeiro: 'roupeiro', estante: 'estante'}[def.run.type] || 'cozinha') : feOk ? 'Editar móvel' : 'Medidas';
    if (us) us.setAttribute('href', isRun || feOk ? '#i-pen' : '#i-dims');
    const mi = $('instFurn'); if (mi) mi.style.display = 'none';
    if (isRun) $('instColor').style.display = ''; }
  const P = $('instProps'); P.innerHTML = '';
  if (one) {
    const row = (k, cells) => { const r = el('div', 'prow'); r.append(el('div', 'k', k)); const v = el('div', 'v'); cells.forEach(c => v.append(c)); r.append(v); P.append(r); };
    const c3 = (b, val, cls) => { const c = el('div', 'c3'); const t = el('b', cls || '', b); c.append(t, el('span', '', val)); return c; };
    row('Medidas', [c3('Largura', f2(sz[0]), 'ax-x'), c3('Fundo', f2(sz[1]), 'ax-y'), c3('Altura', f2(sz[2]), 'ax-z')]);
    row('Posição', [c3('X', f2(it.T[12]), 'ax-x'), c3('Y', f2(it.T[14]), 'ax-y'), c3('Z', f2(it.T[13]), 'ax-z')]);
    const rb = el('button', 'pbtn'); rb.type = 'button'; rb.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-rotate"/></svg>+90°'; rb.setAttribute('aria-label', 'Rodar 90°'); rb.onclick = () => $('instRot').click();
    const ang = el('div', 'c3 one'); ang.append(el('span', '', instAngle(it) + '°'));
    row('Rotação', [ang, rb]);
    if (feOk) {  // v043: entrada para o editor de móveis (peças, materiais, variantes)
      const eb = el('button', 'pbtn wide fe-open-row'); eb.type = 'button'; eb.id = 'instFurnRow';
      eb.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-objects"/></svg><span>Editar móvel</span><span class="chev">›</span>';
      eb.onclick = () => window.FurnitureEditor.open({instId: it.id}); row('Móvel', [eb]);
    }
    if (cp) {
      const col = (def.params && def.params[cp.key]) || cp.default || '#999999';
      const mb = el('button', 'pbtn wide'); mb.type = 'button'; const sw = el('i', 'sw'); sw.style.background = col;
      mb.append(sw, el('span', '', cp.label || 'Cor'), el('span', 'chev', '›')); mb.onclick = () => $('instEdit').click();
      row('Acabamento', [mb]);
    }
  }
  bar.classList.toggle('multi', !one);
  // os 8 cantos da caixa do objeto (no mundo): o menu fica fora deles, nunca por cima
  const bb = (def && def.box) || [[0, 0, 0], [0, 0, 0]], M = M4(it.T);
  popAt = []; for (let i = 0; i < 8; i++) popAt.push(new THREE.Vector3(bb[i & 1][0], bb[(i >> 1) & 1][1], bb[(i >> 2) & 1][2]).applyMatrix4(M));
  placePop(true);
  const key = ids.join(',');
  if (key !== shownSel) { shownSel = key; bar.classList.remove('more'); $('instMoreBtn').setAttribute('aria-expanded', 'false');
    if (!tabLay() && wasHidden) { bar.classList.remove('pop'); void bar.offsetWidth; bar.classList.add('pop'); } }
}
let shownSel = '';
// menu de contexto: segue o objeto quando a vista se mexe; vira para baixo junto às margens e nunca tapa o objeto
let lastPop = '';
function placePop(force) {
  const bar = $('instBar');
  if (tabLay() || !popAt || bar.style.display === 'none') { if (bar.style.left) { bar.style.left = bar.style.top = ''; lastPop = ''; } return; }
  const sr = A.stage.getBoundingClientRect(), w = bar.offsetWidth, h = bar.offsetHeight, m = 12;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, vis = 0;
  popAt.forEach(v => { const p = A.scr([v.x, v.y, v.z]); if (!p.ok) return; vis++; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
  const rs = document.documentElement, cs = getComputedStyle(rs);
  const topLim = (parseFloat(cs.getPropertyValue('--over-px')) || 74) + 4;
  const under = rs.dataset.lay === 'dock' ? (parseFloat(cs.getPropertyValue('--under')) || 76) : 90;
  const botLim = sr.height - under - 6;
  let x, y, mode = 'above', cxs = null;
  if (!vis) { x = (sr.width - w) / 2; y = botLim - h; mode = 'side'; }
  else {
    x0 -= sr.left; x1 -= sr.left; y0 -= sr.top; y1 -= sr.top;
    const cx = (x0 + x1) / 2;
    x = Math.max(m, Math.min(sr.width - w - m, cx - w / 2));
    if (y0 - h - 14 >= topLim) y = y0 - h - 14;
    else if (y1 + 14 + h <= botLim) { y = y1 + 14; mode = 'below'; }
    else {
      // sem espaço em cima nem em baixo: fica do lado com mais espaço (o objeto fica à vista quanto possível)
      const up = y0 - topLim, dn = botLim - y1;
      if (up > dn) y = Math.max(topLim, y0 - h - 14); else { y = Math.min(botLim - h, y1 + 14); mode = 'below'; }
      if (Math.max(up, dn) < h) mode = 'side';
    }
    cxs = cx;
  }
  y = Math.max(m, y);
  if (rs.dataset.lay === 'col') { const tr = $('tools').getBoundingClientRect(); if (tr.width && tr.right < sr.left + sr.width / 2) x = Math.max(x, tr.right - sr.left + 8); }
  else { const rl = $('rail').getBoundingClientRect(); if (rl.width && y < rl.bottom - sr.top && y + h > rl.top - sr.top) x = Math.max(m, Math.min(x, rl.left - sr.left - w - 8)); }
  if (cxs != null) { const ax = Math.round(Math.max(26, Math.min(w - 26, cxs - x)));
    bar.style.setProperty('--ax', ax + 'px'); bar.style.setProperty('--ox', ax + 'px'); bar.style.setProperty('--oy', mode === 'below' ? '0%' : '100%'); }
  const k = Math.round(x) + ',' + Math.round(y) + mode;
  if (k === lastPop && !force) return; lastPop = k;
  bar.style.left = Math.round(x) + 'px'; bar.style.top = Math.round(y) + 'px';
  bar.classList.toggle('below', mode === 'below'); bar.classList.toggle('side', mode === 'side');
}
A.EXT.onFrame.push(placePop);
function withSel(fn, msg) {
  const ids = [...selInst].filter(id => instById(id)); if (!ids.length) return;
  const base = A.snapJ(); holeWarn = null; ids.forEach(id => fn(instById(id))); A.lastOp = null; A.commit(base); A.rebuild();
  if (holeWarn) A.toast(holeWarn); else if (msg) A.toast(msg);
}
$('instRot').onclick = () => withSel(it => rotateInst(it, Math.PI / 2), 'Rodado 90°');
$('instCopy').onclick = () => withSel(it => {
  const def = A.model.defs[it.def];
  let T;
  if (def && def.cut) {
    // janela/porta: ao lado, ao longo da parede (eixo x do objeto), com o seu próprio vão
    const w = def.box[1][0] - def.box[0][0] + 0.3, d = new THREE.Vector3(1, 0, 0).transformDirection(M4(it.T)).multiplyScalar(w);
    T = new THREE.Matrix4().makeTranslation(d.x, d.y, d.z).multiply(M4(it.T)).toArray();
  } else T = new THREE.Matrix4().makeTranslation(0.5, 0, 0.5).multiply(M4(it.T)).toArray();
  const nid = K.place ? K.place(A.model, it.def, T) : null;
  if (nid) {
    selInst.delete(it.id); selInst.add(nid);
    if (def && def.cut && it.opening && K.openingForInst) { const r = K.openingForInst(A.model, nid); if (r && r.ok === false) holeWarn = 'Copiado sem vão: ' + lowFirst(r.reason); }
  }
}, 'Copiado');
$('instDel').onclick = () => withSel(it => { closeHole(it); if (K.removeInst) K.removeInst(A.model, it.id); else A.model.inst = A.model.inst.filter(i => i !== it); selInst.delete(it.id); }, 'Apagado');
$('instEdit').onclick = () => {
  const ids = [...selInst].filter(id => instById(id)); if (ids.length !== 1) return;
  const it = instById(ids[0]), def = A.model.defs[it.def], item = def && L() && L().items.find(i => i.id === def.gen);
  // v042: todos os móveis editáveis abrem no editor de ecrã inteiro (v1 com modelo v2 ganha peças; «Manter como está» volta às Medidas)
  if (window.FurnitureEditor && window.FurnitureEditor.canEdit(it.id)) { window.FurnitureEditor.open({instId: it.id}); return; }
  if (!item) { A.toast('Este objeto não tem medidas editáveis'); return; }
  openItem(item, def.params || {}, it.id);
};
$('instExplode').onclick = () => withSel(it => { if (K.explode) { K.explode(A.model, it.id); selInst.delete(it.id); } else A.toast('Ainda não disponível'); }, 'Separado: agora é geometria solta');
$('instClose').onclick = () => { selInst.clear(); drawInsts(); A.req(); };
$('instMove').onclick = () => { A.setTool('move'); A.hint('Toca no objeto e leva-o até ao destino'); };
$('instMoreBtn').onclick = () => { const b = $('instBar'), on = !b.classList.contains('more'); b.classList.toggle('more', on); $('instMoreBtn').setAttribute('aria-expanded', on); lastPop = ''; placePop(true); };
$('instColor').onclick = () => $('instEdit').click();
$('instFocus').onclick = () => {
  const ids = [...selInst].filter(id => instById(id)); if (!ids.length) return;
  const box = new THREE.Box3(); ids.forEach(id => { const it = instById(id), d = A.model.defs[it.def], bb = d && d.box; if (!bb) return;
    const M = M4(it.T); for (let i = 0; i < 8; i++) box.expandByPoint(new THREE.Vector3(bb[i & 1][0], bb[(i >> 1) & 1][1], bb[(i >> 2) & 1][2]).applyMatrix4(M)); });
  if (!box.isEmpty()) { box.expandByScalar(0.6); A.fitBox(box); }
  $('instBar').classList.remove('more');
};

/* ganchos: selecionar, apagar, mover e pintar componentes */
let lastInstTap = null;  // v043: toque duplo
A.EXT.downHooks.push((tool, x, y) => {
  if (!['select', 'erase', 'move', 'paint', 'rotate'].includes(tool)) return false;
  if (A.st && A.st.kind && A.st.kind !== 'moveInst') return false;
  if (tool === 'move' && A.st && A.st.kind === 'moveInst') { moveInstCommit(); return true; }
  const pi = pickInst(x, y); if (!pi || pi.dist > faceDist(x, y) + 1e-6) { if (tool === 'select') { selInst.clear(); drawInsts(); } return false; }
  const it = instById(pi.id); if (!it) return false;
  if (A.EXT.houseTap && A.EXT.houseTap(tool, it, pi, x, y)) return true;   // v060-casa: telhado, escada, guardas
  // v043 mobília v2: toque duplo num móvel abre o editor
  if (tool === 'select') { const now = performance.now(), dbl = lastInstTap && lastInstTap.id === it.id && now - lastInstTap.t < 380; lastInstTap = {id: it.id, t: now};
    if (dbl && window.FurnitureEditor && window.FurnitureEditor.canEdit(it.id)) { lastInstTap = null; selInst.clear(); selInst.add(it.id); A.clearSel(); drawInsts(); window.FurnitureEditor.open({instId: it.id}); return true; }
    const dd = dbl && A.model.defs[it.def];  // v042: toque duplo numa cozinha/roupeiro/estante → construtor
    if (dd && dd.run && window.RunBuilder) { lastInstTap = null; window.RunBuilder.open(dd.run.type || 'cozinha', {instId: it.id}); return true; } }
  if (tool === 'select') { selInst.has(it.id) ? selInst.delete(it.id) : selInst.add(it.id); A.clearSel(); drawInsts(); A.hint(selInst.size ? 'Objeto selecionado · usa o menu junto dele' : 'Toca num objeto, face ou aresta'); return true; }
  if (tool === 'erase') { const base = A.snapJ(); holeWarn = null; closeHole(it); if (K.removeInst) K.removeInst(A.model, it.id); else A.model.inst = A.model.inst.filter(i => i !== it); selInst.delete(it.id); A.lastOp = null; A.commit(base); A.rebuild(); if (holeWarn) A.toast(holeWarn); return true; }
  if (tool === 'rotate') { const base = A.snapJ(); holeWarn = null; rotateInst(it, Math.PI / 2); A.lastOp = null; A.commit(base); A.rebuild(); A.toast(holeWarn || 'Rodado 90°'); return true; }
  // os objetos não se pintam com a paleta (a cor vem das medidas): não mexe no modelo nem no histórico (R-22)
  if (tool === 'paint') { const def = A.model.defs[it.def], item = def && L() && L().items.find(i => i.id === def.gen);
    A.toast(item && (item.params || []).some(p => p.type === 'color') ? 'Para mudar a cor de um objeto: Selecionar → Medidas' : 'Os objetos não se pintam: pinta as faces das paredes e do chão'); return true; }
  if (tool === 'move') {
    const inf = A.inferAt(x, y, false, null);
    // durante o arrasto muda-se o T no próprio modelo e só a matriz do objeto; base serve para cancelar e para o histórico
    A.st = {kind: 'moveInst', base: A.snapJ(), id: it.id, T0: it.T.slice(), from: inf ? inf.p : pi.p, delta: [0, 0, 0]};
    A.hint('Leva até ao destino e toca. Ou escreve a distância'); A.vlabel();
    return true;
  }
  return false;
});
function moveInstApply(delta) {
  const s = A.st, it = instById(s.id); if (!it) return;
  // T0 com a translação somada (a rotação não muda): sem matrizes novas nem JSON.parse
  const T = s.T0.slice(); T[12] += delta[0]; T[13] += delta[1]; T[14] += delta[2];
  it.T = T; s.delta = delta; setInstT(s.id, T);
}
function moveInstCommit(delta) {
  const s = A.st; if (!s) return;
  if (delta) moveInstApply(delta);
  A.st = null; A.clearFx(); A.chip(0, 0, '');
  if (len(s.delta) < 1e-6) { const it = instById(s.id); if (it) { it.T = s.T0.slice(); setInstT(s.id, it.T); } return; }
  const it = instById(s.id); if (it && K.moveInst) K.moveInst(A.model, s.id, it.T);
  // durante o arrasto o vão fica onde estava; só aqui se fecha o antigo e se abre o novo
  holeWarn = null; if (it) followHole(it, s.T0);
  A.lastOp = {type: 'moveInst', base: s.base, id: s.id, T0: s.T0, u: norm(s.delta)}; A.commit(s.base); A.rebuild();
  A.hint('Movido. Escreve outro valor para corrigir'); A.vlabel(A.fmt(len(s.delta))); if (holeWarn) A.toast(holeWarn);
}
A.EXT.moveHooks.push((tool, x, y, pressed) => {
  const s = A.st; if (!s || s.kind !== 'moveInst') return false;
  const inf = A.infer(x, y, {anchor: s.from}); if (!inf) return true;
  A.clearFx(); A.showInf(inf, s.from);
  let d = sub(inf.p, s.from); if (Math.abs(d[1]) < 1e-9 || inf.axis !== 2) d = [d[0], inf.axis === 2 ? d[1] : 0, d[2]];
  moveInstApply(d); A.fxLine(s.from, add(s.from, d), 0x1a6fe0, true);
  A.vlabel(A.fmt(len(d))); A.chip(x, y, A.fmt(len(d)) + ' m' + (A.chipText(inf) ? ' · ' + A.chipText(inf) : '')); A.req();
  return true;
});
A.registerTool({id: 'moveInst', label: 'Distância', anchor: () => A.st && A.st.from,
  up() { moveInstCommit(); },
  value(nums) { const s = A.st, u = len(s.delta) > 1e-9 ? norm(s.delta) : (A.lock ? A.lock.u : [1, 0, 0]); moveInstCommit(mul(u, nums[0])); },
  revalue(nums, L0) { A.model = JSON.parse(L0.base); const it = instById(L0.id); if (!it) return; it.T = new THREE.Matrix4().makeTranslation(...mul(L0.u, nums[0])).multiply(M4(L0.T0)).toArray(); holeWarn = null; followHole(it, L0.T0); A.commit(L0.base); A.rebuild(); if (holeWarn) A.toast(holeWarn); }
});

/* ================= Rodar ================= */
A.registerTool({id: 'rotate', key: 'q', hint: 'Toca num objeto para o rodar 90°', down() { A.toast('Toca num objeto da biblioteca para o rodar'); }});

/* A ferramenta Parede, a seleção de paredes inteiras e as pegas estão em ui/walls-ui.js (v0.5) */

/* ================= Biblioteca ================= */
let libCat = null, curItem = null, curParams = null, editInst = null;
function openLib() {
  const lib = L(); if (!lib) { A.toast('A biblioteca ainda não está carregada'); return; }
  if (window.SkretchLibraryUI) { window.SkretchLibraryUI.show(); return; }   // catálogo novo (ui/library-ui.js)
  const cats = lib.cats || [];
  if (!libCat) libCat = cats[0] && cats[0].id;
  $('libCats').innerHTML = cats.map(c => `<button data-cat="${esc(c.id)}" class="${c.id === libCat ? 'on' : ''}">${esc(c.name)}</button>`).join('');
  $('libCats').querySelectorAll('button').forEach(b => b.onclick = () => { libCat = b.dataset.cat; openLib(); });
  const items = lib.items.filter(i => i.cat === libCat);
  $('libGrid').innerHTML = items.map(i => `<button data-item="${esc(i.id)}"><span class="ico">${i.icon || ''}</span><span>${esc(i.name)}</span></button>`).join('');
  $('libGrid').querySelectorAll('button').forEach(b => b.onclick = () => openItem(lib.items.find(i => i.id === b.dataset.item)));
  $('libItem').style.display = 'none'; $('libGrid').style.display = 'grid'; $('libCats').style.display = 'flex';
  $('libSheet').classList.add('show');
}
/* objeto atual (o que a ferramenta Colocar vai pôr) com as medidas por omissão ou as dadas */
function setCur(item, params, instId) {
  curItem = item; editInst = instId || null;
  curParams = {}; (item.params || []).forEach(p => { curParams[p.key] = params && params[p.key] != null ? params[p.key] : p.default; });
  // candeeiros de teto: altura do teto = altura das paredes nas Definições
  (item.params || []).forEach(p => { if (p.key === 'ceil' && !(params && params.ceil != null)) curParams.ceil = Math.min(p.max ?? 9, Math.max(p.min ?? 0, S.wallHeight)); });
}
function openItem(item, params, instId) {
  setCur(item, params, instId);
  $('libTitle').textContent = item.name;
  const box = $('libParams'); box.innerHTML = '';
  (item.params || []).forEach(p => {
    const row = document.createElement('label'); row.className = 'setRow';
    const sp = document.createElement('span'); sp.textContent = p.label; row.append(sp);
    let inp;
    if (p.type === 'choice') { inp = document.createElement('select'); (p.choices || []).forEach(ch => { const v = Array.isArray(ch) ? ch[0] : (ch.value ?? ch); const t = Array.isArray(ch) ? ch[1] : (ch.label ?? ch); const o = document.createElement('option'); o.value = v; o.textContent = t; inp.append(o); }); inp.value = curParams[p.key]; inp.onchange = () => { const raw = inp.value; curParams[p.key] = isNaN(+raw) || raw === '' ? raw : +raw; drawPreview(); }; }
    else if (p.type === 'color') { inp = document.createElement('input'); inp.type = 'color'; inp.value = curParams[p.key]; inp.oninput = () => { curParams[p.key] = inp.value; drawPreview(); }; }
    else { inp = document.createElement('input'); inp.type = 'number'; inp.inputMode = 'decimal'; if (p.step) inp.step = p.step; if (p.min != null) inp.min = p.min; if (p.max != null) inp.max = p.max; inp.value = curParams[p.key]; inp.onchange = () => { let v = parseFloat(String(inp.value).replace(',', '.')); if (!isFinite(v)) v = p.default; if (p.min != null) v = Math.max(p.min, v); if (p.max != null) v = Math.min(p.max, v); curParams[p.key] = v; inp.value = v; drawPreview(); }; }
    inp.id = 'lp_' + p.key; row.append(inp); box.append(row);
  });
  $('libPlace').textContent = editInst ? 'Aplicar medidas' : 'Colocar';
  pvAng = 0;
  if (window.SkretchLibraryUI) window.SkretchLibraryUI.showDetails(item, !!editInst);
  else { $('libGrid').style.display = 'none'; $('libCats').style.display = 'none'; $('libItem').style.display = 'block'; }
  $('libSheet').classList.add('show');
  drawPreview();
}
/* pré-visualização do objeto: luz de estúdio, sombra suave; arrastar com o dedo roda o objeto */
let pv = null, pvAng = 0;
// v060: plantas e peças v2 mostram-se como vão ficar (folhas, materiais), não só a silhueta
function fullLook(b) { if (b.veg && window.ExtMats) return {g: ExtMats.vegGeo(b.veg.id, b.veg.params), mats: ExtMats.veg(), shared: true}; if (b.v2 && window.FurnMatFactory) { const r = window.FurnMatFactory.forDef(b.v2, 'main'); return {g: r.g, mats: r.mats, e: window.FurnMatFactory.edges(r.g)}; } return null; }
function drawPreview() {
  const cvs = $('libPrev'), ST = window.SkretchStudio && window.SkretchStudio.can;
  if (!pv && ST) pv = {st: 1, def: null, raf: 0};
  else if (!pv) {
    const r = new THREE.WebGLRenderer({canvas: cvs, antialias: true, alpha: true}); r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8d8a86, 0.85 * Math.PI));
    const dl = new THREE.DirectionalLight(0xffffff, 0.75 * Math.PI); dl.position.set(-2, 5, 4); sc.add(dl);
    const fl = new THREE.DirectionalLight(0xe9f0ff, 0.3 * Math.PI); fl.position.set(5, 2.5, 1); sc.add(fl);
    pv = {r, sc, cam: new THREE.PerspectiveCamera(30, 1, 0.01, 100), obj: null, sp: null};
  }
  if (!pv.drag) {
    pv.drag = 1; let drag = null;
    cvs.addEventListener('pointerdown', e => { drag = {x: e.clientX, a: pvAng}; try { cvs.setPointerCapture(e.pointerId); } catch (x) {} });
    cvs.addEventListener('pointermove', e => { if (!drag) return; pvAng = drag.a + (e.clientX - drag.x) * 0.012; pvRender(); });
    const end = () => { drag = null; }; cvs.addEventListener('pointerup', end); cvs.addEventListener('pointercancel', end);
  }
  let built; try { built = curItem.build(curParams); } catch (e) { console.warn(e); return; }
  if (pv.st) { pv.def = Object.assign({cat: curItem.cat, gen: curItem.id}, built); pv.sp = true; }
  if (pv.obj) { pv.sc.remove(pv.obj); pv.obj.children.forEach(c => { if (!c.userData.shared) c.geometry.dispose(); }); }
  let bb; if (pv.st) { bb = new THREE.Box3(); built.geo.v.forEach(p => bb.expandByPoint(new THREE.Vector3(p[0], p[1], p[2]))); }
  else {
    const X = fullLook(built), g = X ? X.g : geoTris(built.geo), grp = new THREE.Group();
    if (X) { const q = new THREE.Mesh(X.g, X.mats); q.userData.shared = X.shared; grp.add(q); if (X.e) grp.add(new THREE.LineSegments(X.e, instEdge)); }
    else grp.add(new THREE.Mesh(g, instFront), new THREE.LineSegments(geoEdges(built.geo), instEdge));
    pv.sc.add(grp); pv.obj = grp;
    bb = new THREE.Box3().setFromBufferAttribute(g.attributes.position); pv.sp = bb.getBoundingSphere(new THREE.Sphere());
  }
  pvRender();
  const s = bb.getSize(new THREE.Vector3());
  $('libDims').textContent = A.fmt(s.x) + ' × ' + A.fmt(s.z) + ' × ' + A.fmt(s.y) + ' m (largura × fundo × altura)' + (built.cut ? ' · abre um vão de ' + A.fmt(built.cut.w) + ' × ' + A.fmt(built.cut.h) : '');
  if (window.SkretchLibraryUI && window.SkretchLibraryUI.paramsChanged) window.SkretchLibraryUI.paramsChanged({w: s.x, d: s.z, h: s.y}, built.cut || null);
}
function pvRender() {
  if (!pv || !pv.sp) return;
  if (pv.st) { if (!pv.raf) pv.raf = requestAnimationFrame(() => { pv.raf = 0; const c = $('libPrev'); if (pv.def && window.SkretchStudio.paint(c, pv.def, pvAng, c.clientWidth || 300, c.clientHeight || 180)) pvRender(); }); return; }
  const cvs = $('libPrev'), sp = pv.sp;
  const w = cvs.clientWidth || 300, h = cvs.clientHeight || 180; pv.r.setPixelRatio(Math.min(devicePixelRatio, 2)); pv.r.setSize(w, h, false);
  pv.cam.aspect = w / h; pv.cam.updateProjectionMatrix();
  const d = new THREE.Vector3(0.78, 0.62, 1.15).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), pvAng);
  const fit = sp.radius / Math.sin(Math.PI * 30 / 360) * (w < h ? h / w : 1) * 1.08;
  pv.cam.position.copy(sp.center).add(d.multiplyScalar(fit)); pv.cam.lookAt(sp.center);
  pv.r.render(pv.sc, pv.cam);
}
$('libBack').onclick = () => openLib();
$('libPlace').onclick = () => {
  if (!curItem) return;
  $('libSheet').classList.remove('show');
  if (!editInst && window.SkretchLibraryUI) window.SkretchLibraryUI.used(curItem.id);
  if (editInst) {
    const it = instById(editInst); if (!it) return;
    const base = A.snapJ(), def = A.model.defs[it.def];
    let built; try { built = buildCur(); } catch (e) { A.toast('Medidas inválidas'); return; }
    const nd = defForCur(built);
    it.def = nd; if (K.moveInst) K.moveInst(A.model, it.id, it.T);
    holeWarn = null; followHole(it);
    A.lastOp = null; A.commit(base); A.rebuild(); A.toast(holeWarn || 'Medidas aplicadas'); return;
  }
  A.setTool('place');
};
// ponte para o catálogo (ui/library-ui.js)
A.EXT.lib = {
  // v0.5: porta/janela posta diretamente numa parede (ui/walls-ui.js). p = ponto na face, n = normal virada para quem olha
  placeOnWall(item, p, n, y0) {
    setCur(item); const built = buildCur(), bb = builtBox(built), pos = add([p[0], y0, p[2]], mul(n, 0.0005 - bb[0][2]));
    const T = new THREE.Matrix4().makeTranslation(pos[0], pos[1], pos[2]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(n[0], n[2]))).toArray();
    const id = K.place(A.model, defForCur(built), T); let r = {ok: true};
    if (built.cut) r = K.openingForInst(A.model, id) || r;
    return {id, ok: r.ok !== false, reason: r.reason};
  },
  cut(item) { setCur(item); return buildCur().cut || null; },
  select(item) { setCur(item); },
  openItem(item, params) { openItem(item, params); },
  get cur() { return curItem; }, get params() { return curParams; }, get editing() { return editInst; },
  place() { $('libPlace').onclick(); },
  dims(item, params) { return item.build ? (() => { const b = builtBox(item.build(params || {})); return {w: b[1][0] - b[0][0], d: b[1][2] - b[0][2], h: b[1][1] - b[0][1], y0: b[0][1]}; })() : null; }
};
A.registerTool({id: 'library', key: 'o', hint: 'Escolhe um objeto da biblioteca', activate() { setTimeout(openLib, 0); }, down() { openLib(); }});

/* ================= Colocar ================= */
let ghost = null, ghostT = null, ghostRot = 0;
function clearGhost() { if (ghost) { scene.remove(ghost); ghost.children.forEach(c => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); }); ghost = null; } }
// o objeto paramétrico só é reconstruído quando o item ou as medidas mudam (não a cada movimento da caneta)
let builtCache = null;
function buildCur() {
  const key = curItem.id + ':' + JSON.stringify(curParams);
  if (!builtCache || builtCache.key !== key) builtCache = {key, built: curItem.build(curParams)};
  return builtCache.built;
}
// reutilizar a definição de um objeto igual (mesmo gerador e medidas) em vez de duplicar a geometria a cada colocação
function defForCur(built) {
  const m = A.model, pj = JSON.stringify(curParams);
  // 0.4.3 «Os meus móveis» (ui/my-furniture.js): definição completa guardada (com os campos v2); reutiliza-se enquanto a ficha não mudar
  if (curItem.myDef) {
    for (const id in (m.defs || {})) { const d = m.defs[id]; if (d && d.my === curItem.id && d.myRev === curItem.myRev) return id; }
    const id = K.defFromGeo(m, curItem.myDef); m.defs[id].my = curItem.id; m.defs[id].myRev = curItem.myRev; return id;
  }
  // v060: peças de rua e plantas
  if ((curItem.toTpl || curItem.veg) && !curItem.v2) return L().defFor(K, m, curItem, curParams);
  // v043 mobília v2: móvel personalizado no editor (definição v2 pronta); reaproveita a mesma ao colocar várias vezes
  if (curItem.v2) { if (curItem.defId && m.defs[curItem.defId]) return curItem.defId; return (curItem.defId = K.defFromGeo(m, curItem.v2)); }
  for (const id in (m.defs || {})) { const d = m.defs[id]; if (d && d.gen === curItem.id && JSON.stringify(d.params || {}) === pj && JSON.stringify(d.cut || null) === JSON.stringify(built.cut || null)) return id; }
  return K.defFromGeo(m, {name: curItem.name, cat: curItem.cat, geo: built.geo, params: Object.assign({}, curParams), gen: curItem.id, cut: built.cut});
}
// caixa da geometria do objeto, calculada 1 vez por objeto construído (antes: a cada movimento da caneta)
const builtBoxes = new WeakMap();
function builtBox(built) {
  let bb = builtBoxes.get(built);
  if (bb) return bb;
  const g = built.geo; bb = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  g.v.forEach(p => { for (let k = 0; k < 3; k++) { bb[0][k] = Math.min(bb[0][k], p[k]); bb[1][k] = Math.max(bb[1][k], p[k]); } });
  builtBoxes.set(built, bb);
  return bb;
}
/* ---- raios para Colocar: a face mais próxima de qualquer lado (respeita a profundidade) ---- */
const prc = new THREE.Raycaster(), dsMat = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
function rayModel(o, d, far) {
  const mf = A.meshF, tf = A.triFace; if (!mf || !tf || !tf.length) return null;
  prc.set(o, d); prc.near = 0; prc.far = far || Infinity;
  const proxy = new THREE.Mesh(mf.geometry, dsMat); proxy.matrixWorld.copy(mf.matrixWorld);
  const hs = prc.intersectObject(proxy, false);
  for (const h of hs) {
    const fi = tf[h.faceIndex]; if (fi == null || !A.model.f[fi]) continue;
    let n = K.faceNormal(A.model, A.model.f[fi]); if (dot(n, A3(d)) > 0) n = mul(n, -1);   // normal virada para quem olha
    return {fi, p: A3(h.point), n, dist: h.distance};
  }
  return null;
}
function rayInst(o, d) {
  prc.set(o, d); prc.near = 0; prc.far = Infinity;
  const h = prc.intersectObjects(instGroup.children.filter(m => m.isMesh && m.visible && m.userData.inst), false)[0];
  if (!h || !h.face) return null;
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
  return {p: A3(h.point), n: A3(n), dist: h.distance, inst: h.object.userData.inst};
}
// um ponto está dentro de uma divisão fechada? (raios horizontais em 16 direções batem quase todos numa parede)
const encCache = new Map(); A.EXT.onRebuild.push(() => encCache.clear());
function enclosed(p) {
  const k = Math.round(p[0] * 4) + ',' + Math.round(p[1] * 4) + ',' + Math.round(p[2] * 4);
  if (encCache.has(k)) return encCache.get(k);
  const o = new THREE.Vector3(p[0], p[1], p[2]); let hit = 0;
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, h = rayModel(o, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 60);
    if (h && Math.abs(h.n[1]) < 0.3) hit++;
  }
  const r = hit >= 13; encCache.set(k, r); return r;
}
// metade da caixa do objeto, rodada no chão, ao longo de uma direção horizontal u
function halfAlong(bb, ang, u) {
  const c = Math.cos(ang), s = Math.sin(ang), ex = [c, 0, -s], ez = [s, 0, c];
  const hx = (bb[1][0] - bb[0][0]) / 2, hz = (bb[1][2] - bb[0][2]) / 2;
  const cx = (bb[0][0] + bb[1][0]) / 2, cz = (bb[0][2] + bb[1][2]) / 2;
  return {h: Math.abs(dot(ex, u)) * hx + Math.abs(dot(ez, u)) * hz, off: dot(add(mul(ex, cx), mul(ez, cz)), u)};
}
// objeto de chão nunca fica dentro de uma parede: a partir do ponto tocado (livre), mede o espaço até às paredes
// nos 4 sentidos da caixa e limita o centro arredondado para a caixa caber
function nudgeFromWalls(p0, pos, ang, bb) {
  const y = p0[1] + Math.min(0.3, Math.max(0.05, (bb[1][1] - bb[0][1]) / 2));
  const c = Math.cos(ang), s = Math.sin(ang), o = new THREE.Vector3(p0[0], y, p0[2]);
  let p = pos.slice();
  for (const u of [[c, 0, -s], [s, 0, c]]) {
    const v = mul(u, -1), hu = halfAlong(bb, ang, u), hv = halfAlong(bb, ang, v);
    const fr = d => { const h = rayModel(o, new THREE.Vector3(d[0], 0, d[2]), 30); return h && Math.abs(h.n[1]) < 0.3 ? h.dist : Infinity; };
    const fu = fr(u), fv = fr(v);
    if (fu === Infinity && fv === Infinity) continue;
    const hiS = fu - (hu.h + hu.off) - 0.001, loS = -(fv - (hv.h + hv.off) - 0.001);
    let t = dot(sub(p, p0), u);
    if (loS > hiS) t = (loS + hiS) / 2; else t = Math.min(hiS, Math.max(loS, t));
    p = add(p, mul(u, t - dot(sub(p, p0), u)));
  }
  return p;
}
function thinFace(h) {
  const f = A.model.f[h.fi], P = f.o.map(i => A.model.v[i]);
  if (Math.abs(h.n[1]) > 0.8) {   // horizontal: estreita e acima do chão
    const ext = k => Math.max(...P.map(p => p[k])) - Math.min(...P.map(p => p[k]));
    return Math.min(ext(0), ext(2)) < 0.45 && Math.max(...P.map(p => p[1])) > 0.3;
  }
  if (Math.abs(h.n[1]) > 0.2) return false;
  const al = norm(cross([0, 1, 0], h.n)), s = P.map(p => dot(p, al));
  return Math.max(...s) - Math.min(...s) < 0.45;
}
const SMALL_ON_TOP = it => it.mount === 'floor' && it.id !== 'tapete';
function placementAt(x, y, built) {
  const bb = builtBox(built);
  const depth = bb[1][2] - bb[0][2];
  // objetos de parede que ficam no ar (aplique, espelho, quadro, armário superior…): só na parede, à altura que já
  // trazem na geometria («Altura ao chão»); no chão ficariam a flutuar. Os que assentam no chão (rodapé) podem ir aos dois
  const wallOnly = curItem.mount === 'wall' && bb[0][1] > 0.01;
  const floorItem = (curItem.mount || 'floor') === 'floor';
  const R = A.setRay(x, y), O = R.origin.clone(), D = R.direction.clone();
  let h = floorItem ? rayModel(O, D) : A.hitFace(x, y);
  if (h && !floorItem) h = rayModel(O, D) || h;   // a face mais próxima, mesmo vista por trás
  let pos, ang = ghostRot, onWall = null, xray = false;
  // objetos pequenos em cima de outros (candeeiro na mesa, TV no móvel)
  if (floorItem && SMALL_ON_TOP(curItem)) {
    const fw = Math.max(bb[1][0] - bb[0][0], bb[1][2] - bb[0][2]), fh = bb[1][1] - bb[0][1];
    const hi = fw <= 1.4 && fh <= 1.3 ? rayInst(O, D) : null;
    if (hi && hi.n[1] > 0.8 && (!h || hi.dist < h.dist) && hi.p[1] > 0.15) {
      const st = A.stepAt(hi.p); pos = [A.roundTo(hi.p[0], st), hi.p[1], A.roundTo(hi.p[2], st)];
      const T = new THREE.Matrix4().makeTranslation(pos[0], pos[1], pos[2]).multiply(new THREE.Matrix4().makeRotationY(ang)).toArray();
      return {T, onWall: null, depth, needWall: false, onTop: hi.inst};
    }
  }
  // objeto de chão e o raio bate primeiro numa face estreita (topo de parede, ombreira de um vão, topo de muro):
  // não serve de apoio nem de encosto, continuar o raio até à face seguinte
  for (let k = 0; floorItem && h && k < 6 && thinFace(h); k++) { h = rayModel(new THREE.Vector3(...h.p).addScaledVector(D, 0.002), D); xray = true; }
  if (h && Math.abs(h.n[1]) < 0.2) {
    let hp = h.p, hn = h.n, fi = h.fi;
    if (floorItem) {
      // parede vista de fora com uma divisão do outro lado: o objeto vai para dentro, encostado à face de lá
      const f0 = A.model.f[fi], yb = Math.min(...f0.o.map(i => A.model.v[i][1]));
      const back = rayModel(new THREE.Vector3(...sub(hp, mul(hn, 0.001))), new THREE.Vector3(-hn[0], -hn[1], -hn[2]), 1.0);
      const t = back && Math.abs(back.n[1]) < 0.3 ? back.dist + 0.001 : 0;
      const probe = (p, k) => { const q = add(p, mul(hn, k)); q[1] = yb + 0.45; return q; };
      if (!enclosed(probe(hp, 0.3)) && enclosed(probe(hp, -(t + 0.3)))) {
        const inner = sub(hp, mul(hn, t));
        if (t > 0) { hp = inner; hn = mul(hn, -1); fi = back.fi; xray = true; }
      }
    }
    // parede: costas encostadas, frente para fora
    ang = Math.atan2(hn[0], hn[2]);
    const st = A.stepAt(hp);
    pos = hp.slice();
    const f = A.model.f[fi], ys = f.o.map(i => A.model.v[i][1]), y0 = Math.min(...ys);
    const along = norm(cross([0, 1, 0], hn));
    const s0 = A.roundTo(dot(pos, along), st); pos = add(sub(pos, mul(along, dot(pos, along))), mul(along, s0));
    pos[1] = y0;   // a origem dos objetos fica sempre no chão (a altura vem dos parâmetros)
    // pôr as costas (z = -depth/2 local) na face
    pos = add(pos, mul(hn, depth / 2 + 0.0005 - (bb[0][2] + depth / 2)));
    if (floorItem) {   // ao longo da parede: não entrar na parede do canto
      const q = nudgeFromWalls(add(hp, mul(hn, Math.min(0.3, depth / 2))), pos, ang, bb);
      pos = sub(q, mul(hn, dot(sub(q, pos), hn)));
    }
    onWall = {fi, n: hn};
  } else {
    let p = h && h.n[1] > 0.8 ? h.p : A.rayGround(R);
    if (!p) return null;
    const st = A.stepAt(p); p = [A.roundTo(p[0], st), p[1], A.roundTo(p[2], st)];
    if (K.site && A.model.site && Math.abs(p[1]) < 1e-6) p[1] = K.site.heightAt(A.model, [p[0], p[2]]);   // v060: em cima de um deck mais alto
    if (floorItem && h) p = nudgeFromWalls(h.p, p, ang, bb);
    pos = p;
  }
  const T = new THREE.Matrix4().makeTranslation(pos[0], pos[1], pos[2]).multiply(new THREE.Matrix4().makeRotationY(ang)).toArray();
  return {T, onWall, depth, needWall: wallOnly && !onWall, xray};
}
A.registerTool({
  id: 'place', hint: 'Toca onde queres pôr o objeto · na parede encosta sozinho',
  activate() {
    if (!curItem) { setTimeout(() => A.setTool('library'), 0); return; }
    ghostRot = 0; clearGhost();
    let built; try { built = buildCur(); } catch (e) { return; }
    ghost = new THREE.Group(); const gm = geoTris(built.geo);
    if (built.veg && window.ExtMats) { const gv = new THREE.Mesh(ExtMats.vegGeo(built.veg.id, built.veg.params).clone(), ExtMats.veg().clone()); gv.material.transparent = true; gv.material.opacity = 0.8; ghost.add(gv, new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.01, 0.01, 0.01)), new THREE.LineBasicMaterial({color: 0x1a6fe0}))); gm.dispose(); }
    else ghost.add(new THREE.Mesh(gm, new THREE.MeshLambertMaterial({vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false})), new THREE.LineSegments(geoEdges(built.geo), new THREE.LineBasicMaterial({color: 0x1a6fe0, transparent: true, opacity: 0.9, depthTest: false})));
    ghost.children[1].renderOrder = 20;
    ghost.matrixAutoUpdate = false; ghost.visible = false; scene.add(ghost);
    $('placeBar').style.display = 'flex'; $('placeName').textContent = curItem.name;
    { const C = window.Furn2Catalog, cust = !!(curItem.v2 || curItem.myDef || (C && C.libSupported && C.libSupported(curItem.id) && window.FurnitureEditor)), pe = $('placeEdit');
      pe.querySelector('span').textContent = cust ? 'Personalizar' : 'Medidas'; const us = pe.querySelector('use'); if (us) us.setAttribute('href', cust ? '#i-pen' : '#i-dims'); }
  },
  cancel() { clearGhost(); $('placeBar').style.display = 'none'; },
  move(x, y) {
    if (!ghost) return;
    let built; try { built = buildCur(); } catch (e) { return; }
    const pl = placementAt(x, y, built); if (!pl) { ghost.visible = false; A.req(); return; }
    ghostT = pl; ghost.matrix.fromArray(pl.T); ghost.visible = !pl.needWall;
    A.chip(x, y, pl.needWall ? 'toca numa parede' : pl.onTop ? 'em cima' : pl.onWall ? 'encostado à parede' : pl.xray ? 'no chão, atrás da parede' : 'no chão'); A.req();
  },
  down(x, y) {
    let built; try { built = buildCur(); } catch (e) { A.toast('Medidas inválidas'); return; }
    const pl = placementAt(x, y, built) || ghostT; if (!pl) return;
    if (pl.needWall) { A.toast(curItem.name + ' vai na parede: toca numa parede'); return; }
    const base = A.snapJ();
    if (!K.defFromGeo || !K.place) { A.toast('Os componentes ainda não estão no motor'); return; }
    const defId = defForCur(built);
    const id = K.place(A.model, defId, pl.T);
    if (built.cut && pl.onWall && K.openingForInst) {
      const r = K.openingForInst(A.model, id);
      if (r && r.ok === false) A.toast(r.reason || 'Não consegui abrir o vão');   // o motor centra a caixilharia na parede
    }
    A.lastOp = null; A.commit(base); A.rebuild();
    A.toast(curItem.name + ' colocado'); A.chip(0, 0, '');
  }
});
$('placeRot').onclick = () => { ghostRot += Math.PI / 2; A.toast('Rodado 90°'); };
$('placeEdit').onclick = () => { if (curItem && curItem.v2 && window.FurnitureEditor) { const it0 = curItem; window.FurnitureEditor.open({tpl: it0.v2.tpl, params: it0.v2.params, slots: it0.v2.slots, ov: it0.v2.ov, name: it0.name, doneLabel: 'Colocar', onDone: pl => window.FurnitureEditor.placeCustom(pl, null)}); return; } if (curItem && window.FurnitureEditor && window.Furn2Catalog && window.Furn2Catalog.libSupported(curItem.id) && window.FurnitureEditor.customize(curItem, curParams)) return; if (curItem) openItem(curItem, curParams); };  // v043: personalizado → editor; v042: v1 com modelo v2 → «Personalizar»
$('placeDone').onclick = () => A.setTool('select');

/* ================= Chão (materiais) ================= */
let curMat = null;
const texCache = new Map();
function matTexture(mat) {
  if (texCache.has(mat.id)) return texCache.get(mat.id);
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const base = new THREE.Color(mat.color || '#cccccc'), hex = '#' + base.getHexString();
  const shade = k => { const cc = base.clone(); cc.offsetHSL(0, 0, k); return '#' + cc.getHexString(); };
  g.fillStyle = hex; g.fillRect(0, 0, 256, 256);
  let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const pat = mat.pattern || 'plain';
  if (pat === 'wood') { for (let i = 0; i < 4; i++) { g.fillStyle = shade((rnd() - 0.5) * 0.08); g.fillRect(0, i * 64, 256, 63); for (let k = 0; k < 18; k++) { g.strokeStyle = shade(-0.04 - rnd() * 0.05); g.globalAlpha = 0.35; g.beginPath(); const yy = i * 64 + rnd() * 62; g.moveTo(0, yy); g.bezierCurveTo(80, yy + rnd() * 6 - 3, 170, yy + rnd() * 6 - 3, 256, yy); g.stroke(); } g.globalAlpha = 1; g.fillStyle = shade(-0.18); g.fillRect(0, i * 64 + 63, 256, 1); g.fillRect((i * 97) % 256, i * 64, 1, 64); } }
  else if (pat === 'tile') { g.fillStyle = shade(-0.15); for (let i = 0; i <= 2; i++) { g.fillRect(i * 128 - 1, 0, 2, 256); g.fillRect(0, i * 128 - 1, 256, 2); } }
  else if (pat === 'stone' || pat === 'carpet') { const img = g.getImageData(0, 0, 256, 256); const amp = pat === 'stone' ? 26 : 14; for (let i = 0; i < img.data.length; i += 4) { const n = (rnd() - 0.5) * amp; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; } g.putImageData(img, 0, 0); if (pat === 'stone') { g.strokeStyle = shade(-0.2); g.globalAlpha = 0.5; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(0, i * 128); g.lineTo(256, i * 128); g.stroke(); g.beginPath(); g.moveTo(i * 128 + (i % 2) * 64, 0); g.lineTo(i * 128 + (i % 2) * 64, 256); g.stroke(); } g.globalAlpha = 1; } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(mat.id, t); return t;
}
const matGroup = new THREE.Group(); scene.add(matGroup); A.EXT.matGroup = matGroup;
const matMatCache = new Map(); // um material por textura (antes criava-se um novo a cada rebuild e nunca era libertado)
function drawMaterials() {
  while (matGroup.children.length) { const c = matGroup.children.pop(); c.geometry.dispose(); }
  const lib = L(); if (!lib || !lib.materials) return;
  const m = A.model, by = new Map();
  m.f.forEach((f, fi) => { if (f.mat && A.faceShown(fi)) (by.get(f.mat) || by.set(f.mat, []).get(f.mat)).push(fi); });
  by.forEach((fis, mid) => {
    const mat = lib.materials.find(x => x.id === mid); if (!mat || (mat.pattern || 'plain') === 'plain') return;
    const pos = [], uv = [], nor = [], sc = mat.scale || 1;
    fis.forEach(fi => {
      const f = m.f[fi]; let t; try { t = A.triangulate(f); } catch (e) { return; }
      const {u, v} = K.basis(t.n);
      t.tris.forEach(tri => { const a = m.v[tri[0]], b = m.v[tri[1]], c = m.v[tri[2]]; const ord = dot(cross(sub(b, a), sub(c, a)), t.n) < 0 ? [tri[0], tri[2], tri[1]] : tri; ord.forEach(i => { const p = m.v[i]; pos.push(...p); nor.push(...t.n); uv.push(dot(p, u) / sc, dot(p, v) / sc); }); });
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    let mm = matMatCache.get(mat.id);
    if (!mm) { mm = new THREE.MeshLambertMaterial({map: matTexture(mat), polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -0.5}); matMatCache.set(mat.id, mm); }
    const mesh = new THREE.Mesh(g, mm);
    matGroup.add(mesh);
  });
}
function showMatBar(on) {
  const bar = $('matBar'), lib = L();
  if (!on || !lib || !lib.materials) { bar.style.display = 'none'; return; }
  if (!curMat) curMat = lib.materials[0].id;
  bar.innerHTML = lib.materials.map(mm => `<button data-mat="${esc(mm.id)}" class="${mm.id === curMat ? 'on' : ''}" aria-label="${esc(mm.name)}" title="${esc(mm.name)}"><i style="background:${esc(mm.color)}"></i><span>${esc(mm.name)}</span></button>`).join('');
  bar.querySelectorAll('button').forEach(b => b.onclick = () => { curMat = b.dataset.mat; showMatBar(true); });
  if (window.SkretchStudio) window.SkretchStudio.swatches(lib.materials.map(m => m.id).filter(i => window.SkretchMaterials.has(i)), (id, u) => { const i = bar.querySelector('[data-mat="' + id + '"] i'); if (i) i.style.backgroundImage = 'url(' + u + ')', i.style.backgroundSize = 'cover'; });
  bar.style.display = 'flex';
}
A.registerTool({
  id: 'floor', key: 'g', hint: 'Escolhe o material e toca no chão ou numa parede',
  activate() { setTimeout(() => showMatBar(true), 0); }, cancel() { showMatBar(false); },
  move(x, y) { const h = A.hitFace(x, y); A.setHL(h ? [h.fi] : []); },
  down(x, y) {
    const h = A.hitFace(x, y); if (!h) return; const lib = L(); if (!lib) return;
    const mat = lib.materials.find(mm => mm.id === curMat); if (!mat) return;
    const base = A.snapJ(); (K.sw ? K.sw.faceRun(A.model, h.fi) : [h.fi]).forEach(fi => { const f = A.model.f[fi]; f.mat = mat.id; f.c = mat.color; });
    A.lastOp = null; A.commit(base); A.rebuild(); A.toast(mat.name);
  }
});

/* ================= Rodapé ================= */
A.registerTool({
  id: 'skirt', key: 'k', hint: 'Toca no chão de uma divisão para pôr rodapé à volta',
  move(x, y) { const h = A.hitFace(x, y); A.setHL(h && h.n[1] > 0.9 ? [h.fi] : []); },
  down(x, y) {
    const lib = L(); if (!lib || !lib.skirting) { A.toast('O rodapé ainda não está na biblioteca'); return; }
    const h = A.hitFace(x, y); if (!h || h.n[1] < 0.9) { A.toast('Toca no chão de uma divisão'); return; }
    const f = A.model.f[h.fi]; let pts = f.o.map(i => A.model.v[i].slice());
    // contorno no sentido anti-horário visto de cima
    let ar = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; ar += a[0] * b[2] - b[0] * a[2]; }
    if (ar > 0) pts.reverse();
    const gaps = doorGaps(pts);
    let geo; try { geo = lib.skirting(pts, {height: S.skirtHeight, thickness: S.skirtThickness, closed: true, gaps}); } catch (e) { console.warn(e); A.toast('Não consegui fazer o rodapé'); return; }
    if (!geo || !geo.v || !geo.v.length) { A.toast('Não consegui fazer o rodapé'); return; }
    if (geo.geo) geo = geo.geo;
    const base = A.snapJ();
    const defId = K.defFromGeo(A.model, {name: 'Rodapé', cat: 'rodapes', geo, params: {height: S.skirtHeight, thickness: S.skirtThickness}, gen: 'skirting'});
    K.place(A.model, defId, new THREE.Matrix4().toArray());
    A.lastOp = null; A.commit(base); A.rebuild(); A.toast('Rodapé colocado');
  }
});
// vãos de portas ao longo do contorno (instâncias de portas cujo vão toca no chão)
function doorGaps(pts) {
  const m = A.model, out = []; if (!m.inst) return out;
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], seg = dist(a, b), u = norm(sub(b, a));
    m.inst.forEach(it => {
      const def = m.defs[it.def]; if (!def || !def.cut || (def.cut.sill || 0) > 0.01) return;
      const c = new THREE.Vector3().setFromMatrixPosition(M4(it.T)), cc = A3(c);
      const t = dot(sub(cc, a), u), perp = len(sub(sub(cc, a), mul(u, t)));
      if (perp < 0.6 && t > -0.05 && t < seg + 0.05) out.push([acc + t - def.cut.w / 2, acc + t + def.cut.w / 2]);
    });
    acc += seg;
  }
  return out;
}

/* para a casca (shell.js): pesquisa, abrir biblioteca/definições */
window.SkretchFeatures = {pickInst, fields: SET_FIELDS, settings: S, openSettings, set: (k, v) => { S[k] = v; saveSet(); }, closeSettings: closeSet, openLib: () => openLib(), openItem: (it, p) => openItem(it, p),
  selected: () => [...selInst].filter(id => instById(id)), clearSel: () => { selInst.clear(); drawInsts(); A.req(); },
  select: id => { if (!instById(id)) return; selInst.clear(); selInst.add(id); drawInsts(); A.req(); },
  selectMany: ids => { selInst.clear(); (ids || []).forEach(id => { if (instById(id)) selInst.add(id); }); drawInsts(); A.req(); }};  // v043: o editor de móveis volta a selecionar o móvel

/* arranque */
A.rebuild();
// para o atualizador: o pacote só é confirmado se a app chegou aqui (verificação extra ao three.js e aos erros)
if (window.SkretchPlatform) window.SkretchPlatform.healthCheck = () => !!window.SkretchApp && !!A.model;
}
