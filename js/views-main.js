/* Générateur de facture — tableau de bord, liste des revenus, recherche */
{
  const NF = window.NF;
  const { $, $$, esc, icon } = NF;

  const docTotals = d => d.totals || NF.calc(d);
  const isLive = d => d.status !== 'cancelled' && !d.test;

  /* Somme des ventes nettes (factures + acomptes − avoirs) dans la devise par défaut */
  NF.salesBetween = function (from, to, cur = NF.state.settings.currency) {
    let amt = 0, n = 0;
    NF.data.list('documents').forEach(d => {
      if (!isLive(d) || d.currency !== cur || d.issueDate < from || d.issueDate > to) return;
      if (NF.SALES_TYPES.includes(d.type)) { amt += docTotals(d).ttc; n++; }
      else if (d.type === 'avoir') amt -= docTotals(d).ttc;
    });
    return { amt, n };
  };
  NF.unpaid = function () {
    return NF.data.list('documents').filter(d => NF.SALES_TYPES.includes(d.type) && isLive(d) && docTotals(d).rest > 0);
  };

  /* ---------- Tableau de bord ---------- */
  NF.tilesHtml = function () {
    const ORDER = ['facture', 'proforma', 'acompte', 'avoir', 'recu', 'devis', 'commande', 'livraison'];
    const tile = (href, label, ico, cls = '', extra = '') => '<a class="tl ' + cls + '" href="' + href + '"' + extra + '><span class="ti">' + icon(ico) + '</span><span class="tn">' + esc(label) + '</span></a>';
    const grp = (title, items) => '<section class="tg"><h2>' + esc(title) + '</h2><div class="tgrid">' + items.filter(Boolean).join('') + '</div></section>';
    const tiles = '<nav class="tiles" aria-label="Menus principaux">' +
      grp('Mon compte', [
        tile('#parametres-entreprise', 'Mon entreprise', 'user', 'green'), tile('#parametres-options', 'Mes options', 'gear'),
        tile('#parametres-impression', 'Modèles et impression', 'print', 'w'), tile('#parametres-sauvegarde', 'Sauvegarde', 'download'), tile('#parametres-compte', 'Mon compte', 'user')]) +
      grp('Ventes', [
        NF.typeOn('devis') && tile('#nouveau-devis', 'Préparer un devis', 'file', 'w'),
        NF.typeOn('facture') && tile('#nouvelle-facture', 'Préparer une facture', 'receipt', 'w pink'),
        NF.typeOn('avoir') && tile('#nouvel-avoir', 'Avoir', 'swap'), NF.typeOn('recu') && tile('#nouveau-recu', 'Reçu', 'check'),
        NF.typeOn('proforma') && tile('#nouvelle-proforma', 'Proforma', 'file'), NF.typeOn('acompte') && tile('#nouvelle-facture-acompte', 'Acompte', 'wallet'),
        NF.typeOn('livraison') && tile('#nouveau-bon-livraison', 'Bon de livraison', 'truck'), tile('#revenus', 'Tous les revenus', 'copy')]) +
      grp('Articles et tiers', [
        tile('#produits', 'Produits et stock', 'copy', 'w'), tile('#contacts', 'Clients', 'user', 'blue', ' data-kind="client"'), tile('#contacts', 'Fournisseurs', 'truck', 'blue', ' data-kind="fournisseur"'),
        tile('#nouveau-contact', 'Nouveau contact', 'plus'), tile('#rapports-clients', 'Suivi des clients', 'eye')]) +
      grp('Règlements et suivi', [
        NF.moduleOn('payments') && tile('#paiements', 'Règlements reçus', 'wallet', 'pink'), NF.moduleOn('expenses') && tile('#depenses', 'Dépenses', 'receipt', 'green'),
        tile('#rapports-impayes', 'Impayés et relances', 'send', 'w'), tile('#rapports-ventes', 'Rapports de ventes', 'eye'), tile('#rapports-resultat', 'Résultat', 'swap')]) +
      '</nav>';
    return tiles;
  };
  /* Panneaux ouverts depuis la barre de menus : un panneau par menu, chacun avec tous ses onglets */
  NF.megaHtml = function () {
    const tile = (href, label, ico, cls = '', extra = '') => '<a class="tl ' + cls + '" href="' + href + '"' + extra + '><span class="ti">' + icon(ico) + '</span><span class="tn">' + esc(label) + '</span></a>';
    const ico = { facture: 'receipt', devis: 'file', proforma: 'file', commande: 'file', acompte: 'wallet', solde: 'wallet', avoir: 'swap', livraison: 'truck', intervention: 'gear', recu: 'check' };
    const panel = (key, title, items) => '<section class="mg" data-mg="' + key + '"><h2>' + esc(title) + '</h2><div class="tgrid">' + items.filter(Boolean).join('') + '</div></section>';
    return '<nav class="tiles mega-tiles" aria-label="Sous-menus">' +
      panel('ventes', 'Ventes', [
        tile('#factures', 'Mes factures', 'receipt', 'blue'),
        ...NF.enabledTypes().map(t => tile('#' + NF.TYPES[t].route, NF.TYPES[t].newLabel, ico[t] || 'file', t === 'facture' ? 'pink' : t === 'devis' ? 'green' : '')),
        tile('#revenus', 'Tous les revenus', 'copy', 'blue'),
        NF.typeOn('devis') && tile('#devis', 'Devis', 'file', 'blue'), tile('#revenus-comptables', 'Documents comptables', 'copy', 'blue'),
        tile('#autres-documents', 'Autres documents', 'menu', 'blue')]) +
      panel('articles', 'Articles et tiers', [
        tile('#produits', 'Produits et stock', 'copy'), tile('#contacts', 'Clients', 'user', 'blue', ' data-kind="client"'),
        tile('#contacts', 'Fournisseurs', 'truck', 'blue', ' data-kind="fournisseur"'), tile('#contacts', 'Tous les contacts', 'user'),
        tile('#nouveau-contact', 'Nouveau contact', 'plus', 'green'), tile('#rapports-clients', 'Suivi des clients', 'eye'), tile('#rapports-produits', 'Ventes par produit', 'eye')]) +
      panel('reglements', 'Règlements et suivi', [
        NF.moduleOn('payments') && tile('#paiements', 'Règlements reçus', 'wallet', 'pink'), NF.moduleOn('expenses') && tile('#depenses', 'Dépenses', 'receipt', 'green'),
        tile('#rapports-impayes', 'Impayés et relances', 'send'), tile('#rapports-ventes', 'Rapports de ventes', 'eye'),
        tile('#rapports-clients', 'Ventes par client', 'eye'), tile('#rapports-produits', 'Ventes par produit', 'eye'), tile('#rapports-echeancier', 'Échéancier', 'wallet'), tile('#rapports-tva', 'Rapport de TVA', 'copy'), tile('#rapports-resultat', 'Résultat', 'swap'), tile('#comptabilite', 'Comptabilité', 'file')]) +
      panel('compte', 'Mon compte', [
        tile('#parametres-entreprise', 'Mon entreprise', 'user', 'green'), tile('#parametres-options', 'Mes options', 'gear'),
        tile('#parametres-impression', 'Modèles et impression', 'print'), tile('#parametres-numerotation', 'Numérotation', 'file'),
        tile('#parametres-email', 'Envoi par e-mail', 'send'), tile('#parametres-relances', 'Relances', 'send'),
        tile('#parametres-formats', 'Formats des documents', 'file'), tile('#parametres-sauvegarde', 'Sauvegarde', 'download'),
        tile('#parametres-compte', 'Mon compte', 'user'), tile('#prise-en-main', 'Prise en main', 'check', 'green'), tile('#aide', 'Aide', 'chat'), '<button type="button" class="tl" data-act="logout"><span class="ti">' + icon('logout') + '</span><span class="tn">Déconnexion</span></button>']) +
      panel('docs', 'Documentation', [tile('#documentation', 'Sommaire', 'menu', 'green'), ...(NF.DOCS || []).map(d => tile('#documentation-' + d[0], d[2], 'file'))]) +
      '</nav>';
  };
  NF.bindTiles = function (root) {
    root.querySelectorAll('.tl[data-kind]').forEach(a => a.addEventListener('click', () => { NF.contactsView = { q: '', nature: '', kind: a.dataset.kind, tag: '', city: '', more: true }; }));
    root.querySelectorAll('.tl:not([data-kind])[href="#contacts"]').forEach(a => a.addEventListener('click', () => { NF.contactsView = null; }));
  };
  NF.views.dashboard = function () {
    const tiles = NF.tilesHtml();
    NF.render('<div class="hx hx3">' + tiles + '</div>', 'dashboard', { noWrap: true });
    NF.bindTiles(NF.root);
  };
  function banner(kind, key, title, text, actions, closable = true) {
    return '<div class="banner ' + kind + '"><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (actions ? '<div class="acts">' + actions + '</div>' : '') +
      (closable ? '<button class="x" data-dismiss="' + key + '" aria-label="Masquer ce message">' + icon('x') + '</button>' : '') + '</div>';
  }

  /* ---------- Liste des revenus ---------- */
  const SCOPES = {
    tous: { title: 'Tous', types: Object.keys(NF.TYPES), add: 'facture', hash: 'revenus' },
    comptables: { title: 'Documents comptables', types: NF.ACCOUNTING_TYPES, add: 'facture', hash: 'revenus-comptables' },
    factures: { title: 'Factures', types: ['facture'], add: 'facture', hash: 'factures' },
    proforma: { title: 'Factures proforma', types: ['proforma'], add: 'proforma', hash: 'revenus-proforma' },
    acompte: { title: "Factures d'acompte", types: ['acompte'], add: 'acompte', hash: 'revenus-acompte' },
    solde: { title: 'Factures de solde', types: ['solde'], add: 'solde', hash: 'revenus-solde' },
    avoir: { title: "Factures d'avoir", types: ['avoir'], add: 'avoir', hash: 'revenus-avoir' },
    recus: { title: 'Reçus', types: ['recu'], add: 'recu', hash: 'revenus-recus' },
    devis: { title: 'Devis', types: ['devis'], add: 'devis', hash: 'devis' },
    commande: { title: 'Bons de commande', types: ['commande'], add: 'commande', hash: 'revenus-commande' },
    intervention: { title: "Bons d'intervention", types: ['intervention'], add: 'intervention', hash: 'revenus-intervention' },
    paiement: { title: 'Reçus de paiement', types: ['recu'], add: 'recu', hash: 'revenus-recus-paiement', pred: d => !!d.sourceId },
    devises: { title: 'Ventes en devises étrangères', types: NF.ACCOUNTING_TYPES, add: 'facture', hash: 'revenus-devises', pred: d => d.currency !== NF.state.settings.currency },
    autoliquidation: { title: 'Autoliquidation', types: Object.keys(NF.TYPES), add: 'facture', hash: 'revenus-autoliquidation', pred: d => !!d.reverseCharge },
    autres: { title: 'Autres documents', types: ['proforma', 'commande', 'acompte', 'solde', 'avoir', 'livraison', 'intervention', 'recu'], add: 'proforma', hash: 'autres-documents' },
  };
  NF.REVENUE_SCOPES = SCOPES;
  const scopeTypes = sc => sc.types.filter(NF.typeOn);
  const PERIODS = [['today', "Aujourd'hui"], ['7d', '7 derniers jours'], ['12m', '12 derniers mois'], ['month', 'Ce mois'], ['30d', '30 derniers jours'], ['lastmonth', 'Le mois dernier'], ['calyear', 'Cette année'], ['lastcalyear', "L'année dernière"],
    ['quarter', 'Ce trimestre'], ['lastquarter', 'Le trimestre dernier'], ['year', 'Exercice comptable'], ['all', 'Tous'], ['custom', 'Autre…']];
  const DATE_FIELDS = [['issueDate', 'Date de création'], ['paymentDate', 'Date de paiement'], ['saleDate', 'Date additionnelle'], ['dueDate', "Date d'échéance"]];
  const COLS = [['type', 'Type'], ['ht', 'Total HT'], ['ttc', 'Total TTC'], ['client', 'Client'], ['date', 'Date de création'], ['paydate', 'Date de paiement'], ['product', 'Produit'], ['due', 'Échéance'], ['rest', 'Reste à payer'], ['status', 'État (menu modifiable)'], ['invoiced', 'Facturé'], ['method', 'Mode de règlement']];
  // États proposés dans le menu d'une ligne (comme sur la page du document)
  const stateItems = d => { const g = NF.TYPES[d.type].group; return (g === 'quote' ? [...Object.entries(NF.QUOTE_STATUSES).filter(([k]) => k !== 'invoiced'), ['cancelled', 'Annulé']] : g === 'invoice' ? [['issued', 'Créé'], ['paid', d.type === 'avoir' ? 'Remboursé' : 'Payé'], ['partial', d.type === 'avoir' ? 'Remboursé en partie' : 'Payé en partie'], ['sent', 'Envoyé'], ['cancelled', 'Annulé']] : [['issued', 'Créé'], ['sent', 'Envoyé'], ['cancelled', 'Annulé']]).map(([k, l]) => ({ act: 'rst-' + k, label: l, cls: 'mi-' + k })); };
  const defaultFilters = () => ({ q: '', adv: false, type: '', period: '12m', dateField: 'issueDate', status: '', method: '', currency: '', client: '', nature: '', test: '', min: '', max: '', from: '', to: '', more: false, sort: 'date', dir: -1, limit: 100 });
  NF.periodRange = function (p, from, to) {
    const t = NF.today(), y = +t.slice(0, 4), m = +t.slice(5, 7) - 1;
    switch (p) {
      case 'today': return [t, t];
      case '7d': return [NF.addDays(t, -6), t];
      case 'month': return [t.slice(0, 8) + '01', t];
      case 'lastmonth': return [NF.iso(new Date(y, m - 1, 1)), NF.iso(new Date(y, m, 0))];
      case '12m': return [NF.iso(new Date(y, m - 11, 1)), '9999-12-31'];
      case '30d': return [NF.addDays(t, -29), t];
      case 'calyear': return [y + '-01-01', y + '-12-31'];
      case 'lastcalyear': return [(y - 1) + '-01-01', (y - 1) + '-12-31'];
      case 'quarter': { const q = Math.floor(m / 3) * 3; return [NF.iso(new Date(y, q, 1)), NF.iso(new Date(y, q + 3, 0))]; }
      case 'lastquarter': { const q = Math.floor(m / 3) * 3 - 3; return [NF.iso(new Date(y, q, 1)), NF.iso(new Date(y, q + 3, 0))]; }
      case 'year': return NF.fiscalRange(t);
      case 'lastyear': return NF.fiscalRange(t, -1);
      case 'custom': return [from || '0000-01-01', to || '9999-12-31'];
      default: return ['0000-01-01', '9999-12-31'];
    }
  };

  NF.views.revenus = function (scopeKey) {
    const scope = SCOPES[scopeKey];
    if (NF.listScope !== scopeKey || !NF.listFilters) { NF.listScope = scopeKey; NF.listFilters = defaultFilters(); }
    const f = NF.listFilters;
    const s = NF.state.settings;
    const contacts = NF.data.list('contacts').filter(c => c.kind !== 'fournisseur').sort((a, b) => a.name.localeCompare(b.name));
    const types = scopeTypes(scope);
    const addType = NF.typeOn(scope.add) ? scope.add : 'facture';

    const cats = '<nav class="cats" aria-label="Catégories de documents"><h3>Documents</h3>' + Object.entries(SCOPES).filter(([k]) => k !== 'autres').map(([k, v]) => '<a href="#' + v.hash + '"' + (k === scopeKey ? ' class="on" aria-current="page"' : '') + '>' + esc(v.title) + '</a>').join('') + '</nav>';
    const side = '<aside class="side" id="side">' + cats +
      '<a class="btn pri" href="#' + NF.TYPES[addType].route + '">' + esc(NF.TYPES[addType].newLabel) + '</a>' +
      '<button class="btn side-toggle" id="side-toggle" aria-expanded="false">' + icon('search') + 'Filtres et recherche</button>' +
      '<form class="filters" id="filters"><h3>Rechercher</h3>' +
      NF.input('f-q', 'Mot-clé ou n°', f.q, { ph: 'Écrire un mot ou n°', type: 'search' }) +
      '<label class="check small"><input type="checkbox" id="f-adv"' + (f.adv ? ' checked' : '') + '><span>Recherche avancée <small class="muted">(e-mail, téléphone, produits, notes…)</small></span></label>' +
      (types.length > 1 ? NF.select('f-type', 'Type de document', [['', 'Tous'], ...types.map(t => [t, NF.TYPES[t].label])], f.type) : '') +
      NF.select('f-period', 'Période', PERIODS, f.period) +
      '<div id="f-custom" class="grid"' + (f.period === 'custom' ? '' : ' hidden') + '>' + NF.input('f-from', 'Du', f.from, { type: 'date' }) + NF.input('f-to', 'Au', f.to, { type: 'date' }) + '</div>' +
      NF.select('f-dateField', 'Rechercher par date de', DATE_FIELDS, f.dateField) +
      NF.select('f-status', 'État', [['', 'Tous'], ...NF.STATUS_FILTERS], f.status) +
      NF.select('f-method', 'Mode de règlement', [['', 'Tous'], ...NF.methodOptions(f.method)], f.method) +
      NF.select('f-currency', 'Devise', [['', 'Toutes'], ...Object.keys(NF.CURRENCIES).map(k => [k, k + ' — ' + NF.CURRENCIES[k].label])], f.currency) +
      '<div id="f-more"' + (f.more ? '' : ' hidden') + '>' +
      NF.select('f-client', 'Client', [['', 'Tous'], ...contacts.map(c => [c.id, c.name])], f.client) +
      NF.select('f-nature', 'Nature du contact', [['', 'Tous les contacts'], ['pro', 'Professionnel'], ['particulier', 'Particulier']], f.nature) +
      NF.input('f-min', 'Total minimum', f.min, { type: 'number', attrs: 'min="0" step="any" inputmode="decimal"' }) +
      NF.input('f-max', 'Total maximum', f.max, { type: 'number', attrs: 'min="0" step="any" inputmode="decimal"' }) +
      NF.select('f-test', 'Documents test', [['', 'Tous'], ['yes', 'Oui'], ['no', 'Non']], f.test) + '</div>' +
      '<button type="button" class="linklike more" id="f-more-btn">' + (f.more ? 'Moins ↑' : 'Plus ↓') + '</button>' +
      '<button class="btn full" type="submit">Rechercher</button>' +
      '<button class="linklike more" type="button" id="f-reset">Réinitialiser les filtres</button></form></aside>';

    const main = '<section class="list-main"><div class="page-head"><h1>Revenus <span class="sub">/ ' + esc(scope.title) + '</span></h1><div class="actions">' +
      NF.dd(icon('download') + 'Export / Imprimés ' + icon('down', 'car'), [{ act: 'csv', label: 'Exporter en CSV (Excel)' }, { act: 'copy', label: 'Copier le tableau' }, '-', { act: 'pdf-all', label: 'PDF des documents affichés (30 max)', icon: 'file' }, { act: 'html-all', label: 'Fichier HTML des documents affichés (100 max)', icon: 'file' }], { right: true, btnCls: 'btn sm' }) +
      NF.dd(icon('gear') + icon('down', 'car'), [{ act: 'columns', label: 'Colonnes affichées…' }], { right: true, btnCls: 'btn sm', cls: 'gear' }) +
      '</div></div><div id="list-out"></div></section>';

    NF.render('<div class="listing">' + side + main + '</div>', 'revenus', { noWrap: true, noFooter: true });

    const form = $('#filters');
    const read = () => {
      const v = NF.formValues(form);
      Object.assign(f, { q: v['f-q'] || '', adv: !!v['f-adv'], type: v['f-type'] || '', period: v['f-period'], from: v['f-from'] || '', to: v['f-to'] || '', dateField: v['f-dateField'], status: v['f-status'], method: v['f-method'], currency: v['f-currency'], client: v['f-client'] || '', nature: v['f-nature'] || '', test: v['f-test'] || '', min: v['f-min'] || '', max: v['f-max'] || '', limit: 100 });
      $('#f-custom').hidden = f.period !== 'custom';
    };
    const draw = () => drawList(scope);
    let last = JSON.stringify(f);
    const apply = () => { read(); const now = JSON.stringify(f); if (now !== last) { last = now; draw(); } }; // pas de redessin inutile : il ferait perdre le clic en cours
    form.addEventListener('submit', e => { e.preventDefault(); apply(); $('#side').classList.remove('open'); });
    form.addEventListener('change', apply);
    $('#f-q').addEventListener('input', NF.debounce(apply, 200));
    $('#f-more-btn').addEventListener('click', () => { f.more = !f.more; $('#f-more').hidden = !f.more; $('#f-more-btn').textContent = f.more ? 'Moins ↑' : 'Plus ↓'; });
    $('#f-reset').addEventListener('click', () => { NF.listFilters = defaultFilters(); NF.route(); });
    $('#side-toggle').addEventListener('click', () => { const o = $('#side').classList.toggle('open'); $('#side-toggle').setAttribute('aria-expanded', o); });
    NF.root.querySelector('.list-main .page-head').addEventListener('click', e => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      const rows = filtered(scope);
      if (a.dataset.act === 'csv') NF.download('nosfacture-' + scopeKey + '-' + NF.today() + '.csv', NF.csv(...csvRows(rows)), 'text/csv;charset=utf-8');
      if (a.dataset.act === 'copy') { const [h, r] = csvRows(rows); NF.copyText([h, ...r].map(x => x.join('\t')).join('\n')); }
      if (a.dataset.act === 'pdf-all') pdfAll(rows);
      if (a.dataset.act === 'html-all') {
        if (!rows.length) return NF.toast('Aucun document à exporter.', 'bad');
        const part = rows.slice(0, 100);
        NF.download('nosfacture-documents-' + NF.today() + '.html', NF.docsHtml(part, 'Documents'), 'text/html;charset=utf-8');
        NF.toast(part.length + ' document(s) exporté(s)' + (rows.length > 100 ? ' (les 100 premiers)' : '') + '.', 'ok');
      }
      if (a.dataset.act === 'columns') columnsModal(scope);
    });
    draw();
  };

  function filtered(scope) {
    const f = NF.listFilters;
    const [from, to] = NF.periodRange(f.period, f.from, f.to);
    const min = f.min === '' ? null : NF.toNum(f.min), max = f.max === '' ? null : NF.toNum(f.max);
    const field = DATE_FIELDS.some(x => x[0] === f.dateField) ? f.dateField : 'issueDate';
    const types = scopeTypes(scope);
    const rows = NF.data.list('documents').filter(d => {
      if (!types.includes(d.type)) return false;
      if (scope.pred && !scope.pred(d)) return false;
      if (f.type && d.type !== f.type) return false;
      if (f.period !== 'all') {
        if (field === 'paymentDate') { if (!(d.payments || []).some(p => p.date >= from && p.date <= to)) return false; }
        else { const dv = d[field] || ''; if (!dv || dv < from || dv > to) return false; }
      }
      if (f.status && NF.docStatus(d).key !== f.status) return false;
      if (f.method && d.paymentMethod !== f.method && !(d.payments || []).some(p => p.method === f.method)) return false;
      if (f.currency && d.currency !== f.currency) return false;
      if (f.client && d.clientId !== f.client) return false;
      if (f.nature && (d.client?.nature || 'pro') !== f.nature) return false;
      if (f.test === 'yes' && !d.test) return false;
      if (f.test === 'no' && d.test) return false;
      const t = docTotals(d).ht;
      if (min !== null && t < min) return false;
      if (max !== null && t > max) return false;
      return f.adv ? NF.match(f.q, d.number, d.client?.name, d.client?.email, d.client?.phone, d.client?.ncc, d.client?.city, d.subject, d.notes, d.terms, d.salesperson, d.place, ...(d.items || []).map(l => (l.name || '') + ' ' + (l.ref || '') + ' ' + (l.desc || '') + ' ' + (l.text || '')))
        : NF.match(f.q, d.number, d.client?.name);
    });
    const k = f.sort, dir = f.dir;
    const val = d => k === 'number' ? d.number : k === 'client' ? NF.norm(d.client?.name) : k === 'total' ? docTotals(d).ttc : k === 'ht' ? docTotals(d).ht : k === 'due' ? (d.dueDate || '') : (d.issueDate || '') + String(d.createdAt || 0).padStart(15, '0');
    return rows.sort((a, b) => { const x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
  }
  async function pdfAll(rows) {
    if (!rows.length) return NF.toast('Aucun document à exporter avec ces filtres.', 'bad');
    const docs = rows.slice(0, 30);
    try {
      NF.toast('Préparation de ' + docs.length + ' document' + (docs.length > 1 ? 's' : '') + ' dans un seul PDF…');
      await NF.loadScript('vendor/html2pdf.bundle.min.js');
      const blob = await NF.htmlsToPdf(docs.map(d => NF.renderPaper(d)));
      await NF.download('nosfacture-documents-' + NF.today() + '.pdf', blob, 'application/pdf');
      if (rows.length > docs.length) NF.toast('Les 30 premiers documents ont été exportés : affinez les filtres pour les autres.');
    } catch (e) { console.error(e); NF.toast('Impossible de générer le PDF : ' + (e.message || e), 'bad'); }
  }
  function columnsModal(scope) {
    const cols = NF.state.settings.listColumns || {};
    NF.modal({
      title: 'Colonnes affichées', size: 'sm',
      body: '<p class="muted small">Le numéro du document est toujours affiché.</p><div class="opts">' + COLS.map(([k, l]) => '<label class="check"><input type="checkbox" data-col="' + k + '"' + (cols[k] !== false ? ' checked' : '') + '> ' + esc(l) + '</label>').join('') + '</div>',
      foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="cols-ok">' + icon('check') + 'Enregistrer</button>',
      onOpen: el => el.querySelector('#cols-ok').addEventListener('click', async () => {
        const st = NF.clone(NF.state.settings);
        st.listColumns = Object.fromEntries(COLS.map(([k]) => [k, el.querySelector('[data-col="' + k + '"]').checked]));
        await NF.data.saveSettings(st); NF.closeModal(); drawList(scope);
      }),
    });
  }
  function csvRows(rows) {
    return [['Type', 'Numéro', 'Date de création', 'Échéance', 'Client', NF.taxShort() + ' client', 'Devise', 'Total', 'Payé', 'Reste', 'État', 'Mode de règlement', 'Document test'],
      rows.map(d => { const t = docTotals(d), dec = NF.cur(d.currency).dec; return [NF.TYPES[d.type].label, d.number, NF.fdate(d.issueDate), NF.fdate(d.dueDate), d.client?.name, d.client?.ncc, d.currency, NF.csvNum(t.ttc, dec), NF.csvNum(t.paid, dec), NF.csvNum(t.rest, dec), NF.docStatus(d).label, d.paymentMethod, d.test ? 'Oui' : '']; })];
  }

  function drawList(scope) {
    const f = NF.listFilters, out = $('#list-out');
    if (!out) return;
    const rows = filtered(scope);
    const all = NF.data.list('documents').filter(d => scopeTypes(scope).includes(d.type));
    NF.exportProvider = { sel: '#doc-list', rows: () => { const [h, r] = csvRows(rows); return r.map(x => Object.fromEntries(h.map((k, i) => [k, String(x[i] ?? '')]))); } };
    if (!rows.length) {
      const add = scope.add;
      out.innerHTML = '<div class="empty"><p>' + (all.length ? 'Aucun document ne correspond à ces filtres.' : 'Aucun élément à afficher.') + '</p>' +
        (all.length ? '<button class="btn" id="clear-f">Afficher tous les documents</button>' : '<a class="btn pri" href="#' + NF.TYPES[add].route + '">' + esc(NF.TYPES[add].newLabel) + '</a>') + '</div>';
      $('#clear-f')?.addEventListener('click', () => { Object.assign(NF.listFilters, defaultFilters(), { period: 'all' }); NF.route(); });
      return;
    }
    const byCur = {};
    rows.forEach(d => { if (!isLive(d)) return; const t = docTotals(d); const sign = d.type === 'avoir' ? -1 : 1; const b = byCur[d.currency] = byCur[d.currency] || { ttc: 0, rest: 0 }; if (NF.TYPES[d.type].group !== 'other') b.ttc += sign * t.ttc; if (NF.SALES_TYPES.includes(d.type)) b.rest += t.rest; });
    const sums = Object.keys(byCur).map(c => '<span>Total : <strong>' + NF.money(byCur[c].ttc, c) + '</strong></span>' + (byCur[c].rest ? '<span>Reste à encaisser : <strong>' + NF.money(byCur[c].rest, c) + '</strong></span>' : '')).join('');
    const cols = NF.state.settings.listColumns || {};
    const on = k => cols[k] !== false;
    const mixed = scopeTypes(scope).length > 1 && on('type');
    const th = (k, label, cls = '') => '<th class="' + cls + '"><button class="linklike" style="color:inherit;text-decoration:none;font-weight:700" data-sort="' + k + '">' + label + (f.sort === k ? (f.dir > 0 ? ' ↑' : ' ↓') : '') + '</button></th>';
    const shown = rows.slice(0, f.limit);
    const invoicedIds = new Set(NF.data.list('documents').filter(x => x.sourceId && NF.TYPES[x.type]?.group === 'invoice').map(x => x.sourceId));
    const prodOf = d => { const it = (d.items || []).filter(l => !l.kind && l.name); return it.length ? it[0].name.split('\n')[0].slice(0, 60) + (it.length > 1 ? ' (+' + (it.length - 1) + ')' : '') : ''; };
    out.innerHTML = '<div class="sum-row"><span><strong>' + rows.length + '</strong> document' + (rows.length > 1 ? 's' : '') + '</span>' + sums + '</div>' +
      '<div class="ct-wrap"><table class="tbl stack ct-tbl" id="doc-list"><thead><tr><th class="chk"><input type="checkbox" id="doc-all" aria-label="Tout sélectionner"></th>' + th('number', 'N°') + (mixed ? '<th>Type</th>' : '') + (on('ht') ? th('ht', 'Total HT', 'num') : '') + (on('ttc') ? th('total', 'Total TTC', 'num') : '') + (on('client') ? th('client', 'Client') : '') + (on('date') ? th('date', 'Date de création') : '') + (on('paydate') ? '<th>Date de paiement</th>' : '') + (on('product') ? '<th>Produit</th>' : '') + (on('due') ? th('due', 'Échéance') : '') +
      (on('rest') ? '<th class="num">Reste</th>' : '') + (on('status') ? '<th>État</th>' : '') + (on('invoiced') ? '<th>Facturé</th>' : '') + (on('method') ? '<th>Règlement</th>' : '') +
      '<th class="act"></th></tr></thead><tbody>' +
      shown.map(d => {
        const t = docTotals(d), st = NF.docStatus(d), sign = d.type === 'avoir' ? '−' : '';
        return '<tr class="click tr-' + d.type + '" data-id="' + d.id + '"><td class="chk"><input type="checkbox" aria-label="Sélectionner ' + esc(d.number) + '"></td><td><a class="ref" href="#document-' + d.id + '">' + esc(d.number) + '</a>' + (d.demo ? ' <span class="badge demo">Démo</span>' : '') + (d.test ? ' <span class="badge">Test</span>' : '') + '</td>' +
          (mixed ? '<td>' + NF.typeBadge(d.type) + '</td>' : '') +
          (on('ht') ? '<td class="num">' + sign + NF.money(t.ht, d.currency) + '</td>' : '') + (on('ttc') ? '<td class="num">' + sign + NF.money(t.ttc, d.currency) + '</td>' : '') +
          (on('client') ? '<td>' + esc(d.client?.name || '—') + '</td>' : '') + (on('date') ? '<td class="nowrap">' + NF.fdate(d.issueDate) + '</td>' : '') +
          (on('paydate') ? '<td class="nowrap">' + (NF.TYPES[d.type].group === 'invoice' && (d.payments || []).length ? NF.fdate([...d.payments].map(p => p.date).sort().pop()) : '') + '</td>' : '') +
          (on('product') ? '<td class="prodcell" title="' + esc(prodOf(d)) + '">' + esc(prodOf(d)) + '</td>' : '') + (on('due') ? '<td class="nowrap">' + NF.fdate(d.dueDate) + '</td>' : '') +
          (on('rest') ? '<td class="num">' + (NF.TYPES[d.type].group === 'invoice' && t.rest ? NF.money(t.rest, d.currency) : '') + '</td>' : '') +
          (on('status') ? '<td class="nowrap">' + (NF.can('write') ? NF.dd(esc(st.label) + ' ' + icon('down', 'car'), stateItems(d), { btnCls: 'btn sm statebtn st-' + st.key, right: true }) : NF.badge(st)) + '</td>' : '') + (on('invoiced') ? '<td>' + (invoicedIds.has(d.id) || d.status === 'invoiced' ? 'Oui' : '') + '</td>' : '') + (on('method') ? '<td>' + esc(d.paymentMethod || '') + '</td>' : '') +
          '<td class="act">' + NF.rowMenu([{ href: '#document-' + d.id, label: 'Afficher' }, { href: '#modifier-' + d.id, label: 'Modifier' }, { act: 'pdf', label: 'Télécharger le PDF' }, { act: 'del', label: 'Supprimer', cls: 'danger' }]) + '</td></tr>';
      }).join('') + '</tbody><tfoot><tr><td></td><td colspan="12">Nombre : ' + rows.length + '</td></tr></tfoot></table></div>' +
      (rows.length > shown.length ? '<p style="text-align:center;margin-top:16px"><button class="btn" id="more-rows">Afficher ' + Math.min(100, rows.length - shown.length) + ' de plus (' + (rows.length - shown.length) + ' restants)</button></p>' : '');
    out.onclick = async e => {
      const s = e.target.closest('[data-sort]');
      const rowEl = e.target.closest('tr[data-id]'), actB = e.target.closest('[data-act]');
      if (e.target.closest('#doc-all')) { const v = e.target.closest('#doc-all').checked; out.querySelectorAll('tbody .chk input').forEach(i => { i.checked = v; }); return; }
      if (actB && rowEl) {
        const d = NF.data.get('documents', rowEl.dataset.id); if (!d) return;
        if (actB.dataset.act === 'pdf') { NF.downloadPdf(d); return; }
        if (actB.dataset.act.startsWith('rst-')) {
          const k = actB.dataset.act.slice(4), tt = NF.calc(d);
          if (k === 'paid' || k === 'partial') {
            if (k === 'paid' && tt.ttc > 0 && tt.rest <= 0) return NF.toast('Ce document est déjà entièrement réglé.', 'info');
            if (!(tt.ttc > 0)) return NF.toast('Le total est nul : aucun paiement à enregistrer.', 'info');
            return NF.paymentModal(d, k === 'partial' ? 'partial' : 'full');
          }
          d.status = k; await NF.data.put('documents', d); NF.toast('État mis à jour.', 'ok'); drawList(scope); return;
        }
        if (actB.dataset.act === 'del') {
          if (await NF.confirm('Supprimer le document', 'Supprimer définitivement ' + NF.TYPES[d.type].label.toLowerCase() + ' ' + d.number + ' ? Cette action est irréversible.', { ok: 'Supprimer', danger: true })) { await NF.data.remove('documents', d.id); NF.toast('Document supprimé.', 'ok'); NF.route(); }
          return;
        }
      }
      if (s) { const k = s.dataset.sort; f.dir = f.sort === k ? -f.dir : (k === 'client' || k === 'number' ? 1 : -1); f.sort = k; drawList(scope); return; }
      const p = e.target.closest('[data-pdf]');
      if (p) { NF.downloadPdf(NF.data.get('documents', p.dataset.pdf)); return; }
      if (e.target.closest('#more-rows')) { f.limit += 100; drawList(scope); return; }
      const tr = e.target.closest('tr[data-id]');
      if (tr && !e.target.closest('a,button,.dd,.chk')) location.hash = '#document-' + tr.dataset.id;
    };
  }

  /* ---------- Paiements reçus ---------- */
  NF.paymentFilters = NF.paymentFilters || { q: '', period: 'year', method: '' };
  NF.views.payments = function () {
    if (!NF.moduleOn('payments')) { location.hash = '#revenus'; return; }
    const f = NF.paymentFilters;
    const methods = [...new Set([...NF.METHODS, ...NF.data.list('documents').flatMap(d => (d.payments || []).map(p => p.method)).filter(Boolean)])];
    const body = '<div class="page-head"><h1>Revenus <span class="sub">/ Paiements reçus</span></h1><div class="actions"><button class="btn sm" id="pay-csv">' + icon('download') + 'Export CSV</button></div></div>' +
      '<form class="toolbar" id="pay-f">' + NF.input('pf-q', 'Rechercher', f.q, { type: 'search', ph: 'Client, n° de document, référence' }) +
      NF.select('pf-period', 'Période', PERIODS, f.period) + NF.select('pf-method', 'Mode de règlement', [['', 'Tous'], ...methods], f.method) + '</form><div id="pay-out"></div>';
    NF.render(body, 'revenus');
    const rows = () => {
      const [from, to] = NF.periodRange(f.period, '', '');
      return NF.data.list('documents').filter(d => NF.TYPES[d.type].group === 'invoice' && d.type !== 'avoir' && !d.test).flatMap(d => (d.payments || []).map(p => ({ d, p })))
        .filter(({ d, p }) => (f.period === 'all' || (p.date >= from && p.date <= to)) && (!f.method || p.method === f.method) && NF.match(f.q, d.number, d.client?.name, p.ref, p.method))
        .sort((a, b) => b.p.date.localeCompare(a.p.date));
    };
    const draw = () => {
      const r = rows(), byM = {}, byC = {};
      r.forEach(({ d, p }) => { byC[d.currency] = (byC[d.currency] || 0) + NF.toNum(p.amount); const k = (p.method || 'Non précisé') + '|' + d.currency; byM[k] = (byM[k] || 0) + NF.toNum(p.amount); });
      $('#pay-out').innerHTML = !r.length ? '<div class="empty"><p>Aucun paiement ne correspond à ces filtres.</p></div>' :
        '<div class="sum-row"><span><strong>' + r.length + '</strong> paiement' + (r.length > 1 ? 's' : '') + '</span>' + Object.keys(byC).map(c => '<span>Total encaissé : <strong>' + NF.money(byC[c], c) + '</strong></span>').join('') + '</div>' +
        '<div class="chips">' + Object.entries(byM).sort((a, b) => b[1] - a[1]).map(([k, v]) => { const [m, c] = k.split('|'); return '<span class="chip">' + esc(m) + ' · <strong>' + NF.money(v, c) + '</strong></span>'; }).join('') + '</div>' +
        '<div class="scroll"><table class="tbl stack"><thead><tr><th>Date</th><th>Document</th><th>Client</th><th>Mode de règlement</th><th>Référence</th><th class="num">Montant</th></tr></thead><tbody>' +
        r.slice(0, 300).map(({ d, p }) => '<tr class="click" data-href="#document-' + d.id + '"><td data-l="Date" class="nowrap">' + NF.fdate(p.date) + '</td><td data-l="Document"><a class="ref" href="#document-' + d.id + '">' + esc(NF.TYPES[d.type].label + ' ' + d.number) + '</a></td><td data-l="Client">' + esc(d.client?.name || '—') + '</td><td data-l="Règlement">' + esc(p.method || '') + '</td><td data-l="Référence">' + esc(p.ref || '') + '</td><td data-l="Montant" class="num">' + NF.money(p.amount, d.currency) + '</td></tr>').join('') + '</tbody></table></div>' +
        (r.length > 300 ? '<p class="muted small">Les 300 paiements les plus récents sont affichés ; l\'export CSV contient tout.</p>' : '');
      NF.exportProvider = { sel: '#pay-out table', rows: () => r.map(({ d, p }) => ({ Date: NF.fdate(p.date), Document: NF.TYPES[d.type].label + ' ' + d.number, Client: d.client?.name || '', 'Mode de règlement': p.method || '', Référence: p.ref || '', Montant: NF.money(p.amount, d.currency) })) };
    };
    const read = () => { const v = NF.formValues($('#pay-f')); Object.assign(f, { q: v['pf-q'], period: v['pf-period'], method: v['pf-method'] }); draw(); };
    $('#pay-f').addEventListener('input', NF.debounce(read, 150)); $('#pay-f').addEventListener('change', read);
    $('#pay-f').addEventListener('submit', e => e.preventDefault());
    $('#pay-csv').addEventListener('click', () => {
      const r = rows();
      NF.download('nosfacture-paiements-' + NF.today() + '.csv', NF.csv(['Date', 'Document', 'Client', 'Mode de règlement', 'Référence', 'Devise', 'Montant'], r.map(({ d, p }) => [NF.fdate(p.date), NF.TYPES[d.type].label + ' ' + d.number, d.client?.name, p.method, p.ref, d.currency, NF.csvNum(p.amount, NF.cur(d.currency).dec)])), 'text/csv;charset=utf-8');
    });
    NF.root.addEventListener('click', e => { const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a')) location.hash = tr.dataset.href; });
    draw();
  };

  /* ---------- Recherche globale ---------- */
  NF.views.search = function () {
    const q = NF.searchQuery || '';
    const docs = q ? NF.data.list('documents').filter(d => NF.match(q, d.number, d.client?.name, d.client?.email, d.client?.phone, d.client?.ncc, d.notes, ...(d.items || []).map(l => l.name))).sort((a, b) => b.issueDate.localeCompare(a.issueDate)) : [];
    const contacts = q ? NF.data.list('contacts').filter(c => NF.match(q, c.name, c.contactName, c.email, c.phone, c.ncc, c.city)) : [];
    const products = q ? NF.data.list('products').filter(p => NF.match(q, p.name, p.code, p.description)) : [];
    const expenses = q ? NF.data.list('expenses').filter(x => NF.match(q, x.supplier, x.description, x.number, x.category)) : [];
    const sec = (title, items, fn) => items.length ? '<div class="card"><h2>' + title + ' <span class="muted">(' + items.length + ')</span></h2><div class="scroll"><table class="tbl stack"><tbody>' + items.slice(0, 50).map(fn).join('') + '</tbody></table></div></div>' : '';
    const body = !q ? '<p class="muted">Saisissez un mot, un numéro de document, un nom de client ou un produit dans la barre de recherche.</p>' :
      (docs.length + contacts.length + products.length + expenses.length === 0) ? '<div class="empty"><p>Aucun résultat pour « ' + esc(q) + ' ».</p></div>' :
        sec('Documents', docs, d => '<tr class="click" data-href="#document-' + d.id + '"><td><a class="ref" href="#document-' + d.id + '">' + esc(NF.TYPES[d.type].label + ' ' + d.number) + '</a></td><td>' + esc(d.client?.name || '') + '</td><td>' + NF.fdate(d.issueDate) + '</td><td class="num">' + NF.money(docTotals(d).ttc, d.currency) + '</td><td>' + NF.badge(NF.docStatus(d)) + '</td></tr>') +
        sec('Contacts', contacts, c => '<tr class="click" data-href="#contact-' + c.id + '"><td><a class="ref" href="#contact-' + c.id + '">' + esc(c.name) + '</a></td><td>' + esc(c.phone || '') + '</td><td>' + esc(c.email || '') + '</td><td>' + esc(c.city || '') + '</td></tr>') +
        sec('Produits', products, p => '<tr class="click" data-product="' + p.id + '"><td><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.code || '') + '</td><td class="num">' + NF.money(p.price, NF.state.settings.currency) + '</td></tr>') +
        sec('Dépenses', expenses, x => '<tr class="click" data-expense="' + x.id + '"><td>' + NF.fdate(x.date) + '</td><td><strong>' + esc(x.supplier || '') + '</strong></td><td>' + esc(x.description || x.category) + '</td><td class="num">' + NF.money(NF.expenseTotals(x).ttc, x.currency || NF.state.settings.currency) + '</td></tr>');
    NF.render('<div class="page-head"><h1>Recherche' + (q ? ' <span class="sub">« ' + esc(q) + ' »</span>' : '') + '</h1></div><div class="stack-gap">' + body + '</div>', '');
    NF.root.querySelector('.stack-gap').addEventListener('click', e => {
      const tr = e.target.closest('tr'); if (!tr || e.target.closest('a')) return;
      if (tr.dataset.href) location.hash = tr.dataset.href;
      if (tr.dataset.product) NF.productForm(NF.data.get('products', tr.dataset.product));
      if (tr.dataset.expense) NF.expenseForm(NF.data.get('expenses', tr.dataset.expense));
    });
  };
}
