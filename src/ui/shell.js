/* Skretch Down — casca da interface (v0.4.0 «Casa nova»):
   doca de 5 grupos + faixa da ferramenta, disposições (doca / coluna / tablet), cubo e 3D/Planta, topo com o projeto,
   snackbar com «Anular», pesquisa, ecrã vazio e tutorial de 3 passos. Não mexe em gestos nem no modelo. */
{
const A = window.SkretchApp;
if (!A) throw new Error('SkretchApp em falta');
const $ = id => document.getElementById(id);
const root = document.documentElement;
const NAMES = {select: 'Selecionar', wall: 'Parede', line: 'Linha', rect: 'Retângulo', push: 'Puxar', move: 'Mover', rotate: 'Rodar', offset: 'Contorno',
  tape: 'Medir', library: 'Objetos', floor: 'Chão', skirt: 'Rodapé', paint: 'Pintar', erase: 'Apagar', place: 'Colocar'};
const MEASURE = new Set(['line', 'rect', 'push', 'move', 'offset', 'tape', 'wall']);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ico = n => '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

/* ================================================================ disposição */
function lay() {
  const w = innerWidth, h = innerHeight;
  return root.dataset.ui === 'minimal' || (h <= 520 && w > h) ? 'col' : (w >= 900 && h > 520 ? 'tab' : 'dock');
}

/* ---------------- cubo de vistas: segue a câmara; tocar numa face muda a vista ---------------- */
const cubeIn = $('cubeIn');
let lastM = '';
function updCube() {
  const e = A.camera.matrixWorldInverse.elements, f = [1, -1, 1];
  const m = [];
  for (let c = 0; c < 3; c++) { for (let r = 0; r < 3; r++) m.push((f[r] * f[c] * e[c * 4 + r]).toFixed(4)); m.push(0); }
  const t = 'matrix3d(' + m.join(',') + ',0,0,0,1)';
  if (t !== lastM) { lastM = t; cubeIn.style.transform = t; }
}
const DIRS = {back: [0, 0.0008, -1], left: [-1, 0.0008, 0], bottom: [0, -1, 0.0008]};
document.querySelectorAll('#cube .cf').forEach(fc => fc.addEventListener('click', () => {
  const v = fc.dataset.cube;
  if (DIRS[v]) { A.setView('front'); const d = DIRS[v], l = Math.hypot(...d); A.fitBox(A.modelBox(), new A.THREE.Vector3(d[0] / l, d[1] / l, d[2] / l)); }
  else A.setView(v);
}));

/* ---------------- 3D / Planta ---------------- */
$('planBtn').onclick = () => { if (!A.planMode) A.setView('plan'); };
$('v3dBtn').onclick = () => { if (A.planMode) $('planBadge').click(); };
let segView = 'iso';
document.querySelectorAll('[data-seg-view]').forEach(b => b.onclick = () => { segView = b.dataset.segView; A.setView(segView); });

/* ================================================================ doca + faixa */
const GROUPS = {select: ['select'], draw: ['wall', 'line', 'rect', 'tape'], objects: ['library'], edit: ['push', 'move', 'rotate', 'offset', 'erase'], finish: ['floor', 'skirt', 'paint']};
const PAGES = ['draw', 'edit', 'finish'];
const groupOf = t => Object.keys(GROUPS).find(g => GROUPS[g].includes(t)) || null;
const lastIn = lsGet('skretch.lastTools', {draw: 'wall', edit: 'push', finish: 'floor'});
const strip = $('strip'), dock = $('dock');
const tbtn = t => document.querySelector('#tools button[data-tool="' + t + '"]');
let page = PAGES.indexOf(groupOf(lastIn.draw) || 'draw'); if (page < 0) page = 0;
function showPage(i, smooth) {
  page = Math.max(0, Math.min(PAGES.length - 1, i));
  if (root.dataset.lay !== 'dock') return;
  const L = page * strip.clientWidth;
  if (Math.abs(strip.scrollLeft - L) > 1) strip.scrollTo({left: L, behavior: smooth && !reduced() ? 'smooth' : 'auto'});
  markPeek();
}
function markPeek() { dock.querySelectorAll('.dk.grp').forEach(b => b.classList.toggle('peek', b.dataset.group === PAGES[page] && groupOf(A.tool) !== PAGES[page])); }
let scrollT = 0;
strip.addEventListener('scroll', () => {
  clearTimeout(scrollT);
  scrollT = setTimeout(() => { const i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)); if (i !== page) { page = i; markPeek(); } }, 90);
}, {passive: true});
dock.addEventListener('click', e => {
  const b = e.target.closest('button[data-group]'); if (!b) return;
  const g = b.dataset.group, i = PAGES.indexOf(g);
  if (groupOf(A.tool) === g) { showPage(i, true); return; }
  const t = lastIn[g] || GROUPS[g][0];
  showPage(i, true); A.setTool(t);
});
// indicadores partilhados (deslizam entre botões)
const sind = strip.querySelector('.sind'), dind = dock.querySelector('.dind');
function placeInd() {
  if (root.dataset.lay !== 'dock') return;
  const t = A.tool, sb = strip.querySelector('button.on');
  strip.classList.toggle('has', !!sb);
  if (sb) { sind.style.width = sb.offsetWidth + 'px'; sind.style.transform = 'translateX(' + sb.offsetLeft + 'px)'; }
  const g = groupOf(t), db = g && g !== 'objects' ? dock.querySelector(g === 'select' ? '[data-tool=select]' : '[data-group="' + g + '"]') : null;
  dock.querySelectorAll('.dk').forEach(b => b.classList.toggle('cur', b === db || (g === 'objects' && b.dataset.tool === 'library')));
  dock.classList.toggle('has', !!db);
  if (db) dind.style.transform = 'translateX(' + Math.round(db.offsetLeft + db.offsetWidth / 2 - 26) + 'px)';
}

