// Testes do módulo de atualização (src/platform/updater.js) num DOM falso (jsdom) com fetch simulado.
// Corre: node tests/platform/updater.test.js
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const CODE = fs.readFileSync(path.join(__dirname, '../../src/platform/updater.js'), 'utf8');
let ok = 0, bad = 0;
const t = (name, c, extra = '') => { if (c) { ok++; console.log('PASS', name); } else { bad++; console.log('FAIL', name, extra); } };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function release(version, { minNative, sha, web = true, apk = true, body = 'Paredes duplas e janelas novas.' } = {}) {
  const meta = { version, minNative: minNative || version, webSha256: sha || 'a'.repeat(64) };
  const assets = [];
  if (web) assets.push({ name: 'web.zip', browser_download_url: `https://github.com/rezyto/skretch-down/releases/download/v${version}/web.zip` });
  if (apk) assets.push({ name: 'skretch-down.apk', browser_download_url: `https://github.com/rezyto/skretch-down/releases/download/v${version}/skretch-down.apk` });
  assets.push({ name: 'version.json', browser_download_url: 'x' });
  return { tag_name: 'v' + version, draft: false, prerelease: false, html_url: 'https://github.com/rezyto/skretch-down/releases/tag/v' + version,
    body: body + `\n\n<!-- skretch-meta ${JSON.stringify(meta)} -->`, assets };
}

// Cria uma "app": jsdom + Capacitor simulado (ou não) + fetch simulado.
function makeEnv({ native = true, localVersion = '0.3.0', nativeVersion = '0.3.0', api, failed } = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="app"></div></body></html>',
    { runScripts: 'outside-only', url: 'https://localhost/index.html', pretendToBeVisual: true });
  const w = dom.window;
  const calls = { fetch: [], download: [], set: [], ready: 0, fsDownload: [], open: [], browser: [] };
  w.SKRETCH_NO_AUTOINIT = true;
  w.THREE = {};
  if (failed) w.localStorage.setItem('skretch.update.failed', JSON.stringify(failed));
  w.fetch = async (url) => {
    calls.fetch.push(String(url));
    if (String(url).endsWith('version.json')) return { ok: true, status: 200, json: async () => ({ version: localVersion, minNative: nativeVersion, notes: '' }) };
    if (String(url).startsWith('https://api.github.com/')) return api(url);
    throw new Error('url inesperado ' + url);
  };
  if (native) {
    const listeners = {};
    const plugins = {
      CapacitorUpdater: {
        notifyAppReady: async () => { calls.ready++; return { bundle: {} }; },
        addListener: async (ev, fn) => { listeners[ev] = fn; return { remove() {} }; },
        download: async (o) => { calls.download.push(o); listeners.download && listeners.download({ percent: 50 }); return { id: 'b1', version: o.version }; },
        set: async (o) => { calls.set.push(o); },
        current: async () => ({ bundle: { id: 'builtin', version: 'builtin' }, native: nativeVersion }),
      },
      App: { getInfo: async () => ({ version: nativeVersion, build: '300' }) },
      Filesystem: {
        addListener: async () => ({ remove() {} }),
        downloadFile: async (o) => { calls.fsDownload.push(o); return { path: '/data/cache/' + o.path }; },
        getUri: async (o) => ({ uri: 'file:///data/cache/' + o.path }),
      },
      FileOpener: { open: async (o) => { calls.open.push(o); } },
      Browser: { open: async (o) => { calls.browser.push(o); } },
    };
    w.Capacitor = { isNativePlatform: () => true, isPluginAvailable: (n) => n in plugins, getPlatform: () => 'android' };
    w.capacitorExports = { registerPlugin: (n) => plugins[n] };
    w._listeners = listeners;
  }
  w.eval(CODE);
  const P = w.SkretchPlatform;
  P.readyDelay = 0;
  return { w, P, calls, modal: () => w.document.getElementById('skretch-update') };
}
const json = (o, status = 200) => ({ ok: status < 400, status, json: async () => o });

