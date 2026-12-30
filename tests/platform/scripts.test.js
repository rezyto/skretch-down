// Testes dos scripts da plataforma (bump e build web), numa cópia temporária do projeto.
// Corre: node tests/platform/scripts.test.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '../..');
let ok = 0, bad = 0;
const t = (name, c, extra = '') => { if (c) { ok++; console.log('PASS', name); } else { bad++; console.log('FAIL', name, extra); } };
const rd = (d, p) => fs.readFileSync(path.join(d, p), 'utf8');
const js = (d, p) => JSON.parse(rd(d, p));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skretch-'));
for (const p of ['package.json', 'package-lock.json', 'scripts', 'src', 'android/app/build.gradle', 'capacitor.config.json']) {
  fs.cpSync(path.join(ROOT, p), path.join(tmp, p), { recursive: true });
}
const run = (script, ...args) => spawnSync(process.execPath, [path.join(tmp, 'scripts', script), ...args], { cwd: tmp, encoding: 'utf8' });

// estado inicial coerente
const pkg0 = js(tmp, 'package.json'), ver0 = js(tmp, 'src/version.json');
t('package.json e src/version.json com a mesma versão', pkg0.version === ver0.version, `${pkg0.version} vs ${ver0.version}`);
const g0 = rd(tmp, 'android/app/build.gradle');
t('build.gradle com a mesma versão', g0.includes(`skretchVersionName = "${pkg0.version}"`));
const [a, b, c] = pkg0.version.split('.').map(Number);
t('versionCode coerente', g0.includes(`skretchVersionCode = ${a * 10000 + b * 100 + c}`));
const cap = js(tmp, 'capacitor.config.json');
t('capacitor: appId e nome', cap.appId === 'pt.rezyto.skretchdown' && cap.appName === 'Skretch Down' && cap.webDir === 'www');
t('capacitor: updater em modo manual', cap.plugins.CapacitorUpdater.autoUpdate === false);

// bump patch
let r = run('bump.mjs', 'patch', 'Correções de teste');
t('bump patch corre', r.status === 0, r.stderr);
const v1 = `${a}.${b}.${c + 1}`;
t('bump: package.json', js(tmp, 'package.json').version === v1);
t('bump: package-lock.json', js(tmp, 'package-lock.json').version === v1 && js(tmp, 'package-lock.json').packages[''].version === v1);
t('bump: version.json com notas', js(tmp, 'src/version.json').version === v1 && js(tmp, 'src/version.json').notes === 'Correções de teste');
t('bump: minNative mantém-se', js(tmp, 'src/version.json').minNative === ver0.minNative);
const g1 = rd(tmp, 'android/app/build.gradle');
t('bump: versionName e versionCode', g1.includes(`skretchVersionName = "${v1}"`) && g1.includes(`skretchVersionCode = ${a * 10000 + b * 100 + c + 1}`));

// bump minor --native
r = run('bump.mjs', 'minor', 'Plugin novo', '--native');
const v2 = `${a}.${b + 1}.0`;
t('bump minor --native', r.status === 0 && js(tmp, 'src/version.json').version === v2 && js(tmp, 'src/version.json').minNative === v2);
// bump major
r = run('bump.mjs', 'major', 'Grande');
t('bump major', r.status === 0 && js(tmp, 'package.json').version === `${a + 1}.0.0`);
// sem notas → erro
r = run('bump.mjs', 'patch');
t('bump sem notas falha', r.status !== 0);

// build web
r = run('build-web.mjs');
t('build-web corre', r.status === 0, r.stderr);
const www = path.join(tmp, 'www');
t('www/index.html copiado', fs.existsSync(path.join(www, 'index.html')));
t('www/vendor/three.min.js copiado', fs.existsSync(path.join(www, 'vendor/three.min.js')));
t('www/vendor/capacitor.js copiado', fs.existsSync(path.join(www, 'vendor/capacitor.js')));
t('www/platform/updater.js copiado', fs.existsSync(path.join(www, 'platform/updater.js')));
const wv = js(www, 'version.json');
t('www/version.json', wv.version === `${a + 1}.0.0` && !!wv.minNative && typeof wv.notes === 'string');
t('three.js local é a r182', /three\.js r182/.test(rd(www, 'vendor/three.min.js')));

// versões desalinhadas → build falha
const vj = js(tmp, 'src/version.json'); vj.version = '0.0.1';
fs.writeFileSync(path.join(tmp, 'src/version.json'), JSON.stringify(vj));
r = run('build-web.mjs');
t('build-web recusa versões desalinhadas', r.status !== 0);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${ok} passaram, ${bad} falharam`);
process.exit(bad ? 1 : 0);
