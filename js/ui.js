/* Générateur de facture — composants d'interface communs */
{
  const NF = window.NF;
  const { $, $$, esc, icon } = NF;

  /* ---------- Notifications ---------- */
  NF.toast = function (msg, kind = '') {
    let box = $('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t.textContent = msg;
    t.title = 'Cliquer pour fermer';
    t.addEventListener('click', () => t.remove());
    box.appendChild(t);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(() => t.remove(), kind === 'bad' ? 7000 : 3500);
  };

  /* ---------- Fenêtre modale ---------- */
  // NF.modal({title, body, foot, size, onOpen}) → {el, close}
  NF.modal = function ({ title, body, foot = '', size = '', onOpen, onClose } = {}) {
    NF.closeModal();
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal ' + size + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<div class="modal-h"><h2 id="modal-title">' + esc(title) + '</h2><button class="btn icon ghost" data-close aria-label="Fermer">' + icon('x') + '</button></div>' +
      '<div class="modal-b">' + body + '</div>' + (foot ? '<div class="modal-f">' + foot + '</div>' : '') + '</div>';
    const prevFocus = document.activeElement;
    const close = () => {
      bg.remove(); document.removeEventListener('keydown', onKey); NF._modal = null;
      onClose?.(); prevFocus?.focus?.();
    };
    const onKey = e => { if (e.key === 'Escape') close(); };
    bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
    bg.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(bg);
    NF._modal = { el: bg, close };
    const first = bg.querySelector('.modal-b input:not([type=hidden]),.modal-b select,.modal-b textarea') || bg.querySelector('.modal-f .btn');
    setTimeout(() => first?.focus(), 30);
    onOpen?.(bg);
    return NF._modal;
  };
  NF.closeModal = () => NF._modal?.close();

  // Confirmation intégrée (confirm() n'est pas disponible partout)
  NF.confirm = (title, message, { ok = 'Confirmer', danger = false, typeToConfirm = '' } = {}) => new Promise(resolve => {
    let done = false;
    const m = NF.modal({
      title, size: 'sm',
      body: '<p>' + esc(message) + '</p>' + (typeToConfirm ? '<div class="field"><label for="cf-type">Saisissez « ' + esc(typeToConfirm) + ' » pour confirmer</label><input id="cf-type" autocomplete="off"></div>' : ''),
      foot: '<button class="btn" data-close>Annuler</button><button class="btn ' + (danger ? 'danger solid' : 'pri') + '" id="cf-ok">' + esc(ok) + '</button>',
      onClose: () => { if (!done) resolve(false); },
      onOpen: el => {
        el.querySelector('#cf-ok').addEventListener('click', () => {
          if (typeToConfirm && el.querySelector('#cf-type').value.trim() !== typeToConfirm) { el.querySelector('#cf-type').focus(); return; }
          done = true; m.close(); resolve(true);
        });
      },
    });
  });

  /* ---------- Menus déroulants ---------- */
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-dd]');
    $$('.dd.open').forEach(d => { if (!btn || d !== btn.closest('.dd')) { d.classList.remove('open'); d.querySelector('[data-dd]')?.setAttribute('aria-expanded', 'false'); } });
    if (btn) {
      const dd = btn.closest('.dd');
      const open = dd.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) NF.placeMenu(dd, btn);
      e.preventDefault();
    } else if (e.target.closest('.dd-menu a, .dd-menu button')) {
      $$('.dd.open').forEach(d => d.classList.remove('open'));
      $('.nav')?.classList.remove('open');
    }
  });
  // Menu hors des tableaux et cartes (qui le coupaient) : position fixe, ouvert vers le haut s'il manque de place en bas
  NF.placeMenu = (dd, btn) => {
    const m = dd.querySelector('.dd-menu');
    if (!m || dd.closest('.nav')) return;
    m.style.cssText = 'position:fixed;visibility:hidden;top:0;left:0;right:auto';
    const b = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    let left = dd.classList.contains('right') ? b.right - w : b.left;
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    const below = innerHeight - b.bottom - 8, above = b.top - 8;
    const top = h <= below || below >= above ? b.bottom + 4 : Math.max(8, b.top - h - 4);
    m.style.cssText = 'position:fixed;left:' + left + 'px;top:' + top + 'px;right:auto;max-height:' + Math.max(160, (h <= below || below >= above ? below : above)) + 'px;overflow-y:auto';
  };
  window.addEventListener('scroll', () => $$('.dd.open').forEach(d => { if (!d.closest('.nav') && d.querySelector('.dd-menu')?.style.position === 'fixed') d.classList.remove('open'); }), true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.dd.open').forEach(d => d.classList.remove('open')); });

  NF.dd = (label, items, { cls = '', btnCls = 'btn', right = false } = {}) =>
    '<div class="dd ' + (right ? 'right ' : '') + cls + '"><button type="button" class="' + btnCls + '" data-dd aria-haspopup="true" aria-expanded="false">' + label + '</button>' +
    '<div class="dd-menu">' + items.map(i => i === '-' ? '<hr>' : i.href ? '<a href="' + i.href + '"' + (i.cls ? ' class="' + i.cls + '"' : '') + '>' + (i.icon ? icon(i.icon) : '') + esc(i.label) + '</a>' :
      '<button type="button" data-act="' + esc(i.act) + '"' + (i.cls ? ' class="' + i.cls + '"' : '') + '>' + (i.icon ? icon(i.icon) : '') + esc(i.label) + '</button>').join('') + '</div></div>';

  // Menu engrenage d'une ligne de tableau : items = [{ href } | { act }]
  NF.rowMenu = items => NF.dd(icon('gear') + icon('down', 'car'), items, { right: true, btnCls: 'btn sm', cls: 'gear row-gear' });

  /* ---------- Barre de navigation ---------- */
  NF.SETTINGS_MENU = [
    ['compte', 'Votre compte'], ['entreprise', 'Entreprise et logo'], ['options', 'Options par défaut'], ['impression', "Paramètres d'impression"],
    ['numerotation', 'Numérotation des documents'], ['email', 'Envoi par e-mail'], ['relances', 'Relances'], ['formats', 'Formats des documents'],
    ['-'], ['sauvegarde', 'Sauvegarde, import et démo'],
  ];
  NF.navbar = function (active) {
    const email = NF.state.account.email;
    const caret = icon('down', 'car');
    const on = k => active === k ? ' on' : '';
    return '<header class="nav' + ' nav-bare' + '" id="nav">' +
      '<a class="brand" href="#tableau-de-bord" aria-label="Générateur de facture, tableau de bord">' + NF.logoNav(38) + '<span class="sr">Générateur de facture</span></a>' +
      '<a class="nav-home" href="#tableau-de-bord" title="Retour à l\'accueil (tableau de bord)">' + icon('home') + '<span>Accueil</span></a>' +
      '<button class="nav-burger" id="nav-burger" aria-label="Ouvrir le menu" aria-expanded="false">' + icon('menu') + '</button>' +
      '<nav class="nav-main" aria-label="Navigation principale">' +
      [['ventes', 'Ventes', 'revenus'], ['articles', 'Articles et tiers', 'produits'], ['reglements', 'Règlements et suivi', 'rapports'], ['compte', 'Mon compte', 'parametres'], ['docs', 'Documentation', 'documentation']].map(([g, l, k]) =>
        '<button type="button" class="nav-link' + on(k) + '" data-mega="' + g + '" aria-haspopup="true" aria-expanded="false">' + l + ' ' + caret + '</button>').join('') +
      '</nav>' +
      '<form class="nav-search" role="search" id="nav-search"><label class="sr" for="nav-q">Rechercher</label><input id="nav-q" type="search" placeholder="Rechercher" value="' + esc(NF.searchQuery || '') + '"><button aria-label="Lancer la recherche">' + icon('search') + '</button></form>' +
      '<div class="nav-right">' +
      NF.dd('<span class="dot" title="Connecté"></span><span class="user-email">' + esc(email) + '</span>' + caret, [
        { href: '#parametres-compte', label: 'Mon compte', icon: 'user' }, { href: '#parametres-societes', label: 'Mes sociétés', icon: 'user' }, ...(NF.profilesOn && NF.profilesOn() ? [{ act: 'switch-profile', label: 'Changer de profil', icon: 'user' }] : []), { href: '#parametres-sauvegarde', label: 'Sauvegarde des données', icon: 'download' }, '-',
        { act: 'logout', label: 'Déconnexion', icon: 'logout' },
      ], { btnCls: 'nav-link', right: true }) +
      NF.dd(icon('gear') + 'Paramètres ' + caret, NF.SETTINGS_MENU.map(([k, l]) => k === '-' ? '-' : { href: '#parametres-' + k, label: l }),
        { btnCls: 'nav-link' + on('parametres'), right: true }) +
      '</div><div class="mega" id="mega" hidden><div class="hx hx3">' + NF.megaHtml() + '</div></div></header>';
  };
  NF.bindNavbar = function (root) {
    const nav = root.querySelector('#nav');
    if (!nav) return;
    nav.querySelector('#nav-burger').addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      nav.querySelector('#nav-burger').setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.querySelector('#nav-search').addEventListener('submit', e => {
      e.preventDefault();
      NF.searchQuery = nav.querySelector('#nav-q').value.trim();
      if (location.hash === '#recherche') NF.route(); else location.hash = '#recherche';
    });
    nav.addEventListener('click', e => { if (e.target.closest('[data-act=logout]')) NF.auth.logout(); if (e.target.closest('[data-act=switch-profile]')) NF.leaveProfile(); });
    const mega = nav.querySelector('#mega');
    const closeMega = () => { mega.hidden = true; nav.querySelectorAll('[data-mega]').forEach(b => { b.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); }); };
    NF.bindTiles(mega);
    nav.querySelectorAll('[data-mega]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const wasOpen = !mega.hidden && b.classList.contains('open');
      closeMega();
      if (wasOpen) return;
      nav.classList.remove('open'); nav.querySelector('#nav-burger').setAttribute('aria-expanded', 'false');
      mega.hidden = false; b.classList.add('open'); b.setAttribute('aria-expanded', 'true');
      mega.querySelectorAll('.mg').forEach(g => { g.hidden = g.dataset.mg !== b.dataset.mega; });
    }));
    mega.addEventListener('click', e => { if (e.target.closest('a.tl')) closeMega(); });
    document.addEventListener('click', e => { if (!mega.hidden && !e.target.closest('#mega')) closeMega(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMega(); });
    window.addEventListener('hashchange', closeMega);
  };

  NF.footer = () => '<footer class="footer"><span>© ' + new Date().getFullYear() + ' Générateur de facture · ' + esc(NF.state.account.name) + '.' + esc(NF.APP_DOMAIN) + '</span><span>' +
    (NF.backend.mode === 'server' ? 'Données enregistrées sur le serveur' : NF.backend.mode === 'cloud' ? 'Données enregistrées dans votre espace privé Claude' : NF.backend.mode === 'memory' ? 'Stockage indisponible : les données seront perdues à la fermeture' : 'Données enregistrées dans ce navigateur') + '</span></footer>';

  /* ---------- Champs de formulaire ---------- */
  NF.input = (id, label, value = '', { type = 'text', req = false, ph = '', attrs = '', hint = '', cls = '' } = {}) =>
    '<div class="field ' + cls + '"><label for="' + id + '">' + esc(label) + (req ? ' <b>*</b>' : '') + '</label>' +
    '<input id="' + id + '" name="' + id + '" type="' + type + '" value="' + esc(value) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (req ? ' required' : '') + ' ' + attrs + '>' +
    (hint ? '<small class="hint">' + esc(hint) + '</small>' : '') + '</div>';
  NF.select = (id, label, options, value = '', { cls = '', attrs = '' } = {}) =>
    '<div class="field ' + cls + '"><label for="' + id + '">' + esc(label) + '</label><select id="' + id + '" name="' + id + '" ' + attrs + '>' +
    options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') +
    '</select></div>';
  NF.textarea = (id, label, value = '', { rows = 3, ph = '', cls = '' } = {}) =>
    '<div class="field ' + cls + '"><label for="' + id + '">' + esc(label) + '</label><textarea id="' + id + '" name="' + id + '" rows="' + rows + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>' + esc(value) + '</textarea></div>';
  NF.formValues = form => {
    const o = {};
    $$('input,select,textarea', form).forEach(el => { if (!el.id) return; o[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
    return o;
  };
  NF.badge = st => '<span class="badge ' + (st.cls || '') + '">' + esc(st.label) + '</span>';
}
