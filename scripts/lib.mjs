// Funções partilhadas pelos scripts da plataforma (sem dependências).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const readJSON = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
export const writeJSON = (p, o) => writeFileSync(join(ROOT, p), JSON.stringify(o, null, 2) + '\n');

export function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v).trim());
  if (!m) throw new Error(`versão inválida: ${v}`);
  return m.slice(1).map(Number);
}
export function cmpVersion(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}
// versionCode do Android: MAJOR*10000 + MINOR*100 + PATCH (minor e patch < 100)
export function versionCode(v) {
  const [a, b, c] = parseVersion(v);
  if (b > 99 || c > 99) throw new Error('minor e patch têm de ser < 100 (versionCode do Android)');
  return a * 10000 + b * 100 + c;
}
