// corre todos os testes do motor (e os antigos tests/ktest*.js) e soma os resultados
const {execFileSync} = require('child_process');
const path = require('path');
const files = ['../ktest.js', '../ktest2.js', 'components.test.js', 'walls.test.js', 'openings.test.js', 'openings-follow.test.js', 'perf.test.js'];
let ok = 0, bad = 0;
for (const f of files) {
  let out;
  try { out = execFileSync(process.execPath, [path.join(__dirname, f)], {encoding: 'utf8'}); } catch (e) { out = (e.stdout || '') + (e.stderr || ''); }
  const fails = out.split('\n').filter(l => l.startsWith('FAIL'));
  const mt = out.match(/(\d+) passaram, (\d+) falharam/);
  const a = mt ? +mt[1] : 0, b = mt ? +mt[2] : 1;
  ok += a; bad += b;
  console.log(`${b ? 'FAIL' : 'PASS'} ${f}: ${a} passaram, ${b} falharam`);
  fails.forEach(l => console.log('   ' + l));
}
console.log(`\n${ok} passaram, ${bad} falharam`);
if (bad) process.exitCode = 1;
