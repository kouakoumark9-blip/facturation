/* Générateur de facture — création, modification et consultation d'un document */
{
  const NF = window.NF;
  const { $, $$, esc, icon } = NF;

  /* ---------- Éditeur ---------- */
  // opts : { type } pour un nouveau document, { id } pour une modification
  NF.views.editor = function (opts) {
    let doc;
    const hot = NF.hotDraft;
    if (hot && hot._hash === location.hash) { doc = NF.clone(hot); NF.hotDraft = null; }
    else if (opts.id) {
      const src = NF.data.get('documents', opts.id);
      if (!src) return NF.views.notFound();
      doc = NF.clone(src);
    } else if (NF.pendingDraft && NF.pendingDraft.type === opts.type) { doc = NF.pendingDraft; NF.pendingDraft = null; }
    else doc = NF.newDoc(opts.type);
    delete doc._hash;
    if (!doc.seller) doc.seller = NF.sellerFromSettings();
    if (!doc.client) doc.client = {};
    doc.client.nature = doc.client.nature || 'pro';
    doc.saleLabel = doc.saleLabel || 'Date de vente';
    NF.editorDraft = doc;
    const isNew = !NF.data.get('documents', doc.id);
    const T = NF.TYPES[doc.type], s = NF.state.settings;
    const g = T.group;
    const isInvoice = g === 'invoice';
    const vatOn = () => !!doc.vatEnabled;
    const showDisc = () => !!doc.showDiscount || doc.items.some(l => !l.kind && NF.toNum(l.discount));

    const contacts = NF.data.list('contacts').filter(c => c.kind !== 'fournisseur').sort((a, b) => a.name.localeCompare(b.name));
    const products = NF.data.list('products').sort((a, b) => a.name.localeCompare(b.name));
    const dueLabel = doc.type === 'commande' ? 'Livraison prévue le' : doc.type === 'livraison' ? 'Date de livraison' : "Valable jusqu'au";
    const typeOpts = Object.keys(NF.TYPES).filter(k => NF.typeOn(k) || k === doc.type).map(k => [k, NF.TYPES[k].label]);

    const top = '<section class="card"><div class="ed-top">' +
      NF.select('d-type', 'Type', typeOpts, doc.type) +
      NF.input('d-number', 'N°', doc.number, { req: true }) +
      NF.input('d-issue', 'Date de création', doc.issueDate, { type: 'date', req: true }) +
      NF.input('d-place', 'Lieu de création', doc.place, { ph: 'Ex. : ' + NF.market().city }) +
      '<div class="field"><label for="d-saleLabel">Date additionnelle</label><div class="duo"><select id="d-saleLabel" name="d-saleLabel">' +
      NF.DATE_LABELS.map(l => '<option' + (l === doc.saleLabel ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' +
      '<input id="d-sale" name="d-sale" type="date" value="' + esc(doc.saleDate || doc.issueDate) + '" aria-label="Date additionnelle"></div></div>' +
      '</div><label class="check" style="margin-top:12px"><input type="checkbox" id="d-test"' + (doc.test ? ' checked' : '') + '> Document test <small class="muted">— exclu du chiffre d\'affaires, des rapports et des impayés</small></label></section>';

    const se = doc.seller;
    const seller = '<div class="card party" id="seller-card"><div class="party-head"><h3>Vendeur</h3><button type="button" class="btn sm" id="seller-auto">' + icon('download') + 'Auto-compléter</button></div>' +
      '<p class="note">Ces informations sont enregistrées avec le document. Pour les reprendre sur tous vos futurs documents, cochez « Mettre à jour la fiche de mon entreprise » dans Plus d\'options.</p>' +
      '<div class="grid g2">' +
      NF.input('s-name', 'Nom', se.name, { req: true, cls: 'span2' }) +
      '<label class="check span2"><input type="checkbox" id="s-diff"' + (se.legalName ? ' checked' : '') + '> Dénomination sociale différente</label>' +
      '<div class="span2" id="s-legal-wrap"' + (se.legalName ? '' : ' hidden') + '>' + NF.input('s-legalName', 'Dénomination sociale', se.legalName) + '</div>' +
      NF.input('s-ncc', NF.taxLabel(), se.ncc) + NF.input('s-rccm', NF.regShort(), se.rccm) +
      NF.input('s-address', 'N° et nom de rue', se.address, { cls: 'span2' }) + NF.input('s-postal', 'Code postal', se.postal) + NF.input('s-city', 'Ville', se.city) +
      '<details class="more span2"><summary>Plus</summary><div class="grid g2">' + NF.input('s-country', 'Pays', se.country) + NF.input('s-phone', 'Téléphone', se.phone, { type: 'tel' }) + NF.input('s-email', 'E-mail', se.email, { type: 'email', cls: 'span2' }) + '</div></details>' +
      '</div></div>';

    const cl = doc.client;
    const buyer = '<div class="card party"><div class="party-head"><h3>' + (doc.type === 'livraison' ? 'Destinataire' : 'Acheteur') + '</h3><button type="button" class="btn sm" id="buyer-auto">' + icon('search') + 'Auto-compléter</button></div>' +
      '<p class="note">Après avoir saisi les coordonnées d\'un nouveau client, celui-ci sera ajouté automatiquement à la liste de vos contacts.</p>' +
      '<div class="grid g2">' +
      '<div class="radios span2" role="radiogroup" aria-label="Nature du client"><label class="check"><input type="radio" name="c-nature" id="c-nature-pro" value="pro"' + (cl.nature !== 'particulier' ? ' checked' : '') + '> Professionnel</label>' +
      '<label class="check"><input type="radio" name="c-nature" id="c-nature-part" value="particulier"' + (cl.nature === 'particulier' ? ' checked' : '') + '> Particulier</label></div>' +
      '<div id="c-blk-pro" class="grid g2 span2"' + (cl.nature === 'particulier' ? ' hidden' : '') + '><div class="field span2"><label for="c-name">Nom <b>*</b></label><input id="c-name" list="dl-clients" value="' + esc(cl.name) + '" placeholder="Nom ou raison sociale — tapez pour rechercher" autocomplete="off"><datalist id="dl-clients">' + contacts.map(c => '<option value="' + esc(c.name) + '">').join('') + '</datalist></div>' +
      NF.input('c-ncc', NF.taxLabel(), cl.ncc) + NF.input('c-rccm', NF.regShort(), cl.rccm) + '</div>' +
      '<div id="c-blk-part" class="grid g3 span2"' + (cl.nature === 'particulier' ? '' : ' hidden') + '>' + NF.select('c-civility', 'Civilité', [['', '—'], ['M.', 'M.'], ['Mme', 'Mme'], ['Mlle', 'Mlle']], cl.civility || '') +
      NF.input('c-firstName', 'Prénom', cl.firstName || '') + NF.input('c-lastName', 'Nom de famille', cl.lastName || '', { req: true }) + '</div>' +
      NF.input('c-address', 'N° et nom de rue', cl.address, { cls: 'span2' }) + NF.input('c-postal', 'Code postal', cl.postal) + NF.input('c-city', 'Ville', cl.city) +
      NF.input('c-country', 'Pays', cl.country, { cls: 'span2' }) +
      '<details class="more span2"><summary>Plus</summary><div class="grid g2">' + NF.input('c-contactName', 'Personne de contact', cl.contactName) + NF.input('c-phone', 'Téléphone', cl.phone, { type: 'tel' }) + NF.input('c-email', 'E-mail', cl.email, { type: 'email', cls: 'span2' }) + '</div></details>' +
      '<label class="check span2" id="c-save-wrap"' + (doc.clientId ? ' hidden' : '') + '><input type="checkbox" id="c-save" checked> Enregistrer ce client dans mes contacts</label>' +
      '</div></div>';

    const subject = '<section class="card" style="margin-top:16px">' + NF.input('d-subject', 'Objet', doc.subject, { ph: 'Ex. : Création du site web — phase 1' }) + '</section>';

    const linesCard = '<section class="card" style="margin-top:16px"><div class="card-head"><h2>Désignation</h2><button type="button" class="btn sm" id="toggle-disc"></button></div>' +
      '<datalist id="dl-products">' + products.map(p => '<option value="' + esc(p.name) + '">').join('') + '</datalist>' +
      '<datalist id="dl-units">' + NF.UNITS.filter(Boolean).map(u => '<option value="' + esc(u) + '">').join('') + '</datalist>' +
      '<datalist id="dl-vat"><option value="18"><option value="9"><option value="0"></datalist>' +
      '<div class="scroll"><table class="lines"><thead id="lines-head"></thead><tbody id="lines"></tbody></table></div>' +
      '<div class="lines-foot"><button type="button" class="btn sm green" id="add-line">' + icon('plus') + 'Produit</button>' +
      '<button type="button" class="btn sm" id="add-text">' + icon('plus') + 'Ligne de texte</button>' +
      '<button type="button" class="btn sm" id="add-break">' + icon('plus') + 'Saut de page</button>' +
      '<button type="button" class="btn sm" id="add-sub">' + icon('plus') + 'Sous-total</button>' +
      '<button type="button" class="btn sm" id="add-disc">' + icon('plus') + 'Remise</button></div>' +
      '<div class="gd-panel" id="gd-panel"' + (NF.toNum(doc.globalDiscount) > 0 ? '' : ' hidden') + '>' + '<div class="field"><label for="d-gd">Remise sur tout le document</label><div class="discwrap"><input id="d-gd" name="d-gd" value="' + esc(doc.globalDiscount || '') + '" inputmode="decimal" placeholder="0"><select id="d-gdt" name="d-gdt" aria-label="Type de remise"><option value="pct"' + (!doc.gdType || doc.gdType === 'pct' ? ' selected' : '') + '>%</option><option value="amt"' + (doc.gdType === 'amt' ? ' selected' : '') + '>Montant</option><option value="price"' + (doc.gdType === 'price' ? ' selected' : '') + '>Prix final</option></select></div></div>' + '<button type="button" class="btn sm" id="gd-clear">Retirer la remise</button></div>' +
      '<table class="totals" id="totals" style="margin-left:auto;margin-top:12px"></table><p class="words" id="words"></p></section>';

    const stateOpts = isInvoice ? [['issued', 'Créé'], ['sent', 'Envoyé'], ['partial', 'Payé en partie'], ['paid', 'Payé'], ['cancelled', 'Annulé']] :
      g === 'quote' ? [...Object.entries(NF.QUOTE_STATUSES), ['cancelled', 'Annulé']] : [['issued', 'Créé'], ['sent', 'Envoyé'], ['cancelled', 'Annulé']];
    const t0 = NF.calc(doc);
    const stateOf = () => doc.status === 'cancelled' ? 'cancelled' : isInvoice ? (t0.ttc > 0 && t0.paid >= t0.ttc ? 'paid' : t0.paid > 0 ? 'partial' : doc.status === 'sent' ? 'sent' : 'issued') :
      g === 'quote' ? (doc.status in NF.QUOTE_STATUSES ? doc.status : 'pending') : (doc.status === 'sent' ? 'sent' : 'issued');
    const hasTerms = isInvoice && doc.type !== 'avoir';
    const tplDefault = (NF.TEMPLATES.find(t => t[0] === (s.template || 'classique')) || [])[1] || 'Classique';

    const bottom = '<section class="card" style="margin-top:16px"><div class="ed-pay">' +
      NF.select('d-method', 'Mode de règlement', [['', '— Ne pas afficher —'], ...NF.methodOptions(doc.paymentMethod)], doc.paymentMethod || '') +
      (hasTerms ? NF.select('d-terms', "Date d'échéance", NF.TERMS, doc.paymentTerm || NF.guessTerm(doc.issueDate, doc.dueDate)) + NF.input('d-due', 'Échéance le', doc.dueDate, { type: 'date' }) :
        doc.type === 'recu' || doc.type === 'avoir' ? '<div></div><div></div>' : '<div></div>' + NF.input('d-due', dueLabel, doc.dueDate, { type: 'date' })) +
      NF.select('d-state', 'État', stateOpts, stateOf()) +
      (isInvoice ? NF.input('d-paid', doc.type === 'avoir' ? 'Montant remboursé' : 'Montant payé', NF.round(t0.paid, NF.cur(doc.currency).dec), { attrs: 'inputmode="decimal"' }) : '<div></div>') +
      '</div><div class="grid g2" style="margin-top:14px">' +
      NF.input('d-salesperson', 'Nom du vendeur', doc.salesperson, { cls: 'span2', attrs: 'list="sp-list" autocomplete="off"' }) + '<datalist id="sp-list">' + (NF.state.settings.salespeople || []).map(p => '<option value="' + esc(p.name) + '">').join('') + '</datalist>' +
      NF.textarea('d-notes', 'Informations spécifiques', doc.notes, { rows: 3, ph: 'Ex. : Merci pour votre confiance.' }) +
      NF.textarea('d-terms-text', 'Mention spécifique', doc.terms, { rows: 3, ph: g === 'quote' ? "Ex. : Offre valable 30 jours. Acompte de 50 % à la commande." : 'Ex. : Paiement par ' + NF.market().money[0] + ' ou virement. Pénalités de retard…' }) +
      NF.select('d-currency', 'Devise', Object.keys(NF.CURRENCIES).map(k => [k, k + ' — ' + NF.CURRENCIES[k].label]), doc.currency) +
      NF.select('d-template', "Format d'impression", [['', 'Format par défaut (' + tplDefault + ')'], ...NF.TEMPLATES.map(t => [t[0], t[1]])], doc.template || '') +
      '</div><details class="more" style="margin-top:14px"><summary>Plus d\'options</summary><div class="opts">' +
      (doc.type === 'livraison' ? '<label class="check"><input type="checkbox" id="d-hidePrices"' + (doc.hidePrices ? ' checked' : '') + '> Masquer les prix sur le bon de livraison</label>' : '') +
      '<label class="check"><input type="checkbox" id="d-vat"' + (doc.vatEnabled ? ' checked' : '') + '> Appliquer la TVA (' + NF.num(NF.market().vat, Number.isInteger(NF.market().vat) ? 0 : 2) + ' % : taux normal du pays)</label>' +
      '<label class="check"><input type="checkbox" id="d-rc"' + (doc.reverseCharge ? ' checked' : '') + '> Autoliquidation (la taxe est due par le client : ajoute la mention sur le document)</label>' +
      '<label class="check"><input type="checkbox" id="d-hideSig"' + (doc.hideSignature ? ' checked' : '') + '> Ne pas afficher la zone de signature</label>' +
      '<div class="grid g2" style="margin-bottom:6px">' + '<div></div>' +
        NF.textarea('d-internal', 'Note interne (jamais imprimée ni envoyée)', doc.internalNote || '', { rows: 2 }) + '</div>' +
      (() => { const S = NF.state.settings, deps = S.departments || [], whs = S.warehouses || [];
        return '<div class="grid g3" style="margin-bottom:6px">' + NF.select('d-lang', 'Langue du document', NF.DOC_LANGS, doc.lang || 'fr') +
          (deps.length ? NF.select('d-dept', 'Service émetteur', [['', '— Entreprise (par défaut) —'], ...deps.map(d => [d.id, d.name])], doc.departmentId || '', { attrs: 'title="Ses coordonnées remplacent celles de l\'entreprise sur ce document"' }) : '') +
          (whs.length && NF.ACCOUNTING_TYPES.includes(doc.type) ? NF.select('d-wh', 'Entrepôt (sortie de stock)', whs.map(w => [w.id, w.name]), doc.warehouseId && whs.some(w => w.id === doc.warehouseId) ? doc.warehouseId : whs[0].id) : '') + '</div>'; })() +
      '<label class="check"><input type="checkbox" id="d-updateCo"> Mettre à jour la fiche de mon entreprise avec les informations du vendeur</label>' +
      '</div></details></section>';

    const title = (isNew ? T.newLabel : 'Modifier ' + T.label.toLowerCase() + ' ' + doc.number);
    const back = isNew ? '#revenus' : '#document-' + doc.id;
    NF.render('<a class="crumb" href="' + back + '">' + icon('back') + (isNew ? 'Revenus' : 'Retour au document') + '</a>' +
      '<div class="page-head"><h1><span class="tdot t-' + doc.type + '"></span>' + esc(title) + '</h1></div>' +
      '<p class="typenote t-' + doc.type + '">' + NF.typeBadge(doc.type) + ' ' + esc(NF.TYPE_NOTES[doc.type]) + '</p>' +
      '<form id="doc-form" novalidate>' + top + '<div class="parties">' + seller + buyer + '</div>' + subject + linesCard + bottom +
      '<p class="err" id="doc-err" role="alert" style="margin-top:14px"></p>' +
      '<div class="sticky-save"><button type="submit" class="btn pri" name="stay" value="1">' + icon('check') + 'Sauvegarder</button><button type="submit" class="btn">Sauvegarder et afficher</button><span class="muted">ou</span><a href="' + back + '">Retour</a></div></form>', 'revenus');

    const form = $('#doc-form');
    const dec = () => NF.cur(doc.currency).dec;
    const M = v => NF.money(v, doc.currency);

    /* ----- Lignes ----- */
    const ncols = () => 8 + (showDisc() ? 1 : 0) + (vatOn() ? 1 : 0);
    const head = () => '<tr><th></th><th>Nom <b>*</b></th><th class="w-ref">Réf.</th><th class="num">Qté</th><th>Unité</th><th class="num">PU</th>' + (showDisc() ? '<th class="num">Remise</th>' : '') + (vatOn() ? '<th class="num">TVA %</th>' : '') + '<th class="num">Total</th><th></th></tr>';
    const ctl = (l, i) => '<td class="del"><button type="button" class="btn icon ghost" data-move="-1" aria-label="Monter la ligne ' + (i + 1) + '"' + (i === 0 ? ' disabled' : '') + '>↑</button><button type="button" class="btn icon ghost" data-move="1" aria-label="Descendre la ligne ' + (i + 1) + '"' + (i === doc.items.length - 1 ? ' disabled' : '') + '>↓</button><button type="button" class="btn icon ghost" data-del aria-label="Supprimer la ligne ' + (i + 1) + '">' + icon('trash') + '</button></td>';
    const vatCell = l => {
      const rates = NF.lineVatRates(), cur = l.vatOff ? 'off' : String(l.vat === '' || l.vat == null ? rates[0] : +l.vat);
      if (!l.vatOff && !rates.some(r => String(r) === cur)) return '<input data-f="vat" type="text" inputmode="decimal" value="' + esc(l.vat) + '" aria-label="TVA %">';
      return '<select data-f="vat" aria-label="TVA %">' + rates.map(r => '<option value="' + r + '"' + (String(r) === cur ? ' selected' : '') + '>' + String(r).replace('.', ',') + '</option>').join('') +
        '<option value="off"' + (cur === 'off' ? ' selected' : '') + '>Inactif</option><option value="custom">Autre…</option></select>';
    };
    const lineRow = (l, i) => {
      if (l.kind === 'text') return '<tr data-line="' + l.id + '" class="kind"><td class="n">' + (i + 1) + '</td><td colspan="' + (ncols() - 2) + '"><textarea data-f="text" rows="2" placeholder="Ligne de texte libre (sans montant)" aria-label="Ligne de texte ' + (i + 1) + '">' + esc(l.text) + '</textarea></td>' + ctl(l, i) + '</tr>';
      if (l.kind === 'break') return '<tr data-line="' + l.id + '" class="kind brk"><td class="n">' + (i + 1) + '</td><td colspan="' + (ncols() - 2) + '"><span class="kbadge">— Saut de page —</span> <span class="muted small">Les lignes suivantes commencent sur une nouvelle page du PDF.</span></td>' + ctl(l, i) + '</tr>';
      if (l.kind === 'subtotal') return '<tr data-line="' + l.id + '" class="kind sub"><td class="n">' + (i + 1) + '</td><td colspan="' + (ncols() - 3) + '"><span class="kbadge">Sous-total</span></td><td class="tot" data-sub></td>' + ctl(l, i) + '</tr>';
      return '<tr data-line="' + l.id + '" class="mline"><td class="n">' + (i + 1) + '</td>' +
        '<td><input data-f="name" list="dl-products" value="' + esc(l.name) + '" placeholder="Produit ou service" aria-label="Nom ligne ' + (i + 1) + '" autocomplete="off"></td>' +
        '<td class="w-ref" data-l="Réf."><input data-f="ref" value="' + esc(l.ref || '') + '" aria-label="Référence"></td>' +
        '<td class="w-qty num" data-l="Qté"><input data-f="qty" type="text" inputmode="decimal" value="' + esc(l.qty) + '" aria-label="Quantité"></td>' +
        '<td class="w-unit" data-l="Unité">' + unitCell(l) + '</td>' +
        '<td class="w-price num" data-l="PU"><input data-f="price" type="text" inputmode="decimal" value="' + esc(l.price) + '" aria-label="Prix unitaire"></td>' +
        (showDisc() ? '<td class="w-disc num" data-l="Remise"><div class="discwrap"><input data-f="discount" type="text" inputmode="decimal" value="' + esc(l.discount || 0) + '" aria-label="Remise"><select data-f="discType" aria-label="Type de remise"><option value="pct"' + (!l.discType || l.discType === 'pct' ? ' selected' : '') + '>%</option><option value="amt"' + (l.discType === 'amt' ? ' selected' : '') + '>Montant</option><option value="price"' + (l.discType === 'price' ? ' selected' : '') + '>Prix final</option></select></div></td>' : '') +
        (vatOn() ? '<td class="w-pct num" data-l="TVA %">' + vatCell(l) + '</td>' : '') +
        '<td class="tot" data-ht data-l="Total"></td>' + ctl(l, i) + '</tr>' +
        '<tr data-line="' + l.id + '" class="dline"><td></td><td colspan="' + (ncols() - 2) + '"><textarea data-f="desc" rows="2" placeholder="Description" aria-label="Description ligne ' + (i + 1) + '">' + esc(l.desc) + '</textarea></td><td></td></tr>';
    };
    const unitCell = l => {
      const units = NF.UNITS.filter(Boolean), cur = l.unit || '';
      if (cur && !units.includes(cur)) return '<input data-f="unit" value="' + esc(cur) + '" aria-label="Unité">';
      return '<select data-f="unit" aria-label="Unité"><option value=""></option>' + units.map(u => '<option' + (u === cur ? ' selected' : '') + '>' + esc(u) + '</option>').join('') + '<option value="__custom">Autre…</option></select>';
    };
    const drawLines = () => {
      $('#lines-head').innerHTML = head();
      $('#lines').innerHTML = doc.items.map(lineRow).join('');
      $('#toggle-disc').textContent = showDisc() ? 'Retirer Réduction' : 'Ajouter Réduction';
      $('#toggle-disc').disabled = doc.items.some(l => !l.kind && NF.toNum(l.discount));
      refresh();
    };
    const refresh = () => {
      const on = vatOn();
      let run = 0;
      doc.items.forEach(l => {
        const tr = form.querySelector('tr[data-line="' + l.id + '"]:not(.dline)'); if (!tr) return;
        if (l.kind === 'subtotal') { tr.querySelector('[data-sub]').textContent = M(run); run = 0; return; }
        if (l.kind) return;
        const c = NF.lineCalc(l, on); run += c.ht;
        tr.querySelector('[data-ht]').textContent = M(c.ht);
      });
      const t = NF.calc(doc);
      const rates = Object.keys(t.byRate).sort((a, b) => a - b);
      $('#totals').innerHTML = '' +
        (t.discount > 0 ? '<tr><td>Sous-total</td><td>' + M(t.gross) + '</td></tr><tr><td>Remise' + (t.gdType === 'pct' ? ' ' + NF.pct(t.gd) : '') + '</td><td>−' + M(t.discount) + '</td></tr>' : '') +
        (on ? '<tr><td>Total HT</td><td>' + M(t.ht) + '</td></tr>' : '') +
        (on ? (rates.length ? rates.map(r => '<tr><td>TVA ' + NF.pct(r) + '</td><td>' + M(t.byRate[r].tva) + '</td></tr>').join('') : '<tr><td>Total TVA</td><td>' + M(0) + '</td></tr>') : '') +
        '<tr class="grand"><td>' + (on ? 'Total TTC' : 'Total') + '</td><td>' + M(t.ttc) + '</td></tr>';
      $('#words').innerHTML = t.ttc ? '<span>Montant en lettres</span>' + esc(NF.TYPES[doc.type].words || 'Montant') + ' à la somme de : <b>' + esc(NF.amountInWords(t.ttc, doc.currency).replace(/^./, ch => ch.toLowerCase()) + (on ? ' TTC' : '')) + '</b>.' : '';
      if (isInvoice && $('#d-state')?.value === 'paid' && $('#d-paid')) $('#d-paid').value = NF.round(t.ttc, dec());
    };
    drawLines();

    const addItem = it => { doc.items.push(it); drawLines(); form.querySelector('tr[data-line="' + it.id + '"]:not(.dline) textarea, tr[data-line="' + it.id + '"] [data-f=name]')?.focus(); };
    $('#add-line').addEventListener('click', () => { const l = NF.newLine(); if (!vatOn()) l.vat = 0; addItem(l); });
    $('#add-text').addEventListener('click', () => addItem({ id: NF.uid(), kind: 'text', text: '' }));
    $('#add-break').addEventListener('click', () => addItem({ id: NF.uid(), kind: 'break' }));
    $('#add-sub').addEventListener('click', () => addItem({ id: NF.uid(), kind: 'subtotal' }));
    $('#d-vat').addEventListener('change', e => {
      doc.vatEnabled = e.target.checked;
      if (doc.vatEnabled) doc.items.forEach(l => { if (!l.kind && !l.vatOff && !NF.toNum(l.vat)) l.vat = NF.state.settings.vatDefault || NF.market().vat; });
      drawLines();
    });
    $('#add-disc').addEventListener('click', () => { $('#gd-panel').hidden = false; $('#d-gd').focus(); });
    $('#gd-clear').addEventListener('click', () => { $('#d-gd').value = ''; $('#d-gdt').value = 'pct'; doc.globalDiscount = 0; doc.gdType = 'pct'; $('#gd-panel').hidden = true; refresh(); });
    $('#toggle-disc').addEventListener('click', () => { doc.showDiscount = !showDisc(); drawLines(); });
    $('#lines').addEventListener('click', e => {
      const tr = e.target.closest('tr[data-line]'); if (!tr) return;
      const i = doc.items.findIndex(l => l.id === tr.dataset.line);
      if (e.target.closest('[data-del]')) {
        doc.items.splice(i, 1);
        if (!doc.items.some(l => !l.kind)) doc.items.push(NF.newLine());
        drawLines();
      }
      const mv = e.target.closest('[data-move]');
      if (mv) { const j = i + +mv.dataset.move; if (j >= 0 && j < doc.items.length) { [doc.items[i], doc.items[j]] = [doc.items[j], doc.items[i]]; drawLines(); } }
    });

    /* ----- Parties ----- */
    const natureUi = () => { const part = $('#c-nature-part').checked; $('#c-blk-pro').hidden = part; $('#c-blk-part').hidden = !part; };
    form.addEventListener('change', e => {
      if (e.target.name !== 'c-nature') return;
      const part = $('#c-nature-part').checked;
      if (part && !$('#c-lastName').value && !$('#c-firstName').value && $('#c-name').value) $('#c-lastName').value = $('#c-name').value;
      if (!part && !$('#c-name').value) $('#c-name').value = [$('#c-civility').value, $('#c-firstName').value.trim(), $('#c-lastName').value.trim()].filter(Boolean).join(' ');
      natureUi(); syncMeta();
    });
    const fillBuyer = c => {
      doc.clientId = c.id;
      const map = { name: c.name, ncc: c.ncc, rccm: c.rccm, address: c.address, postal: c.postal, city: c.city, country: c.country, contactName: c.contactName, phone: c.mobile || c.phone, email: c.email };
      Object.entries(map).forEach(([k, v]) => { $('#c-' + k).value = v || ''; });
      $('#c-civility').value = c.civility || ''; $('#c-firstName').value = c.firstName || ''; $('#c-lastName').value = c.lastName || '';
      if (c.nature === 'particulier' && !c.lastName && !c.firstName) $('#c-lastName').value = c.name || '';
      (c.nature === 'particulier' ? $('#c-nature-part') : $('#c-nature-pro')).checked = true;
      natureUi();
      if (isNew) { // valeurs par défaut de la fiche contact
        NF.applyContactDefaults(doc, c);
        if (c.method && $('#d-method')) $('#d-method').value = doc.paymentMethod || '';
        if (c.term && $('#d-terms') && $('#d-due')) { $('#d-terms').value = doc.paymentTerm; $('#d-due').value = doc.dueDate; }
        if (c.discount || (c.vat !== '' && c.vat != null)) drawLines();
      }
      $('#c-save-wrap').hidden = true;
      syncMeta();
    };
    $('#buyer-auto').addEventListener('click', () => NF.modal({
      title: 'Choisir un client', size: 'lg',
      body: '<div class="field"><label for="pk-q">Rechercher dans mes contacts</label><input id="pk-q" type="search" autocomplete="off" placeholder="Nom, téléphone, ville…"></div><div class="pick-list" id="pk-list"></div>',
      onOpen: el => {
        const draw = () => {
          const q = el.querySelector('#pk-q').value;
          const list = contacts.filter(c => NF.match(q, c.name, c.phone, c.city, c.email, c.contactName)).slice(0, 40);
          el.querySelector('#pk-list').innerHTML = list.length ? list.map(c => '<button type="button" class="pick" data-id="' + c.id + '"><strong>' + esc(c.name) + '</strong><span class="muted small">' + esc([c.contactName, c.phone, c.city].filter(Boolean).join(' · ')) + '</span></button>').join('') :
            '<p class="muted">' + (contacts.length ? 'Aucun contact ne correspond.' : 'Vous n\'avez pas encore de client enregistré : il sera ajouté automatiquement à la première facture.') + '</p>';
        };
        draw();
        el.querySelector('#pk-q').addEventListener('input', draw);
        el.querySelector('#pk-q').focus();
        el.querySelector('#pk-list').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; fillBuyer(contacts.find(c => c.id === b.dataset.id)); NF.closeModal(); });
      },
    }));
    $('#seller-auto').addEventListener('click', () => {
      const co = NF.sellerFromSettings();
      Object.entries({ name: co.name, legalName: co.legalName, ncc: co.ncc, rccm: co.rccm, address: co.address, postal: co.postal, city: co.city, country: co.country, phone: co.phone, email: co.email }).forEach(([k, v]) => { $('#s-' + k).value = v || ''; });
      $('#s-diff').checked = !!co.legalName; $('#s-legal-wrap').hidden = !co.legalName;
      syncMeta(); NF.toast('Coordonnées de votre entreprise reprises.', 'ok');
    });

    /* ----- Saisie ----- */
    form.addEventListener('input', e => {
      const el = e.target;
      if (el.id === 'd-gd' || el.id === 'd-gdt') { const gt = $('#d-gdt')?.value; doc.gdType = gt === 'amt' || gt === 'price' ? gt : 'pct'; const gv = Math.max(0, NF.toNum($('#d-gd').value)); doc.globalDiscount = doc.gdType === 'pct' ? Math.min(100, gv) : gv; refresh(); return; }
      const tr = el.closest('tr[data-line]');
      if (tr && el.dataset.f === 'unit' && el.tagName === 'SELECT' && el.value === '__custom') {
        const l = doc.items.find(x => x.id === tr.dataset.line);
        tr.querySelector('.w-unit').innerHTML = '<input data-f="unit" list="dl-units" value="' + esc(l.unit || '') + '" aria-label="Unité">'; tr.querySelector('[data-f=unit]').focus(); return;
      }
      if (tr && el.dataset.f === 'vat' && el.tagName === 'SELECT') {
        const l = doc.items.find(x => x.id === tr.dataset.line);
        if (el.value === 'custom') { tr.querySelector('.w-pct').innerHTML = '<input data-f="vat" type="text" inputmode="decimal" value="' + esc(l.vat) + '" aria-label="TVA %">'; tr.querySelector('[data-f=vat]').focus(); return; }
        l.vatOff = el.value === 'off'; l.vat = el.value === 'off' ? 0 : el.value;
        refresh(); return;
      }
      if (tr && el.dataset.f) {
        const l = doc.items.find(x => x.id === tr.dataset.line);
        l[el.dataset.f] = el.value;
        if (el.dataset.f === 'name') {
          const p = products.find(p => p.name === el.value);
          if (p && l.productId !== p.id) {
            Object.assign(l, { productId: p.id, price: p.price, vat: vatOn() ? (p.vat || NF.state.settings.vatDefault || 0) : 0, unit: p.unit || '', ref: p.code || l.ref || '', desc: l.desc || p.description || '' });
            drawLines(); return;
          } else if (!p) l.productId = '';
        }
        refresh();
        return;
      }
      syncMeta();
    });
    form.addEventListener('change', e => {
      if (e.target.closest('tr[data-line]')) return;
      const id = e.target.id;
      if (id === 'd-terms' && e.target.value !== 'custom') { doc.dueDate = NF.dueFromTerm(e.target.value, $('#d-issue').value); $('#d-due').value = doc.dueDate; }
      if (id === 'd-issue') {
        const tt = $('#d-terms');
        if (tt && tt.value !== 'custom') { doc.dueDate = NF.dueFromTerm(tt.value, e.target.value); $('#d-due').value = doc.dueDate; }
        else if (g === 'quote' && isNew) { doc.dueDate = NF.addDays(e.target.value, s.quoteDays || 30); $('#d-due').value = doc.dueDate; }
        if (isNew) { doc.number = NF.nextNumber(doc.type, e.target.value); $('#d-number').value = doc.number; }
        if ($('#d-sale') && $('#d-sale').value === doc.issueDate) $('#d-sale').value = e.target.value;
      }
      if (id === 'd-due' && $('#d-terms')) $('#d-terms').value = NF.guessTerm($('#d-issue').value, e.target.value);
      if (id === 's-diff') $('#s-legal-wrap').hidden = !e.target.checked;
      if (id === 'd-state' && isInvoice) {
        const v = e.target.value, tt = NF.calc(doc);
        if (v === 'paid') $('#d-paid').value = NF.round(tt.ttc, dec());
        else if ((v === 'issued' || v === 'sent') && NF.toNum($('#d-paid').value) >= tt.ttc) $('#d-paid').value = 0;
        else if (v === 'partial') $('#d-paid').focus();
      }
      if (id === 'd-type') {
        // changer de type : reconstruire l'éditeur avec les mêmes données
        syncMeta();
        const nt = e.target.value, nd = NF.newDoc(nt);
        const d = { ...doc, type: nt, status: nd.status, dueDate: nd.dueDate, paymentTerm: nd.paymentTerm };
        if (isNew) d.number = NF.nextNumber(nt, doc.issueDate);
        NF.pendingDraft = d;
        if (isNew) location.hash = '#' + NF.TYPES[nt].route; else { NF.hotDraft = { ...d, _hash: location.hash }; NF.route(); }
        return;
      }
      if (id === 'c-name') {
        const c = contacts.find(c => c.name === e.target.value);
        if (c) fillBuyer(c); else { doc.clientId = ''; $('#c-save-wrap').hidden = false; }
      }
      syncMeta();
      if (id === 'd-currency') { refresh(); const pi = $('#d-paid'); if (pi) pi.value = NF.round(NF.toNum(pi.value), dec()); }
    });
    const syncMeta = () => {
      const v = NF.formValues(form);
      doc.number = v['d-number'].trim(); doc.issueDate = v['d-issue']; doc.place = v['d-place'].trim();
      doc.saleDate = v['d-sale']; doc.saleLabel = v['d-saleLabel'];
      if ('d-due' in v) doc.dueDate = v['d-due'];
      if ('d-terms' in v) doc.paymentTerm = v['d-terms'];
      doc.currency = v['d-currency']; doc.paymentMethod = v['d-method']; doc.vatEnabled = !!$('#d-vat')?.checked; doc.reverseCharge = !!v['d-rc']; if (doc.type === 'livraison') doc.hidePrices = !!v['d-hidePrices']; doc.test = v['d-test']; doc.hideSignature = v['d-hideSig'];
      doc.lang = v['d-lang'] || 'fr'; doc.gdType = v['d-gdt'] === 'amt' || v['d-gdt'] === 'price' ? v['d-gdt'] : 'pct'; doc.globalDiscount = doc.gdType === 'pct' ? Math.min(100, Math.max(0, NF.toNum(v['d-gd']))) : Math.max(0, NF.toNum(v['d-gd'])); doc.internalNote = String(v['d-internal'] || '').trim(); if ('d-dept' in v) doc.departmentId = v['d-dept'] || ''; if ('d-wh' in v) doc.warehouseId = v['d-wh'] || '';
      doc.template = v['d-template']; doc.subject = v['d-subject'].trim(); doc.salesperson = v['d-salesperson'].trim();
      doc.notes = v['d-notes']; doc.terms = v['d-terms-text'];
      const st = v['d-state'];
      if (g === 'quote') doc.status = st; else doc.status = st === 'cancelled' ? 'cancelled' : st === 'sent' ? 'sent' : 'issued';
      doc.seller = { name: v['s-name'].trim(), legalName: v['s-diff'] ? v['s-legalName'].trim() : '', ncc: v['s-ncc'].trim(), rccm: v['s-rccm'].trim(), address: v['s-address'], postal: v['s-postal'], city: v['s-city'], country: v['s-country'], phone: v['s-phone'], email: v['s-email'] };
      const partC = $('#c-nature-part').checked;
      doc.client = { ...doc.client, nature: partC ? 'particulier' : 'pro', civility: partC ? v['c-civility'] : '', firstName: partC ? v['c-firstName'].trim() : '', lastName: partC ? v['c-lastName'].trim() : '',
        name: partC ? [v['c-civility'], v['c-firstName'].trim(), v['c-lastName'].trim()].filter(Boolean).join(' ') : v['c-name'].trim(), ncc: partC ? '' : v['c-ncc'].trim(), rccm: partC ? '' : v['c-rccm'].trim(), address: v['c-address'], postal: v['c-postal'], city: v['c-city'], country: v['c-country'], contactName: v['c-contactName'], phone: v['c-phone'], email: v['c-email'] };
      if (doc.clientId) { const c = NF.data.get('contacts', doc.clientId); if (!c || c.name !== doc.client.name) doc.clientId = ''; }
    };

    form.addEventListener('submit', async e => {
      e.preventDefault();
      syncMeta();
      const err = m => { $('#doc-err').textContent = m; if (m) $('#doc-err').scrollIntoView({ block: 'center', behavior: 'smooth' }); return false; };
      doc.items = doc.items.filter(l => l.kind ? (l.kind !== 'text' || String(l.text || '').trim()) : (String(l.name || '').trim() || String(l.desc || '').trim() || NF.toNum(l.price)));
      if (!doc.items.some(l => !l.kind)) { doc.items.push(NF.newLine()); drawLines(); return err('Ajoutez au moins une ligne avec un produit ou un service.'); }
      if (!doc.number) return err('Indiquez un numéro de document.');
      if (!doc.issueDate) return err('Indiquez la date de création.');
      if (!doc.seller.name) { $('#s-name').focus(); return err('Indiquez le nom du vendeur.'); }
      if (!doc.client.name) { (doc.client.nature === 'particulier' ? $('#c-lastName') : $('#c-name')).focus(); return err('Indiquez le nom du client.'); }
      const dup = NF.data.list('documents').find(d => d.id !== doc.id && d.type === doc.type && d.number === doc.number);
      if (dup) return err('Le numéro ' + doc.number + ' est déjà utilisé par un autre document de ce type.');
      doc.items.forEach(l => { if (l.kind) return; ['qty', 'price', 'discount', 'vat'].forEach(k => l[k] = NF.toNum(l[k])); if (!vatOn()) l.vat = 0; });
      const t = NF.calc(doc);
      // Paiements : l'état et le montant payé se règlent ensemble
      if (isInvoice) {
        const state = $('#d-state').value;
        let want = NF.round(NF.toNum($('#d-paid').value), dec());
        if (state === 'paid') want = t.ttc;
        if (want < 0) return err('Le montant payé ne peut pas être négatif.');
        if (want > t.ttc) return err('Le montant payé dépasse le total du document (' + M(t.ttc) + ').');
        if (state === 'partial' && !(want > 0 && want < t.ttc)) return err('Pour « Payé en partie », indiquez un montant payé entre 0 et ' + M(t.ttc) + '.');
        const have = t.paid, diff = NF.round(want - have, dec());
        if (diff > 0) doc.payments = [...(doc.payments || []), { id: NF.uid(), date: NF.today(), amount: diff, method: doc.paymentMethod || 'Espèces' }];
        else if (diff < 0) {
          if ((doc.payments || []).length === 1) { if (want > 0) doc.payments[0] = { ...doc.payments[0], amount: want }; else doc.payments = []; }
          else return err('Ce document a plusieurs paiements : ajustez-les depuis sa fiche (bouton « Supprimer ce paiement »).');
        }
      }
      // Nouveau client
      if (!doc.clientId && $('#c-save')?.checked) {
        const existing = NF.data.list('contacts').find(c => NF.norm(c.name) === NF.norm(doc.client.name));
        if (existing) doc.clientId = existing.id;
        else {
          const c = { id: NF.uid(), kind: 'client', ...doc.client };
          await NF.data.put('contacts', c);
          doc.clientId = c.id;
        }
      }
      if ($('#d-updateCo')?.checked) {
        const st = NF.clone(NF.state.settings), sl = doc.seller;
        Object.assign(st.company, { name: sl.name, legalName: sl.legalName, ncc: sl.ncc, rccm: sl.rccm, address: sl.address, postal: sl.postal, city: sl.city, country: sl.country, phone: sl.phone, email: sl.email });
        await NF.data.saveSettings(st);
      }
      doc.totals = NF.calc(doc);
      try { await NF.data.put('documents', doc); } catch (ex) { return err("L'enregistrement a échoué : réessayez."); }
      // Conversion : marquer le devis d'origine comme facturé
      if (isNew && doc.sourceId && doc.type === 'facture') {
        const src = NF.data.get('documents', doc.sourceId);
        if (src && NF.TYPES[src.type].group === 'quote' && src.status !== 'invoiced') { src.status = 'invoiced'; await NF.data.put('documents', src); }
      }
      NF.editorDraft = null;
      NF.toast(T.label + ' ' + doc.number + ' enregistré' + (['facture', 'proforma', 'acompte'].includes(doc.type) ? 'e' : '') + '.', 'ok');
      if (e.submitter?.name === 'stay') { if (isNew) location.hash = '#modifier-' + doc.id; else NF.route(); }
      else location.hash = '#document-' + doc.id;
    });
  };

  /* ---------- Consultation ---------- */
  NF.views.viewDoc = function (id) {
    const doc = NF.data.get('documents', id);
    if (!doc) return NF.views.notFound();
    const T = NF.TYPES[doc.type], g = T.group, t = NF.calc(doc), st = NF.docStatus(doc), m = v => NF.money(v, doc.currency);
    const src = doc.sourceId ? NF.data.get('documents', doc.sourceId) : null;
    const children = NF.data.list('documents').filter(d => d.sourceId === doc.id);
    const more = [
      { act: 'html', label: 'Télécharger en fichier HTML', icon: 'download' },
      { act: 'duplicate', label: 'Dupliquer', icon: 'copy' },
      { act: 'convert', label: 'Transformer en un autre type…', icon: 'swap' },
      ...(g === 'quote' ? [{ act: 'to-facture', label: 'Convertir en facture', icon: 'swap' }, { act: 'to-acompte', label: "Créer une facture d'acompte", icon: 'swap' }] : []),
      ...(g === 'quote' && doc.type === 'devis' ? [{ act: 'to-proforma', label: 'Créer une facture proforma', icon: 'swap' }] : []),
      ...((g === 'quote' || doc.type === 'acompte') && NF.typeOn('solde') ? [{ act: 'to-solde', label: 'Créer une facture de solde', icon: 'swap' }] : []),
      ...(doc.type !== 'intervention' && doc.type !== 'recu' && g !== 'invoice' && NF.typeOn('intervention') ? [{ act: 'to-intervention', label: "Créer un bon d'intervention", icon: 'truck' }] : []),
      ...(doc.type === 'facture' || doc.type === 'acompte' || doc.type === 'solde' ? [{ act: 'to-avoir', label: 'Créer un avoir', icon: 'swap' }] : []),
      ...(doc.type !== 'livraison' && doc.type !== 'recu' ? [{ act: 'to-livraison', label: 'Créer un bon de livraison', icon: 'truck' }] : []),
      ...(doc.type === 'facture' ? [{ act: 'recur', label: doc.recur && !doc.recur.stopped ? 'Facture récurrente : modifier' : 'Rendre récurrente', icon: 'swap' }] : []),
      ...(g === 'invoice' && t.paid > 0 ? [{ act: 'to-recu', label: 'Créer un reçu de paiement', icon: 'receipt' }] : []),
      '-', { act: 'delete', label: 'Supprimer', icon: 'trash', cls: 'danger' },
    ];
    const pays = (doc.payments || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    const cl = doc.client || {};
    const contact = doc.clientId ? NF.data.get('contacts', doc.clientId) : null;

    const sideHtml = '<aside class="stack-gap">' +
      (doc.internalNote ? '<div class="card" style="background:#fbf6e9"><h2>Note interne</h2><p style="white-space:pre-wrap;margin:0">' + esc(doc.internalNote) + '</p><small class="muted">Visible seulement dans l\'application.</small></div>' : '') +
      '<div class="card summary"><h2>Résumé</h2><dl>' +
      '<dt>Total</dt><dd>' + m(t.ttc) + '</dd>' +
      (g === 'invoice' ? '<dt>' + (doc.type === 'avoir' ? 'Remboursé' : 'Payé') + '</dt><dd>' + m(t.paid) + '</dd><dt>Reste</dt><dd class="rest">' + m(t.rest) + '</dd>' : '') +
      (doc.dueDate ? '<dt>' + (g === 'quote' ? 'Validité' : 'Échéance') + '</dt><dd>' + NF.fdate(doc.dueDate) + '</dd>' : '') +
      '</dl>' +
      (g === 'invoice' ? '<ul class="pay-list">' + pays.map(p => '<li><span>' + NF.fdate(p.date) + ' · ' + esc(p.method || '') + '<br><strong>' + m(p.amount) + '</strong></span><button class="btn icon ghost" data-delpay="' + p.id + '" aria-label="Supprimer ce paiement">' + icon('trash') + '</button></li>').join('') + '</ul>' +
        (doc.status !== 'cancelled' && t.rest > 0 ? '<button class="btn pri" style="width:100%;margin-top:12px" data-act="pay">' + icon('wallet') + (doc.type === 'avoir' ? 'Enregistrer un remboursement' : 'Enregistrer un paiement') + '</button>' : '') : '') +
      (g === 'quote' && doc.status !== 'invoiced' ? '<div class="side-acts" style="margin-top:12px">' +
        (doc.status !== 'accepted' ? '<button class="btn" data-act="accept">' + icon('check') + 'Marquer comme accepté</button>' : '') +
        (doc.status !== 'rejected' ? '<button class="btn" data-act="reject">' + icon('x') + 'Marquer comme refusé</button>' : '') + '</div>' : '') +
      '</div>' +
      NF.attachCard(doc) +
      '<div class="card"><h2>Client</h2><p style="margin:0"><strong>' + (contact ? '<a href="#contact-' + contact.id + '">' + esc(cl.name) + '</a>' : esc(cl.name || '—')) + '</strong><br>' +
      [cl.phone, cl.email].filter(Boolean).map(esc).join('<br>') + '</p></div>' +
      '<div class="card"><h2>Historique</h2><dl class="kv small">' +
      '<dt>Créé le</dt><dd>' + NF.fdatetime(doc.createdAt) + '</dd><dt>Modifié le</dt><dd>' + NF.fdatetime(doc.updatedAt) + '</dd>' +
      (src ? '<dt>Origine</dt><dd><a href="#document-' + src.id + '">' + esc(NF.TYPES[src.type].label + ' ' + src.number) + '</a></dd>' : '') +
      children.map(c => '<dt>Lié</dt><dd><a href="#document-' + c.id + '">' + esc(NF.TYPES[c.type].label + ' ' + c.number) + '</a></dd>').join('') +
      '</dl></div></aside>';

    NF.render('<a class="crumb" href="#' + (g === 'quote' && doc.type === 'devis' ? 'devis' : doc.type === 'facture' ? 'factures' : 'revenus') + '">' + icon('back') + 'Revenus</a>' +
      '<div class="page-head"><h1><span class="tdot t-' + doc.type + '"></span>' + esc(T.label) + ' ' + esc(doc.number) + ' ' + NF.badge(st) + (doc.demo ? ' <span class="badge demo">Démo</span>' : '') + '</h1></div>' +
      '<div class="docbar"><div class="grp">' +
      '<button class="btn ghost" data-act="send">' + icon('send') + 'Envoyer</button>' +
      NF.dd(icon('print') + 'Imprimer ' + icon('down', 'car'), [...(!NF.IN_ARTIFACT ? [{ act: 'print', label: 'Imprimer', icon: 'print' }] : []), { act: 'pdf', label: 'Imprimer en PDF', icon: 'file' }, '-', { act: 'ticket80', label: 'Ticket thermique 80 mm', icon: 'receipt' }, { act: 'ticket58', label: 'Ticket thermique 58 mm', icon: 'receipt' }, { act: 'ticketpdf80', label: 'Ticket thermique en PDF (80 mm)', icon: 'file' }, { act: 'ticketpdf58', label: 'Ticket thermique en PDF (58 mm)', icon: 'file' }], { btnCls: 'btn ghost' }) +
      NF.dd(icon('download') + 'Exporter ' + icon('down', 'car'), [{ act: 'pdf', label: 'Télécharger le PDF', icon: 'file' }, { act: 'html', label: 'Télécharger en fichier HTML', icon: 'file' }], { btnCls: 'btn ghost' }) +
      NF.dd(icon('plus') + 'Créer / Plus ' + icon('down', 'car'), more.filter(i => i.act !== 'html' && i.act !== 'delete').filter((i, k, a) => !(i === '-' && (k === a.length - 1 || k === 0))), { btnCls: 'btn ghost' }) +
      '</div><div class="grp">' +
      '<a class="btn ghost" href="#modifier-' + doc.id + '">' + icon('edit') + 'Modifier</a>' +
      '<button class="btn ghost" data-act="delete">' + icon('trash') + 'Supprimer</button>' +
      NF.dd(esc(st.label) + ' ' + icon('down', 'car'), (g === 'quote' ? [...Object.entries(NF.QUOTE_STATUSES).filter(([k]) => k !== 'invoiced'), ['cancelled', 'Annulé']] : g === 'invoice' ? [['issued', 'Créé'], ['paid', doc.type === 'avoir' ? 'Remboursé' : 'Payé'], ['partial', doc.type === 'avoir' ? 'Remboursé en partie' : 'Payé en partie'], ['sent', 'Envoyé'], ['cancelled', 'Annulé']] : [['issued', 'Créé'], ['sent', 'Envoyé'], ['cancelled', 'Annulé']]).map(([k, l]) => ({ act: 'st-' + k, label: l, cls: 'mi-' + k })), { btnCls: 'btn sm statebtn st-' + st.key, right: true }) +
      '</div></div>' +
      '<div class="view-grid"><div class="paper-wrap" id="paper-wrap">' + NF.renderPaper(doc) + '</div>' + sideHtml + '</div>', 'revenus');

    fitPaper();
    NF.attachBind(doc);
    NF.root.addEventListener('click', async e => {
      const a = e.target.closest('[data-act],[data-delpay]');
      if (!a) return;
      if (a.dataset.delpay) {
        if (!(await NF.confirm('Supprimer le paiement', 'Ce paiement sera retiré de la facture.', { ok: 'Supprimer', danger: true }))) return;
        doc.payments = doc.payments.filter(p => p.id !== a.dataset.delpay); doc.totals = NF.calc(doc);
        await NF.data.put('documents', doc); NF.route(); return;
      }
      const act = a.dataset.act;
      if (act === 'pdf') { a.disabled = true; await NF.downloadPdf(doc); a.disabled = false; }
      if (act === 'print') window.print();
      if (act === 'ticket80') NF.printTicket(doc, 80);
      if (act === 'ticket58') NF.printTicket(doc, 58);
      if (act === 'ticketpdf80') NF.ticketPdf(doc, 80);
      if (act === 'ticketpdf58') NF.ticketPdf(doc, 58);
      if (act === 'html') NF.download(NF.docFilename(doc).replace(/\.pdf$/, '.html'), NF.docHtml(doc), 'text/html;charset=utf-8');
      if (act === 'send') NF.sendModal(doc);
      if (act === 'recur') {
        const r = doc.recur || {}, on = r.next && !r.stopped;
        NF.modal({
          title: 'Facture récurrente', size: 'sm',
          body: '<p class="muted small">Une copie de cette facture sera créée automatiquement à chaque échéance, à l\'ouverture de l\'application. Les copies sont des factures normales, modifiables.</p>' +
            NF.select('rc-every', 'Fréquence', Object.entries(NF.RECUR).map(([k, v]) => [k, v[0]]), r.every || 'month') +
            NF.input('rc-next', 'Prochaine facture le', r.next || NF.recurNext(doc.issueDate, r.every || 'month'), { type: 'date' }) +
            NF.input('rc-end', 'Dernière facture au plus tard le (facultatif)', r.end || '', { type: 'date' }) + '<p class="err" id="rc-err"></p>',
          foot: '<button class="btn" data-close>Annuler</button>' + (on ? '<button class="btn danger" id="rc-stop">Arrêter</button>' : '') + '<button class="btn pri" id="rc-ok">Enregistrer</button>',
          onOpen: el => {
            el.querySelector('#rc-ok').addEventListener('click', async () => {
              const next = el.querySelector('#rc-next').value, end = el.querySelector('#rc-end').value;
              if (!next) { el.querySelector('#rc-err').textContent = 'Indiquez la date de la prochaine facture.'; return; }
              if (end && end < next) { el.querySelector('#rc-err').textContent = 'La date de fin précède la prochaine facture.'; return; }
              doc.recur = { every: el.querySelector('#rc-every').value, next, end }; await NF.data.put('documents', doc);
              NF.closeModal(); NF.toast('Facture récurrente enregistrée.', 'ok'); await NF.runRecurring(); NF.route();
            });
            el.querySelector('#rc-stop')?.addEventListener('click', async () => { doc.recur = { ...doc.recur, stopped: true }; await NF.data.put('documents', doc); NF.closeModal(); NF.toast('Récurrence arrêtée.', 'ok'); NF.route(); });
          },
        });
      }
      if (act === 'pay') NF.paymentModal(doc);
      if (act === 'st-paid' || act === 'st-partial') {
        const t = NF.calc(doc);
        if (act === 'st-paid' && t.ttc > 0 && t.rest <= 0) return NF.toast('Ce document est déjà entièrement réglé.', 'info');
        if (!(t.ttc > 0)) return NF.toast('Le total est nul : aucun paiement à enregistrer.', 'info');
        return NF.paymentModal(doc, act === 'st-partial' ? 'partial' : 'full');
      }
      if (act && act.startsWith('st-')) { doc.status = act.slice(3); await NF.data.put('documents', doc); NF.toast('État mis à jour.', 'ok'); NF.route(); }
      if (act === 'accept' || act === 'reject') { doc.status = act === 'accept' ? 'accepted' : 'rejected'; await NF.data.put('documents', doc); NF.toast('État mis à jour.', 'ok'); NF.route(); }
      if (act === 'convert') {
        const opts = Object.keys(NF.TYPES).filter(k => k !== doc.type && NF.typeOn(k));
        NF.modal({
          title: 'Transformer ce document', size: 'sm',
          body: '<p class="muted">' + esc(T.label + ' ' + doc.number) + ' reste inchangé : un nouveau document est préparé avec le même client et les mêmes lignes. Choisissez son type.</p>' +
            '<div class="convert-grid">' + opts.map(k => '<button type="button" class="btn" data-conv="' + k + '">' + icon('swap') + esc(NF.TYPES[k].label) + '</button>').join('') + '</div>',
          foot: '<button class="btn" data-close>Annuler</button>',
          onOpen: el => el.addEventListener('click', e => {
            const b = e.target.closest('[data-conv]'); if (!b) return;
            NF.closeModal();
            const tmp = document.createElement('button'); tmp.dataset.act = 'to-' + b.dataset.conv; tmp.hidden = true; NF.root.appendChild(tmp); tmp.click(); tmp.remove();
          })
        });
        return;
      }
      if (act === 'duplicate') { const d = NF.derive(doc, doc.type); d.sourceId = ''; NF.pendingDraft = d; location.hash = '#' + T.route; }
      if (act && act.startsWith('to-')) {
        const nt = act.slice(3);
        const d = NF.derive(doc, nt);
        if (nt === 'acompte') {
          // Un acompte ne reprend pas tout le document : on demande le pourcentage facturé
          const tt = NF.calc(doc);
          NF.modal({
            title: "Facture d'acompte", size: 'sm',
            body: '<p class="muted">' + esc(T.label + ' ' + doc.number) + ' — total : <strong>' + NF.money(tt.ttc, doc.currency) + '</strong></p>' +
              NF.input('ac-pct', "Pourcentage d'acompte (%)", 30, { attrs: 'inputmode="decimal"', req: true }) + '<p class="hint" id="ac-amt"></p><p class="err" id="ac-err"></p>',
            foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="ac-ok">' + icon('check') + 'Créer l\'acompte</button>',
            onOpen: el => {
              const upd = () => { el.querySelector('#ac-amt').textContent = 'Montant : ' + NF.money(NF.round(tt.ttc * NF.toNum(el.querySelector('#ac-pct').value) / 100, NF.cur(doc.currency).dec), doc.currency); };
              upd(); el.querySelector('#ac-pct').addEventListener('input', upd);
              el.querySelector('#ac-ok').addEventListener('click', () => {
                const pct = NF.toNum(el.querySelector('#ac-pct').value);
                if (!(pct > 0 && pct <= 100)) { el.querySelector('#ac-err').textContent = 'Indiquez un pourcentage entre 0 et 100.'; return; }
                d.items = [{ ...NF.newLine(), name: "Acompte de " + NF.num(pct) + ' % sur ' + T.label.toLowerCase() + ' n° ' + doc.number, qty: 1, unit: '', price: NF.round(tt.ttc * pct / 100, NF.cur(doc.currency).dec) }];
                NF.closeModal(); NF.pendingDraft = d; location.hash = '#' + NF.TYPES[nt].route;
              });
            },
          });
          return;
        }
        if (nt === 'recu') { d.items = [{ ...NF.newLine(), name: 'Règlement ' + T.label.toLowerCase() + ' n° ' + doc.number, qty: 1, price: t.paid, vat: 0 }]; d.vatEnabled = false; }
        if (nt === 'solde') {
          // Déduit les acomptes déjà facturés sur le document d'origine
          const root = doc.type === 'acompte' && doc.sourceId ? NF.data.get('documents', doc.sourceId) || doc : doc;
          const ac = NF.data.list('documents').filter(x => x.type === 'acompte' && x.status !== 'cancelled' && (x.sourceId === root.id || x.id === doc.id));
          if (doc.type === 'acompte' && root.id !== doc.id) { d.items = NF.clone(root.items || []); d.sourceId = root.id; }
          ac.forEach(a => { const at = NF.calc(a); const r = (a.items || []).find(l => !l.kind); d.items.push({ ...NF.newLine(), acompteOf: a.id, name: 'Acompte déjà facturé : ' + a.number, qty: 1, price: -at.ht, vat: r ? NF.toNum(r.vat) : 0 }); });
        }
        NF.pendingDraft = d; location.hash = '#' + NF.TYPES[nt].route;
      }
      if (act === 'delete') {
        const ok = await NF.confirm('Supprimer le document', 'Supprimer définitivement ' + T.label.toLowerCase() + ' ' + doc.number + ' ? Cette action est irréversible.' + (g === 'invoice' ? ' Pour une facture déjà envoyée, préférez l\'annuler ou créer un avoir.' : ''), { ok: 'Supprimer', danger: true });
        if (!ok) return;
        await NF.data.remove('documents', doc.id);
        NF.toast('Document supprimé.', 'ok'); location.hash = '#revenus';
      }
    });
  };
  function fitPaper() {
    const wrap = $('#paper-wrap'), paper = wrap?.querySelector('.paper');
    if (!wrap || !paper) return;
    const fit = () => {
      const w = wrap.clientWidth - 36;
      const k = Math.min(1, w / 794);
      paper.style.transform = k < 1 ? 'scale(' + k + ')' : '';
      paper.style.transformOrigin = 'top left';
      paper.style.marginBottom = k < 1 ? -(paper.offsetHeight * (1 - k)) + 'px' : '';
      paper.style.marginLeft = k < 1 ? '0' : '';
    };
    NF.paperObserver?.disconnect();
    NF.paperObserver = new ResizeObserver(fit);
    NF.paperObserver.observe(wrap);
    fit();
  }
  NF.fitPaper = fitPaper;

  // mode : 'full' (solde le document), 'partial' (acompte sur le reste à payer) ou rien (montant libre)
  NF.paymentModal = function (doc, mode) {
    const t = NF.calc(doc), dec = NF.cur(doc.currency).dec;
    NF.modal({
      title: (doc.type === 'avoir' ? 'Enregistrer un remboursement' : 'Enregistrer un paiement') + (mode === 'partial' ? ' partiel' : mode === 'full' ? ' (solde)' : ''), size: 'sm',
      body: '<p class="muted">' + esc(NF.TYPES[doc.type].label + ' ' + doc.number) + ' — reste à payer : <strong>' + NF.money(t.rest, doc.currency) + '</strong></p>' +
        NF.input('p-amount', 'Montant reçu (' + NF.cur(doc.currency).sym + ')', mode === 'partial' ? '' : NF.round(t.rest, dec), { type: 'text', attrs: 'inputmode="decimal"', req: true }) +
        NF.input('p-date', 'Date du paiement', NF.today(), { type: 'date', req: true }) +
        NF.select('p-method', 'Mode de règlement', NF.methodOptions(doc.paymentMethod), doc.paymentMethod || 'Espèces') +
        NF.input('p-ref', 'Référence (n° de transaction, chèque…)', '') + '<p class="err" id="p-err"></p>',
      foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="p-ok">' + icon('check') + 'Enregistrer</button>',
      onOpen: el => el.querySelector('#p-ok').addEventListener('click', async () => {
        const amount = NF.round(NF.toNum(el.querySelector('#p-amount').value), dec);
        if (!(amount > 0)) { el.querySelector('#p-err').textContent = 'Indiquez un montant supérieur à zéro.'; return; }
        if (mode === 'partial' && amount >= t.rest) { el.querySelector('#p-err').textContent = 'Pour un paiement partiel, le montant doit être inférieur au reste à payer (' + NF.money(t.rest, doc.currency) + '). Choisissez « Payé » pour solder.'; return; }
        doc.payments = [...(doc.payments || []), { id: NF.uid(), amount, date: el.querySelector('#p-date').value || NF.today(), method: el.querySelector('#p-method').value, ref: el.querySelector('#p-ref').value.trim() }];
        if (!doc.paymentMethod) doc.paymentMethod = el.querySelector('#p-method').value;
        doc.totals = NF.calc(doc);
        await NF.data.put('documents', doc);
        NF.closeModal(); NF.toast('Paiement de ' + NF.money(amount, doc.currency) + ' enregistré.', 'ok'); NF.route();
      }),
    });
  };

  /* Numéro WhatsApp : chiffres seulement, indicatif du pays ajouté si absent */
  NF.waNumber = raw => {
    let v = String(raw || '').trim();
    const plus = v.startsWith('+');
    let d = v.replace(/\D/g, '');
    if (!d) return '';
    if (plus) return d;
    if (d.startsWith('00')) return d.slice(2);
    const dial = String(NF.market().dial || '').replace(/\D/g, '');
    if (dial && d.startsWith(dial) && d.length > dial.length + 6) return d;
    if (dial && d.length <= 10) return dial + (d.startsWith('0') && !['225', '229'].includes(dial) ? d.slice(1) : d);
    return d;
  };
  const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  NF.sendModal = function (doc) {
    const cl = doc.client || {};
    const subject = NF.shareSubject(doc), txt = NF.shareText(doc);
    const canMail = !!NF.backend.canMail;
    const canFiles = !!(navigator.canShare && navigator.share && (() => { try { return navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch (e) { return false; } })());
    NF.modal({
      title: 'Envoyer ' + NF.TYPES[doc.type].art, size: 'lg',
      body: '<p class="muted">Saisissez l\'adresse e-mail et/ou le numéro WhatsApp du destinataire, vérifiez le message puis envoyez.</p>' +
        '<div class="g2">' +
        NF.input('sd-email', 'Adresse e-mail du destinataire', cl.email || '', { type: 'email', ph: 'client@exemple.com', attrs: 'autocomplete="off" inputmode="email"' }) +
        NF.input('sd-phone', 'Numéro WhatsApp du destinataire', cl.mobile || cl.phone || '', { type: 'tel', ph: NF.market().tel || '+225 07 00 00 00 00', attrs: 'autocomplete="off" inputmode="tel"', hint: 'Avec ou sans indicatif (' + NF.market().dial + ' ajouté automatiquement).' }) +
        '</div>' +
        NF.input('sd-subject', "Objet de l'e-mail", subject) +
        NF.textarea('sd-text', 'Message', txt, { rows: 7 }) +
        '<label class="check"><input type="checkbox" id="sd-save" checked> Enregistrer ces coordonnées pour ce client</label>' +
        '<p class="small muted" id="sd-note">' + (canMail ? "« Envoyer l'e-mail avec le PDF » envoie directement la facture en pièce jointe depuis l\'application ; les réponses du client arrivent sur votre adresse e-mail. " : '') + (canMail ? '' : canFiles ? 'Sur ce téléphone, « Partager le PDF » joint directement la facture (WhatsApp, e-mail…).' : "L'e-mail s'ouvre dans votre messagerie ; WhatsApp s'ouvre avec le message prêt. Téléchargez le PDF pour le joindre.") + '</p>' +
        '<p class="err" id="sd-err" role="alert"></p>',
      foot: '<button class="btn" data-a="pdf">' + icon('download') + 'PDF</button>' +
        (canFiles ? '<button class="btn" data-a="share">' + icon('send') + 'Partager le PDF</button>' : '') +
        (canMail ? '<button class="btn" data-a="mail">' + icon('send') + 'Ouvrir ma messagerie</button><button class="btn pri" data-a="direct">' + icon('send') + 'Envoyer l\'e-mail avec le PDF</button>' : '<button class="btn" data-a="mail">' + icon('send') + 'Envoyer par e-mail</button>') +
        '<button class="btn pri" data-a="wa">' + icon('chat') + 'Envoyer par WhatsApp</button>',
      onOpen: el => {
        const val = id => el.querySelector('#' + id).value.trim();
        const err = m => { el.querySelector('#sd-err').textContent = m; };
        const remember = async () => {
          if (!el.querySelector('#sd-save').checked) return;
          const email = val('sd-email'), phone = val('sd-phone');
          doc.client = { ...(doc.client || {}), ...(email ? { email } : {}), ...(phone ? { phone } : {}) };
          await NF.data.put('documents', doc);
          const c = doc.clientId && NF.data.get('contacts', doc.clientId);
          if (c) await NF.data.put('contacts', { ...c, ...(email ? { email } : {}), ...(phone ? { phone } : {}) });
        };
        el.querySelector('.modal-f').addEventListener('click', async e => {
          const b = e.target.closest('[data-a]'); if (!b) return;
          err('');
          const a = b.dataset.a;
          if (a === 'pdf') return NF.downloadPdf(doc);
          if (a === 'share') {
            try {
              const file = new File([await NF.makePdf(doc)], NF.docFilename(doc), { type: 'application/pdf' });
              await navigator.share({ files: [file], title: val('sd-subject'), text: val('sd-text') });
              await remember();
            } catch (x) { if (x.name !== 'AbortError') err('Partage impossible : ' + (x.message || x)); }
            return;
          }
          if (a === 'direct') {
            const em = val('sd-email');
            if (!validEmail(em)) return err("Saisissez une adresse e-mail valide (ex. client@exemple.com).");
            b.disabled = true; const old = b.innerHTML; b.textContent = 'Envoi en cours…';
            try {
              const blob = await NF.makePdf(doc);
              const pdf = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
              const co = NF.state.settings.company || {};
              await NF.backend.sendEmail({ to: em, subject: val('sd-subject'), text: val('sd-text'), pdf, filename: NF.docFilename(doc), fromName: co.name || NF.state.account.name, replyTo: co.email || '' });
              await remember();
              NF.closeModal(); NF.toast('E-mail envoyé à ' + em + ' avec le PDF en pièce jointe.', 'ok');
            } catch (x) { err(x.message || "Envoi impossible."); b.disabled = false; b.innerHTML = old; }
            return;
          }
          if (a === 'mail') {
            const em = val('sd-email');
            if (!validEmail(em)) return err("Saisissez une adresse e-mail valide (ex. client@exemple.com).");
            await remember();
            window.location.href = 'mailto:' + encodeURIComponent(em).replace('%40', '@') + '?subject=' + encodeURIComponent(val('sd-subject')) + '&body=' + encodeURIComponent(val('sd-text'));
            NF.toast("Votre messagerie s'ouvre : joignez le PDF téléchargé.", 'ok');
          }
          if (a === 'wa') {
            const n = NF.waNumber(val('sd-phone'));
            if (n.length < 8) return err('Saisissez un numéro WhatsApp valide (ex. ' + (NF.market().tel || '+225 07 00 00 00 00') + ').');
            await remember();
            window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(val('sd-text')), '_blank', 'noopener');
          }
        });
      },
    });
  };
}
