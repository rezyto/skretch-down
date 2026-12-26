/* Skretch Down — plataforma: versão e atualização automática.
 *
 * Carregar com UMA linha no index.html, depois do three.js e antes do código da app:
 *   <script src="platform/updater.js"></script>
 *
 * Expõe window.SkretchPlatform = { init(), version, nativeVersion, isNative, checkForUpdate() }.
 * - Num browser normal (sem Capacitor) não faz nada de rede e nunca lança erros.
 * - Na app Android: ao abrir, lê a última release do GitHub. Se houver versão nova pergunta
 *   "Atualizar agora?". Pacote web (web.zip) aplicado sem reinstalar via @capgo/capacitor-updater;
 *   se a release exigir parte nativa nova (minNative), descarrega o APK e abre o instalador.
 * - Avisa o plugin de que o arranque correu bem (notifyAppReady) para que um pacote estragado
 *   volte atrás sozinho.
 */
(function (root) {
  'use strict';

  var REPO = 'rezyto/skretch-down';
  var API_LATEST = 'https://api.github.com/repos/' + REPO + '/releases/latest';
  var WEB_ASSET = 'web.zip';
  var APK_ASSET = 'skretch-down.apk';
  var FAILED_KEY = 'skretch.update.failed';
  var PENDING_KEY = 'skretch.update.pending'; // versão web acabada de instalar, ainda por confirmar
  var TIMEOUT_MS = 8000;

  var doc = root.document;
  var scriptSrc = (doc && doc.currentScript && doc.currentScript.src) || '';

  var P = root.SkretchPlatform || {};
  P.repo = REPO;
  P.version = P.version || null;        // versão web atual (version.json do pacote em uso)
  P.minNative = P.minNative || null;
  P.nativeVersion = P.nativeVersion || null; // versionName do APK instalado
  P.isNative = false;
  P.lastCheck = null;                   // resultado do último checkForUpdate (para depuração)
  root.SkretchPlatform = P;

  // ---------- utilitários ----------
  function log() {
    try { if (root.console && P.debug) root.console.log.apply(root.console, ['[skretch]'].concat([].slice.call(arguments))); } catch (e) {}
  }
  function parseVersion(v) {
    var m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(v == null ? '' : v).trim());
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  function cmp(a, b) {
    var x = parseVersion(a), y = parseVersion(b);
    if (!x || !y) return 0;
    for (var i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
    return 0;
  }
  P._cmp = cmp;

  function isNativePlatform() {
    try {
      var C = root.Capacitor;
      return !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
    } catch (e) { return false; }
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  function fetchJSON(url, headers) {
    if (typeof root.fetch !== 'function') return Promise.reject(new Error('sem fetch'));
    var ctrl = typeof root.AbortController === 'function' ? new root.AbortController() : null;
    var opts = { headers: headers || {}, cache: 'no-store' };
    if (ctrl) opts.signal = ctrl.signal;
    var p = root.fetch(url, opts).then(function (r) {
      if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status));
      return r.json();
    });
    return withTimeout(p, TIMEOUT_MS).catch(function (e) { try { ctrl && ctrl.abort(); } catch (x) {} throw e; });
  }

  function storageGet(k) { try { return JSON.parse(root.localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function storageSet(k, v) { try { root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ---------- plugins Capacitor (sem bundler) ----------
  var corePromise = null;
  function loadCore() {
    if (corePromise) return corePromise;
    corePromise = new Promise(function (resolve) {
      if (root.capacitorExports && root.capacitorExports.registerPlugin) return resolve(true);
      if (root.Capacitor && typeof root.Capacitor.registerPlugin === 'function') return resolve(true);
      if (!doc) return resolve(false);
      // vendor/capacitor.js fica ao lado de platform/ (mesma pasta-mãe que este ficheiro)
      var src = scriptSrc ? scriptSrc.replace(/platform\/updater\.js(\?.*)?$/, 'vendor/capacitor.js') : 'vendor/capacitor.js';
      var s = doc.createElement('script');
      s.src = src;
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      (doc.head || doc.documentElement).appendChild(s);
    });
    return corePromise;
  }
  var pluginCache = {};
  function plugin(name) {
    if (pluginCache[name]) return pluginCache[name];
    var reg = (root.capacitorExports && root.capacitorExports.registerPlugin) ||
              (root.Capacitor && root.Capacitor.registerPlugin);
    var p = null;
    try { p = reg ? reg(name) : (root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins[name]) || null; } catch (e) { p = null; }
    pluginCache[name] = p;
    return p;
  }
  function available(name) {
    try { return !!(root.Capacitor && root.Capacitor.isPluginAvailable && root.Capacitor.isPluginAvailable(name)); }
    catch (e) { return false; }
  }

  // ---------- versão local ----------
  function readLocalVersion() {
    return fetchJSON('version.json').then(function (v) {
      if (v && v.version) { P.version = v.version; P.minNative = v.minNative || null; P.notes = v.notes || ''; }
      return v;
    }).catch(function () { return null; });
  }

  // ---------- release do GitHub ----------
  // As notas da release têm uma linha escondida <!-- skretch-meta {...} --> escrita pelo
  // GitHub Actions com {version, minNative, webSha256}. (O ficheiro version.json da release é o mesmo,
  // mas os downloads de github.com não deixam o WebView lê-los diretamente por causa do CORS.)
  function parseRelease(rel) {
    if (!rel || !rel.tag_name || rel.draft || rel.prerelease) return null;
    var version = (parseVersion(rel.tag_name) || []).join('.');
    if (!version) return null;
    var meta = {};
    var m = /<!--\s*skretch-meta\s*(\{[\s\S]*?\})\s*-->/.exec(rel.body || '');
    if (m) { try { meta = JSON.parse(m[1]) || {}; } catch (e) { meta = {}; } }
    var assets = {};
    (rel.assets || []).forEach(function (a) { if (a && a.name) assets[a.name] = a.browser_download_url; });
    var notes = String(rel.body || '').replace(/<!--[\s\S]*?-->/g, '').trim();
    return {
      version: version,
      minNative: meta.minNative || null,
      webSha256: meta.webSha256 || null,
      notes: notes,
      webUrl: assets[WEB_ASSET] || null,
      apkUrl: assets[APK_ASSET] || null,
      pageUrl: rel.html_url || ('https://github.com/' + REPO + '/releases/latest'),
    };
  }
  P._parseRelease = parseRelease;

  // ---------- janela (modal) ----------
  var modalEl = null;
  function closeModal() { if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl); modalEl = null; }
  function el(tag, css, text) {
    var e = doc.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }
  function showModal(o) {
    if (!doc || !doc.body) return null;
    closeModal();
    var wrap = el('div', 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.45);font:15px/1.45 Inter,system-ui,sans-serif');
    wrap.id = 'skretch-update';
    var box = el('div', 'width:min(420px,100%);max-height:88vh;overflow:auto;background:var(--panel,#fff);color:var(--ink,#17181a);border-radius:16px;padding:20px;box-shadow:0 12px 40px rgba(0,0,0,.3)');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'skretch-update-title');
    var h = el('h2', 'margin:0 0 8px;font-size:18px;font-weight:600', o.title);
    h.id = 'skretch-update-title';
    box.appendChild(h);
    if (o.text) box.appendChild(el('p', 'margin:0 0 10px', o.text));
    if (o.notes) box.appendChild(el('pre', 'margin:0 0 12px;white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.4;color:var(--quiet,#62656b);background:color-mix(in srgb,var(--line,#dcd8cf) 35%,transparent);border-radius:10px;padding:10px;max-height:30vh;overflow:auto', o.notes));
    var prog = el('div', 'display:none;margin:4px 0 12px');
    var bar = el('div', 'height:8px;border-radius:4px;background:var(--line,#dcd8cf);overflow:hidden');
    var fill = el('div', 'height:100%;width:0;background:var(--acc,#e8590c);transition:width .2s');
    bar.appendChild(fill);
    var ptxt = el('div', 'margin-top:6px;font-size:13px;color:var(--quiet,#62656b)', '');
    prog.appendChild(bar); prog.appendChild(ptxt);
    box.appendChild(prog);
    var row = el('div', 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap');
    var buttons = [];
    (o.buttons || []).forEach(function (b) {
      var btn = el('button', 'min-height:44px;padding:0 18px;border-radius:10px;border:1px solid var(--line,#dcd8cf);cursor:pointer;font:inherit;font-weight:600;' +
        (b.primary ? 'background:var(--acc,#e8590c);color:var(--acc-ink,#fff);border-color:transparent' : 'background:transparent;color:inherit'), b.label);
      btn.type = 'button';
      btn.setAttribute('data-action', b.id);
      btn.addEventListener('click', function () { try { b.onClick && b.onClick(); } catch (e) { log(e); } });
      row.appendChild(btn); buttons.push(btn);
    });
    box.appendChild(row);
    wrap.appendChild(box);
    doc.body.appendChild(wrap);
    modalEl = wrap;
    var primary = buttons.filter(function (b, i) { return o.buttons[i].primary; })[0] || buttons[0];
    try { primary && primary.focus(); } catch (e) {}
    return {
      el: wrap,
      progress: function (pct, label) {
        prog.style.display = 'block';
        fill.style.width = Math.max(0, Math.min(100, pct || 0)) + '%';
        ptxt.textContent = label || (Math.round(pct || 0) + '%');
      },
      busy: function (on) { buttons.forEach(function (b) { b.disabled = !!on; b.style.opacity = on ? '.5' : ''; }); },
      setText: function (t) { var p = box.querySelector('p'); if (p) p.textContent = t; },
    };
  }
  P._closeModal = closeModal;

  // ---------- aplicar atualização ----------
  function failMessage(ui, rel, msg) {
    ui.busy(false);
    showModal({
      title: 'Não foi possível atualizar',
      text: msg || 'A transferência falhou. Verifica a internet e tenta outra vez.',
      buttons: [
        { id: 'browser', label: 'Abrir no browser', onClick: function () { openExternal(rel.pageUrl); closeModal(); } },
        { id: 'later', label: 'Fechar', primary: true, onClick: closeModal },
      ],
    });
  }

  function openExternal(url) {
    if (!url) return;
    var B = available('Browser') ? plugin('Browser') : null;
    if (B && B.open) { B.open({ url: url }).catch(function () { try { root.open(url, '_system'); } catch (e) {} }); return; }
    try { root.open(url, '_system'); } catch (e) {}
  }

  function applyWeb(rel, ui) {
    var U = plugin('CapacitorUpdater');
    if (!U || !rel.webUrl) return failMessage(ui, rel, 'Esta versão não tem pacote web. Instala a app a partir da página da versão.');
    ui.busy(true);
    ui.progress(0, 'A descarregar…');
    var handle = null;
    Promise.resolve(U.addListener ? U.addListener('download', function (e) {
      if (e && typeof e.percent === 'number') ui.progress(e.percent, 'A descarregar… ' + Math.round(e.percent) + '%');
    }) : null).then(function (h) { handle = h; }).catch(function () {});
    var opts = { url: rel.webUrl, version: rel.version };
    if (rel.webSha256) opts.checksum = rel.webSha256;
    return U.download(opts).then(function (bundle) {
      ui.progress(100, 'A instalar… a app vai reiniciar.');
      try { handle && handle.remove && handle.remove(); } catch (e) {}
      storageSet(PENDING_KEY, rel.version);
      return U.set({ id: bundle.id }); // recarrega a app já na versão nova
    }).catch(function (e) {
      log('download web falhou', e);
      try { handle && handle.remove && handle.remove(); } catch (x) {}
      failMessage(ui, rel);
    });
  }

  function applyApk(rel, ui) {
    if (!rel.apkUrl) { openExternal(rel.pageUrl); closeModal(); return Promise.resolve(); }
    var FS = available('Filesystem') ? plugin('Filesystem') : null;
    var FO = available('FileOpener') ? plugin('FileOpener') : null;
    if (!FS || !FO) { openExternal(rel.apkUrl); closeModal(); return Promise.resolve(); }
    ui.busy(true);
    ui.progress(0, 'A descarregar a app…');
    var handle = null;
    Promise.resolve(FS.addListener ? FS.addListener('progress', function (e) {
      if (e && e.contentLength > 0) {
        var pct = 100 * e.bytes / e.contentLength;
        ui.progress(pct, 'A descarregar a app… ' + Math.round(pct) + '%');
      }
    }) : null).then(function (h) { handle = h; }).catch(function () {});
    var path = 'skretch-down-' + rel.version + '.apk';
    return FS.downloadFile({ url: rel.apkUrl, path: path, directory: 'CACHE', progress: true, recursive: true })
      .then(function (r) {
        try { handle && handle.remove && handle.remove(); } catch (e) {}
        if (r && r.path) return r.path;
        return FS.getUri({ path: path, directory: 'CACHE' }).then(function (u) { return u.uri; });
      })
      .then(function (filePath) {
        ui.progress(100, 'A abrir o instalador do Android…');
        return FO.open({ filePath: filePath, contentType: 'application/vnd.android.package-archive', openWithDefault: true });
      })
      .then(function () { closeModal(); })
      .catch(function (e) {
        log('APK falhou, a abrir no browser', e);
        try { handle && handle.remove && handle.remove(); } catch (x) {}
        openExternal(rel.apkUrl);
        closeModal();
      });
  }

  function offer(rel, needsNative) {
    var text = needsNative
      ? 'Há uma versão nova (' + rel.version + '). Atualizar agora?\n\nEsta versão traz mudanças na própria app e precisa de instalar o APK novo (os teus projetos ficam guardados). ' +
        'Se o Android disser que não é permitido instalar apps desta fonte, toca em «Definições», ativa «Permitir desta fonte», volta atrás e toca em «Instalar».'
      : 'Há uma versão nova (' + rel.version + '). Atualizar agora?';
    var ui = showModal({
      title: 'Atualização disponível',
      text: text,
      notes: rel.notes,
      buttons: [
        { id: 'later', label: 'Mais tarde', onClick: closeModal },
        { id: 'update', label: 'Atualizar', primary: true, onClick: function () { needsNative ? applyApk(rel, ui) : applyWeb(rel, ui); } },
      ],
    });
    if (ui) ui.el.querySelector('p').style.whiteSpace = 'pre-line';
    return ui;
  }

  // ---------- verificação ----------
  // Devolve {status: 'web'|'native'|'current'|'skipped'|'error'|'browser', release?}
  function checkForUpdate(opts) {
    opts = opts || {};
    try {
      if (!P.isNative && !opts.force) return Promise.resolve(P.lastCheck = { status: 'browser' });
      return fetchJSON(API_LATEST, { Accept: 'application/vnd.github+json' }).then(function (json) {
        var rel = parseRelease(json);
        if (!rel) return (P.lastCheck = { status: 'error', reason: 'sem release' });
        var current = P.version || P.nativeVersion;
        if (!current || cmp(rel.version, current) <= 0) return (P.lastCheck = { status: 'current', release: rel });
        var failed = storageGet(FAILED_KEY) || [];
        if (failed.indexOf(rel.version) >= 0) return (P.lastCheck = { status: 'skipped', reason: 'falhou antes', release: rel });
        // Sem saber a versão nativa, não arriscar um pacote web que pode precisar de plugins novos.
        var needsNative = !!(rel.minNative && (!P.nativeVersion || cmp(rel.minNative, P.nativeVersion) > 0));
        if (!needsNative && !rel.webUrl && rel.apkUrl) needsNative = true;
        if (!opts.silent) offer(rel, needsNative);
        return (P.lastCheck = { status: needsNative ? 'native' : 'web', release: rel });
      }).catch(function (e) {
        log('verificação falhou (sem rede ou limite da API)', e && e.message);
        return (P.lastCheck = { status: 'error', reason: String(e && e.message || e) });
      });
    } catch (e) {
      return Promise.resolve(P.lastCheck = { status: 'error', reason: String(e) });
    }
  }

  // ---------- arranque ----------
  // O ouvinte de erros é posto JÁ, ao carregar este ficheiro (antes de kernel/app/features correrem),
  // para que um erro no código da app durante o arranque conte e o pacote não seja confirmado.
  var bootErrors = 0;
  function onBootError() { bootErrors++; }
  try { if (root.addEventListener) root.addEventListener('error', onBootError); } catch (e) {}

  function whenLoaded() {
    return new Promise(function (resolve) {
      if (!doc || doc.readyState === 'complete') return resolve();
      root.addEventListener('load', function () { resolve(); }, { once: true });
    });
  }

  function notifyReady() {
    // Pacote saudável = página carregou, three.js existe e não houve erros fatais no arranque.
    // P.healthCheck (opcional, definido pela app) é uma verificação EXTRA, não substitui as outras.
    var extra = true;
    try { extra = typeof P.healthCheck === 'function' ? !!P.healthCheck() : true; } catch (e) { extra = false; }
    var healthy = !!root.THREE && bootErrors === 0 && extra;
    if (!healthy) { log('arranque com erros: não confirmo o pacote (volta atrás sozinho)'); return Promise.resolve(false); }
    var U = plugin('CapacitorUpdater');
    if (!U || !U.notifyAppReady) return Promise.resolve(false);
    return U.notifyAppReady().then(function () { storageSet(PENDING_KEY, null); return true; }).catch(function () { return false; });
  }

  var initPromise = null;
  function init() {
    if (initPromise) return initPromise;
    initPromise = (function () {
      try {
        P.isNative = isNativePlatform();
        if (!P.isNative) {
          // Browser normal: só lê a versão local, sem rede externa nem plugins.
          if (root.location && root.location.protocol === 'file:') return Promise.resolve({ native: false, version: P.version });
          return readLocalVersion().then(function () { return { native: false, version: P.version }; });
        }
        return loadCore().then(function () {
          var U = plugin('CapacitorUpdater');
          // Lembrar versões que falharam (o plugin voltou atrás), para não voltar a oferecê-las.
          if (U && U.addListener) {
            Promise.resolve(U.addListener('updateFailed', function (e) {
              var v = e && e.bundle && e.bundle.version;
              if (!v) return;
              var list = storageGet(FAILED_KEY) || [];
              if (list.indexOf(v) < 0) { list.push(v); storageSet(FAILED_KEY, list.slice(-10)); }
            })).catch(function () {});
          }
          var A = plugin('App');
          var nativeP = (A && A.getInfo ? A.getInfo().then(function (i) { return i && i.version; }) : Promise.reject())
            .catch(function () { return U && U.current ? U.current().then(function (c) { return c && c.native; }) : null; })
            .catch(function () { return null; });
          return Promise.all([readLocalVersion(), nativeP]);
        }).then(function (r) {
          P.nativeVersion = r[1] || null;
          // Se instalámos uma versão web e agora corre uma mais antiga, o plugin voltou atrás:
          // marcar essa versão como falhada (o evento updateFailed pode ter sido emitido antes de o ouvirmos).
          var pend = storageGet(PENDING_KEY);
          if (pend && P.version && cmp(P.version, pend) < 0) {
            var list = storageGet(FAILED_KEY) || [];
            if (list.indexOf(pend) < 0) { list.push(pend); storageSet(FAILED_KEY, list.slice(-10)); }
            storageSet(PENDING_KEY, null);
          }
          return whenLoaded();
        }).then(function () {
          // dar um instante para a app arrancar antes de avaliar a saúde
          return new Promise(function (res) { setTimeout(res, P.readyDelay == null ? 1500 : P.readyDelay); });
        }).then(function () {
          if (root.removeEventListener) root.removeEventListener('error', onBootError);
          return notifyReady();
        }).then(function (ready) {
          P.appReady = ready;
          return checkForUpdate();
        }).then(function (res) {
          return { native: true, version: P.version, nativeVersion: P.nativeVersion, update: res };
        }).catch(function (e) {
          log('init falhou', e);
          return { native: true, error: String(e) };
        });
      } catch (e) {
        return Promise.resolve({ native: false, error: String(e) });
      }
    })();
    return initPromise;
  }

  P.init = init;
  P.checkForUpdate = checkForUpdate;

  // Arranque automático (desligar com window.SKRETCH_NO_AUTOINIT = true antes de carregar este ficheiro).
  if (!root.SKRETCH_NO_AUTOINIT && doc) {
    var start = function () { init(); };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start, { once: true });
    else setTimeout(start, 0);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