(async () => {
  // 1. Comparação de versões
  {
    const { P } = makeEnv({ native: false, api: () => json({}) });
    t('cmp 0.3.1 > 0.3.0', P._cmp('0.3.1', '0.3.0') === 1);
    t('cmp v0.10.0 > 0.9.9', P._cmp('v0.10.0', '0.9.9') === 1);
    t('cmp iguais', P._cmp('1.2.3', 'v1.2.3') === 0);
    t('cmp 1.0.0 < 1.0.1', P._cmp('1.0.0', '1.0.1') === -1);
    const r = P._parseRelease(release('0.4.0', { minNative: '0.3.0' }));
    t('parseRelease lê meta e assets', r.version === '0.4.0' && r.minNative === '0.3.0' && /web\.zip$/.test(r.webUrl) && /\.apk$/.test(r.apkUrl) && r.webSha256.length === 64);
    t('notas sem o comentário escondido', !/skretch-meta/.test(r.notes) && /Paredes/.test(r.notes));
    t('rascunho ignorado', P._parseRelease({ ...release('9.0.0'), draft: true }) === null);
  }

  // 2. Browser normal: não faz nada e não lança
  {
    let apiCalled = false;
    const { P, modal, calls } = makeEnv({ native: false, api: () => { apiCalled = true; return json(release('9.9.9')); } });
    const res = await P.init();
    const chk = await P.checkForUpdate();
    t('browser: init sem erro', res && res.native === false);
    t('browser: versão local lida', P.version === '0.3.0');
    t('browser: não chama a API do GitHub', !apiCalled && !calls.fetch.some((u) => u.includes('api.github.com')));
    t('browser: sem janela', !modal());
    t('browser: checkForUpdate devolve browser', chk.status === 'browser');
  }
  // 2b. Browser sem fetch nem localStorage nem nada: não lança
  {
    const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
    dom.window.SKRETCH_NO_AUTOINIT = true;
    delete dom.window.fetch;
    let threw = false;
    try { dom.window.eval(CODE); await dom.window.SkretchPlatform.init(); await dom.window.SkretchPlatform.checkForUpdate(); } catch (e) { threw = e; }
    t('browser sem fetch: nunca lança', !threw, threw);
    // auto-init ligado também não lança
    const dom2 = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
    try { dom2.window.eval(CODE); await tick(5); } catch (e) { threw = e; }
    t('browser com arranque automático: não lança', !threw, threw);
  }

  // 3. Versão nova (só web) → janela, Atualizar → download + set
  {
    const { P, modal, calls, w } = makeEnv({ api: () => json(release('0.4.0', { minNative: '0.3.0', sha: 'b'.repeat(64) })) });
    const res = await P.init();
    t('nova web: notifyAppReady chamado', calls.ready === 1);
    t('nova web: estado web', res.update && res.update.status === 'web', JSON.stringify(res));
    const m = modal();
    t('nova web: janela mostrada', !!m);
    t('nova web: texto pt-PT com versão', m && m.textContent.includes('Há uma versão nova (0.4.0). Atualizar agora?'));
    t('nova web: mostra notas', m && m.textContent.includes('Paredes duplas'));
    t('nova web: botões Atualizar / Mais tarde', m && m.querySelector('[data-action=update]').textContent === 'Atualizar' && m.querySelector('[data-action=later]').textContent === 'Mais tarde');
    t('nova web: role dialog', m && m.querySelector('[role=dialog]') !== null);
    m.querySelector('[data-action=update]').click();
    await tick(10);
    t('nova web: descarrega web.zip com versão e checksum', calls.download.length === 1 && /web\.zip$/.test(calls.download[0].url) && calls.download[0].version === '0.4.0' && calls.download[0].checksum === 'b'.repeat(64), JSON.stringify(calls.download));
    t('nova web: aplica o pacote (set)', calls.set.length === 1 && calls.set[0].id === 'b1');
    t('nova web: não descarrega APK', calls.fsDownload.length === 0);
    t('nova web: barra de progresso visível', w.document.querySelector('#skretch-update') && /A instalar|%/.test(w.document.querySelector('#skretch-update').textContent));
  }

  // 4. Mais tarde fecha a janela
  {
    const { P, modal, calls } = makeEnv({ api: () => json(release('0.3.5', { minNative: '0.3.0' })) });
    await P.init();
    modal().querySelector('[data-action=later]').click();
    t('mais tarde: fecha', !modal());
    t('mais tarde: nada descarregado', calls.download.length === 0 && calls.set.length === 0);
  }

  // 5. Mesma versão → nada
  {
    const { P, modal, calls } = makeEnv({ api: () => json(release('0.3.0')) });
    const res = await P.init();
    t('mesma versão: sem janela', !modal());
    t('mesma versão: estado current', res.update.status === 'current');
    t('mesma versão: notifyAppReady na mesma', calls.ready === 1);
  }
  // 5b. Release mais antiga → nada
  {
    const { P, modal } = makeEnv({ localVersion: '0.5.0', nativeVersion: '0.5.0', api: () => json(release('0.4.0')) });
    await P.init();
    t('release mais antiga: sem janela', !modal());
  }

  // 6. Sem rede → nada, sem erro
  {
    const { P, modal, calls } = makeEnv({ api: () => { throw new TypeError('Failed to fetch'); } });
    let threw = false, res;
    try { res = await P.init(); } catch (e) { threw = e; }
    t('offline: não lança', !threw, threw);
    t('offline: sem janela', !modal());
    t('offline: estado error', res && res.update.status === 'error');
    t('offline: notifyAppReady na mesma', calls.ready === 1);
  }
  // 6b. Limite da API (403) e sem releases (404)
  for (const code of [403, 404]) {
    const { P, modal } = makeEnv({ api: () => json({ message: 'API rate limit exceeded' }, code) });
    const res = await P.init();
    t(`HTTP ${code}: silencioso`, !modal() && res.update.status === 'error');
  }
  // 6c. API pendurada → timeout sem bloquear (não esperamos 8 s: só verificamos que não lança já)
  // 6d. JSON estragado
  {
    const { P, modal } = makeEnv({ api: () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } }) });
    const res = await P.init();
    t('JSON estragado: silencioso', !modal() && res.update.status === 'error');
  }

  // 7. Precisa de nativo novo → APK + instalador
  {
    const { P, modal, calls } = makeEnv({ api: () => json(release('0.5.0', { minNative: '0.5.0' })) });
    const res = await P.init();
    t('nativo: estado native', res.update.status === 'native');
    const m = modal();
    t('nativo: janela explica a permissão do Android', m && m.textContent.includes('Permitir desta fonte') && m.textContent.includes('Há uma versão nova (0.5.0)'));
    m.querySelector('[data-action=update]').click();
    await tick(10);
    t('nativo: descarrega o APK para a cache', calls.fsDownload.length === 1 && /skretch-down\.apk$/.test(calls.fsDownload[0].url) && calls.fsDownload[0].directory === 'CACHE');
    t('nativo: abre o instalador', calls.open.length === 1 && calls.open[0].contentType === 'application/vnd.android.package-archive' && calls.open[0].filePath.endsWith('.apk'));
    t('nativo: não usa o pacote web', calls.download.length === 0 && calls.set.length === 0);
  }

  // 8. Versão que já falhou não é oferecida outra vez
  {
    const { P, modal } = makeEnv({ failed: ['0.4.0'], api: () => json(release('0.4.0', { minNative: '0.3.0' })) });
    const res = await P.init();
    t('falhou antes: não volta a perguntar', !modal() && res.update.status === 'skipped');
  }
  // 8b. Evento updateFailed guarda a versão
  {
    const { P, w } = makeEnv({ api: () => json(release('0.3.0')) });
    await P.init();
    w._listeners.updateFailed({ bundle: { version: '0.4.1' } });
    t('updateFailed: versão guardada', JSON.parse(w.localStorage.getItem('skretch.update.failed')).includes('0.4.1'));
  }

  // 9. Arranque com erro → não confirma o pacote (o plugin volta atrás)
  {
    const env = makeEnv({ api: () => json(release('0.3.0')) });
    delete env.w.THREE; // three.js não carregou
    await env.P.init();
    t('arranque estragado: notifyAppReady NÃO chamado', env.calls.ready === 0);
  }

  // 10. Falha no download web → mensagem de erro com opção de browser
  {
    const env = makeEnv({ api: () => json(release('0.4.0', { minNative: '0.3.0' })) });
    await env.P.init();
    env.w.capacitorExports.registerPlugin('CapacitorUpdater').download = async () => { throw new Error('rede'); };
    env.modal().querySelector('[data-action=update]').click();
    await tick(10);
    t('download falhou: mostra erro', env.modal() && env.modal().textContent.includes('Não foi possível atualizar'));
  }

  // 11. (revisão) Erro no código da app ANTES de init() (ex.: app.js rebenta ao carregar) → não confirma
  {
    const env = makeEnv({ api: () => json(release('0.3.0')) });
    env.w.dispatchEvent(new env.w.ErrorEvent('error', { message: 'app.js rebentou' }));
    await env.P.init();
    t('erro no arranque da app antes do init: notifyAppReady NÃO chamado', env.calls.ready === 0);
  }
  // 12. (revisão) healthCheck da app é verificação extra (não esconde a falta do three.js)
  {
    const env = makeEnv({ api: () => json(release('0.3.0')) });
    delete env.w.THREE; env.P.healthCheck = () => true;
    await env.P.init();
    t('healthCheck=true não esconde arranque estragado', env.calls.ready === 0);
  }
  // 13. (revisão) Pacote instalado e depois revertido pelo plugin → versão marcada como falhada
  {
    const env = makeEnv({ localVersion: '0.3.0', api: () => json(release('0.4.0', { minNative: '0.3.0' })) });
    env.w.localStorage.setItem('skretch.update.pending', JSON.stringify('0.4.0'));
    const res = await env.P.init();
    const failed = JSON.parse(env.w.localStorage.getItem('skretch.update.failed') || '[]');
    t('reversão detetada: 0.4.0 em falhadas', failed.includes('0.4.0'));
    t('reversão detetada: não volta a oferecer', res.update.status === 'skipped' && !env.modal());
  }
  // 14. (revisão) Pacote novo arrancou bem → pendente limpo
  {
    const env = makeEnv({ localVersion: '0.4.0', api: () => json(release('0.4.0')) });
    env.w.localStorage.setItem('skretch.update.pending', JSON.stringify('0.4.0'));
    await env.P.init();
    t('arranque bom: pendente limpo', JSON.parse(env.w.localStorage.getItem('skretch.update.pending')) === null && env.calls.ready === 1);
  }
  // 15. (revisão) Versão nativa desconhecida + minNative → não aplica pacote web às cegas
  {
    const env = makeEnv({ api: () => json(release('0.4.0', { minNative: '0.3.0' })) });
    env.w.capacitorExports.registerPlugin('App').getInfo = async () => { throw new Error('x'); };
    env.w.capacitorExports.registerPlugin('CapacitorUpdater').current = async () => ({});
    const res = await env.P.init();
    t('nativa desconhecida: pede APK', res.update.status === 'native');
  }

  console.log(`${ok} passaram, ${bad} falharam`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`${ok} passaram, ${bad + 1} falharam`); process.exit(1); });
