/* Skretch Down — teclado de medidas (editor de móveis e quem mais o quiser).
   Números grandes, vírgula portuguesa, contas («200+40», «3×80», «2m40»), alternância cm/m e «Seguinte».
   A linha de cima mostra a consequência ao vivo: «2,4 m = 240 cm · 3 portas × 80 cm».
   Aceita também o teclado físico (tablet, S Pen com capa-teclado): dígitos , . + - * x Backspace Enter Esc.
   API: MeasureKeypad.open({host, value, min, max, label, unit, int, consequence(v), onInput(v), onDone(v), onNext(v), onClose()})
        MeasureKeypad.close(commit) · MeasureKeypad.isOpen() · MeasureKeypad.parse(texto, unidade) */
(function () {
  'use strict';
  const UKEY = 'skretch.kpUnit';
  let root = null, o = null, txt = '', unit = 'm', fresh = true;
  const fmt = (v, d) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace('.', ',');
  const trim0 = s => s.replace(/(,\d*?)0+$/, '$1').replace(/,$/, '');

  /* «200+40» · «3×80» · «2m40» · «2,4» → valor na unidade pedida (devolve metros) */
  function parse(s, u) {
    s = String(s || '').trim().replace(/\s+/g, '').replace(/,/g, '.').replace(/[x*]/gi, '×').replace(/−/g, '-');
    if (!s) return NaN;
    // 2m40 → 2,40 m · 240cm
    const mm = s.match(/^(\d+(?:\.\d+)?)m(\d{1,2})$/i); if (mm) return +mm[1] + (+mm[2]) / (mm[2].length === 1 ? 10 : 100);
    let unitOf = u;
    if (/cm$/i.test(s)) { unitOf = 'cm'; s = s.slice(0, -2); } else if (/m$/i.test(s)) { unitOf = 'm'; s = s.slice(0, -1); }
    // soma de produtos: a − b × c
    let total = 0; const terms = s.match(/[+-]?[^+-]+/g); if (!terms) return NaN;
    for (const t of terms) {
      const sign = t[0] === '-' ? -1 : 1, body = t.replace(/^[+-]/, '');
      let prod = 1; for (const f of body.split('×')) { if (f === '' || isNaN(+f)) return NaN; prod *= +f; }
      total += sign * prod;
    }
    return unitOf === 'cm' ? total / 100 : total;
  }

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function build() {
    root = el('div', 'kp'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Teclado de medidas');
    root.innerHTML = `<div class="kp-expr"><span class="kp-f" id="kpF" aria-live="polite"></span>
      <div class="kp-units" role="radiogroup" aria-label="Unidade"><button type="button" data-u="cm" role="radio">cm</button><button type="button" data-u="m" role="radio">m</button></div></div>
      <div class="kp-keys">${['7', '8', '9', 'del', '4', '5', '6', '-', '1', '2', '3', '+', ',', '0', '×', 'next'].map(k =>
        k === 'del' ? '<button type="button" class="k op" data-k="del" aria-label="Apagar"><svg class="i" viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6"/></svg></button>'
        : k === 'next' ? '<button type="button" class="k ok" data-k="next" id="kpNext">Seguinte</button>'
        : `<button type="button" class="k${/[-+×]/.test(k) ? ' op' : ''}" data-k="${k}">${k === '-' ? '−' : k}</button>`).join('')}</div>`;
    root.addEventListener('pointerdown', e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) { e.preventDefault(); press(b); if (!root.isConnected) swallow(); } });
    root.addEventListener('click', e => e.stopPropagation());
  }
  // o «OK» fecha o teclado logo ao pousar: o click desse mesmo toque ia parar ao botão da doca que estava por baixo
  function swallow() { const f = e => { e.stopPropagation(); e.preventDefault(); off(); }, off = () => removeEventListener('click', f, true); addEventListener('click', f, true); setTimeout(off, 500); }
  function press(b) {
    if (b.dataset.u) { setUnit(b.dataset.u, true); return; }
    key(b.dataset.k);
    b.classList.add('dn'); setTimeout(() => b.classList.remove('dn'), 90);
    try { navigator.vibrate && navigator.vibrate(4); } catch (e) {}
  }
  function key(k) {
    if (k === 'next') { const v = value(); if (o && o.onNext && isFinite(v)) { const cb = o.onNext; done(v, true); cb(v); if (!o) { root.classList.remove('show'); root.remove(); } } else close(true); return; }
    if (k === 'del') { txt = fresh ? '' : txt.slice(0, -1); fresh = false; }
    else if (k === ',') { if (fresh) txt = '0'; const last = txt.split(/[-+×]/).pop(); if (!last.includes(',')) txt += (last === '' ? '0' : '') + ','; fresh = false; }
    else if (/[-+×]/.test(k)) { if (fresh) fresh = false; if (/[-+×]$/.test(txt)) txt = txt.slice(0, -1); if (txt) txt += k; }
    else { if (fresh) { txt = ''; fresh = false; } if (txt.replace(/[^0-9]/g, '').length < 9) txt += k; }
    show(); live();
  }
  function setUnit(u, convert) {
    if (u === unit) return;
    if (convert) { const v = value(); unit = u; if (isFinite(v)) { txt = trim0(unit === 'cm' ? fmt(v * 100, 1) : fmt(v, 3)); fresh = true; } }
    else unit = u;
    try { localStorage.setItem(UKEY, unit); } catch (e) {}
    show(); live();
  }
  // valor em metros (no modo «m», números grandes são lidos como cm: 240 → 2,40 m)
  function value() {
    let v = parse(txt, unit);
    if (unit === 'm' && isFinite(v) && o && !o.int && v > 20 && !/[,.]/.test(txt)) v /= 100;
    return v;
  }
  function show() {
    if (!root) return;
    root.querySelectorAll('[data-u]').forEach(b => { const on = b.dataset.u === unit; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.hidden = !!(o && o.int); });
    const v = value(), f = root.querySelector('#kpF');
    const shown = (txt || '0') + (o && o.int ? '' : ' ' + unit);
    let rest = '';
    if (isFinite(v) && !(o && o.int)) {
      rest = unit === 'm' ? ' = ' + trim0(fmt(v * 100, 1)) + ' cm' : ' = ' + trim0(fmt(v, 3)) + ' m';
      const c = o && o.consequence ? o.consequence(clamp(v)) : ''; if (c) rest += ' · ' + c;
      if (o && (v < o.min - 1e-9 || v > o.max + 1e-9)) rest += ' · fica ' + trim0(fmt(clamp(v), 2)) + ' m';
    } else if (o && o.int && isFinite(v) && o.consequence) rest = ' · ' + o.consequence(clamp(v));
    f.innerHTML = '';
    const a = document.createElement('b'); a.textContent = shown; f.append(a);
    const s = document.createElement('span'); s.textContent = rest; f.append(s);
    root.querySelector('#kpNext').textContent = o && o.onNext ? 'Seguinte' : 'OK';
    if (o && o.onShow) o.onShow(txt, unit, fresh);
  }
  const clamp = v => (o ? Math.max(o.min ?? -Infinity, Math.min(o.max ?? Infinity, v)) : v);
  function live() { const v = value(); if (o && o.onInput && isFinite(v)) o.onInput(clamp(o.int ? Math.round(v) : v)); }

  function open(opts) {
    if (!root) build();
    if (o) done(value(), false, true);
    o = opts || {};
    try { unit = o.unit || localStorage.getItem(UKEY) || 'm'; } catch (e) { unit = 'm'; }
    if (o.int) unit = 'm';
    const v = +o.value || 0;
    txt = o.int ? String(Math.round(v)) : trim0(unit === 'cm' ? fmt(v * 100, 1) : fmt(v, 3)); fresh = true;
    (o.host || document.body).append(root);
    requestAnimationFrame(() => root.classList.add('show'));
    document.addEventListener('keydown', onKey, true);
    show();
    return root;
  }
  function done(v, commit, silent) {
    const cur = o; o = null;
    document.removeEventListener('keydown', onKey, true);
    if (!cur) return;
    if (commit && isFinite(v) && cur.onDone) cur.onDone(Math.max(cur.min ?? -Infinity, Math.min(cur.max ?? Infinity, cur.int ? Math.round(v) : v)));
    if (!silent && cur.onClose) cur.onClose(!!commit);
  }
  function close(commit) {
    if (!root) return;
    const v = value(); done(v, commit !== false);
    root.classList.remove('show'); if (root.parentNode) root.remove();
  }
  function onKey(e) {
    if (!o) return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) key(k);
    else if (k === ',' || k === '.') key(',');
    else if (k === '+' || k === '-') key(k);
    else if (k === '*' || k === 'x' || k === 'X') key('×');
    else if (k === 'Backspace') key('del');
    else if (k === 'Enter') key('next');
    else if (k === 'Escape') { o.onDone = null; close(false); }
    else if (k === 'c' || k === 'C') setUnit('cm', true);
    else if (k === 'm' || k === 'M') setUnit('m', true);
    else return;
    e.preventDefault(); e.stopPropagation();
  }
  window.MeasureKeypad = {open, close: c => close(c), isOpen: () => !!o, parse, get height() { return root && root.isConnected ? root.offsetHeight : 0; }, get text() { return txt; }, get unit() { return unit; }, get fresh() { return fresh; }};
})();
