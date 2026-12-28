/* Générateur de facture — outils communs */
window.NF = window.NF || {};
{
  const NF = window.NF;

  NF.APP_NAME = 'Générateur de facture';
  NF.APP_DOMAIN = 'generateur-facture.app'; // suffixe affiché pour le nom du compte
  NF.IN_ARTIFACT = typeof window.claude?.use === 'function';
  if (window.AndroidApp && window.AndroidApp.print) window.print = () => window.AndroidApp.print();
  NF.caps = { downloads: null };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  const clone = o => JSON.parse(JSON.stringify(o));
  Object.assign(NF, { $, $$, esc, uid, clone });

  /* ---------- Devises & nombres ---------- */
  NF.CURRENCIES = {
    XOF: { label: 'Franc CFA (UEMOA)', sym: 'FCFA', dec: 0, words: ['franc CFA', 'francs CFA'] },
    XAF: { label: 'Franc CFA (CEMAC)', sym: 'FCFA', dec: 0, words: ['franc CFA', 'francs CFA'] },
    EUR: { label: 'Euro', sym: '€', dec: 2, words: ['euro', 'euros'], cents: ['centime', 'centimes'] },
    USD: { label: 'Dollar américain', sym: '$', dec: 2, words: ['dollar', 'dollars'], cents: ['cent', 'cents'] },
    GNF: { label: 'Franc guinéen', sym: 'GNF', dec: 0, words: ['franc guinéen', 'francs guinéens'] },
    CDF: { label: 'Franc congolais (RDC)', sym: 'FC', dec: 0, words: ['franc congolais', 'francs congolais'] },
    MAD: { label: 'Dirham marocain', sym: 'MAD', dec: 2, words: ['dirham', 'dirhams'], cents: ['centime', 'centimes'] },
    TND: { label: 'Dinar tunisien', sym: 'DT', dec: 3, words: ['dinar', 'dinars'], cents: ['millime', 'millimes'] },
    DZD: { label: 'Dinar algérien', sym: 'DA', dec: 2, words: ['dinar', 'dinars'], cents: ['centime', 'centimes'] },
    MRU: { label: 'Ouguiya mauritanien', sym: 'MRU', dec: 0, words: ['ouguiya', 'ouguiyas'] },
    MGA: { label: 'Ariary malgache', sym: 'Ar', dec: 0, words: ['ariary', 'ariary'] },
    CVE: { label: 'Escudo cap-verdien', sym: 'CVE', dec: 0, words: ['escudo', 'escudos'] },
    GMD: { label: 'Dalasi gambien', sym: 'GMD', dec: 2, words: ['dalasi', 'dalasis'], cents: ['butut', 'bututs'] },
    SLE: { label: 'Leone sierra-léonais', sym: 'SLE', dec: 2, words: ['leone', 'leones'], cents: ['cent', 'cents'] },
    GHS: { label: 'Cedi ghanéen', sym: 'GH₵', dec: 2, words: ['cedi', 'cedis'], cents: ['pesewa', 'pesewas'] },
    LRD: { label: 'Dollar libérien', sym: 'LRD', dec: 2, words: ['dollar libérien', 'dollars libériens'], cents: ['cent', 'cents'] },
    NGN: { label: 'Naira nigérian', sym: '₦', dec: 2, words: ['naira', 'nairas'], cents: ['kobo', 'kobos'] },
    BIF: { label: 'Franc burundais', sym: 'FBu', dec: 0, words: ['franc burundais', 'francs burundais'] },
    EGP: { label: 'Livre égyptienne', sym: 'E£', dec: 2, words: ['livre égyptienne', 'livres égyptiennes'], cents: ['piastre', 'piastres'] },
    SDG: { label: 'Livre soudanaise', sym: 'SDG', dec: 2, words: ['livre soudanaise', 'livres soudanaises'], cents: ['piastre', 'piastres'] },
    LYD: { label: 'Dinar libyen', sym: 'LD', dec: 3, words: ['dinar libyen', 'dinars libyens'], cents: ['dirham', 'dirhams'] },
    RWF: { label: 'Franc rwandais', sym: 'FRw', dec: 0, words: ['franc rwandais', 'francs rwandais'] },
    KES: { label: 'Shilling kényan', sym: 'KSh', dec: 2, words: ['shilling kényan', 'shillings kényans'], cents: ['cent', 'cents'] },
    TZS: { label: 'Shilling tanzanien', sym: 'TSh', dec: 2, words: ['shilling tanzanien', 'shillings tanzaniens'], cents: ['cent', 'cents'] },
    UGX: { label: 'Shilling ougandais', sym: 'USh', dec: 0, words: ['shilling ougandais', 'shillings ougandais'] },
    SSP: { label: 'Livre sud-soudanaise', sym: 'SSP', dec: 2, words: ['livre sud-soudanaise', 'livres sud-soudanaises'], cents: ['piastre', 'piastres'] },
    ETB: { label: 'Birr éthiopien', sym: 'Br', dec: 2, words: ['birr', 'birrs'], cents: ['santim', 'santims'] },
    MUR: { label: 'Roupie mauricienne', sym: 'Rs', dec: 2, words: ['roupie', 'roupies'], cents: ['cent', 'cents'] },
    SCR: { label: 'Roupie seychelloise', sym: 'SCR', dec: 2, words: ['roupie', 'roupies'], cents: ['cent', 'cents'] },
    MWK: { label: 'Kwacha malawien', sym: 'MK', dec: 2, words: ['kwacha', 'kwachas'], cents: ['tambala', 'tambalas'] },
    MZN: { label: 'Metical mozambicain', sym: 'MT', dec: 2, words: ['metical', 'meticais'], cents: ['centavo', 'centavos'] },
    ZMW: { label: 'Kwacha zambien', sym: 'ZK', dec: 2, words: ['kwacha', 'kwachas'], cents: ['ngwee', 'ngwee'] },
    ZAR: { label: 'Rand sud-africain', sym: 'R', dec: 2, words: ['rand', 'rands'], cents: ['cent', 'cents'] },
    NAD: { label: 'Dollar namibien', sym: 'N$', dec: 2, words: ['dollar namibien', 'dollars namibiens'], cents: ['cent', 'cents'] },
    SZL: { label: 'Lilangeni swazi', sym: 'E', dec: 2, words: ['lilangeni', 'emalangeni'], cents: ['cent', 'cents'] },
    LSL: { label: 'Loti lesothan', sym: 'L', dec: 2, words: ['loti', 'maloti'], cents: ['sente', 'lisente'] },
    ZWG: { label: 'Dollar zimbabwéen (ZiG)', sym: 'ZiG', dec: 2, words: ['ZiG', 'ZiG'], cents: ['cent', 'cents'] },
    AOA: { label: 'Kwanza angolais', sym: 'Kz', dec: 2, words: ['kwanza', 'kwanzas'], cents: ['cêntimo', 'cêntimos'] },
    BWP: { label: 'Pula botswanais', sym: 'P', dec: 2, words: ['pula', 'pulas'], cents: ['thebe', 'thebe'] },
  };
  const cur = c => NF.CURRENCIES[c] || NF.CURRENCIES.XOF;
  NF.cur = cur;
  NF.round = (n, dec = 0) => {
    const f = 10 ** dec, x = +n || 0;
    return Math.sign(x) * Math.round(Math.abs(x) * f + 1e-9) / f;
  };
  NF.num = (n, dec = 0) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec })
    .format(+n || 0).replace(/[\u202f\u00a0\s]/g, '\u00a0');
  NF.money = (n, c = 'XOF') => NF.num(NF.round(n, cur(c).dec), cur(c).dec) + '\u00a0' + cur(c).sym;
  NF.pct = n => NF.num(n, Number.isInteger(+n) ? 0 : 2) + '\u00a0%';
  NF.toNum = v => {
    if (typeof v === 'number') return v;
    const s = String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  };

  /* ---------- Dates (toujours en heure locale) ---------- */
  const z = n => String(n).padStart(2, '0');
  NF.iso = (d = new Date()) => d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  // Date du jour dans le fuseau horaire choisi dans les paramètres (Abidjan par défaut)
  let tzFmt = null, tzKey = '';
  NF.today = () => {
    const tz = NF.state?.settings?.timezone;
    if (!tz) return NF.iso(new Date());
    if (tzKey !== tz) {
      try { tzFmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }); tzKey = tz; }
      catch (e) { return NF.iso(new Date()); }
    }
    const v = tzFmt.format(new Date());
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : NF.iso(new Date());
  };
  NF.parseDate = s => {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  NF.addDays = (s, n) => { const d = NF.parseDate(s) || new Date(); d.setDate(d.getDate() + n); return NF.iso(d); };
  NF.daysBetween = (a, b) => Math.round((NF.parseDate(b) - NF.parseDate(a)) / 86400000);
  NF.fdate = s => { const d = NF.parseDate(s); return d ? z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear() : ''; };
  NF.fdatetime = ts => { if (!ts) return ''; const d = new Date(ts); return NF.fdate(NF.iso(d)) + ' à ' + z(d.getHours()) + 'h' + z(d.getMinutes()); };
  NF.MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  NF.MONTHS_FULL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  /* ---------- Montant en lettres (français) ---------- */
  const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  const T = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];
  function below100(n) {
    if (n < 20) return U[n];
    const t = Math.floor(n / 10), u = n % 10;
    if (t === 7 || t === 9) {
      if (t === 7 && u === 1) return 'soixante et onze';
      return T[t] + '-' + U[10 + u];
    }
    if (u === 0) return t === 8 ? 'quatre-vingts' : T[t];
    if (u === 1 && t !== 8) return T[t] + ' et un';
    return T[t] + '-' + U[u];
  }
  function below1000(n) {
    const c = Math.floor(n / 100), r = n % 100;
    let s = '';
    if (c > 0) s = (c === 1 ? 'cent' : U[c] + ' cent') + (r === 0 && c > 1 ? 's' : '');
    if (r > 0) s += (s ? ' ' : '') + below100(r);
    return s;
  }
  NF.words = function (n) {
    n = Math.floor(Math.abs(n));
    if (n === 0) return 'zéro';
    const parts = [];
    const bil = Math.floor(n / 1e9), mil = Math.floor(n / 1e6) % 1000, th = Math.floor(n / 1000) % 1000, r = n % 1000;
    if (bil) parts.push(below1000(bil) + ' milliard' + (bil > 1 ? 's' : ''));
    if (mil) parts.push(below1000(mil) + ' million' + (mil > 1 ? 's' : ''));
    if (th) parts.push(th === 1 ? 'mille' : below1000(th).replace(/(cent|vingt)s$/, '$1') + ' mille');
    if (r) parts.push(below1000(r));
    return parts.join(' ');
  };
  NF.amountInWords = function (amount, c = 'XOF') {
    const C = cur(c);
    const v = NF.round(Math.abs(amount), C.dec);
    const whole = Math.floor(v);
    let s = NF.words(whole) + ' ' + (whole > 1 ? C.words[1] : C.words[0]);
    if (C.dec && C.cents) {
      const cents = Math.round((v - whole) * 10 ** C.dec);
      if (cents) s += ' et ' + NF.words(cents) + ' ' + (cents > 1 ? C.cents[1] : C.cents[0]);
    }
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  /* ---------- Divers ---------- */
  NF.debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  NF.norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  NF.match = (q, ...fields) => { const n = NF.norm(q).trim(); return !n || fields.some(f => NF.norm(f).includes(n)); };
  NF.validEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s).trim());
  NF.slug = s => NF.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  NF.withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

  NF.loadScript = (src) => new Promise((res, rej) => {
    if (document.querySelector('script[data-src="' + src + '"]')) return res();
    const s = document.createElement('script');
    s.src = src; s.dataset.src = src; s.onload = () => res(); s.onerror = () => rej(new Error('Chargement impossible : ' + src));
    document.head.appendChild(s);
  });

  /* Téléchargement : capacité « downloads » dans Claude, lien classique ailleurs */
  NF.download = async function (filename, data, mime = 'application/octet-stream') {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    if (NF.IN_ARTIFACT) {
      const dl = NF.caps.downloads || await NF.withTimeout(window.claude.use('downloads'), 4000).catch(() => null);
      if (dl) {
        NF.caps.downloads = dl;
        try { await dl.save({ filename, data: blob }); NF.toast('Fichier enregistré : ' + filename, 'ok'); return true; }
        catch (e) {
          if (e?.code === 'declined') { NF.toast('Téléchargement annulé.'); return false; }
          if (e?.code === 'rate_limited') { NF.toast('Une demande de téléchargement est déjà ouverte.', 'bad'); return false; }
          if (e?.code === 'host_unavailable') { NF.toast("Cette application ne peut pas enregistrer de fichier : ouvrez l'application dans un navigateur.", 'bad'); return false; }
        }
      }
    }
    if (window.AndroidApp && window.AndroidApp.save) {   // application Android : enregistrement dans Téléchargements
      try {
        const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
        window.AndroidApp.save(filename, blob.type || mime, b64); return true;
      } catch (e) { NF.toast("Enregistrement impossible : " + e.message, 'bad'); return false; }
    }
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return true;
    } catch (e) {
      NF.toast('Le téléchargement a été refusé par le navigateur.', 'bad');
      return false;
    }
  };

  NF.copyText = async function (text) {
    try { await navigator.clipboard.writeText(text); NF.toast('Copié dans le presse-papiers.', 'ok'); return true; }
    catch (e) {
      const t = document.createElement('textarea');
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) { }
      t.remove();
      NF.toast(ok ? 'Copié dans le presse-papiers.' : 'Copie impossible : sélectionnez le texte manuellement.', ok ? 'ok' : 'bad');
      return ok;
    }
  };

  NF.csv = function (header, rows) {
    const cell = v => {
      const s = String(v ?? '');
      return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return '\ufeff' + [header, ...rows].map(r => r.map(cell).join(';')).join('\r\n');
  };
  NF.csvNum = (n, dec = 0) => String(NF.round(n, dec)).replace('.', ',');

  /* ---------- Icônes (SVG en ligne) ---------- */
  const P = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
    print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><circle cx="16" cy="14" r="1.5"/>',
    send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z"/>',
    swap: '<path d="M17 3l4 4-4 4M21 7H8M7 21l-4-4 4-4M3 17h13"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    truck: '<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Z"/><path d="M9 8h6M9 12h6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6A8 8 0 1 1 21 12Z"/>',
  };
  NF.icon = (name, cls = '') => '<svg class="i ' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || '') + '</svg>';

  /* Logo Générateur de facture (image) */
  const LOGO_SRC = 'data:image/png;base64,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';
  NF.logoMark = (size = 30) => '<img src="' + LOGO_SRC + '" width="' + size + '" height="' + size + '" alt="" style="display:block;object-fit:contain">';
  const LOGO_NAV = 'data:image/png;base64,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';
  NF.logoNav = (size = 30) => '<img src="' + LOGO_NAV + '" width="' + size + '" height="' + size + '" alt="" style="display:block;object-fit:contain">';
  NF.wordmark = () => 'Générateur <span>de facture</span>';
}
