/* Générateur de facture — contacts, produits, dépenses */
{
  const NF = window.NF;
  const { $, esc, icon } = NF;
  const docTotals = d => d.totals || NF.calc(d);

  /* ---------- Contacts ---------- */
  NF.contactStats = function (id) {
    let billed = 0, due = 0, n = 0;
    NF.data.list('documents').forEach(d => {
      if (d.clientId !== id || d.status === 'cancelled') return;
      if (NF.SALES_TYPES.includes(d.type)) { const t = docTotals(d); billed += t.ttc; due += t.rest; n++; }
      if (d.type === 'avoir') billed -= docTotals(d).ttc;
    });
    return { billed, due, n };
  };

  const kindLabel = k => ({ client: 'Client', fournisseur: 'Fournisseur', both: 'Client et fournisseur' }[k] || 'Client');
  const natureLabel = n => n === 'particulier' ? 'Particulier' : 'Professionnel';
  const allTags = () => [...new Set(NF.data.list('contacts').flatMap(c => c.tags || []))].sort((a, b) => a.localeCompare(b));

  NF.views.contacts = function () {
    const st = NF.contactsView || (NF.contactsView = { q: '', nature: '', kind: '', tag: '', city: '', more: false });
    const tags = allTags();
    const side = '<aside class="side" id="side"><button class="btn pri" data-act="new">Nouveau contact</button>' +
      '<button class="btn side-toggle" id="side-toggle" aria-expanded="false">' + icon('search') + 'Filtres et recherche</button>' +
      '<form class="filters" id="ct-f"><h3>Recherche</h3>' +
      NF.input('ct-q', 'Mot-clé', st.q, { type: 'search', ph: 'Nom, téléphone, ' + NF.taxShort() + ', tag…' }) +
      NF.select('ct-nature', 'Nature du contact', [['', 'Tous'], ['pro', 'Professionnel'], ['particulier', 'Particulier']], st.nature) +
      '<div id="ct-more"' + (st.more ? '' : ' hidden') + '>' + NF.select('ct-kind', 'Type', [['', 'Tous'], ['client', 'Clients'], ['fournisseur', 'Fournisseurs']], st.kind) +
      NF.select('ct-tag', 'Tag', [['', 'Tous'], ...tags.map(t => [t, t])], st.tag) + NF.input('ct-city', 'Ville', st.city) + '</div>' +
      '<button type="button" class="linklike more" id="ct-more-btn">' + (st.more ? 'Moins ↑' : 'Plus ↓') + '</button>' +
      '<button class="btn full" type="submit">Rechercher</button>' +
      '<button class="linklike more" type="button" id="ct-reset">Réinitialiser les filtres</button></form></aside>';
    const main = '<section class="list-main"><div class="page-head"><h1>Liste des contacts</h1><div class="actions">' +
      NF.dd(icon('gear') + icon('down', 'car'), [{ act: 'import-ct', label: 'Importer des contacts (CSV)' }, { act: 'csv', label: 'Exporter en CSV (Excel)' }, { act: 'copy', label: 'Copier le tableau' }], { right: true, btnCls: 'btn sm', cls: 'gear' }) +
      '</div></div><div id="ct-out"></div></section>';
    NF.render('<div class="listing">' + side + main + '</div>', 'contacts', { noWrap: true, noFooter: true });

    const rowsNow = () => NF.data.list('contacts').filter(x =>
      (!st.kind || x.kind === st.kind || x.kind === 'both') && (!st.nature || (x.nature || 'pro') === st.nature) && (!st.tag || (x.tags || []).includes(st.tag)) &&
      (!st.city || NF.match(st.city, x.city)) &&
      NF.match(st.q, x.name, x.alias, x.contactName, x.email, x.reminderEmail, x.phone, x.mobile, x.ncc, x.rccm, x.city, x.code, (x.tags || []).join(' '))).sort((a, b) => a.name.localeCompare(b.name));
    const draw = () => {
      const c = NF.state.settings.currency, rows = rowsNow();
      NF.exportProvider = { sel: '#ct-list', rows: () => rows.map(x => ({ Nom: x.name, Nature: natureLabel(x.nature), Type: kindLabel(x.kind), Téléphone: x.mobile || x.phone || '', 'E-mail': x.email || '', Ville: x.city || '', [NF.taxShort()]: x.ncc || '' })) };
      const rowMenu = x => NF.dd(icon('gear') + icon('down', 'car'), [{ href: '#contact-' + x.id, label: 'Afficher' }, { href: '#modifier-contact-' + x.id, label: 'Modifier' }, { href: '#releve-' + x.id, label: 'Relevé de compte' }, { act: 'del', label: 'Supprimer', cls: 'danger' }], { right: true, btnCls: 'btn sm', cls: 'gear row-gear' });
      $('#ct-out').innerHTML = rows.length ? '<div class="ct-wrap"><table class="tbl stack ct-tbl" id="ct-list"><thead><tr><th class="chk"><input type="checkbox" id="ct-all" aria-label="Tout sélectionner"></th><th>Nom d\'usage</th><th>Contact</th><th>' + esc(NF.taxShort()) + '</th><th>E-mail(s)</th><th class="num">Reste dû</th><th class="act"></th></tr></thead><tbody>' +
        rows.map(x => { const s = NF.contactStats(x.id); return '<tr class="click" data-id="' + x.id + '"><td class="chk"><input type="checkbox" aria-label="Sélectionner ' + esc(x.name) + '"></td><td data-l="Nom d\'usage"><a class="ref" href="#contact-' + x.id + '">' + esc(x.alias || x.name) + '</a>' + (x.demo ? ' <span class="badge demo">Démo</span>' : '') + ((x.tags || []).length ? ' ' + x.tags.map(t => '<span class="tag">' + esc(t) + '</span>').join('') : '') + '</td><td data-l="Contact">' + esc(x.contactName || x.name) + '</td><td data-l="' + esc(NF.taxShort()) + '">' + esc(x.ncc || '') + '</td><td data-l="E-mail(s)">' + esc(x.email || '') + '</td><td data-l="Reste dû" class="num">' + (s.due ? '<strong>' + NF.money(s.due, c) + '</strong>' : '') + '</td><td class="act">' + rowMenu(x) + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td></td><td colspan="6">Nombre : ' + rows.length + '</td></tr></tfoot></table></div>' :
        '<div class="empty"><p>Aucun élément à afficher.</p>' + (NF.data.list('contacts').length ? '' : '<p>Les nouveaux contacts renseignés directement lors de la création d\'un document seront automatiquement ajoutés.</p>') + '<button class="btn pri" data-act="new">Nouveau contact</button></div>';
    };
    draw();
    const form = $('#ct-f');
    const sig = () => JSON.stringify([st.q, st.nature, st.kind, st.tag, st.city]);
    const read = () => { const before = sig(), v = NF.formValues(form); Object.assign(st, { q: v['ct-q'], nature: v['ct-nature'], kind: v['ct-kind'] || '', tag: v['ct-tag'] || '', city: v['ct-city'] || '' }); if (sig() !== before) draw(); };
    form.addEventListener('submit', e => { e.preventDefault(); read(); $('#side').classList.remove('open'); });
    form.addEventListener('change', read);
    $('#ct-q').addEventListener('input', NF.debounce(read, 150));
    $('#ct-more-btn').addEventListener('click', () => { st.more = !st.more; $('#ct-more').hidden = !st.more; $('#ct-more-btn').textContent = st.more ? 'Moins ↑' : 'Plus ↓'; });
    $('#ct-reset').addEventListener('click', () => { NF.contactsView = null; NF.route(); });
    $('#side-toggle').addEventListener('click', () => { const o = $('#side').classList.toggle('open'); $('#side-toggle').setAttribute('aria-expanded', o); });
    NF.root.addEventListener('click', async e => {
      const a = e.target.closest('[data-act]');
      if (a?.dataset.act === 'new') location.hash = '#nouveau-contact';
      if (a?.dataset.act === 'csv') {
        NF.download('nosfacture-contacts-' + NF.today() + '.csv', NF.csv(['Nom', 'Nature', 'Type', 'Personne à contacter', 'Téléphone', 'Mobile', 'E-mail', 'E-mail relances', 'Adresse', 'Code postal', 'Ville', 'Pays', NF.taxShort(), NF.regShort(), 'Tags', 'Description'],
          rowsNow().map(x => [x.name, natureLabel(x.nature), kindLabel(x.kind), x.contactName, x.phone, x.mobile, x.email, x.reminderEmail, x.address, x.postal, x.city, x.country, x.ncc, x.rccm, (x.tags || []).join(', '), x.notes])), 'text/csv;charset=utf-8');
      }
      if (a?.dataset.act === 'copy') NF.copyText(['Nom\tTéléphone\tE-mail\tVille', ...rowsNow().map(x => [x.name, x.mobile || x.phone || '', x.email || '', x.city || ''].join('\t'))].join('\n'));
      const tr = e.target.closest('tr[data-id]');
      if (a?.dataset.act === 'del' && tr) {
        const c = NF.data.get('contacts', tr.dataset.id); if (!c) return;
        if (await NF.confirm('Supprimer le contact', 'Supprimer « ' + c.name + ' » ? Ses documents sont conservés avec les coordonnées déjà saisies.', { ok: 'Supprimer', danger: true })) { await NF.data.remove('contacts', c.id); NF.toast('Contact supprimé.', 'ok'); NF.route(); }
        return;
      }
      if (e.target.closest('#ct-all')) { const v = e.target.closest('#ct-all').checked; document.querySelectorAll('#ct-list tbody .chk input').forEach(i => { i.checked = v; }); return; }
      if (tr && !e.target.closest('a, .dd, .chk')) location.hash = '#contact-' + tr.dataset.id;
    });
  };

  /* ---------- Fiche contact : création / modification (page complète) ---------- */
  NF.views.contactEdit = function (id) {
    const existing = id ? NF.data.get('contacts', id) : null;
    if (id && !existing) return NF.views.notFound();
    const c = existing ? NF.clone(existing) : { id: NF.uid(), kind: 'client', nature: 'pro', name: '', civility: '', firstName: '', lastName: '', alias: '', ncc: '', rccm: '', address: '', postal: '', city: NF.market().city, country: NF.market().name,
      phone: '', mobile: '', email: '', reminderEmail: '', notes: '', tags: [], bank: '', iban: '', bic: '', discount: '', vat: '', term: '', method: '', website: '', contactName: '', code: '', birthDate: '', noReminder: false };
    c.nature = c.nature || 'pro';
    if (c.nature === 'particulier' && !c.lastName && c.name) c.lastName = c.name;
    const hasOptions = !!(c.alias || c.bank || c.iban || c.bic || c.discount || c.term || c.method || c.website || c.contactName || c.code || c.birthDate || c.noReminder || c.kind !== 'client');
    const co = c.nature !== 'particulier';
    const terms = NF.TERMS.filter(t => t[0] !== 'custom');
    const back = existing ? '#contact-' + c.id : '#contacts';

    NF.render('<a class="crumb" href="' + back + '">' + icon('back') + (existing ? 'Retour au contact' : 'Contacts') + '</a><div class="page-head"><h1>' + (existing ? 'Modifier le contact' : 'Nouveau contact') + '</h1></div>' +
      '<form id="ct-form" novalidate><div class="card"><div class="radios wide" role="radiogroup" aria-label="Nature du contact">' +
      '<label class="check"><input type="radio" name="k-nature" id="k-nature-pro" value="pro"' + (co ? ' checked' : '') + '> Compagnie</label>' +
      '<label class="check"><input type="radio" name="k-nature" id="k-nature-part" value="particulier"' + (!co ? ' checked' : '') + '> Particulier</label></div>' +
      '<div id="blk-co"' + (co ? '' : ' hidden') + ' class="grid g3" style="margin-top:14px">' + NF.input('k-name', 'Nom de la compagnie', c.name, { req: true, cls: 'span-all' }) +
      NF.input('k-ncc', NF.taxLabel(), c.ncc) + NF.input('k-rccm', NF.regShort(), c.rccm) + '</div>' +
      '<div id="blk-part"' + (!co ? '' : ' hidden') + ' class="grid g3" style="margin-top:14px">' + NF.select('k-civility', 'Civilité', [['', '—'], ['M.', 'M.'], ['Mme', 'Mme'], ['Mlle', 'Mlle']], c.civility) +
      NF.input('k-firstName', 'Prénom', c.firstName) + NF.input('k-lastName', 'Nom de famille', c.lastName, { req: true }) + '</div>' +
      '<div class="grid g3" style="margin-top:14px">' + NF.input('k-address', 'N° et nom de rue', c.address, { cls: 'span-all' }) + NF.input('k-postal', 'Code postal', c.postal) + NF.input('k-city', 'Ville', c.city) +
      '<div class="field"><label for="k-country">Pays</label><input id="k-country" list="dl-countries" value="' + esc(c.country) + '" autocomplete="off"><datalist id="dl-countries">' + NF.countryNames().map(x => '<option value="' + esc(x) + '">').join('') + '</datalist></div></div>' +
      '<div class="grid g3" style="margin-top:14px">' + NF.input('k-phone', 'Téléphone', c.phone, { type: 'tel', ph: NF.market().tel }) + NF.input('k-mobile', 'Tél. portable', c.mobile, { type: 'tel', ph: NF.market().tel }) +
      NF.input('k-email', 'E-mail(s)', c.email, { type: 'email' }) + NF.input('k-reminderEmail', 'E-mail(s) pour les relances', c.reminderEmail, { type: 'email', cls: 'span2' }) + '</div>' +
      '<div style="margin-top:14px">' + NF.textarea('k-notes', 'Description additionnelle', c.notes, { rows: 3 }) + '</div>' +
      '<div style="margin-top:14px;max-width:420px">' + NF.input('k-tags', 'Tags (mots-clés)', (c.tags || []).join(', '), { ph: 'Ex. : vip, chantier, abidjan', hint: 'Séparez les tags par une virgule : ils servent de filtre dans la liste.' }) + '</div>' +
      '<details class="more" id="ct-opts" style="margin-top:20px"' + (hasOptions ? ' open' : '') + '><summary>Plus d\'options</summary><div class="grid g3" style="margin-top:14px">' +
      NF.input('k-alias', "Nom d'usage (interne)", c.alias, { cls: 'span2', hint: 'Affiché dans la liste et utilisé par la recherche ; jamais imprimé sur les documents.' }) +
      NF.select('k-kind', 'Type', [['client', 'Client'], ['fournisseur', 'Fournisseur'], ['both', 'Client et fournisseur']], c.kind) +
      NF.input('k-bank', 'Domiciliation bancaire', c.bank) + NF.input('k-iban', 'RIB / IBAN (n° de compte)', c.iban) + NF.input('k-bic', 'BIC / SWIFT', c.bic) +
      NF.input('k-discount', 'Réduction par défaut (%)', c.discount, { attrs: 'inputmode="decimal"', hint: 'Appliquée aux lignes des nouveaux documents de ce client.' }) +
      '<div></div>' +
      NF.select('k-term', 'Date limite de règlement par défaut', [['', '—'], ...terms], c.term || '') + NF.select('k-method', 'Mode de règlement par défaut', [['', '—'], ...NF.methodOptions(c.method)], c.method || '') + '<div></div>' +
      NF.input('k-website', 'Site internet', c.website, { cls: 'span2' }) + NF.input('k-contactName', 'Personne à contacter', c.contactName) +
      NF.input('k-code', 'Réf / code client', c.code) + '<div id="blk-birth"' + (!co ? '' : ' hidden') + '>' + NF.input('k-birthDate', 'Date de naissance', c.birthDate, { type: 'date' }) + '</div>' +
      '<label class="check span-all"><input type="checkbox" id="k-noReminder"' + (c.noReminder ? ' checked' : '') + '> Ne pas relancer ce contact <small class="muted">— le bouton « Relancer » est remplacé par une mention dans « Impayés et relances »</small></label>' +
      '</div></details>' +
      '<p class="err" id="k-err" role="alert" style="margin-top:14px"></p></div>' +
      '<div class="sticky-save">' + (existing ? '<button type="button" class="btn danger" id="k-del" style="margin-right:auto">' + icon('trash') + 'Supprimer</button>' : '') + '<button type="submit" class="btn pri">' + icon('check') + 'Sauvegarder</button><span class="muted">ou</span><a href="' + back + '">Retour</a></div></form>', 'contacts');

    const form = $('#ct-form');
    form.addEventListener('change', e => {
      if (e.target.name === 'k-nature') {
        const part = $('#k-nature-part').checked;
        $('#blk-co').hidden = part; $('#blk-part').hidden = !part; $('#blk-birth').hidden = !part;
      }
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const v = NF.formValues(form), err = m => { $('#k-err').textContent = m; return false; };
      const part = $('#k-nature-part').checked;
      const name = part ? [v['k-civility'], v['k-firstName'].trim(), v['k-lastName'].trim()].filter(Boolean).join(' ') : v['k-name'].trim();
      if (part ? !v['k-lastName'].trim() : !name) { $(part ? '#k-lastName' : '#k-name').focus(); return err(part ? 'Le nom de famille est obligatoire.' : 'Le nom de la compagnie est obligatoire.'); }
      for (const k of ['k-email', 'k-reminderEmail']) if (v[k] && !NF.validEmail(v[k].trim())) return err("Une adresse e-mail n'est pas valide.");
      const num = k => v[k] === '' ? '' : NF.toNum(v[k]);
      for (const k of ['k-discount']) if (num(k) !== '' && (num(k) < 0 || num(k) > 100)) return err('Les pourcentages doivent être compris entre 0 et 100.');
      const dup = NF.data.list('contacts').find(x => x.id !== c.id && NF.norm(x.name) === NF.norm(name));
      if (dup && !(await NF.confirm('Contact existant', 'Un contact nommé « ' + dup.name + ' » existe déjà. Créer quand même un second contact ?', { ok: 'Créer quand même' }))) return false;
      const tags = [...new Set(v['k-tags'].split(',').map(t => t.trim().slice(0, 30)).filter(Boolean))].slice(0, 12);
      Object.assign(c, {
        nature: part ? 'particulier' : 'pro', name, civility: part ? v['k-civility'] : '', firstName: part ? v['k-firstName'].trim() : '', lastName: part ? v['k-lastName'].trim() : '',
        ncc: part ? '' : v['k-ncc'].trim(), rccm: part ? '' : v['k-rccm'].trim(), address: v['k-address'], postal: v['k-postal'], city: v['k-city'], country: v['k-country'],
        phone: v['k-phone'], mobile: v['k-mobile'], email: v['k-email'].trim(), reminderEmail: v['k-reminderEmail'].trim(), notes: v['k-notes'], tags,
        alias: v['k-alias'].trim(), kind: v['k-kind'], bank: v['k-bank'], iban: v['k-iban'], bic: v['k-bic'], discount: num('k-discount'), vat: '', term: v['k-term'], method: v['k-method'],
        website: v['k-website'], contactName: v['k-contactName'], code: v['k-code'], birthDate: part ? v['k-birthDate'] : '', noReminder: v['k-noReminder'],
      });
      await NF.data.put('contacts', c);
      NF.toast('Contact enregistré.', 'ok');
      location.hash = '#contact-' + c.id;
    });
    $('#k-del')?.addEventListener('click', () => NF.deleteContact(c));
  };
  NF.contactForm = c => { location.hash = c ? '#modifier-contact-' + c.id : '#nouveau-contact'; };
  NF.deleteContact = async function (c) {
    const used = NF.data.list('documents').filter(d => d.clientId === c.id).length;
    const ok = await NF.confirm('Supprimer le contact', 'Supprimer « ' + c.name + ' » ?' + (used ? ' Ses ' + used + ' document(s) sont conservés avec les coordonnées déjà saisies.' : ''), { ok: 'Supprimer', danger: true });
    if (!ok) return;
    await NF.data.remove('contacts', c.id);
    NF.toast('Contact supprimé.', 'ok');
    location.hash = '#contacts';
  };

  NF.views.contact = function (id) {
    const c = NF.data.get('contacts', id);
    if (!c) return NF.views.notFound();
    const s = NF.contactStats(id), cur = NF.state.settings.currency;
    const docs = NF.data.list('documents').filter(d => d.clientId === id).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
    const exps = NF.data.list('expenses').filter(x => x.supplierId === id).sort((a, b) => b.date.localeCompare(a.date));
    NF.render('<a class="crumb" href="#contacts">' + icon('back') + 'Contacts</a>' +
      '<div class="page-head"><h1>' + esc(c.name) + ' <span class="badge">' + kindLabel(c.kind) + '</span> <span class="badge">' + natureLabel(c.nature) + '</span></h1><div class="actions">' +
      '<button class="btn" data-act="edit">' + icon('edit') + 'Modifier</button>' +
      (c.kind !== 'fournisseur' ? '<a class="btn" href="#releve-' + c.id + '">' + icon('file') + 'Relevé de compte</a>' : '') +
      (c.kind !== 'fournisseur' ? '<button class="btn" data-act="quote">' + icon('plus') + 'Devis</button><button class="btn pri" data-act="invoice">' + icon('plus') + 'Facture</button>' : '<button class="btn brown" data-act="expense">' + icon('plus') + 'Dépense</button>') +
      '</div></div>' +
      '<div class="dash"><div class="stack-gap"><div class="card"><h2>Documents</h2>' +
      (docs.length ? '<div class="scroll"><table class="tbl stack"><thead><tr><th>Document</th><th>Date</th><th class="num">Total</th><th class="num">Reste</th><th>État</th></tr></thead><tbody>' +
        docs.map(d => { const t = docTotals(d); return '<tr class="click" data-href="#document-' + d.id + '"><td><a class="ref" href="#document-' + d.id + '">' + esc(NF.TYPES[d.type].label + ' ' + d.number) + '</a></td><td>' + NF.fdate(d.issueDate) + '</td><td class="num">' + NF.money(t.ttc, d.currency) + '</td><td class="num">' + (NF.TYPES[d.type].group === 'invoice' && t.rest ? NF.money(t.rest, d.currency) : '') + '</td><td>' + NF.badge(NF.docStatus(d)) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<p class="muted">Aucun document pour ce contact.</p>') + '</div>' +
      (exps.length ? '<div class="card"><h2>Dépenses</h2><div class="scroll"><table class="tbl stack"><tbody>' + exps.map(x => '<tr class="click" data-exp="' + x.id + '"><td>' + NF.fdate(x.date) + '</td><td>' + esc(x.description || x.category) + '</td><td class="num">' + NF.money(NF.expenseTotals(x).ttc, x.currency || cur) + '</td></tr>').join('') + '</tbody></table></div></div>' : '') +
      '</div><div class="stack-gap">' +
      (c.kind !== 'fournisseur' ? '<div class="card summary"><h2>Solde</h2><dl><dt>Facturé</dt><dd>' + NF.money(s.billed, cur) + '</dd><dt>Reste dû</dt><dd class="rest">' + NF.money(s.due, cur) + '</dd><dt>Factures</dt><dd>' + s.n + '</dd></dl></div>' : '') +
      '<div class="card"><h2>Coordonnées</h2><dl class="kv">' +
      [["Nom d'usage", c.alias], ['Personne à contacter', c.contactName], ['Téléphone', c.phone], ['Portable', c.mobile], ['E-mail', c.email], ['E-mail relances', c.reminderEmail], ['Adresse', [c.address, [c.postal, c.city].filter(Boolean).join(' '), c.country].filter(Boolean).join(', ')], [NF.taxShort(), c.ncc], [NF.regShort(), c.rccm],
        ['Site internet', c.website], ['Réf / code client', c.code], ['Date de naissance', c.birthDate && NF.fdate(c.birthDate)], ['Banque', [c.bank, c.iban, c.bic].filter(Boolean).join(' — ')],
        ['Réduction par défaut', c.discount !== '' && c.discount != null && c.discount !== 0 ? NF.pct(c.discount) : ''],
        ['Règlement par défaut', [(NF.TERMS.find(t => t[0] === c.term) || [])[1], c.method].filter(Boolean).join(' · ')], ['Tags', (c.tags || []).join(', ')], ['Relances', c.noReminder ? 'Ne pas relancer' : ''], ['Description', c.notes]].filter(r => r[1]).map(([k, v]) => '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>').join('') +
      '</dl></div></div></div>', 'contacts');
    NF.root.addEventListener('click', e => {
      const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a')) { location.hash = tr.dataset.href; return; }
      const ex = e.target.closest('tr[data-exp]'); if (ex) { NF.expenseForm(NF.data.get('expenses', ex.dataset.exp)); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      const pre = t => { const d = NF.newDoc(t, { clientId: c.id, client: NF.contactToClient(c) }); NF.applyContactDefaults(d, c); NF.pendingDraft = d; location.hash = '#' + NF.TYPES[t].route; };
      if (a.dataset.act === 'edit') NF.contactForm(c);
      if (a.dataset.act === 'invoice') pre('facture');
      if (a.dataset.act === 'quote') pre('devis');
      if (a.dataset.act === 'expense') NF.expenseForm(null, { supplier: c });
    });
  };

  /* ---------- Produits ---------- */
  NF.views.products = function () {
    const st = NF.productsView || (NF.productsView = { q: '' });
    const cur = NF.state.settings.currency;
    NF.render('<div class="page-head"><h1>Produits et services</h1><div class="actions">' +
      '<button class="btn" data-act="import-pr">' + icon('download') + 'Importer</button>' +
      '<button class="btn" data-act="csv">' + icon('download') + 'Exporter</button>' +
      '<button class="btn pri" data-act="new">' + icon('plus') + 'Nouveau produit</button></div></div>' +
      '<div class="card"><div class="toolbar"><input type="search" id="pr-q" placeholder="Rechercher un produit ou une référence" value="' + esc(st.q) + '" aria-label="Rechercher un produit"></div><div id="pr-out"></div></div>', 'produits');
    const sold = {};
    NF.data.list('documents').forEach(d => { if (!NF.SALES_TYPES.includes(d.type) || d.status === 'cancelled') return; d.items.forEach(l => { if (l.productId) sold[l.productId] = (sold[l.productId] || 0) + NF.toNum(l.qty); }); });
    const stock = NF.stockMap(), stockT = NF.stockTable(), whList = NF.warehouses();
    const low = NF.data.list('products').filter(p => p.track && stock[p.id] <= NF.toNum(p.stockMin));
    if (low.length) $('.page-head').insertAdjacentHTML('afterend', '<div class="banner warn"><h3>Stock bas</h3><p>' + low.slice(0, 6).map(p => esc(p.name) + ' (' + NF.num(stock[p.id]) + ')').join(', ') + (low.length > 6 ? '…' : '') + '</p></div>');
    const draw = () => {
      const rows = NF.data.list('products').filter(p => NF.match(st.q, p.name, p.code, p.description)).sort((a, b) => a.name.localeCompare(b.name));
      NF.exportProvider = { sel: '#pr-list', rows: () => rows.map(p => ({ Nom: p.name, Référence: p.code || '', Type: p.kind === 'service' ? 'Service' : 'Produit', Unité: p.unit || '', Prix: NF.money(p.price, cur) })) };
      $('#pr-out').innerHTML = rows.length ? '<div class="ct-wrap"><table class="tbl stack ct-tbl" id="pr-list"><thead><tr><th class="chk"><input type="checkbox" id="pr-all" aria-label="Tout sélectionner"></th><th>Nom</th><th>Référence</th><th>Type</th><th>Unité</th><th class="num">Prix</th><th class="num">Vendus</th><th class="num">Stock</th><th class="act"></th></tr></thead><tbody>' +
        rows.map(p => '<tr class="click" data-id="' + p.id + '"><td class="chk"><input type="checkbox" aria-label="Sélectionner ' + esc(p.name) + '"></td><td><strong>' + esc(p.name) + '</strong>' + (p.demo ? ' <span class="badge demo">Démo</span>' : '') + (p.description ? '<br><small class="muted">' + esc(p.description) + '</small>' : '') + '</td><td>' + esc(p.code || '') + '</td><td>' + (p.kind === 'service' ? 'Service' : 'Produit') + '</td><td>' + esc(p.unit || '') + '</td><td class="num">' + NF.money(p.price, cur) + '</td><td class="num">' + (sold[p.id] ? NF.num(sold[p.id]) : '') + '</td><td class="num">' + (p.track ? '<strong' + (stock[p.id] <= NF.toNum(p.stockMin) ? ' style="color:var(--bad)"' : '') + '>' + NF.num(stock[p.id]) + '</strong>' + (whList.length > 1 ? '<br><small class="muted">' + whList.map(w => esc(w.name) + ' ' + NF.num(stockT[p.id]?.[w.id] || 0)).join(' · ') + '</small>' : '') : '') + '</td><td class="act">' + NF.rowMenu([{ act: 'edit', label: 'Modifier' }, { act: 'del', label: 'Supprimer', cls: 'danger' }]) + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td></td><td colspan="7">Nombre : ' + rows.length + '</td></tr></tfoot></table></div>' : '<div class="empty"><p>' + (NF.data.list('products').length ? 'Aucun produit ne correspond.' : 'Votre catalogue est vide. Ajoutez vos produits et services pour les insérer en un clic dans vos factures.') + '</p><button class="btn pri" data-act="new">Ajouter un produit</button></div>';
    };
    draw();
    $('#pr-q').addEventListener('input', NF.debounce(e => { st.q = e.target.value; draw(); }, 150));
    NF.root.addEventListener('click', async e => {
      const a = e.target.closest('[data-act]');
      if (a?.dataset.act === 'new') return NF.productForm();
      if (a?.dataset.act === 'csv') {
        const rows = NF.data.list('products');
        return NF.download('nosfacture-produits-' + NF.today() + '.csv', NF.csv(['Nom', 'Référence', 'Type', 'Unité', 'Prix', 'Description'], rows.map(p => [p.name, p.code, p.kind === 'service' ? 'Service' : 'Produit', p.unit, NF.csvNum(p.price, 2), p.description])), 'text/csv;charset=utf-8');
      }
      const tr = e.target.closest('tr[data-id]');
      if (e.target.closest('#pr-all')) { const v = e.target.closest('#pr-all').checked; document.querySelectorAll('#pr-list tbody .chk input').forEach(i => { i.checked = v; }); return; }
      if (a?.dataset.act === 'del' && tr) {
        const p = NF.data.get('products', tr.dataset.id); if (!p) return;
        if (await NF.confirm('Supprimer le produit', 'Supprimer « ' + p.name + ' » du catalogue ? Les documents existants ne sont pas modifiés.', { ok: 'Supprimer', danger: true })) { await NF.data.remove('products', p.id); NF.toast('Produit supprimé.', 'ok'); NF.route(); }
        return;
      }
      if (tr && !e.target.closest('.chk') && (!e.target.closest('.dd') || a?.dataset.act === 'edit')) NF.productForm(NF.data.get('products', tr.dataset.id));
    });
  };

  NF.productForm = function (p) {
    const isNew = !p, s = NF.state.settings;
    p = p ? NF.clone(p) : { id: NF.uid(), name: '', code: '', kind: 'produit', unit: 'u', price: 0, vat: 0, description: '' };
    const sym = NF.cur(s.currency).sym, whs = NF.warehouses();
    NF.modal({
      title: isNew ? 'Nouveau produit ou service' : 'Modifier le produit',
      body: '<form id="pr-form" class="grid g2" novalidate>' +
        NF.input('q-name', 'Nom', p.name, { req: true, cls: 'span2' }) +
        NF.select('q-kind', 'Type', [['produit', 'Produit'], ['service', 'Service']], p.kind) + NF.input('q-code', 'Référence / code', p.code) +
        NF.input('q-price', 'Prix unitaire (' + sym + ')', p.price, { attrs: 'inputmode="decimal"', req: true }) +
        NF.input('q-unit', 'Unité', p.unit, { attrs: 'list="dl-units2"' }) + '<datalist id="dl-units2">' + NF.UNITS.filter(Boolean).map(u => '<option value="' + esc(u) + '">').join('') + '</datalist>' +
        NF.textarea('q-desc', 'Description (reprise sur les factures)', p.description, { cls: 'span-all', rows: 2 }) +
        '<label class="check span-all"><input type="checkbox" id="q-track"' + (p.track ? ' checked' : '') + '> Suivre le stock de ce produit</label>' +
        '<div class="span-all grid g2" id="q-stock" ' + (p.track ? '' : 'hidden') + '>' + NF.input('q-min', "Seuil d'alerte", p.stockMin ?? 0, { attrs: 'inputmode="decimal"' }) +
        (isNew || !p.track ? NF.input('q-init', 'Stock actuel', 0, { attrs: 'inputmode="decimal"' }) : NF.input('q-adj', 'Ajuster le stock (entrée +, sortie −)', '', { attrs: 'inputmode="decimal" placeholder="ex. 20 ou -3"' }) + NF.input('q-adjnote', "Motif de l'ajustement", '', { ph: 'Réception fournisseur, casse, inventaire…' }) + '<p class="hint span-all">En stock actuellement : <strong id="q-cur"></strong></p>') +
          (whs.length ? NF.select('q-wh', 'Entrepôt concerné', whs.map(w => [w.id, w.name]), whs[0].id, { cls: 'span-all' }) : '') +
          (whs.length > 1 && !isNew && p.track ? NF.select('q-to', 'Transférer vers (facultatif)', [['', '— Pas de transfert —'], ...whs.map(w => [w.id, w.name])], '') + NF.input('q-trf', 'Quantité à transférer', '', { attrs: 'inputmode="decimal"', ph: 'depuis l\'entrepôt ci-dessus' }) : '') +
          (whs.length && !isNew && p.track ? '<div class="span-all" id="q-bywh"></div>' : '') + '</div>' +
        '<p class="err span-all" id="q-err"></p></form>',
      foot: (!isNew ? '<button class="btn danger" id="q-del" style="margin-right:auto">' + icon('trash') + 'Supprimer</button>' : '') + '<button class="btn" data-close>Annuler</button><button class="btn pri" id="q-ok">' + icon('check') + 'Enregistrer</button>',
      onOpen: el => {
        el.querySelector('#q-track').addEventListener('change', e => { el.querySelector('#q-stock').hidden = !e.target.checked; });
        const cur0 = el.querySelector('#q-cur'); if (cur0) cur0.textContent = NF.num(NF.stockMap()[p.id] ?? 0);
        const byw = el.querySelector('#q-bywh');
        if (byw) { const t = NF.stockTable()[p.id] || {}; byw.innerHTML = '<table class="tbl"><thead><tr><th>Entrepôt</th><th class="num">En stock</th></tr></thead><tbody>' + whs.map(w => '<tr><td>' + esc(w.name) + '</td><td class="num">' + NF.num(t[w.id] || 0) + '</td></tr>').join('') + '</tbody></table>'; }

        const save = async () => {
          const v = NF.formValues(el.querySelector('#pr-form'));
          if (!v['q-name'].trim()) { el.querySelector('#q-err').textContent = 'Le nom est obligatoire.'; return; }
          const track = !!v['q-track'];
          const adj = NF.toNum(v['q-adj']);
          const wh = v['q-wh'] || '', trf = NF.toNum(v['q-trf']), to = v['q-to'] || '';
          if (track && p.track && adj) (p.moves = p.moves || []).push({ id: NF.uid(), date: NF.today(), qty: adj, note: v['q-adjnote'] || 'Ajustement', wh });
          if (track && p.track && to && trf > 0) {
            if (to === wh) { el.querySelector('#q-err').textContent = "Choisissez un entrepôt de destination différent de l'entrepôt concerné."; return; }
            const nm = id => whs.find(w => w.id === id)?.name || '';
            (p.moves = p.moves || []).push({ id: NF.uid(), date: NF.today(), qty: -trf, note: 'Transfert vers ' + nm(to), wh }, { id: NF.uid(), date: NF.today(), qty: trf, note: 'Transfert depuis ' + nm(wh), wh: to });
          }
          if (track && !p.track) p.moves = [{ id: NF.uid(), date: NF.today(), qty: NF.toNum(v['q-init']), note: 'Stock initial', wh }];
          Object.assign(p, { track, stockMin: NF.toNum(v['q-min']), name: v['q-name'].trim(), kind: v['q-kind'], code: v['q-code'], price: NF.toNum(v['q-price']), vat: 0, unit: v['q-unit'], description: v['q-desc'] });
          await NF.data.put('products', p);
          NF.closeModal(); NF.toast('Produit enregistré.', 'ok'); NF.route();
        };
        el.querySelector('#q-ok').addEventListener('click', save);
        el.querySelector('#pr-form').addEventListener('submit', e => { e.preventDefault(); save(); });
        el.querySelector('#q-del')?.addEventListener('click', async () => {
          if (!(await NF.confirm('Supprimer le produit', 'Supprimer « ' + p.name + ' » du catalogue ? Les documents existants ne sont pas modifiés.', { ok: 'Supprimer', danger: true }))) return;
          await NF.data.remove('products', p.id); NF.toast('Produit supprimé.', 'ok'); NF.route();
        });
      },
    });
  };

  /* ---------- Dépenses ---------- */
  NF.expenseTotals = x => {
    // Le montant saisi est le total payé ; la TVA récupérable (taux en %) y est comprise
    const ttc = NF.toNum(x.amount), r = Math.max(0, NF.toNum(x.vat)), tva = r ? ttc * r / (100 + r) : 0;
    return { ht: ttc - tva, tva, ttc };
  };

  NF.views.expenses = function () {
    const st = NF.expensesView || (NF.expensesView = { q: '', period: '12m', cat: '' });
    const cur = NF.state.settings.currency;
    const PER = [['month', 'Mois en cours'], ['lastmonth', 'Mois dernier'], ['12m', '12 derniers mois'], ['year', 'Exercice en cours'], ['lastyear', 'Exercice précédent'], ['all', 'Toutes les dates']];
    NF.render('<div class="page-head"><h1>Dépenses</h1><div class="actions"><button class="btn" data-act="csv">' + icon('download') + 'Exporter</button><button class="btn brown" data-act="new">' + icon('plus') + 'Nouvelle dépense</button></div></div>' +
      '<div class="card"><div class="toolbar"><input type="search" id="ex-q" placeholder="Fournisseur, description, n° de pièce" value="' + esc(st.q) + '" aria-label="Rechercher une dépense">' +
      '<select id="ex-period" aria-label="Période">' + PER.map(([k, l]) => '<option value="' + k + '"' + (st.period === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
      '<select id="ex-cat" aria-label="Catégorie"><option value="">Toutes les catégories</option>' + NF.EXPENSE_CATEGORIES.map(c => '<option' + (st.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div><div id="ex-out"></div></div>', 'depenses');
    let rows = [];
    const draw = () => {
      const [from, to] = NF.periodRange(st.period);
      rows = NF.data.list('expenses').filter(x => (st.period === 'all' || (x.date >= from && x.date <= to)) && (!st.cat || x.category === st.cat) && NF.match(st.q, x.supplier, x.description, x.number, x.category)).sort((a, b) => b.date.localeCompare(a.date));
      const tot = rows.reduce((a, x) => { const t = NF.expenseTotals(x); a.ht += t.ht; a.tva += t.tva; a.ttc += t.ttc; return a; }, { ht: 0, tva: 0, ttc: 0 });
      const unpaid = rows.filter(x => !x.paid).reduce((a, x) => a + NF.expenseTotals(x).ttc, 0);
      NF.exportProvider = { sel: '#ex-list', rows: () => rows.map(x => { const t = NF.expenseTotals(x); return { Date: NF.fdate(x.date), Fournisseur: x.supplier || '', Catégorie: x.category, Description: x.description || '', Montant: NF.money(t.ttc, cur), Payée: x.paid ? 'Oui' : 'Non' }; }) };
      $('#ex-out').innerHTML = rows.length ? '<div class="sum-row"><span><strong>' + rows.length + '</strong> dépense' + (rows.length > 1 ? 's' : '') + '</span><span>Total : <strong>' + NF.money(tot.ttc, cur) + '</strong></span>' + (unpaid ? '<span>À payer : <strong style="color:var(--bad)">' + NF.money(unpaid, cur) + '</strong></span>' : '') + '</div>' +
        '<div class="ct-wrap"><table class="tbl stack ct-tbl" id="ex-list"><thead><tr><th class="chk"><input type="checkbox" id="ex-all" aria-label="Tout sélectionner"></th><th>Date</th><th>Fournisseur</th><th>Catégorie</th><th>Description</th><th class="num">Montant</th><th>État</th><th class="act"></th></tr></thead><tbody>' +
        rows.map(x => { const t = NF.expenseTotals(x); return '<tr class="click" data-id="' + x.id + '"><td class="chk"><input type="checkbox" aria-label="Sélectionner"></td><td class="nowrap">' + NF.fdate(x.date) + '</td><td><strong>' + esc(x.supplier || '—') + '</strong>' + (x.number ? '<br><small class="muted">Pièce ' + esc(x.number) + '</small>' : '') + (x.demo ? ' <span class="badge demo">Démo</span>' : '') + '</td><td>' + esc(x.category) + '</td><td>' + esc(x.description || '') + '</td><td class="num"><strong>' + NF.money(t.ttc, cur) + '</strong></td><td>' + (x.paid ? '<span class="badge ok">Payée' + (x.method ? ' · ' + esc(x.method) : '') + '</span>' : '<span class="badge bad">À payer</span>') + '</td><td class="act">' + NF.rowMenu([{ act: 'edit', label: 'Modifier' }, { act: 'del', label: 'Supprimer', cls: 'danger' }]) + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td></td><td colspan="7">Nombre : ' + rows.length + '</td></tr></tfoot></table></div>' : '<div class="empty"><p>' + (NF.data.list('expenses').length ? 'Aucune dépense sur cette période.' : 'Aucune dépense enregistrée. Notez vos achats, loyers, salaires ou frais Mobile Money pour suivre votre résultat.') + '</p><button class="btn brown" data-act="new">Ajouter une dépense</button></div>';
    };
    draw();
    $('#ex-q').addEventListener('input', NF.debounce(e => { st.q = e.target.value; draw(); }, 150));
    $('#ex-period').addEventListener('change', e => { st.period = e.target.value; draw(); });
    $('#ex-cat').addEventListener('change', e => { st.cat = e.target.value; draw(); });
    NF.root.addEventListener('click', async e => {
      const a = e.target.closest('[data-act]');
      if (a?.dataset.act === 'new') return NF.expenseForm();
      if (a?.dataset.act === 'csv') return NF.download('nosfacture-depenses-' + NF.today() + '.csv', NF.csv(['Date', 'N° pièce', 'Fournisseur', 'Catégorie', 'Description', 'Montant', 'Payée', 'Mode de paiement'],
        rows.map(x => { const t = NF.expenseTotals(x); return [NF.fdate(x.date), x.number, x.supplier, x.category, x.description, NF.csvNum(t.ttc, 2), x.paid ? 'Oui' : 'Non', x.method]; })), 'text/csv;charset=utf-8');
      const tr = e.target.closest('tr[data-id]');
      if (e.target.closest('#ex-all')) { const v = e.target.closest('#ex-all').checked; document.querySelectorAll('#ex-list tbody .chk input').forEach(i => { i.checked = v; }); return; }
      if (a?.dataset.act === 'del' && tr) {
        const x = NF.data.get('expenses', tr.dataset.id); if (!x) return;
        if (await NF.confirm('Supprimer la dépense', 'Supprimer cette dépense de ' + NF.money(NF.expenseTotals(x).ttc, x.currency) + ' ?', { ok: 'Supprimer', danger: true })) { await NF.data.remove('expenses', x.id); NF.toast('Dépense supprimée.', 'ok'); NF.route(); }
        return;
      }
      if (tr && !e.target.closest('.chk') && (!e.target.closest('.dd') || a?.dataset.act === 'edit')) NF.expenseForm(NF.data.get('expenses', tr.dataset.id));
    });
  };

  NF.expenseForm = function (x, { supplier } = {}) {
    const isNew = !x, s = NF.state.settings;
    x = x ? NF.clone(x) : { id: NF.uid(), date: NF.today(), number: '', supplierId: supplier?.id || '', supplier: supplier?.name || '', category: NF.EXPENSE_CATEGORIES[0], description: '', amount: '', vat: 0, paid: true, method: 'Espèces', currency: s.currency };
    const sups = NF.data.list('contacts').filter(c => c.kind !== 'client').sort((a, b) => a.name.localeCompare(b.name));
    NF.modal({
      title: isNew ? 'Nouvelle dépense' : 'Modifier la dépense', size: 'lg',
      body: '<form id="ex-form" class="grid g2" novalidate>' +
        NF.input('x-date', 'Date', x.date, { type: 'date', req: true }) + NF.input('x-number', 'N° de pièce (facture fournisseur)', x.number) +
        '<div class="field"><label for="x-supplier">Fournisseur</label><input id="x-supplier" list="dl-sup" value="' + esc(x.supplier) + '" autocomplete="off" placeholder="Nom du fournisseur"><datalist id="dl-sup">' + sups.map(c => '<option value="' + esc(c.name) + '">').join('') + '</datalist></div>' +
        NF.select('x-category', 'Catégorie', NF.EXPENSE_CATEGORIES, x.category) +
        NF.input('x-description', 'Description', x.description, { cls: 'span2' }) +
        NF.input('x-amount', 'Montant payé (' + NF.cur(x.currency).sym + ')', x.amount, { req: true, attrs: 'inputmode="decimal"' }) +
        (NF.market().vat > 0 || s.vatEnabled ? NF.select('x-vat', 'TVA récupérable comprise dans ce montant', [['0', 'Aucune'], ...NF.lineVatRates().filter(r => r > 0).map(r => [String(r), NF.pct(r)])], String(NF.toNum(x.vat) || 0), { attrs: 'title="Sert au rapport de TVA : TVA déductible"' }) : '') +
        '<label class="check"><input type="checkbox" id="x-paid"' + (x.paid ? ' checked' : '') + '> Dépense déjà payée</label>' +
        NF.select('x-method', 'Mode de paiement', NF.methodOptions(x.method), x.method) +
        '<label class="check span2" id="x-save-wrap" hidden><input type="checkbox" id="x-save" checked> Ajouter ce fournisseur à mes contacts</label>' +
        '<p class="err span2" id="x-err"></p></form>',
      foot: (!isNew ? '<button class="btn danger" id="x-del" style="margin-right:auto">' + icon('trash') + 'Supprimer</button>' : '') + '<button class="btn" data-close>Annuler</button><button class="btn brown" id="x-ok">' + icon('check') + 'Enregistrer</button>',
      onOpen: el => {
        const f = el.querySelector('#ex-form');
        const upd = () => {
          const name = f.querySelector('#x-supplier').value.trim();
          f.querySelector('#x-save-wrap').hidden = !name || sups.some(c => c.name === name);
        };
        upd(); f.addEventListener('input', upd);
        const save = async () => {
          const v = NF.formValues(f);
          if (!(NF.toNum(v['x-amount']) > 0)) { f.querySelector('#x-err').textContent = 'Indiquez un montant.'; f.querySelector('#x-amount').focus(); return; }
          const name = v['x-supplier'].trim();
          let sup = sups.find(c => c.name === name);
          if (!sup && name && v['x-save']) { sup = { id: NF.uid(), kind: 'fournisseur', name, contactName: '', email: '', phone: '', address: '', city: '', country: '', ncc: '', rccm: '', notes: '' }; await NF.data.put('contacts', sup); }
          Object.assign(x, { date: v['x-date'] || NF.today(), number: v['x-number'], supplier: name, supplierId: sup?.id || '', category: v['x-category'], description: v['x-description'], amount: NF.toNum(v['x-amount']), vat: NF.toNum(v['x-vat']), paid: v['x-paid'], method: v['x-method'] });
          await NF.data.put('expenses', x);
          NF.closeModal(); NF.toast('Dépense enregistrée.', 'ok');
          if (location.hash === '#depenses') NF.route(); else location.hash = '#depenses';
        };
        el.querySelector('#x-ok').addEventListener('click', save);
        f.addEventListener('submit', e => { e.preventDefault(); save(); });
        el.querySelector('#x-del')?.addEventListener('click', async () => {
          if (!(await NF.confirm('Supprimer la dépense', 'Supprimer cette dépense de ' + NF.money(NF.expenseTotals(x).ttc, x.currency) + ' ?', { ok: 'Supprimer', danger: true }))) return;
          await NF.data.remove('expenses', x.id); NF.toast('Dépense supprimée.', 'ok'); NF.route();
        });
      },
    });
  };
}
