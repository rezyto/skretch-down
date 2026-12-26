#!/usr/bin/env node
// Copia src/ para www/ (cópia simples, sem bundler) e escreve www/version.json.
// Uso: node scripts/build-web.mjs [--release]
//   --release  falha se o index.html não carregar o three.js local e o updater (usado no GitHub Actions).
import { cpSync, rmSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readJSON, cmpVersion } from './lib.mjs';

const pkg = readJSON('package.json');
const ver = readJSON('src/version.json');
if (ver.version !== pkg.version) {
  console.error(`ERRO: src/version.json (${ver.version}) ≠ package.json (${pkg.version}). Usa scripts/bump.mjs.`);
  process.exit(1);
}
if (cmpVersion(ver.minNative, ver.version) > 0) {
  console.error('ERRO: minNative não pode ser maior do que a versão.');
  process.exit(1);
}
const src = join(ROOT, 'src'), www = join(ROOT, 'www');
for (const f of ['index.html', 'vendor/three.min.js', 'platform/updater.js']) {
  if (!existsSync(join(src, f))) { console.error(`ERRO: falta src/${f}`); process.exit(1); }
}
const release = process.argv.includes('--release');
const html = readFileSync(join(src, 'index.html'), 'utf8');
const problems = [];
if (/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js/.test(html) || !/src="vendor\/three\.min\.js"/.test(html)) {
  problems.push('index.html deve carregar <script src="vendor/three.min.js"></script> (funciona sem internet)');
}
if (!/src="platform\/updater\.js"/.test(html)) {
  problems.push('index.html deve carregar <script src="platform/updater.js"></script> (atualização automática)');
}
for (const p of problems) console.error(`${release ? 'ERRO' : 'AVISO'}: ${p}`);
if (release && problems.length) process.exit(1);

rmSync(www, { recursive: true, force: true });
cpSync(src, www, {
  recursive: true,
  filter: (p) => !/(^|[\\/])(\.DS_Store|Thumbs\.db|.*\.map)$/.test(p),
});
const out = {
  version: pkg.version,
  minNative: ver.minNative,
  notes: ver.notes || '',
  build: process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 7) : 'local',
  date: new Date().toISOString(),
};
writeFileSync(join(www, 'version.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`www/ pronto — Skretch Down ${out.version} (minNative ${out.minNative})`);
