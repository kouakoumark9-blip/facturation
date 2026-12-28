/* Générateur de facture — routeur et démarrage */
{
  const NF = window.NF;
  const { $, $$, esc, icon } = NF;
  NF.views = NF.views || {};
  const PUBLIC = ['inscription', 'nom-du-compte', 'connexion'];

  /* ---------- Rendu ---------- */
  const freshRoot = () => {
    NF.paperObserver?.disconnect();
    NF.exportProvider = null;
    const fresh = NF.root.cloneNode(false); // enlève les écouteurs de la vue précédente
    NF.root.replaceWith(fresh);
    NF.root = fresh;
    return fresh;
  };
  NF.render = function (html, active, opts = {}) {
    const r = freshRoot();
    const ro = NF.state && NF.role() === 'viewer' ? '<div class="ro-banner" role="status">Accès en lecture seule : vous pouvez tout consulter, mais pas modifier.</div>' : NF.state && NF.role() === 'accountant' ? '<div class="ro-banner" role="status">Profil comptable : vous consultez tout et vous gérez les dépenses ; les factures et les clients sont en lecture seule.</div>' : '';
    r.innerHTML = NF.navbar(active) + ro + '<main id="main">' + (opts.noWrap ? html : '<div class="wrap">' + html + '</div>') + '</main>' + (opts.noFooter ? '' : NF.footer());
    NF.bindNavbar(r);
    afterRender();
  };
  NF.renderBare = function (html) {
    const r = freshRoot();
    r.innerHTML = '<main id="main">' + html + '</main>';
    afterRender();
  };
  /* Libellés des colonnes pour l'affichage en cartes sur mobile (data-l d'après l'en-tête) */
  function labelCells(root) {
    root.querySelectorAll('table.stack').forEach(t => {
      const ths = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
      if (!ths.length) return;
      const fc = t.querySelector('tfoot tr td[colspan]');
      if (fc && String(ths.length - 1) !== fc.getAttribute('colspan')) fc.setAttribute('colspan', ths.length - 1);
      t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => {
        if (!td.hasAttribute('data-l') && ths[i] && !td.classList.contains('chk') && !td.classList.contains('act')) td.setAttribute('data-l', ths[i]);
      }));
    });
  }
  let labelTimer = 0;
  new MutationObserver(() => { clearTimeout(labelTimer); labelTimer = setTimeout(() => labelCells(document), 30); }).observe(document.body, { childList: true, subtree: true });
  function afterRender() {
    if (NF.lastHash !== location.hash) { window.scrollTo(0, 0); NF.lastHash = location.hash; }
    // Champs restaurés après une mise à jour de la page
    const hf = NF.hotFields;
    if (hf && hf.hash === location.hash) {
      NF.hotFields = null;
      Object.entries(hf.fields || {}).forEach(([id, v]) => {
        const el = document.getElementById(id);
        if (!el || el.type === 'password' || el.type === 'file') return;
        if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!v; else el.value = v;
      });
    }
  }
  NF.loadingNote = msg => { const n = $('#load-note'); if (n) n.textContent = msg; };
  const showLoading = msg => {
    NF.root.innerHTML = '<div class="loading"><div><div style="display:flex;align-items:center;gap:12px;justify-content:center">' + NF.logoMark(48) + '<span style="font:800 34px/1 var(--font)">' + NF.wordmark().replace('<span>', '<span style="color:var(--pri)">') + '</span></div><div class="spin"></div><p id="load-note">' + esc(msg) + '</p></div></div>';
  };

  NF.views.notFound = function () {
    NF.render('<div class="empty nf-404"><div class="code404">404</div><h1>Page introuvable</h1><p>Ce document ou cette page n\'existe pas, ou a été supprimé.</p><div class="row"><a class="btn pri" href="#tableau-de-bord">Retour au tableau de bord</a><a class="btn" href="#aide">Aide</a></div></div>', '');
  };

  /* ---------- Routes ---------- */
  const ROUTES = [
    [/^tableau-de-bord$/, () => NF.views.dashboard()],
    [/^revenus$/, () => NF.views.revenus('tous')],
    [/^revenus-comptables$/, () => NF.views.revenus('comptables')],
    [/^factures$/, () => NF.views.revenus('factures')],
    [/^revenus-(proforma|acompte|solde|avoir|recus|commande|intervention|devises|autoliquidation)$/, m => NF.views.revenus(m[1])],
    [/^revenus-recus-paiement$/, () => NF.views.revenus('paiement')],
    [/^devis$/, () => NF.views.revenus('devis')],
    [/^autres-documents$/, () => NF.views.revenus('autres')],
    [/^document-([a-z0-9]+)$/, m => NF.views.viewDoc(m[1])],
    [/^modifier-([a-z0-9]+)$/, m => NF.views.editor({ id: m[1] })],
    [/^depenses$/, () => NF.views.expenses()],
    [/^contacts$/, () => NF.views.contacts()],
    [/^contact-([a-z0-9]+)$/, m => NF.views.contact(m[1])],
    [/^nouveau-contact$/, () => NF.views.contactEdit(null)],
    [/^modifier-contact-([a-z0-9]+)$/, m => NF.views.contactEdit(m[1])],
    [/^produits$/, () => NF.views.products()],
    [/^comptabilite(?:-(journal|grandlivre|balance|resultat|bilan))?$/, m => NF.views.accounting(m[1] || 'journal')],
    [/^rapports(?:-(decision|commissions|ventes|clients|produits|impayes|echeancier|tva|resultat))?$/, m => NF.views.reports(m[1] || 'decision')],
    [/^parametres(?:-(compte|entreprise|organisation|options|documents|impression|numerotation|email|relances|formats|societes|equipe|sauvegarde))?$/, m => NF.views.settings(m[1] === 'documents' ? 'options' : m[1] || 'compte')],
    [/^releve-([a-z0-9]+)$/, m => NF.views.releve(m[1])],
    [/^prise-en-main$/, () => NF.views.onboarding()],
    [/^documentation(?:-([a-z0-9-]+))?$/, m => NF.views.docs(m[1])],
    [/^aide$/, () => NF.views.help()],
    [/^paiements$/, () => NF.views.payments()],
    [/^recherche$/, () => NF.views.search()],
  ];
  const go = h => { if (location.hash === h) NF.route(); else location.hash = h; };

  NF.route = async function () {
    const h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (!NF.state) {
      if (h === 'inscription') return NF.views.signup();
      if (h === 'nom-du-compte') return NF.views.accountName();
      const accs = await NF.backend.accounts();
      if (h === 'connexion' && accs.length) return NF.views.login();
      NF.afterLogin = PUBLIC.includes(h) || !h ? '' : '#' + h;
      return go(accs.length ? '#connexion' : '#inscription');
    }
    if (NF.profileGate()) return NF.views.profile();
    if (!h || PUBLIC.includes(h)) {
      const next = NF.afterLogin; NF.afterLogin = '';
      return go(next || '#tableau-de-bord');
    }
    if (!/^(nouv|modifier-)/.test(h) || /contact/.test(h)) NF.editorDraft = null;
    try {
      const newType = NF.typeByRoute(h);
      if (newType) return NF.views.editor({ type: newType });
      for (const [re, fn] of ROUTES) { const m = h.match(re); if (m) return await fn(m); }
      NF.views.notFound();
    } catch (e) {
      console.error(e);
      NF.render('<div class="banner bad"><h3>Une erreur est survenue</h3><p>' + esc(e.message || String(e)) + '</p><div class="acts"><a class="btn sm" href="#tableau-de-bord">Retour au tableau de bord</a></div></div>', '');
    }
  };

  // Données modifiées depuis un autre appareil : rafraîchir les vues de consultation
  NF.onRemoteChange = NF.debounce(() => {
    const h = location.hash;
    if (!NF.state || NF._modal || /^#(nouv|modifier-|parametres)/.test(h)) return;
    if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    NF.route();
  }, 600);

  // Export Markdown de Claude : remettre toutes les lignes de la liste affichée
  window.addEventListener('claude:export', e => {
    const p = NF.exportProvider;
    if (p && document.querySelector(p.sel)) { try { e.detail.setRows(p.sel, p.rows()); } catch (_) { } }
  });

  /* ---------- Conservation de la saisie lors d'une mise à jour de la page ---------- */
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => {
    const fields = {};
    $$('#app input[id], #app select[id], #app textarea[id]').forEach(el => {
      if (el.type === 'password' || el.type === 'file' || /pass/i.test(el.id)) return;
      fields[el.id] = el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value;
    });
    return { hash: location.hash, draft: NF.editorDraft ? { ...NF.clone(NF.editorDraft), _hash: location.hash } : null, fields: { hash: location.hash, fields } };
  });

  /* ---------- Démarrage ---------- */
  async function start(data = {}) {
    NF.root = document.getElementById('app');
    if (data?.draft) NF.hotDraft = data.draft;
    else if (data?.fields) NF.hotFields = data.fields;
    showLoading('Ouverture de l\'application…');
    let backend = null;
    if (NF.IN_ARTIFACT) {
      NF.loadingNote('Connexion à votre espace sécurisé…');
      try { backend = await NF.withTimeout(NF.CloudBackend.connect(), 45000); } catch (e) { console.warn('Base Claude indisponible', e); }
      if (!backend) NF.cloudFallback = true;
      window.claude.use('downloads').then(d => { NF.caps.downloads = d; }).catch(() => { });
    }
    if (!backend && !NF.IN_ARTIFACT) { NF.loadingNote('Connexion au serveur…'); backend = await NF.ApiBackend.detect(); }
    NF.backend = backend || NF.LocalBackend();
    try { await NF.auth.restore(); } catch (e) { console.error(e); }
    if (NF.state) NF.runRecurring().catch(console.error);
    window.addEventListener('hashchange', () => { NF.closeModal(); NF.route(); });
    NF.route();
  }
  const boot = () => (hot?.ready ? hot.ready(start) : start(hot?.data ?? {}));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
}
