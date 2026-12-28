/* Générateur de facture — langue de l'interface (français / anglais).
   Les textes sont écrits en français dans l'application ; en anglais, ils sont remplacés à l'affichage à l'aide du dictionnaire
   js/i18n-en.js. Un texte absent du dictionnaire reste en français. La langue d'un document (facture) se règle séparément. */
(function () {
  const NF = window.NF, KEY = 'nosfacture:ui-lang';
  let saved = 'fr'; try { saved = localStorage.getItem(KEY) || 'fr'; } catch (e) { }
  NF.UI_LANGS = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['ar', 'العربية']];
  NF.uiLang = NF.UI_LANGS.some(l => l[0] === saved) ? saved : 'fr';
  document.documentElement.lang = NF.uiLang;
  if (NF.uiLang === 'ar') document.documentElement.dir = 'rtl';
  NF.setUiLang = l => { try { localStorage.setItem(KEY, l); } catch (e) { } location.reload(); };
  const DICT = { en: window.NF_EN || {}, ...(window.NF_UI || {}) }, D = DICT[NF.uiLang];
  const SKIP = 'script,style,textarea,.paper,[data-no-i18n],.share-box,svg';
  const norm = s => s.replace(/\s+/g, ' ');
  const RE = NF.uiLang === 'en' ? (window.NF_EN_RE || []) : [];
  const lookup = t => {
    if (D[t] !== undefined) return D[t];
    if (t.length > 160 || !/\d|—|:/.test(t)) return null;
    for (const [re, f] of RE) { const m = t.match(re); if (m) { const r = f(m); if (r) return r; } }
    return null;
  };

  const trText = n => {
    const raw = n.nodeValue; if (!raw || !raw.trim()) return;
    const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/), v = lookup(norm(m[2]));
    if (v && v !== m[2]) n.nodeValue = m[1] + v + m[3];
  };
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const trAttrs = el => ATTRS.forEach(a => { const x = el.getAttribute(a); if (x) { const v = lookup(norm(x.trim())); if (v) el.setAttribute(a, v); } });
  function run(root) {
    if (!D || !root) return;
    if (root.nodeType === 3) { if (!root.parentElement?.closest(SKIP)) trText(root); return; }
    if (root.nodeType !== 1 || root.closest(SKIP)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; if (root.getAttribute) trAttrs(root);
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { if (!n.parentElement.closest(SKIP)) trText(n); }
      else if (n.matches(SKIP)) { /* parcouru mais ignoré : les enfants sont filtrés par closest */ }
      else trAttrs(n);
    }
  }

  // Sélecteur de langue : pied de page de l'application, ou bas des pages de connexion
  function switcher() {
    if (document.getElementById('ui-lang')) return;
    const host = document.querySelector('.footer') || document.querySelector('.auth');
    if (!host) return;
    const box = document.createElement('div'); box.className = 'langsw' + (host.classList.contains('footer') ? ' in-footer' : '');
    box.setAttribute('data-no-i18n', '');
    box.innerHTML = '<span aria-hidden="true">🌐</span><select id="ui-lang" aria-label="Langue / Language">' + NF.UI_LANGS.map(l => '<option value="' + l[0] + '"' + (l[0] === NF.uiLang ? ' selected' : '') + '>' + l[1] + '</option>').join('') + '</select>';
    host.appendChild(box);
    box.querySelector('select').addEventListener('change', e => NF.setUiLang(e.target.value));
  }

  let queue = new Set(), pending = false;
  const obs = new MutationObserver(ms => {
    ms.forEach(m => { if (m.type === 'characterData') queue.add(m.target); else m.addedNodes.forEach(n => queue.add(n)); });
    if (!pending) { pending = true; requestAnimationFrame(flush); }
  });
  function flush() {
    pending = false; obs.disconnect();
    const q = [...queue]; queue = new Set();
    q.forEach(run); switcher();
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function start() { run(document.body); switcher(); obs.observe(document.body, { childList: true, subtree: true, characterData: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
