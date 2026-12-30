// Academia: os dados das lições são coerentes, as sementes constroem-se sem erros e o texto respeita as regras da casa.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const K = require(R + '/src/kernel/kernel.js'); require(R + '/src/kernel/components.js'); require(R + '/src/kernel/walls.js'); require(R + '/src/kernel/openings.js'); require(R + '/src/kernel/smartwalls.js'); require(R + '/src/kernel/levels.js'); require(R + '/src/kernel/site.js'); require(R + '/src/library/exterior.js');
const Library = require(R + '/src/library/library.js'), D = require(R + '/src/academy/lessons.js');
let ok = 0, bad = 0; const t = (n, c, x) => { if (c) ok++; else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const L = D.LESSONS, ids = L.map(l => l.id), html = fs.readFileSync(R + '/src/index.html', 'utf8');
t('30 lições, 5 níveis', L.length === 30 && D.LEVELS.length === 5, L.length); t('ids únicos', new Set(ids).size === ids.length);
t('níveis por ordem', L.every((l, i) => !i || l.level >= L[i - 1].level), ids); t('primeira lição', ids.includes(D.FIRST));
L.forEach(l => {
  t(l.id + ' campos', l.title && l.sum && l.done && l.keys && l.min >= 1 && l.min <= 4 && l.title.length <= 34, l.title);
  t(l.id + ' miniatura', fs.existsSync(`${R}/src/academy/thumbs/${l.id}.webp`));
  t(l.id + ' vista', !!l.view);
  l.steps.forEach((s, i) => {
    const n = l.id + ' ' + (i + 1); t(n + ' verificação', typeof s.check === 'function' && Array.isArray(s.do) && s.do.length > 0 && typeof s.good === 'string');
    const tx = s.say.replace(/[*`]/g, ''); t(n + ' frase curta', tx.length <= 92, tx.length); t(n + ' sem jargão', !/\b(click|clic|vértices?|snap|offset|push\/?pull|extrud\w*|undo|layer|render)\b/i.test(tx + (s.hint || '') + s.good), tx); t(n + ' sem emoji', !/\p{Extended_Pictographic}/u.test(tx + s.good));
    t(n + ' marcas fechadas', (s.say.match(/\*/g) || []).length % 2 === 0 && (s.say.match(/`/g) || []).length % 2 === 0);
    s.do.forEach((g, j) => { const kinds = ['tool', 'tap', 'pen', 'dbl', 'drag', 'type', 'nav', 'handle'].filter(k => g[k] != null); t(n + ' gesto ' + (j + 1), kinds.length === 1, Object.keys(g));
      if (g.tool) t(n + ' ferramenta existe', html.includes(`data-tool="${g.tool}"`), g.tool); [g.pen, g.dbl].concat(Array.isArray(g.drag) ? g.drag : []).forEach(p => Array.isArray(p) && t(n + ' ponto numérico', p.length === 3 && p.every(Number.isFinite), p)); if (g.nav) t(n + ' navegação', ['orbit', 'zoom', 'pan'].includes(g.nav)); });
  });
  if (l.seed) { let e = null; const m = K.create(); try { l.seed(K, m, D.help(K, {Library})); } catch (x) { e = String(x); } t(l.id + ' semente', !e && (m.f.length > 0 || m.inst.length > 0), e); t(l.id + ' semente em JSON', JSON.stringify(JSON.parse(JSON.stringify(m))) === JSON.stringify(m)); }
});
Object.entries(D.DEMOS).forEach(([k, d]) => { t('demo ' + k, d.how.length >= 2 && ids.includes(d.lesson), d.lesson); });
// as demonstrações desenham em todos os instantes sem rebentar
const g = new Proxy({measureText: () => ({width: 40})}, {get: (o, k) => (k in o ? o[k] : () => {}), set: () => true});
Object.keys(D.DEMOS).forEach(k => { let e = null; for (let i = 0; i <= 40; i++) try { D.drawDemo(k, g, 380, 230, i / 40, {}, i % 2 === 0); } catch (x) { e = String(x); } t('demo desenha ' + k, !e, e); });
console.log(`${ok} passaram, ${bad} falharam`); process.exit(bad ? 1 : 0);