/* ---------------- coluna (Minimal / deitado): submenus por grupo ---------------- */
const CGROUPS = [['select'], ['wall', 'line', 'rect', 'tape'], ['push', 'move', 'rotate', 'offset'], ['library'], ['floor', 'skirt', 'paint'], ['erase']];
const cgroupOf = t => CGROUPS.findIndex(g => g.includes(t));
const rep = CGROUPS.map(g => g[0]);
const fly = $('flyout');
let flyG = -1;
function grouped() { return root.dataset.lay === 'col' && root.classList.contains('mgroups'); }
function markReps() {
  CGROUPS.forEach((g, gi) => g.forEach((t, k) => { const b = tbtn(t); if (!b) return;
    b.classList.toggle('rep', rep[gi] === t); b.classList.toggle('grp', g.length > 1 && rep[gi] === t);
    b.classList.toggle('gstart', k === 0 && gi > 0); }));
}
function closeFly() { if (flyG < 0) return; flyG = -1; fly.classList.remove('show'); fly.innerHTML = ''; }
function openFly(gi, anchor) {
  flyG = gi; fly.innerHTML = '';
  CGROUPS[gi].forEach(t => {
    const o = tbtn(t), b = document.createElement('button'); b.type = 'button'; b.className = 'flyb' + (A.tool === t ? ' on' : ''); b.dataset.fly = t; b.setAttribute('role', 'menuitem');
    b.innerHTML = (o.querySelector('svg') || {}).outerHTML || ''; b.append(Object.assign(document.createElement('span'), {textContent: NAMES[t]}));
    b.onclick = () => { closeFly(); o.click(); };
    fly.append(b);
  });
  const sr = $('stage').getBoundingClientRect(), r = anchor.getBoundingClientRect();
  fly.classList.add('show');
  const h = fly.offsetHeight;
  fly.style.left = Math.round(r.right - sr.left + 10) + 'px';
  fly.style.top = Math.round(Math.max(8, Math.min(sr.height - h - 8, r.top - sr.top + r.height / 2 - h / 2))) + 'px';
}
$('tools').addEventListener('click', e => {
  const b = e.target.closest('button[data-tool]'); if (!b || !grouped()) return;
  const gi = cgroupOf(b.dataset.tool); if (gi < 0 || CGROUPS[gi].length < 2) { closeFly(); return; }
  if (flyG === gi) { closeFly(); return; }
  setTimeout(() => openFly(gi, b), 0);
}, true);
$('stage').addEventListener('pointerdown', e => { if (!fly.contains(e.target)) closeFly(); }, true);

