/* Skretch Down — casca da interface: cubo de vistas, barra de vistas (tablet), coluna de ferramentas do modo Minimal
   com submenus, e classes de estado no <html> (a desenhar, a medir) usadas pelo CSS. Não mexe em gestos nem no modelo. */
{
const A = window.SkretchApp;
if (!A) throw new Error('SkretchApp em falta');
const $ = id => document.getElementById(id);
const root = document.documentElement;
const NAMES = {select: 'Selecionar', wall: 'Parede', line: 'Linha', rect: 'Retângulo', push: 'Push/Pull', move: 'Mover', rotate: 'Rodar', offset: 'Offset',
  tape: 'Fita', library: 'Objetos', floor: 'Chão', skirt: 'Rodapé', paint: 'Pintar', erase: 'Apagar', place: 'Colocar objeto'};
const MEASURE = new Set(['line', 'rect', 'push', 'move', 'offset', 'tape', 'wall']);

/* ---------------- cubo de vistas: segue a câmara; tocar numa face muda a vista ---------------- */
const cubeIn = $('cubeIn');
let lastM = '';
function updCube() {
  const e = A.camera.matrixWorldInverse.elements, f = [1, -1, 1];
  // ecrã (CSS: y para baixo) = F · R · F · mundoCSS, com F = diag(1,-1,1)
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

/* ---------------- planta e barra de vistas ---------------- */
$('planBtn').onclick = () => { if (A.planMode) $('planBadge').click(); else A.setView('plan'); };
let segView = 'iso';
document.querySelectorAll('[data-seg-view]').forEach(b => b.onclick = () => { segView = b.dataset.segView; A.setView(segView); });

/* ---------------- Minimal: coluna de grupos com submenus ---------------- */
const GROUPS = [['select'], ['wall', 'line', 'rect'], ['push', 'move', 'rotate', 'offset'], ['tape'], ['library', 'floor', 'skirt', 'paint'], ['erase']];
const groupOf = t => GROUPS.findIndex(g => g.includes(t));
const rep = GROUPS.map(g => g[0]);
const btn = t => document.querySelector('#tools button[data-tool="' + t + '"]');
const fly = $('flyout');
let flyG = -1;
function grouped() { return root.dataset.ui === 'minimal' && root.classList.contains('mgroups'); }
function markReps() {
  GROUPS.forEach((g, gi) => g.forEach((t, k) => { const b = btn(t); if (!b) return;
    b.classList.toggle('rep', rep[gi] === t); b.classList.toggle('grp', g.length > 1 && rep[gi] === t);
    b.classList.toggle('gstart', k === 0 && gi > 0); }));
}
function closeFly() { if (flyG < 0) return; flyG = -1; fly.classList.remove('show'); fly.innerHTML = ''; }
function openFly(gi, anchor) {
  flyG = gi; fly.innerHTML = '';
  GROUPS[gi].forEach(t => {
    const o = btn(t), b = document.createElement('button'); b.type = 'button'; b.className = 'flyb' + (A.tool === t ? ' on' : ''); b.dataset.fly = t; b.setAttribute('role', 'menuitem');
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
  const gi = groupOf(b.dataset.tool); if (gi < 0 || GROUPS[gi].length < 2) { closeFly(); return; }
  if (flyG === gi) { closeFly(); return; }
  setTimeout(() => openFly(gi, b), 0);   // depois do clique normal ativar a ferramenta do grupo
}, true);
$('stage').addEventListener('pointerdown', e => { if (!fly.contains(e.target)) closeFly(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') closeFly(); });

/* ---------------- estado no <html> ---------------- */
let lastTool = null, lastDraw = null, lastMeas = null, lastPlan = null;
function updState() {
  const t = A.tool;
  if (t !== lastTool) {
    lastTool = t; const gi = groupOf(t); if (gi >= 0) rep[gi] = t; markReps();
    $('hint').dataset.tool = NAMES[t] || '';
    document.querySelectorAll('[data-seg-view]').forEach(b => b.classList.toggle('on', b.dataset.segView === (A.planMode ? 'plan' : segView)));
  }
  const draw = !!A.st, meas = draw || (MEASURE.has(t) && !!A.lastOp) || $('pad').classList.contains('show');
  if (draw !== lastDraw) { lastDraw = draw; root.classList.toggle('drawing', draw); }
  if (meas !== lastMeas) { lastMeas = meas; root.classList.toggle('measuring', meas); }
  if (A.planMode !== lastPlan) {
    lastPlan = A.planMode; $('planBtn').setAttribute('aria-pressed', lastPlan); $('planBtn').classList.toggle('on', lastPlan);
    document.querySelectorAll('[data-seg-view]').forEach(b => b.classList.toggle('on', b.dataset.segView === (lastPlan ? 'plan' : segView)));
  }
}
A.EXT.onFrame.push(() => { updCube(); updState(); });
new MutationObserver(updState).observe($('pad'), {attributes: true, attributeFilter: ['class']});

function layout() {
  root.classList.toggle('mgroups', innerHeight < 740 || innerWidth < 560);
  if (!grouped()) closeFly();
  markReps(); A.req();
}
addEventListener('resize', layout);
new MutationObserver(layout).observe(root, {attributes: true, attributeFilter: ['data-ui', 'data-density']});
layout(); updState(); updCube();
}
