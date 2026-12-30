#!/usr/bin/env node
// Corre os testes em node e falha se algum teste falhar.
// Inclui tests/ktest.js, tests/ktest2.js e todos os tests/<equipa>/**/*.test.js.
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT } from './lib.mjs';

const files = ['tests/ktest.js', 'tests/ktest2.js'].filter((f) => existsSync(join(ROOT, f)));
function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) { if (!/^(node_modules|shots|__pycache__)$/.test(n)) walk(p); }
    else if (n.endsWith('.test.js')) files.push(relative(ROOT, p));
  }
}
for (const team of ['kernel', 'library', 'ui', 'platform', 'render']) {
  const d = join(ROOT, 'tests', team);
  if (existsSync(d)) walk(d);
}
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [f], { cwd: ROOT, encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = [...out.matchAll(/(\d+) passaram, (\d+) falharam/g)].pop();
  const bad = r.status !== 0 || (m && Number(m[2]) > 0);
  console.log(`${bad ? '✗' : '✓'} ${f}: ${m ? m[0] : `saída ${r.status}`}`);
  if (bad) { failed++; console.log(out.split('\n').filter((l) => /FAIL|Error|falh/i.test(l)).slice(0, 20).join('\n')); }
}
console.log(failed ? `${failed} ficheiro(s) de teste falharam` : `todos os ${files.length} ficheiros de teste passaram`);
process.exit(failed ? 1 : 0);