/* ================================================================ estado no <html> */
let lastTool = null, lastDraw = null, lastMeas = null, lastPlan = null, lastMT = null, lastSel = null, lastDone = null, lastPad = null, lastSheet = null;
const padEl = $('pad'), barEl = $('instBar'), doneEl = $('doneBtn'), sheets = document.getElementsByClassName('sheet');
// classes no <html> em vez de :has() (o :has no <body> torna cada mudança do DOM mais cara)
function updFlags() {
  const sel = barEl.style.display === 'flex', done = doneEl.style.display === 'flex', pad = padEl.classList.contains('show');
  let sh = false; for (let i = 0; i < sheets.length; i++) if (sheets[i].classList.contains('show')) { sh = true; break; }
  if (sel !== lastSel) { lastSel = sel; root.classList.toggle('hasSel', sel); }
  if (done !== lastDone) { lastDone = done; root.classList.toggle('doneOn', done); }
  if (pad !== lastPad) { lastPad = pad; root.classList.toggle('padOn', pad); }
  if (sh !== lastSheet) { lastSheet = sh; root.classList.toggle('sheetOn', sh); }
}
function updState() {
  updFlags();
  const t = A.tool;
  if (t !== lastTool) {
    lastTool = t;
    const cg = cgroupOf(t); if (cg >= 0) rep[cg] = t; markReps();
    const g = groupOf(t); if (PAGES.includes(g)) { lastIn[g] = t; lsSet('skretch.lastTools', lastIn); showPage(PAGES.indexOf(g), lastDraw !== null); }
    $('hint').dataset.tool = NAMES[t] || '';
    document.querySelectorAll('[data-seg-view]').forEach(b => b.classList.toggle('on', b.dataset.segView === (A.planMode ? 'plan' : segView)));
    placeInd(); markPeek(); wakeHint();
    if (started && t !== 'library' && t !== 'select') hideEmpty();
  }
  const mt = MEASURE.has(t);
  const draw = !!A.st, meas = draw || (mt && !!A.lastOp) || lastPad;
  if (draw !== lastDraw) { lastDraw = draw; root.classList.toggle('drawing', draw); if (draw) { wakeHint(); hideEmpty(); } }
  if (meas !== lastMeas) { lastMeas = meas; root.classList.toggle('measuring', meas); measureLater(); }
  if (mt !== lastMT) { lastMT = mt; root.classList.toggle('mtool', mt); measureLater(); }
  if (A.planMode !== lastPlan) {
    lastPlan = A.planMode; $('planBtn').setAttribute('aria-pressed', lastPlan);
    $('planBtn').classList.toggle('on', lastPlan); $('v3dBtn').classList.toggle('on', !lastPlan); document.querySelector('.vtog').classList.toggle('plan', lastPlan);
    document.querySelectorAll('[data-seg-view]').forEach(b => b.classList.toggle('on', b.dataset.segView === (lastPlan ? 'plan' : segView)));
  }
}
A.EXT.onFrame.push(() => { updCube(); updState(); });
new MutationObserver(updState).observe(padEl, {attributes: true, attributeFilter: ['class']});
{ const mo = new MutationObserver(updFlags); [...sheets].forEach(el => mo.observe(el, {attributes: true, attributeFilter: ['class']})); }

/* dica: aparece quando muda e esbate-se depois de uns segundos sem desenhar */
let hintT = 0;
function wakeHint() { $('hint').classList.remove('idle'); clearTimeout(hintT); hintT = setTimeout(() => { if (!A.st) $('hint').classList.add('idle'); }, 6500); }
new MutationObserver(wakeHint).observe($('hintTx'), {childList: true, characterData: true, subtree: true});

/* alturas da pilha de baixo → --under (cartões sobre o modelo) e posição da snackbar */
let measRaf = 0;
function measureLater() { cancelAnimationFrame(measRaf); measRaf = requestAnimationFrame(measure); }
function measure() {
  const hb = $('top').getBoundingClientRect();
  root.style.setProperty('--over-px', Math.round(hb.bottom) + 'px');
  if (root.dataset.lay !== 'dock') { root.style.removeProperty('--under'); root.style.setProperty('--snack-b', root.dataset.lay === 'tab' ? '96px' : (root.classList.contains('mtool') ? '84px' : '20px')); return; }
  const sr = $('stage').getBoundingClientRect();
  let top = $('strip').getBoundingClientRect().top;
  const v = $('vcbRow'); if (getComputedStyle(v).display !== 'none') top = Math.min(top, v.getBoundingClientRect().top);
  root.style.setProperty('--under', Math.max(8, Math.round(sr.bottom - top + 10)) + 'px');
  root.style.setProperty('--snack-b', Math.round(innerHeight - top + 10) + 'px');
}

function layout() {
  const L = lay();
  if (root.dataset.lay !== L) root.dataset.lay = L;
  root.classList.toggle('mgroups', L === 'col' && (innerHeight < 740 || innerWidth < 560));
  if (!grouped()) closeFly();
  markReps(); showPage(page, false); placeInd(); measureLater(); A.req();
}
addEventListener('resize', layout);
new MutationObserver(layout).observe(root, {attributes: true, attributeFilter: ['data-ui', 'data-density', 'data-labels']});

/* ================================================================ topo: projeto e estado de gravação */
const P = () => window.SkretchProjects || null;
let savedAt = Date.now(), lastSnap = null;
function isEmptyModel() { const m = A.model; return !m || (!(m.f && m.f.length) && !(m.e && m.e.length) && !(m.inst && m.inst.length)); }
function relTime(ms) {
  const s = (Date.now() - ms) / 1000;
  if (s < 50) return 'agora';
  if (s < 3600) return 'há ' + Math.max(1, Math.round(s / 60)) + ' min';
  const d = new Date(ms); return 'às ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function updSave() {
  const ss = $('saveState'); if (!ss || ss.classList.contains('err')) return;
  const e = isEmptyModel();
  ss.classList.toggle('empty', e);
  const r = relTime(savedAt); ss.textContent = e ? 'Ainda vazia' : r === 'agora' ? 'Guardado' : 'Guardado ' + r;
}
function updName() {
  let n = null; const pj = P();
  try { const c = pj && pj.current && pj.current(); n = c && (c.name || c.title); } catch (e) {}
  $('projName').textContent = n || 'Casa nova';
}
A.EXT.onRebuild.push(() => {
  const n = A.model ? (A.model.f || []).length + ':' + (A.model.e || []).length + ':' + (A.model.inst || []).length + ':' + (A.model.v || []).length : '';
  if (n !== lastSnap) { lastSnap = n; savedAt = Date.now(); }
  updSave(); updEmpty();
});
setInterval(updSave, 30000);
function openProjects() {
  const pj = P();
  if (pj && typeof pj.showGallery === 'function') { try { pj.showGallery(); return; } catch (e) { console.warn(e); } }
  $('menuSheet').classList.add('show');
}
$('projPill').onclick = openProjects;
$('mGallery').onclick = () => { $('menuSheet').classList.remove('show'); openProjects(); };
function hookProjects() {
  const pj = P(); updName();
  $('mGallery').style.display = pj && pj.showGallery ? '' : 'none';
  if (pj && typeof pj.onChange === 'function' && !hookProjects.done) try { hookProjects.done = true; pj.onChange(() => { updName(); savedAt = Date.now(); updSave(); if (isEmptyModel()) { emptyDismissed = false; updEmpty(); } }); } catch (e) {}
}
// o módulo de projetos carrega depois desta casca (marcador v040:js-projetos)
addEventListener('load', hookProjects);
addEventListener('skretch:projects', hookProjects);

