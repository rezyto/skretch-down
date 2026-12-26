#!/usr/bin/env node
// Sobe a versão em package.json, package-lock.json, src/version.json e android/app/build.gradle.
// Uso: node scripts/bump.mjs <patch|minor|major|X.Y.Z> "notas da versão" [--native]
//   --native  esta versão muda a parte nativa (plugins, Android): obriga a instalar o APK novo.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readJSON, writeJSON, parseVersion, versionCode } from './lib.mjs';

const args = process.argv.slice(2);
const native = args.includes('--native');
const [kind, ...rest] = args.filter((a) => a !== '--native');
const notes = rest.join(' ').trim();
if (!kind || !notes) {
  console.error('Uso: node scripts/bump.mjs <patch|minor|major|X.Y.Z> "notas da versão" [--native]');
  process.exit(1);
}
const pkg = readJSON('package.json');
let [a, b, c] = parseVersion(pkg.version);
if (kind === 'major') { a++; b = 0; c = 0; }
else if (kind === 'minor') { b++; c = 0; }
else if (kind === 'patch') { c++; }
else { [a, b, c] = parseVersion(kind); }
const next = `${a}.${b}.${c}`;
const code = versionCode(next);

pkg.version = next;
writeJSON('package.json', pkg);

if (existsSync(join(ROOT, 'package-lock.json'))) {
  const lock = readJSON('package-lock.json');
  lock.version = next;
  if (lock.packages && lock.packages['']) lock.packages[''].version = next;
  writeJSON('package-lock.json', lock);
}

const ver = existsSync(join(ROOT, 'src/version.json')) ? readJSON('src/version.json') : {};
writeJSON('src/version.json', {
  version: next,
  minNative: native || !ver.minNative ? next : ver.minNative,
  notes,
});

const gradle = join(ROOT, 'android/app/build.gradle');
if (existsSync(gradle)) {
  let g = readFileSync(gradle, 'utf8');
  const before = g;
  g = g.replace(/def skretchVersionCode = \d+/, `def skretchVersionCode = ${code}`)
       .replace(/def skretchVersionName = "[^"]*"/, `def skretchVersionName = "${next}"`);
  if (g === before && !before.includes(`skretchVersionCode = ${code}`)) {
    console.error('AVISO: não encontrei skretchVersionCode/Name em android/app/build.gradle');
  }
  writeFileSync(gradle, g);
}
console.log(`Versão ${next} (versionCode ${code})${native ? ' — muda a parte nativa (APK novo obrigatório)' : ''}`);
console.log(`Agora: git commit -am "v${next}" && git tag v${next} && git push && git push --tags`);