/* ================================================================ snackbar (substitui o toast) */
const snack = $('snack'), snackTx = $('snackTx'), snackAct = $('snackAct');
let snackT = 0, snackFn = null, lastRebuild = 0, lastToast = '', lastToastAt = 0;
A.EXT.onRebuild.push(() => { lastRebuild = performance.now(); });
const NOT_ACTION = /^(Não|Toca|Escolhe|A procurar|Tens|Atenção|Este|Os objetos|Para mudar|Esse|Ainda|A biblioteca|O rodapé|Medidas inválidas|Atualizações|A última|Vão fechado|Copiado sem|O projeto guardado)/;
const WARN = /^(Não|Atenção|Esse|Medidas inválidas|Vão fechado|O projeto guardado|A última)/;
function showSnack(text, act) {
  if (!text) return;
  snackTx.textContent = text;
  snack.classList.toggle('warn', WARN.test(text));
  snackFn = act ? act.fn : null; snackAct.textContent = act ? act.label : '';
  snack.classList.toggle('act', !!act);
  snack.classList.remove('show'); void snack.offsetWidth; snack.classList.add('show');
  clearTimeout(snackT); snackT = setTimeout(() => snack.classList.remove('show'), act ? 3600 : 2400);
}
snackAct.onclick = () => { const f = snackFn; snack.classList.remove('show'); snackFn = null; if (f) f(); };
function onToast() {
  const el = $('toast'), t = el.textContent.trim();
  if (!t || !el.classList.contains('show')) return;
  const now = performance.now();
  if (t === lastToast && now - lastToastAt < 150) return;
  lastToast = t; lastToastAt = now;
  let act = null;
  if (t === 'Desfeito') act = !$('redo').disabled ? {label: 'Refazer', fn: () => A.redo()} : null;
  else if (!NOT_ACTION.test(t) && !$('undo').disabled && now - lastRebuild < 700 && t !== 'Refeito') act = {label: 'Anular', fn: () => A.undo()};
  showSnack(t, act);
}
new MutationObserver(onToast).observe($('toast'), {childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class']});

/* ================================================================ pesquisa («Procurar ferramenta ou objeto») */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const SYN = {wall: 'parede muro divisao casa', line: 'linha risco traco desenhar lapis', rect: 'retangulo quadrado caixa chao laje', tape: 'medir fita metrica guia cota distancia regua',
  push: 'puxar push pull extrudir volume altura empurrar', move: 'mover deslocar arrastar', rotate: 'rodar girar virar rotacao', offset: 'contorno offset paralelo afastar espessura',
  erase: 'apagar borracha eliminar remover', floor: 'chao soalho pavimento material azulejo madeira', skirt: 'rodape', paint: 'pintar cor tinta balde', library: 'objetos biblioteca moveis mobilia sofa cama mesa porta janela',
  select: 'selecionar escolher cursor'};
const TOOL_SUB = {wall: 'Desenhar', line: 'Desenhar', rect: 'Desenhar', tape: 'Desenhar', push: 'Editar', move: 'Editar', rotate: 'Editar', offset: 'Editar', erase: 'Editar', floor: 'Acabar', skirt: 'Acabar', paint: 'Acabar', library: 'Objetos', select: 'Selecionar'};
const TOOL_ICO = {wall: 'wall', line: 'line', rect: 'rect', tape: 'tape', push: 'push', move: 'move', rotate: 'rotate', offset: 'offset', erase: 'erase', floor: 'floor', skirt: 'skirt', paint: 'paint', library: 'objects', select: 'select'};
function actions() {
  const F = window.SkretchFeatures || {}, sel = F.selected ? F.selected() : [];
  const a = [
    {t: 'Desfazer', s: 'Ctrl+Z', ic: 'undo', k: 'desfazer anular voltar', run: () => A.undo()},
    {t: 'Refazer', s: 'Ctrl+Y', ic: 'redo', k: 'refazer', run: () => A.redo()},
    {t: 'Ver tudo', s: 'Enquadrar o modelo', ic: 'fit', k: 'ver tudo zoom enquadrar centrar', run: () => A.setView('fit')},
    {t: 'Vista de planta', s: 'De cima, sem rodar', ic: 'plan', k: 'planta cima 2d', run: () => A.setView('plan')},
    {t: 'Vista 3D', s: 'Perspetiva', ic: 'cube', k: 'perspetiva 3d iso', run: () => A.setView('iso')},
    {t: 'Vista de frente', s: 'Alçado', ic: 'front', k: 'frente alcado fachada', run: () => A.setView('front')},
    {t: 'Vista de lado', s: 'Alçado lateral', ic: 'side', k: 'lado direito alcado', run: () => A.setView('right')},
    {t: 'Os teus projetos', s: 'Galeria', ic: 'folder', k: 'projetos galeria abrir guardar', run: openProjects},
    {t: 'Novo projeto', s: 'Projeto', ic: 'plus', k: 'novo projeto limpar comecar', run: () => $('mNew').click()},
    {t: 'Abrir ficheiro', s: 'Projeto .json', ic: 'import', k: 'abrir ficheiro importar carregar json', run: () => $('mFile').click()},
    {t: 'Exportar modelo OBJ', s: 'Copia para outras apps 3D', ic: 'share', k: 'exportar obj partilhar 3d', run: () => $('mObj').click()},
    {t: 'Copiar projeto', s: 'Cópia de segurança em texto', ic: 'copy', k: 'copiar exportar backup seguranca', run: () => $('mCopy').click()},
    {t: 'Apagar todas as guias', s: 'Linhas tracejadas da fita', ic: 'trash', k: 'guias apagar limpar', run: () => $('mGuides').click()},
    {t: 'Definições', s: 'Aparência, caneta, paredes', ic: 'gear', k: 'definicoes configuracoes opcoes preferencias', run: () => F.openSettings && F.openSettings()},
    {t: 'Repetir o tutorial', s: 'Ajuda', ic: 'spark', k: 'tutorial ajuda aprender', run: () => tour.start()},
    {t: root.dataset.theme === 'dark' ? 'Tema claro' : 'Tema escuro', s: 'Aparência', ic: root.dataset.theme === 'dark' ? 'sun' : 'moon', k: 'tema escuro claro noite modo', run: () => setSetting('theme', root.dataset.theme === 'dark' ? 'light' : 'dark')},
    {t: root.dataset.ui === 'minimal' ? 'Interface Normal' : 'Interface Minimal', s: 'Aparência', ic: 'grid', k: 'interface minimal normal doca coluna', run: () => setSetting('ui', root.dataset.ui === 'minimal' ? 'normal' : 'minimal')}
  ];
  if (sel.length) a.unshift(
    {t: 'Mudar medidas do objeto selecionado', s: 'Medidas', ic: 'dims', k: 'medidas tamanho largura altura objeto selecionado', run: () => $('instEdit').click()},
    {t: 'Rodar o objeto selecionado', s: '+90°', ic: 'rotate', k: 'rodar objeto selecionado', run: () => $('instRot').click()},
    {t: 'Duplicar o objeto selecionado', s: 'Copiar ao lado', ic: 'copy', k: 'duplicar copiar objeto', run: () => $('instCopy').click()},
    {t: 'Apagar o objeto selecionado', s: 'Pode-se anular', ic: 'trash', k: 'apagar eliminar objeto', run: () => $('instDel').click()});
  return a;
}
function setSetting(k, v) { const F = window.SkretchFeatures; if (F && F.set) F.set(k, v); }
function score(q, text, extra) {
  if (!q) return 0;
  const t = norm(text), x = norm(extra || '');
  if (t.startsWith(q)) return 100 - t.length * 0.1;
  const words = t.split(/[^a-z0-9]+/);
  if (words.some(w => w.startsWith(q))) return 80 - t.length * 0.1;
  if (t.includes(q)) return 60;
  if (x.split(/\s+/).some(w => w.startsWith(q))) return 45;
  if (x.includes(q)) return 35;
  let i = 0; for (const c of t) if (c === q[i]) i++;   // subsequência (fuzzy)
  return i === q.length && q.length > 2 ? 20 : 0;
}
function hl(text, q) {
  if (!q) return esc(text);
  const t = norm(text), i = t.indexOf(q);
  if (i < 0) return esc(text);
  return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}
function objectHits(q) {
  const SL = window.SkretchLibrary;
  let res = [];
  if (SL && typeof SL.search === 'function') {
    try { res = (SL.search(q) || []).slice(0, 6).map(it => ({t: it.name, s: it.sub || it.dims || it.catName || '', img: it.thumb || null, ic: 'objects', item: it,
      run: () => { if (SL.open) SL.open({item: it.id || it, query: q}); }})); } catch (e) { console.warn(e); }
  } else if (window.Library && window.Library.items) {
    const cats = {}; (window.Library.cats || []).forEach(c => cats[c.id] = c.name);
    res = window.Library.items.map(it => ({it, sc: score(q, it.name, (cats[it.cat] || '') + ' ' + (it.tags || []).join(' '))})).filter(x => x.sc > 0)
      .sort((a, b) => b.sc - a.sc).slice(0, 6).map(({it}) => ({t: it.name, s: cats[it.cat] || 'Objeto', ic: 'objects', icon: it.icon,
        run: () => { const F = window.SkretchFeatures; if (F && F.openItem) F.openItem(it); }}));
  }
  return res;
}
let fRes = [], fSel = 0;
const recent = () => lsGet('skretch.recentSearch', []);
function renderFind() {
  const q = norm($('findIn').value.trim()), box = $('findRes');
  fRes = []; let html = '';
  const sec = (title, items) => { if (!items.length) return; html += '<div class="fsec">' + esc(title) + '</div>';
    items.forEach(it => { const i = fRes.length; fRes.push(it);
      const icn = it.img ? '<span class="fIc" style="background-image:url(&quot;' + esc(it.img) + '&quot;)"></span>' : '<span class="fIc">' + (it.icon ? '<svg class="i" viewBox="0 0 24 24">' + it.icon.replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</svg>' : ico(it.ic || 'search')) + '</span>';
      html += '<button type="button" class="fr' + (i === fSel ? ' sel' : '') + '" data-i="' + i + '">' + icn + '<span class="fTx"><b>' + hl(it.t, q) + '</b>' + (it.s ? '<small>' + esc(it.s) + '</small>' : '') + '</span><kbd>Enter</kbd></button>'; }); };
  if (!q) {
    const r = recent();
    if (r.length) { html += '<div class="fsec">Recentes</div><div class="recent">' + r.map(x => '<button type="button" data-q="' + esc(x) + '">' + ico('history') + esc(x) + '</button>').join('') + '</div>'; }
    sec('Ferramentas', ['wall', 'rect', 'push', 'tape', 'library', 'floor'].map(t => ({t: NAMES[t], s: TOOL_SUB[t], ic: TOOL_ICO[t], run: () => A.setTool(t)})));
    sec('Ações', actions().filter(a => ['Ver tudo', 'Vista de planta', 'Os teus projetos', 'Definições'].includes(a.t)));
  } else {
    sec('Objetos', objectHits(q));
    const tools = Object.keys(NAMES).filter(t => t !== 'place').map(t => ({t: NAMES[t], s: TOOL_SUB[t] + ' · ferramenta', ic: TOOL_ICO[t], run: () => A.setTool(t), sc: score(q, NAMES[t], SYN[t])}));
    const acts = actions().map(a => Object.assign({sc: score(q, a.t, a.k)}, a));
    sec('Ferramentas e ações', [...tools, ...acts].filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 7));
    const F = window.SkretchFeatures; let cur = '';
    const sets = F && F.fields ? F.fields.filter(f => { if (f.sec) { cur = f.sec; f._sec = cur; return false; } f._sec = cur; return f.label; })
      .map(f => ({t: f.label, s: 'Definições › ' + f._sec, ic: f.ic || 'gear', sc: score(q, f.label, f.note || ''), run: () => F.openSettings(f.k)})).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 4) : [];
    sec('Definições', sets);
    if (!fRes.length) html = '<div class="fEmpty"><b>Nada com «' + esc($('findIn').value.trim()) + '»</b>Experimenta «parede», «janela» ou «planta».</div>';
  }
  box.innerHTML = html;
}
function openFind() { $('findSheet').classList.add('show'); $('findIn').value = ''; fSel = 0; renderFind(); setTimeout(() => $('findIn').focus({preventScroll: true}), 60); }
function closeFind() { $('findSheet').classList.remove('show'); $('findIn').blur(); }
function pick(i) {
  const it = fRes[i]; if (!it) return;
  const q = $('findIn').value.trim();
  if (q) { const r = recent().filter(x => x !== q); r.unshift(q); lsSet('skretch.recentSearch', r.slice(0, 6)); }
  closeFind(); setTimeout(() => it.run && it.run(), 0);
}
$('searchBtn').onclick = openFind;
$('setSearch').onclick = () => { const F = window.SkretchFeatures; if (F) F.closeSettings(); openFind(); };
$('findClose').onclick = closeFind;
$('findIn').addEventListener('input', () => { fSel = 0; renderFind(); });
$('findForm').addEventListener('submit', e => { e.preventDefault(); pick(fSel); });
$('findIn').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); fSel = (fSel + (e.key === 'ArrowDown' ? 1 : -1) + fRes.length) % Math.max(1, fRes.length); renderFind();
    const s = $('findRes').querySelector('.fr.sel'); if (s) s.scrollIntoView({block: 'nearest'}); }
  else if (e.key === 'Escape') closeFind();
});
$('findRes').addEventListener('click', e => {
  const r = e.target.closest('[data-q]'); if (r) { $('findIn').value = r.dataset.q; fSel = 0; renderFind(); return; }
  const b = e.target.closest('.fr'); if (b) pick(+b.dataset.i);
});
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openFind(); }
  else if (e.key === 'Escape') { closeFly(); $('instBar').classList.remove('more'); }
});

/* ================================================================ ecrã vazio */
let started = false, emptyDismissed = false;
function updEmpty() {
  const show = started && !emptyDismissed && isEmptyModel() && !A.st && !root.classList.contains('touring');
  if (show !== root.classList.contains('isEmpty')) { root.classList.toggle('isEmpty', show); updSave(); }
}
function hideEmpty() {
  if (!root.classList.contains('isEmpty')) { emptyDismissed = true; return; }
  emptyDismissed = true; root.classList.remove('isEmpty'); root.classList.add('emptyOut');
  setTimeout(() => root.classList.remove('emptyOut'), reduced() ? 0 : 240);
}
// a S Pen a aproximar-se ou um toque fora dos cartões: o papel fica livre para desenhar
addEventListener('pointermove', e => { if (e.pointerType === 'pen' && root.classList.contains('isEmpty')) hideEmpty(); }, true);
// arrastar ou usar dois dedos por cima dos cartões também (quem arrasta quer navegar, não escolher)
const downs = new Map();
addEventListener('pointerdown', e => {
  if (root.classList.contains('isEmpty') && (downs.size || !e.target.closest('.emActs, header, #bottom, .sheet, #snack'))) hideEmpty();
  downs.set(e.pointerId, [e.clientX, e.clientY]);
}, true);
addEventListener('pointermove', e => { const d = downs.get(e.pointerId); if (d && root.classList.contains('isEmpty') && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 12) hideEmpty(); }, true);
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => downs.delete(e.pointerId), true));
$('emDraw').onclick = () => { if (!root.classList.contains('isEmpty')) return; hideEmpty(); A.setTool('wall'); if (!lsGet('skretch.tour', null)) tour.start(); };
$('emOpen').onclick = () => { if (root.classList.contains('isEmpty')) $('mFile').click(); };
const TPL = {estudio: [[0, 0], [6, 0], [6, 5], [0, 5]], t1: [[0, 0], [8.5, 0], [8.5, 6.5], [0, 6.5]], t2: [[0, 0], [10, 0], [10, 8], [0, 8]],
  moradia: [[0, 0], [13, 0], [13, 7], [8, 7], [8, 11], [0, 11]]};
document.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => {
  if (!root.classList.contains('isEmpty')) return;
  const id = b.dataset.tpl, pj = P();
  if (pj && typeof pj.newFromTemplate === 'function') { try { pj.newFromTemplate(id); hideEmpty(); return; } catch (e) { console.warn(e); } }
  const K = A.K, S = window.SkretchSettings || {};
  if (!K.walls) { A.toast('As paredes ainda não estão no motor'); return; }
  const base = A.snapJ();
  const pts = TPL[id].map(([x, z]) => [x - 3, 0, -z + 2]);
  try {
    const r = K.walls(A.model, pts, {thickness: S.wallThickness || 0.15, height: S.wallHeight || 2.7, align: 'center', closed: true});
    if (r && r.ok === false) { A.model = JSON.parse(base); A.rebuild(); A.toast(r.reason || 'Não consegui fazer esta planta'); return; }
  } catch (e) { console.warn(e); A.model = JSON.parse(base); A.rebuild(); A.toast('Não consegui fazer esta planta'); return; }
  A.lastOp = null; A.commit(base); A.rebuild(); hideEmpty(); A.setTool('select'); A.setView('iso');
  A.toast('Planta ' + b.textContent.trim() + ' pronta · altera à tua medida');
});

/* ================================================================ tutorial de 3 passos (interativo) */
const tour = (() => {
  const T = $('tour');
  const STEPS = [
    {tab: 'DESENHAR', title: 'Desenha a primeira parede', text: 'Toca num canto com a S Pen e depois no seguinte. A linha <b>prende-se aos eixos sozinha</b>.',
      enter() { A.setTool('wall'); }, done: c => !!(A.st && A.st.pts && A.st.pts.length >= 2) || c.faces > c.f0},
    {tab: 'MEDIR', title: 'Escreve a medida exata', text: 'Com a parede a seguir a caneta, toca na caixa de medidas e escreve <kbd>4,20</kbd>. A vírgula é a decimal.', vcb: true,
      enter(c) { c.p0 = A.st && A.st.pts ? A.st.pts.length : 0; if (!A.st) A.setTool('wall'); }, done: c => (A.st && A.st.pts ? A.st.pts.length : 0) > c.p0 || c.faces > c.f1},
    {tab: 'NAVEGAR', title: 'Roda e aproxima a vista', text: 'Com <b>dois dedos</b> roda, desloca e aproxima. Um toque duplo vê tudo. A caneta continua a desenhar.',
      enter(c) { c.cam = A.camera.position.clone(); }, done: c => c.cam && A.camera.position.distanceTo(c.cam) > 0.08 * Math.max(1, A.camera.position.distanceTo(A.target))}
  ];
  let i = -1, ctx = {}, raf = 0, readyAt = 0;
  function faces() { return (A.model.f || []).length; }
  function render() {
    const s = STEPS[i];
    $('tourStep').textContent = (i + 1) + ' / 3 · ' + s.tab;
    $('tourTitle').textContent = s.title; $('tourText').innerHTML = s.text;
    T.querySelectorAll('.tbars i').forEach((b, k) => b.style.setProperty('--p', k < i ? 1 : k === i ? 0.35 : 0));
    T.querySelectorAll('.tourTabs span').forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('done', k < i); });
    $('tourNext').classList.remove('ready'); $('tourNext').firstChild.textContent = i === STEPS.length - 1 ? 'Concluir' : 'Seguinte';
    root.classList.toggle('tour-vcb', !!s.vcb);
    requestAnimationFrame(() => root.style.setProperty('--tour-h', Math.round(T.querySelector('.tourCard').offsetHeight + 24) + 'px'));
  }
  function go(k) {
    i = k; if (i >= STEPS.length) { finish(true); return; }
    ctx.f0 = ctx.f1 = faces(); STEPS[i].enter(ctx); readyAt = 0; render();
  }
  function loop() {
    if (i < 0) return;
    const s = STEPS[i];
    if (!readyAt && s.done(Object.assign(ctx, {faces: faces()}))) {
      readyAt = performance.now(); $('tourNext').classList.add('ready');
      T.querySelectorAll('.tbars i')[i].style.setProperty('--p', 1);
      try { A.buzz && A.buzz('success'); } catch (e) {}
    }
    if (readyAt && performance.now() - readyAt > 900 && i < STEPS.length - 1) go(i + 1);
    // alvo tracejado: onde tocar a seguir (só no passo de desenhar)
    const g = $('tourGoal'); let w = null, lab = '';
    if (i === 0 && !readyAt) { const st = A.st; if (!st) { w = [0, 0, 0]; lab = 'começa aqui'; } else if (st.pts && st.pts.length === 1) { const p = st.pts[0]; lab = 'toca aqui a seguir';
      const sr = A.stage.getBoundingClientRect(), inside = q => { const o = A.scr(q); return o.ok && o.x > sr.left + 40 && o.x < sr.right - 60 && o.y > sr.top + 80 && o.y < sr.bottom - 300; };
      w = [[4.2, 0, 0], [-4.2, 0, 0], [0, 0, -4.2], [0, 0, 4.2]].map(d => [p[0] + d[0], p[1], p[2] + d[2]]).find(inside) || null; } }
    const sp = w && A.scr(w);
    if (sp && sp.ok) { g.classList.add('on'); g.style.transform = 'translate(' + Math.round(sp.x) + 'px,' + Math.round(sp.y) + 'px)'; g.querySelector('span').textContent = lab; }
    else g.classList.remove('on');
    raf = requestAnimationFrame(loop);
  }
  function start() {
    hideEmpty(); $('instBar').style.display = 'none';
    root.classList.add('touring'); T.classList.add('show'); ctx = {};
    if (isEmptyModel()) { const V = A.THREE.Vector3; A.fitBox(new A.THREE.Box3(new V(-1.5, 0, -3), new V(5.5, 0.5, 2.5))); }
    go(0); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function finish(done) {
    cancelAnimationFrame(raf); i = -1; T.classList.remove('show'); $('tourGoal').classList.remove('on'); root.classList.remove('touring', 'tour-vcb');
    if (done !== null) lsSet('skretch.tour', done ? 'done' : 'skipped');
    if (done) A.toast('Pronto! Agora é contigo');
  }
  $('tourNext').onclick = () => go(i + 1);
  $('tourSkip').onclick = () => finish(false);
  $('tourLater').onclick = () => finish(null);
  return {start, finish};
})();

/* etiqueta junto à caneta: ponto da cor do eixo e um pulso quando encaixa */
const chipEl = $('chip'); let chipSnap = '';
new MutationObserver(() => {
  const t = chipEl.textContent || '', k = t.split(' · ').slice(1).join(' · ');
  const ax = /vermelho/.test(k) ? 'x' : /verde/.test(k) ? 'y' : /azul/.test(k) ? 'z' : k ? 'p' : '';
  if (chipEl.dataset.ax !== ax) chipEl.dataset.ax = ax;
  if (k && k !== chipSnap && !reduced()) { chipEl.classList.remove('pulse'); void chipEl.offsetWidth; chipEl.classList.add('pulse'); }
  chipSnap = k;
}).observe(chipEl, {childList: true, characterData: true, subtree: true});

window.SkretchShell = {tour: () => tour.start(), search: openFind, snack: showSnack, layout};

/* ================================================================ arranque */
layout(); updState(); updCube(); updName(); updSave();
// o primeiro setTool do arranque já passou: a partir daqui uma ferramenta escolhida tira o ecrã vazio
setTimeout(() => { started = true; updEmpty(); measureLater(); }, 0);
}
