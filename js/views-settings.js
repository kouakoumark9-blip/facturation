/* Générateur de facture — paramètres du compte, sauvegarde, démonstration */
{
  const NF = window.NF;
  const { $, $$, esc, icon } = NF;
  const MONTH_NAMES = NF.MONTHS_FULL;
  const withCurrent = (list, cur) => (cur && !list.includes(cur) ? [...list, cur] : list);
  const zonesWith = tz => { const z = NF.zones(); return tz && !z.some(x => x[0] === tz) ? [...z, [tz, tz]] : z; };
  const GROUPS = [
    ['compte', 'Votre compte'], ['entreprise', 'Entreprise et logo'], ['options', 'Options par défaut'], ['impression', "Paramètres d'impression"],
    ['organisation', 'Services et entrepôts'], ['numerotation', 'Numérotation des documents'], ['email', 'Envoi par e-mail'], ['relances', 'Relances'], ['formats', 'Formats des documents'], ['societes', 'Mes sociétés'], ['equipe', 'Équipe et droits'], ['sauvegarde', 'Sauvegarde et import'],
  ];
  const TITLES = Object.fromEntries(GROUPS);

  // Éditeurs et lecteurs : pas de paramètres, seulement leur accès et leur mot de passe
  const myAccess = () => {
    const acc = NF.state.account, role = NF.role();
    if (NF.profile) {
      NF.render('<div class="page-head"><h1>Mon accès</h1></div><div class="card" style="max-width:640px"><h2>' + esc(NF.profile.name) + '</h2><p><span class="badge ok">' + esc(NF.ROLE_LABELS[role]) + '</span> sur « ' + esc(NF.state.settings.company?.name || acc.name) + ' »</p><p class="muted">' + (role === 'viewer' ? 'Vous pouvez consulter les documents, les contacts, les produits et les rapports, mais pas les modifier.' : 'Vous pouvez créer et modifier les documents, contacts, produits et dépenses. Les paramètres sont réservés au propriétaire et aux administrateurs.') + '</p><div class="toolbar"><button class="btn pri" id="pf-switch">Changer de profil</button></div></div>', 'parametres');
      $('#pf-switch').addEventListener('click', () => NF.leaveProfile()); return;
    }
    NF.render('<div class="page-head"><h1>Mon accès</h1></div><div class="card" style="max-width:640px"><h2>' + esc(acc.memberName || acc.email) + '</h2><p><span class="badge ok">' + esc(NF.ROLE_LABELS[role]) + '</span> sur le compte « ' + esc(acc.name) + ' »</p>' +
      '<p class="muted">' + (role === 'viewer' ? 'Vous pouvez consulter les documents, les contacts, les produits et les rapports, mais pas les modifier.' : 'Vous pouvez créer et modifier les documents, contacts, produits et dépenses. Les paramètres du compte sont réservés au propriétaire et aux administrateurs.') + '</p></div>' +
      '<form class="card" id="pw-form" style="max-width:640px" novalidate><h2>Changer mon mot de passe</h2><div class="grid g2">' + NF.input('pw-old', 'Mot de passe actuel', '', { type: 'password' }) + '<span></span>' + NF.input('pw-new', 'Nouveau mot de passe (8 caractères minimum)', '', { type: 'password' }) + NF.input('pw-new2', 'Confirmer le nouveau mot de passe', '', { type: 'password' }) +
      '</div><p class="err" id="pw-err" role="alert"></p><div class="toolbar"><button class="btn pri" type="submit">' + icon('check') + 'Enregistrer</button><button type="button" class="btn" id="pw-out">Se déconnecter</button></div></form>', 'parametres');
    $('#pw-out').addEventListener('click', () => NF.auth.logout());
    $('#pw-form').addEventListener('submit', async e => {
      e.preventDefault(); const v = NF.formValues(e.target), er = m => { $('#pw-err').textContent = m; };
      if (!(await NF.auth.check(acc, v['pw-old']).catch(() => false))) return er('Le mot de passe actuel est incorrect.');
      if (v['pw-new'].length < 8) return er('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      if (v['pw-new'] !== v['pw-new2']) return er('Les deux mots de passe ne correspondent pas.');
      try { await NF.auth.changePassword(v['pw-new'], v['pw-old']); } catch (ex) { return er(ex.message || 'Échec.'); }
      NF.toast('Mot de passe modifié.', 'ok'); e.target.reset(); er('');
    });
  };

  NF.views.settings = function (tab) {
    if (!NF.can('settings')) return myAccess();
    const s = NF.clone(NF.state.settings), co = s.company, acc = NF.state.account;
    let body = '';
    const chk = (id, label, on, hint = '', extra = '') => '<label class="check opt"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + (extra ? ' ' + extra : '') + '><span>' + label + (hint ? '<small class="muted">' + hint + '</small>' : '') + '</span></label>';
    const mod = k => s.modules[k] !== false;

    if (tab === 'compte') {
      const modBox = (k, label, hint) => chk('m-' + k, label, mod(k), hint);
      body = '<form id="set-form" novalidate>' +
        '<div class="card plan"><div><span class="muted small">Abonnement actuel</span><strong>Gratuit — toutes les fonctions sont incluses</strong></div><span class="badge ok">Actif</span></div>' +
        '<div class="card"><h2>Votre compte</h2><div class="grid g2">' +
        '<div class="field"><label for="a-name">Nom du compte</label><input id="a-name" value="' + esc(acc.name) + '" maxlength="30" spellcheck="false"' + (NF.can('owner') ? '' : ' readonly') + '></div>' +
        '<div class="field"><label for="a-url">Adresse du compte</label><div class="duo"><input id="a-url" readonly value="https://' + esc(acc.name) + '.' + esc(NF.APP_DOMAIN) + '"><button type="button" class="btn" id="a-change">Changer</button></div><small class="hint">Adresse indicative : elle sert d\'identifiant à votre compte.</small></div>' +
        NF.input('a-email', 'Adresse e-mail du propriétaire', acc.email, { type: 'email', req: true, attrs: NF.can('owner') ? '' : 'readonly' }) +
        NF.select('s-lang', 'Langue', [['fr', 'Français']], 'fr') +
        NF.select('s-market', "Pays d'activité", NF.marketList(), NF.marketCode()) +
        NF.select('s-timezone', 'Fuseau horaire', zonesWith(s.timezone || NF.market().tz), s.timezone || NF.market().tz) +
        NF.select('s-vatDefault', 'Taux de TVA par défaut', NF.vatOptions(NF.marketCode()).filter(o => o[0] !== 'custom'), String(s.vatDefault ?? NF.market().vat)) +
        '<label class="check" style="align-self:end;min-height:44px"><input type="checkbox" id="s-vatEnabled"' + (s.vatEnabled ? ' checked' : '') + '> Appliquer la TVA aux nouveaux documents</label>' +
        NF.select('s-currency', 'Devise', Object.keys(NF.CURRENCIES).map(k => [k, k + ' — ' + NF.CURRENCIES[k].label]), s.currency) +
        NF.select('s-fiscalStart', "Début de l'exercice comptable", MONTH_NAMES.map((m, i) => [i + 1, m.charAt(0).toUpperCase() + m.slice(1)]), s.fiscalStart || 1) +
        '</div><dl class="kv" style="margin-top:16px"><dt>Compte créé le</dt><dd>' + NF.fdatetime(acc.createdAt) + '</dd><dt>Stockage</dt><dd>' +
        (NF.backend.mode === 'server' ? 'Serveur (synchronisé entre vos appareils)' : NF.backend.mode === 'cloud' ? 'Espace privé Claude (synchronisé entre vos appareils)' : NF.backend.mode === 'memory' ? 'Mémoire temporaire (stockage du navigateur bloqué)' : 'Ce navigateur (localStorage)') + '</dd>' +
        (acc.referral ? '<dt>Code de parrainage</dt><dd>' + esc(acc.referral) + '</dd>' : '') + '</dl></div>' +
        '<div class="card"><h2>Documents de facturation</h2><p class="muted small" style="margin-top:-6px">Cochez les documents que vous utilisez : les autres disparaissent des menus et des boutons.</p><div class="opts cols2">' +
        chk('m-facture', 'Factures', true, '', 'disabled') + modBox('devis', 'Devis') + modBox('avoir', "Factures d'avoir / notes de crédit") + modBox('proforma', 'Factures proforma') +
        modBox('commande', 'Bons de commande') + modBox('acompte', "Factures d'acompte") + modBox('livraison', 'Bons de livraison') + modBox('recu', 'Reçus') + modBox('solde', 'Factures de solde') + modBox('intervention', "Bons d'intervention") + '</div></div>' +
        '<div class="card"><h2>Dépenses et paiements</h2><div class="opts">' +
        modBox('expenses', 'Registre des dépenses', 'Affiche « Dépenses » dans le menu et le bouton de saisie rapide.') +
        modBox('payments', 'Liste des paiements', 'Affiche la page « Paiements reçus » dans le menu Revenus.') + '</div></div>' +
        '<div class="card"><h2>Mot de passe</h2><div class="grid g3">' +
        '<div class="field"><label for="a-old">Mot de passe actuel</label><input id="a-old" type="password" autocomplete="current-password"></div>' +
        '<div class="field"><label for="a-new">Nouveau mot de passe</label><input id="a-new" type="password" autocomplete="new-password" minlength="8"></div>' +
        '<div class="field"><label for="a-new2">Confirmer le nouveau mot de passe</label><input id="a-new2" type="password" autocomplete="new-password"></div>' +
        '</div><small class="hint">Laissez vide pour conserver le mot de passe actuel.</small></div>' +
        saveBar() +
        '<div class="card" style="margin-top:16px;border-color:var(--bad)"><h2 style="color:var(--bad)">Zone sensible</h2><p>Supprimer le compte efface définitivement l\'entreprise, les contacts, les produits, les documents et les dépenses' + (NF.backend.mode === 'cloud' ? ' de votre espace' : ' de ce navigateur') + '. Exportez une sauvegarde avant.</p>' +
        '<div class="toolbar"><button type="button" class="btn" data-act="logout">' + icon('logout') + 'Se déconnecter</button><button type="button" class="btn danger" data-act="delete-account">' + icon('trash') + 'Supprimer mon compte</button></div></div></form>';
    }

    if (tab === 'entreprise') {
      body = '<form id="set-form" novalidate><div class="card"><h2>Identité de l\'entreprise</h2><div class="grid g3">' +
        NF.input('co-name', 'Raison sociale / nom commercial', co.name, { req: true, cls: 'span2' }) +
        NF.select('co-legalForm', 'Forme juridique', withCurrent(NF.forms(), co.legalForm).map(f => [f, f || '—']), co.legalForm) +
        NF.input('co-legalName', 'Dénomination sociale (si différente du nom commercial)', co.legalName, { cls: 'span2' }) +
        NF.input('co-ncc', NF.taxShort() + ' (' + NF.market().taxLong + ')', co.ncc, { ph: 'Ex. : ' + NF.market().taxEx }) +
        NF.input('co-rccm', NF.regShort(), co.rccm, { ph: 'Ex. : ' + NF.market().regEx }) +
        NF.input('co-capital', 'Capital social', co.capital, { ph: 'Ex. : 1 000 000 ' + NF.cur(s.currency).sym }) +
        NF.select('co-taxRegime', "Régime d'imposition", withCurrent(NF.regimes(), co.taxRegime).map(r => [r, r || '—']), co.taxRegime) +
        NF.input('co-taxOffice', 'Centre des impôts de rattachement', co.taxOffice) +
        '</div></div>' +
        '<div class="card"><h2>Coordonnées</h2><div class="grid g3">' +
        NF.input('co-address', 'Adresse', co.address, { cls: 'span2', ph: 'Rue, quartier, lot, BP…' }) + NF.input('co-postal', 'Code postal / BP', co.postal) + NF.input('co-city', 'Ville', co.city) +
        NF.input('co-country', 'Pays', co.country) + NF.input('co-phone', 'Téléphone', co.phone, { type: 'tel', ph: NF.market().tel }) +
        NF.input('co-email', 'E-mail', co.email, { type: 'email' }) + NF.input('co-website', 'Site web', co.website, { ph: 'www.exemple.com' }) +
        '</div></div>' +
        '<div class="card"><h2>Paiements</h2><p class="muted small" style="margin-top:-6px">Affichés dans le bloc « Règlement » de vos factures.</p><div class="grid g3">' +
        NF.input('co-bank', 'Banque', co.bank) + NF.input('co-iban', 'RIB / IBAN', co.iban) +
        NF.input('co-mobileMoney', 'Numéro(s) Mobile Money', co.mobileMoney, { ph: 'Ex. : ' + NF.market().money[0] + ' ' + NF.market().tel }) +
        '</div></div>' +
        '<div class="card"><h2>Logo</h2><div class="logo-prev" id="logo-prev">' + logoPrev(co.logo) + '</div>' +
        '<div class="field" style="margin-top:12px;max-width:420px"><label for="co-logo">Choisir une image (PNG, JPG ou WebP)</label><input id="co-logo" type="file" accept="image/png,image/jpeg,image/webp"><small class="hint">L\'image est réduite automatiquement. Un logo horizontal sur fond transparent rend le mieux.</small></div></div>' +
        saveBar() + '</form>';
    }

    if (tab === 'options') {
      body = '<form id="set-form" novalidate><div class="card"><h2>Valeurs par défaut des nouveaux documents</h2><div class="grid g3">' +
        NF.input('s-paymentDays', 'Délai de paiement des factures (jours)', s.paymentDays, { type: 'number', attrs: 'min="0" max="365"' }) +
        NF.input('s-quoteDays', 'Durée de validité des devis (jours)', s.quoteDays, { type: 'number', attrs: 'min="0" max="365"' }) +
        NF.select('s-defaultMethod', 'Mode de règlement par défaut', [['', '— Ne pas afficher —'], ...NF.methodOptions(s.defaultMethod)], s.defaultMethod || '') +
        NF.select('s-docLang', 'Langue des documents', NF.DOC_LANGS, s.docLang || 'fr') +
        '</div></div><div class="card"><h2>Textes par défaut</h2><div class="grid g2">' +
        NF.textarea('s-notes', 'Informations spécifiques', s.notes, { ph: 'Ex. : Merci pour votre confiance.' }) +
        NF.textarea('s-terms', 'Mention spécifique', s.terms, { ph: 'Ex. : Paiement à 30 jours. Tout retard entraîne des pénalités.' }) +
        '</div><small class="hint">Ces textes sont pré-remplis dans chaque nouveau document ; vous pouvez les modifier document par document.</small></div>' + saveBar() + '</form>';
    }

    if (tab === 'impression') {
      body = '<form id="set-form" novalidate><div class="card"><h2>Apparence des documents</h2><div class="grid g3">' +
        '<div class="field"><label for="s-docColor">Couleur principale</label><input id="s-docColor" type="color" value="' + esc(s.docColor || '#0b6b8a') + '"></div>' +
        '</div><div class="opts" style="margin-top:12px">' +
        chk('s-showWords', 'Afficher le montant en lettres', s.showWords !== false, 'Ex. : « Arrêtée la présente facture à la somme de : … ».') +
        chk('s-showPayInfo', 'Afficher les coordonnées bancaires et Mobile Money', s.showPayInfo !== false, 'Dans le bloc « Règlement » des factures.') +
        chk('s-showSignature', 'Afficher la zone de signature (devis et bons de livraison)', s.showSignature !== false) + '</div></div>' +
        '<div class="card"><h2>Pied de page</h2>' + NF.textarea('s-footer', 'Mentions légales', s.footer, { ph: "Laissez vide pour le générer depuis les informations de l'entreprise (raison sociale, capital, " + NF.regShort() + ", " + NF.taxShort() + ", adresse)." }) + '</div>' +
        '<div class="card"><h2>Aperçu</h2><div class="prev-wrap" id="prev-wrap"></div></div>' + saveBar() + '</form>';
    }

    if (tab === 'numerotation') {
      const fmts = [['{P}-{AAAA}-{NUM}', 'FA-2026-0001'], ['{P}{AAAA}{MM}-{NUM}', 'FA202612-0001'], ['{P}-{AA}{MM}-{NUM}', 'FA-2612-0001'], ['{P}-{NUM}', 'FA-0001']];
      body = '<form id="set-form" novalidate><div class="card"><h2>Numérotation des documents</h2><p class="muted small" style="margin-top:-6px">Les numéros se suivent sans trou, par type de document (et par année si le format contient l\'année).</p><div class="grid g3">' +
        NF.select('s-numberFormat', 'Format', fmts, s.numberFormat, { cls: 'span-all' }) +
        Object.keys(NF.TYPES).map(t => NF.input('p-' + t, 'Préfixe — ' + NF.TYPES[t].label, s.prefixes[t], { attrs: 'maxlength="6"' })).join('') +
        '</div><p class="small" id="num-preview" style="margin-bottom:0"></p></div>' + saveBar() + '</form>';
    }

    const phTable = () => '<div class="card"><h2>Variables disponibles</h2><p class="muted small" style="margin-top:-6px">Écrivez-les telles quelles : elles sont remplacées par les vraies valeurs du document.</p><div class="ph-list">' + NF.PLACEHOLDERS.map(([k, d]) => '<div><code>' + esc(k) + '</code><span>' + esc(d) + '</span></div>').join('') + '</div></div>';
    if (tab === 'email') {
      body = '<form id="set-form" novalidate><div class="card"><h2>Message d\'envoi des documents</h2><p class="muted small" style="margin-top:-6px">Utilisé par le bouton « Envoyer » (e-mail, WhatsApp, copie).</p>' +
        NF.input('s-emailSubject', 'Objet du message', s.emailSubject) + NF.textarea('s-emailBody', 'Texte du message', s.emailBody, { rows: 10 }) + '</div>' +
        '<div class="card"><h2>Aperçu</h2><div class="share-box" id="mail-prev"></div></div>' + phTable() + saveBar() + '</form>';
    }
    if (tab === 'relances') {
      body = '<form id="set-form" novalidate><div class="card"><h2>Message de relance</h2><p class="muted small" style="margin-top:-6px">Utilisé dans « Rapports → Impayés et relances ».</p>' +
        NF.input('s-remindAfter', 'Relancer à partir de (jours de retard)', s.remindAfter ?? 1, { type: 'number', attrs: 'min="0" max="365"', hint: 'Les factures en retard depuis moins de jours ne sont pas proposées à la relance.' }) +
        NF.input('s-remindSubject', 'Objet du message', s.remindSubject) + NF.textarea('s-remindBody', 'Texte du message', s.remindBody, { rows: 10 }) + '</div>' +
        '<div class="card"><h2>Aperçu</h2><div class="share-box" id="mail-prev"></div></div>' + phTable() + saveBar() + '</form>';
    }

    if (tab === 'formats') {
      body = '<form id="set-form" novalidate><div class="card"><h2>Formats des documents de facturation</h2><p class="muted small" style="margin-top:-6px">Choisissez la mise en page de vos factures, devis et autres documents. Vous pouvez aussi en choisir une autre document par document.</p>' +
        '<div class="tpl-grid">' + NF.TEMPLATES.map(([k, l, d]) => '<div class="tpl' + (s.template === k ? ' on' : '') + '" data-tpl="' + k + '"><label class="tpl-pick"><input type="radio" name="s-template" value="' + k + '"' + (s.template === k ? ' checked' : '') + '><span><strong>' + esc(l) + '</strong><small class="muted">' + esc(d) + '</small></span></label>' +
          '<div class="tpl-thumb" data-thumb="' + k + '" aria-hidden="true"></div><button type="button" class="btn sm" data-show="' + k + '">' + icon('eye') + 'Afficher</button></div>').join('') + '</div></div>' +
        '<div class="card"><h2>Formats d\'impression supplémentaires</h2><div class="opts">' +
        '<div class="extra"><div><strong>Bon de livraison</strong><small class="muted">Même mise en page, sans les prix. Créez-le depuis n\'importe quelle facture : Plus → Créer un bon de livraison.</small></div><a class="btn sm" href="#nouveau-bon-livraison">Nouveau bon de livraison</a></div>' +
        '<div class="extra"><div><strong>Relance (à imprimer)</strong><small class="muted">Lettre de relance au format de vos documents, générée depuis Rapports → Impayés et relances.</small></div><button type="button" class="btn sm" data-show-letter>' + icon('eye') + 'Afficher</button></div>' +
        '<div class="extra"><div><strong>Export des documents</strong><small class="muted">Un seul PDF ou un CSV de la liste filtrée, depuis Revenus → Export / Imprimés.</small></div><a class="btn sm" href="#revenus">Ouvrir Revenus</a></div>' +
        '</div></div>' + saveBar() + '</form>';
    }

    if (tab === 'sauvegarde') {
      const n = c => NF.data.list(c).length;
      body = '<div class="card"><h2>Exporter toutes les données</h2><p>Un fichier JSON contenant l\'entreprise, ' + n('contacts') + ' contact(s), ' + n('products') + ' produit(s), ' + n('documents') + ' document(s) et ' + n('expenses') + ' dépense(s). Gardez-le en lieu sûr : il permet de tout restaurer.</p>' +
        '<div class="toolbar"><button class="btn pri" data-act="export">' + icon('download') + 'Télécharger la sauvegarde</button><button class="btn" data-act="copy-json">' + icon('copy') + 'Copier les données</button></div></div>' +
        '<div class="card"><h2>Importer une sauvegarde</h2><p>Restaurez un fichier exporté depuis l\'application (sur cet appareil ou un autre).</p>' +
        '<div class="field" style="max-width:420px"><label for="imp-file">Fichier de sauvegarde (.json)</label><input id="imp-file" type="file" accept="application/json,.json"></div>' +
        '<div class="toolbar" style="margin-top:12px"><label class="check"><input type="radio" name="imp-mode" id="imp-merge" checked> Fusionner avec les données actuelles</label><label class="check"><input type="radio" name="imp-mode" id="imp-replace"> Tout remplacer</label></div>' +
        '<p class="err" id="imp-err"></p></div>' +
        '<div class="card"><h2>Exports pour Excel ou votre comptable</h2><div class="toolbar">' +
        '<a class="btn" href="#revenus">Documents (Revenus → Export)</a><a class="btn" href="#depenses">Dépenses</a><a class="btn" href="#contacts">Contacts</a></div></div>' +
        '<div class="card"><h2>Données de démonstration</h2><p>Ajoute quelques clients, produits, factures, devis et dépenses d\'exemple, marqués « Démo », pour découvrir l\'application. Ils se suppriment en un clic sans toucher à vos données.</p>' +
        '<div class="toolbar"><button class="btn" data-act="demo"' + (NF.hasDemo() ? ' disabled' : '') + '>Charger la démonstration</button><button class="btn danger" data-act="demo-del"' + (NF.hasDemo() ? '' : ' disabled') + '>Supprimer la démonstration</button></div></div>';
    }

    if (tab === 'organisation') {
      const deps = s.departments || [], whs = s.warehouses || [];
      const addr = d => [d.address, [d.postal, d.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      body = '<div class="card"><h2>Services émetteurs</h2><p class="muted small" style="margin-top:-6px">Une boutique, une agence ou un service qui émet ses propres documents (nom, adresse, téléphone et e-mail différents). Vous le choisissez dans « Plus d\'options » de chaque document ; les autres informations (identifiants fiscaux, banque, logo) restent celles de l\'entreprise.</p>' +
        (deps.length ? '<table class="tbl"><thead><tr><th>Nom</th><th>Adresse</th><th>Contact</th><th></th></tr></thead><tbody>' + deps.map(d => '<tr><td><strong>' + esc(d.name) + '</strong></td><td>' + esc(addr(d)) + '</td><td>' + esc([d.phone, d.email].filter(Boolean).join(' · ')) + '</td><td class="act"><button type="button" class="btn sm" data-act="dep-edit" data-id="' + d.id + '">Modifier</button> <button type="button" class="btn sm danger" data-act="dep-del" data-id="' + d.id + '">Supprimer</button></td></tr>').join('') + '</tbody></table>' : '<p class="muted">Aucun service : tous les documents portent les coordonnées de l\'entreprise.</p>') +
        '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn pri" data-act="dep-new">' + icon('plus') + 'Ajouter un service</button></div></div>' +
        '<div class="card"><h2>Entrepôts</h2><p class="muted small" style="margin-top:-6px">Plusieurs lieux de stockage. Chaque vente (facture, acompte, solde, avoir) sort du stock de l\'entrepôt choisi sur le document ; les entrées, ajustements et transferts se font dans la fiche du produit. Le premier entrepôt reçoit le stock déjà saisi.</p>' +
        (whs.length ? '<table class="tbl"><thead><tr><th>Nom</th><th></th></tr></thead><tbody>' + whs.map((w, i) => '<tr><td><strong>' + esc(w.name) + '</strong>' + (i === 0 ? ' <span class="badge">Principal</span>' : '') + '</td><td class="act"><button type="button" class="btn sm" data-act="wh-edit" data-id="' + w.id + '">Renommer</button> <button type="button" class="btn sm danger" data-act="wh-del" data-id="' + w.id + '">Supprimer</button></td></tr>').join('') + '</tbody></table>' : '<p class="muted">Aucun entrepôt : le stock de chaque produit est global.</p>') +
        '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn pri" data-act="wh-new">' + icon('plus') + 'Ajouter un entrepôt</button></div></div>';
    }
    if (tab === 'societes') {
      if (NF.backend.mode === 'cloud') body = '<div class="card"><h2>Mes sociétés</h2><p class="muted">Plusieurs sociétés ne sont pas disponibles dans cette version hébergée : utilisez le fichier de l\'application ou le serveur.</p></div>';
      else body = '<div class="card"><h2>Mes sociétés</h2><p class="muted small" style="margin-top:-6px">Gérez plusieurs entreprises avec la même connexion. Chaque société a <strong>ses propres</strong> factures, clients, produits, dépenses, numérotation et paramètres ; rien n\'est mélangé. Pour passer de l\'une à l\'autre, cliquez sur « Ouvrir ».</p><div id="co-list" class="muted">Chargement…</div></div>' +
        (NF.can('owner') ? '<form class="card" id="co-form" novalidate><h2>Ajouter une société</h2><div class="grid g2">' + NF.input('co-name', 'Nom de la société', '', { req: true }) + NF.select('co-market', 'Pays', NF.marketList(), s.market) + '</div><p class="err" id="co-err" role="alert"></p><div class="toolbar"><button class="btn pri" type="submit">' + icon('plus') + 'Créer la société</button></div></form>' : '<div class="card"><p class="muted">Seul le propriétaire du compte peut gérer les sociétés.</p></div>');
    }
    if (tab === 'equipe') {
      if (NF.backend.mode !== 'server' && NF.backend.mode !== 'cloud') body = NF.localTeamHtml();
      else if (NF.backend.mode !== 'server') {
        body = '<div class="card"><h2>Équipe</h2><p>Plusieurs personnes sur un même compte avec des droits différents demandent le <strong>serveur</strong> de l\'application (comptes partagés, mots de passe chiffrés, droits contrôlés côté serveur).</p><p class="muted">Ici, vos données sont enregistrées ' + (NF.backend.mode === 'cloud' ? 'dans votre espace privé Claude' : 'dans ce navigateur') + ' et ne sont accessibles qu\'à vous : il n\'y a donc personne à inviter. Voir le chapitre « Sauvegarde et données » de la Documentation pour installer le serveur.</p></div>';
      } else {
        const owner = NF.can('owner');
        body = '<div class="card"><div class="card-head"><h2>Collaborateurs</h2><button class="btn pri" id="team-invite">' + icon('plus') + 'Inviter</button></div><div id="team-list" class="muted">Chargement…</div></div>' + NF.rolesCard();
      }
    }

    NF.render('<div class="set-layout"><aside class="set-nav" aria-label="Paramètres"><h2>Paramètres</h2><nav>' +
      GROUPS.map(([k, l]) => '<a href="#parametres-' + k + '" class="' + (k === tab ? 'on' : '') + '">' + esc(l) + '</a>').join('') + '</nav></aside>' +
      '<section class="set-main"><div class="page-head"><h1>' + esc(TITLES[tab]) + '</h1></div><div class="stack-gap">' + body + '</div></section></div>', 'parametres');

    const form = $('#set-form');
    const err = m => { const e = $('#set-err'); if (e) e.textContent = m; };

    // Aperçu d'une feuille factice avec les réglages en cours
    const sampleDoc = () => {
      const base = NF.newDoc('facture');
      return { ...base, number: NF.formatNumber('facture', NF.today(), 12), client: { name: 'Kouadio Bâtiment SARL', nature: 'pro', contactName: 'M. Kouadio', address: 'Zone industrielle, lot 45', postal: '', city: 'Yopougon', country: "Côte d'Ivoire", ncc: '2010457 K', rccm: '', email: '', phone: '+225 07 11 22 33 44' },
        items: [{ id: 'a', name: 'Création de site web vitrine', desc: "Conception, intégration et mise en ligne d'un site de 5 pages.", qty: 1, unit: 'forfait', price: 450000, discount: 0, vat: 0 },
          { id: 'b', name: 'Maintenance informatique', ref: 'MAINT', desc: '', qty: 3, unit: 'mois', price: 75000, discount: 0, vat: 0 }], paymentMethod: s.defaultMethod || 'Virement bancaire', notes: s.notes, terms: s.terms };
    };
    const scalePaper = (host, k) => { const p = host.firstElementChild; if (!p) return; p.style.transform = 'scale(' + k + ')'; p.style.transformOrigin = 'top left'; host.style.height = Math.round(1123 * k) + 'px'; host.style.width = Math.round(794 * k) + 'px'; };
    const liveSettings = () => {
      const v = NF.formValues(form), o = {};
      if ('s-docColor' in v) o.docColor = v['s-docColor'];
      if ('s-showWords' in v) o.showWords = v['s-showWords'];
      if ('s-showPayInfo' in v) o.showPayInfo = v['s-showPayInfo'];
      if ('s-showSignature' in v) o.showSignature = v['s-showSignature'];
      if ('s-footer' in v) o.footer = v['s-footer'];
      return o;
    };

    if (tab === 'organisation') {
      const persist = async msg => { await NF.data.saveSettings(s); NF.toast(msg, 'ok'); NF.route(); };
      const depModal = d => {
        const isNew = !d; d = d ? { ...d } : { id: NF.uid(), name: '', address: '', postal: '', city: '', phone: '', email: '' };
        NF.modal({ title: isNew ? 'Nouveau service émetteur' : 'Modifier le service',
          body: '<form id="dep-form" class="grid g2" novalidate>' + NF.input('dp-name', 'Nom du service ou de la boutique', d.name, { req: true, cls: 'span-all' }) + NF.input('dp-address', 'Adresse', d.address, { cls: 'span-all' }) +
            NF.input('dp-postal', 'Code postal', d.postal) + NF.input('dp-city', 'Ville', d.city) + NF.input('dp-phone', 'Téléphone', d.phone) + NF.input('dp-email', 'E-mail', d.email, { type: 'email' }) + '<p class="err span-all" id="dp-err"></p></form>',
          foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="dp-ok">' + icon('check') + 'Enregistrer</button>',
          onOpen: el => {
            const ok = async () => {
              const v = NF.formValues(el.querySelector('#dep-form'));
              if (!v['dp-name'].trim()) { el.querySelector('#dp-err').textContent = 'Le nom est obligatoire.'; return; }
              if (v['dp-email'] && !NF.validEmail(v['dp-email'])) { el.querySelector('#dp-err').textContent = "L'adresse e-mail n'est pas valide."; return; }
              Object.assign(d, { name: v['dp-name'].trim(), address: v['dp-address'].trim(), postal: v['dp-postal'].trim(), city: v['dp-city'].trim(), phone: v['dp-phone'].trim(), email: v['dp-email'].trim() });
              s.departments = isNew ? [...(s.departments || []), d] : s.departments.map(x => x.id === d.id ? d : x);
              NF.closeModal(); await persist('Service enregistré.');
            };
            el.querySelector('#dp-ok').addEventListener('click', ok); el.querySelector('#dep-form').addEventListener('submit', e => { e.preventDefault(); ok(); });
          } });
      };
      const whModal = w => {
        const isNew = !w; w = w ? { ...w } : { id: NF.uid(), name: '' };
        NF.modal({ title: isNew ? 'Nouvel entrepôt' : "Renommer l'entrepôt", body: '<form id="wh-form" novalidate>' + NF.input('wh-name', "Nom de l'entrepôt", w.name, { req: true, ph: 'Ex. : Dépôt Abidjan' }) + '<p class="err" id="wh-err"></p></form>',
          foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="wh-ok">' + icon('check') + 'Enregistrer</button>',
          onOpen: el => {
            const ok = async () => {
              const name = NF.formValues(el.querySelector('#wh-form'))['wh-name'].trim();
              if (!name) { el.querySelector('#wh-err').textContent = 'Le nom est obligatoire.'; return; }
              w.name = name; s.warehouses = isNew ? [...(s.warehouses || []), w] : s.warehouses.map(x => x.id === w.id ? w : x);
              NF.closeModal(); await persist('Entrepôt enregistré.');
            };
            el.querySelector('#wh-ok').addEventListener('click', ok); el.querySelector('#wh-form').addEventListener('submit', e => { e.preventDefault(); ok(); });
          } });
      };
      NF.root.addEventListener('click', async e => {
        const a = e.target.closest('[data-act]'); if (!a) return;
        const act = a.dataset.act, id = a.dataset.id;
        if (act === 'dep-new') depModal();
        else if (act === 'dep-edit') depModal((s.departments || []).find(x => x.id === id));
        else if (act === 'dep-del') {
          if (!(await NF.confirm('Supprimer le service', 'Les documents déjà créés avec ce service reprendront les coordonnées de l\'entreprise.', { ok: 'Supprimer', danger: true }))) return;
          s.departments = s.departments.filter(x => x.id !== id); await persist('Service supprimé.');
        } else if (act === 'wh-new') whModal();
        else if (act === 'wh-edit') whModal((s.warehouses || []).find(x => x.id === id));
        else if (act === 'wh-del') {
          const rest = s.warehouses.filter(x => x.id !== id);
          if (!(await NF.confirm("Supprimer l'entrepôt", rest.length ? 'Son stock est rattaché à « ' + rest[0].name + ' » (premier entrepôt restant).' : 'Plus aucun entrepôt : le stock de chaque produit redevient global (somme de tous les mouvements).', { ok: 'Supprimer', danger: true }))) return;
          s.warehouses = rest; await persist('Entrepôt supprimé.');
        }
      });
    }
    if (tab === 'equipe' && NF.backend.mode !== 'server' && NF.backend.mode !== 'cloud') NF.localTeamBind();
    if (tab === 'societes' && NF.backend.mode !== 'cloud') {
      const box = $('#co-list');
      const load = async () => {
        let list = []; try { list = await NF.companies.list(); } catch (ex) { box.textContent = ex.message || 'Impossible de charger les sociétés.'; return; }
        box.innerHTML = '<table class="tbl"><thead><tr><th>Société</th><th></th></tr></thead><tbody>' + list.map(c => '<tr><td><strong>' + esc(c.name) + '</strong>' + (c.main ? ' <span class="badge">Principale</span>' : '') + (c.current ? ' <span class="badge">Ouverte</span>' : '') + '</td><td class="act">' + (c.current ? '' : '<button type="button" class="btn sm pri" data-open="' + c.id + '">Ouvrir</button>') + '</td></tr>').join('') + '</tbody></table>';
      };
      load();
      box.addEventListener('click', async e => { const b = e.target.closest('[data-open]'); if (!b) return; try { await NF.companies.switchTo(b.dataset.open); } catch (ex) { NF.toast(ex.message || 'Échec.', 'bad'); } });
      $('#co-form')?.addEventListener('submit', async e => {
        e.preventDefault(); const v = NF.formValues(e.target), er = m => { $('#co-err').textContent = m; };
        if (v['co-name'].trim().length < 2) return er('Indiquez le nom de la société.');
        try { await NF.companies.add(v['co-name'], v['co-market']); } catch (ex) { return er(ex.message || 'Échec.'); }
        er(''); e.target.reset(); NF.toast('Société créée. Cliquez sur « Ouvrir » pour y travailler.', 'ok'); load();
      });
    }
    if (tab === 'equipe' && NF.backend.mode === 'server') {
      const box = $('#team-list'), owner = NF.can('owner');
      let members = [];
      const draw = () => {
        box.innerHTML = members.length ? '<table class="tbl"><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th></th></tr></thead><tbody>' + members.map(m => {
          const locked = m.role === 'admin' && !owner;
          return '<tr><td><strong>' + esc(m.name) + '</strong></td><td>' + esc(m.email) + '</td><td><select data-role="' + m.id + '" aria-label="Rôle de ' + esc(m.name) + '"' + (locked ? ' disabled' : '') + '>' +
            ['viewer', 'editor', 'accountant', 'admin'].filter(r => r !== 'admin' || owner || m.role === 'admin').map(r => '<option value="' + r + '"' + (r === m.role ? ' selected' : '') + '>' + NF.ROLE_LABELS[r] + '</option>').join('') + '</select></td>' +
            '<td class="act">' + (locked ? '' : '<button type="button" class="btn sm" data-pw="' + m.id + '">Mot de passe</button> <button type="button" class="btn sm danger" data-rm="' + m.id + '">Retirer</button>') + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted">Aucun collaborateur pour l\'instant : vous êtes seul sur ce compte.</p>';
      };
      const load = async () => { try { members = await NF.backend.members.list(); draw(); } catch (ex) { box.textContent = ex.message || 'Impossible de charger l\'équipe.'; } };
      load();
      $('#team-invite').addEventListener('click', () => NF.modal({
        title: 'Inviter un collaborateur', size: 'lg',
        body: '<form id="team-form" novalidate><div class="grid g2">' + NF.input('t-name', 'Nom', '', { req: true }) + NF.input('t-email', 'Adresse e-mail (sert à se connecter)', '', { type: 'email', req: true }) +
          NF.input('t-pass', 'Mot de passe provisoire (8 caractères minimum)', '', { type: 'text', attrs: 'autocomplete="off"' }) +
          NF.select('t-role', 'Rôle', [['editor', NF.ROLE_LABELS.editor], ['accountant', NF.ROLE_LABELS.accountant], ['viewer', NF.ROLE_LABELS.viewer], ...(owner ? [['admin', NF.ROLE_LABELS.admin]] : [])], 'editor') + '</div>' +
          '<p class="muted small" id="t-info" style="margin-top:6px"></p><p class="err" id="team-err" role="alert"></p><small class="hint">Communiquez-lui l\'adresse e-mail et le mot de passe provisoire : il pourra le changer depuis « Mon accès ».</small></form>',
        foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="t-ok">Inviter</button>',
        onOpen: el => {
          const info = () => { el.querySelector('#t-info').textContent = NF.ROLE_INFO[el.querySelector('#t-role').value] || ''; };
          el.querySelector('#t-role').addEventListener('change', info); info();
          const go = async () => {
            const v = NF.formValues(el.querySelector('#team-form')), er = m => { el.querySelector('#team-err').textContent = m; };
            if (!v['t-name'].trim()) return er('Indiquez le nom du collaborateur.');
            if (!NF.validEmail(v['t-email'].trim())) return er("L'adresse e-mail n'est pas valide.");
            if (v['t-pass'].length < 8) return er('Le mot de passe provisoire doit contenir au moins 8 caractères.');
            try { await NF.backend.members.add({ name: v['t-name'].trim(), email: v['t-email'].trim(), password: v['t-pass'], role: v['t-role'] }); } catch (ex) { return er(ex.message || 'Échec.'); }
            NF.closeModal(); NF.toast('Collaborateur ajouté.', 'ok'); load();
          };
          el.querySelector('#t-ok').addEventListener('click', go); el.querySelector('#team-form').addEventListener('submit', e => { e.preventDefault(); go(); });
        }
      }));
      box.addEventListener('change', async e => {
        const sel = e.target.closest('[data-role]'); if (!sel) return;
        try { await NF.backend.members.update(sel.dataset.role, { role: sel.value }); NF.toast('Rôle modifié.', 'ok'); } catch (ex) { NF.toast(ex.message || 'Échec.', 'bad'); }
        load();
      });
      box.addEventListener('click', async e => {
        const pw = e.target.closest('[data-pw]'), rm = e.target.closest('[data-rm]');
        if (rm) {
          const m = members.find(x => x.id === rm.dataset.rm);
          if (!(await NF.confirm('Retirer le collaborateur', m.name + ' ne pourra plus se connecter ; ses documents restent dans le compte.', { ok: 'Retirer', danger: true }))) return;
          try { await NF.backend.members.remove(m.id); NF.toast('Collaborateur retiré.', 'ok'); } catch (ex) { NF.toast(ex.message || 'Échec.', 'bad'); }
          load();
        }
        if (pw) {
          const m = members.find(x => x.id === pw.dataset.pw);
          NF.modal({ title: 'Nouveau mot de passe — ' + m.name, body: '<form id="pw2-form" novalidate>' + NF.input('pw2', 'Nouveau mot de passe (8 caractères minimum)', '', { attrs: 'autocomplete="off"' }) + '<p class="err" id="pw2-err"></p><small class="hint">Ses connexions en cours seront fermées.</small></form>',
            foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="pw2-ok">' + icon('check') + 'Enregistrer</button>',
            onOpen: el => {
              const ok = async () => {
                const v = el.querySelector('#pw2').value;
                if (v.length < 8) { el.querySelector('#pw2-err').textContent = 'Au moins 8 caractères.'; return; }
                try { await NF.backend.members.update(m.id, { password: v }); } catch (ex) { el.querySelector('#pw2-err').textContent = ex.message || 'Échec.'; return; }
                NF.closeModal(); NF.toast('Mot de passe modifié.', 'ok');
              };
              el.querySelector('#pw2-ok').addEventListener('click', ok); el.querySelector('#pw2-form').addEventListener('submit', ev => { ev.preventDefault(); ok(); });
            } });
        }
      });
    }

    if (tab === 'compte') {
      const nm = $('#a-name');
      nm.addEventListener('input', () => { nm.value = nm.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); $('#a-url').value = 'https://' + nm.value + '.' + NF.APP_DOMAIN; });
      $('#a-change').addEventListener('click', () => { nm.focus(); nm.select(); });
      // Choisir un pays propose sa devise, son fuseau horaire (modifiables ensuite)
      $('#s-market').addEventListener('change', e => {
        const code = e.target.value, m = NF.market(code);
        $('#s-currency').value = m.cur;
        const vs = $('#s-vatDefault'); vs.innerHTML = NF.vatOptions(code).filter(o => o[0] !== 'custom').map(o => '<option value="' + o[0] + '">' + o[1] + '</option>').join(''); vs.value = String(m.vat); $('#s-vatEnabled').checked = m.vat > 0;
        const tz = $('#s-timezone'); if (![...tz.options].some(o => o.value === m.tz)) tz.add(new Option(m.tz, m.tz)); tz.value = m.tz;
        const hint = $('#mk-hint'); if (hint) hint.textContent = m.name + ' : devise ' + m.cur + ', identifiant fiscal ' + m.tax + '.';
      });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const v = NF.formValues(form);
        const name = v['a-name'].trim(), email = v['a-email'].trim().toLowerCase();
        if (!/^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/.test(name)) return err('Nom du compte : 3 à 30 caractères, lettres minuscules, chiffres et tirets.');
        if (!NF.validEmail(email)) return err("L'adresse e-mail n'est pas valide.");
        const others = (await NF.backend.accounts()).filter(a => a.id !== acc.id);
        if (others.some(a => a.name === name)) return err('Ce nom de compte est déjà utilisé.');
        if (others.some(a => a.email === email)) return err('Cette adresse e-mail est déjà utilisée par un autre compte.');
        const wantsPw = !!(v['a-new'] || v['a-old']);
        if (wantsPw) {
          if (!(await NF.auth.check(acc, v['a-old']).catch(() => false))) return err('Le mot de passe actuel est incorrect.');
          if (v['a-new'].length < 8) return err('Le nouveau mot de passe doit contenir au moins 8 caractères.');
          if (v['a-new'] !== v['a-new2']) return err('Les deux nouveaux mots de passe ne correspondent pas.');
        }
        try {
          if (NF.can('owner')) await NF.auth.updateAccount({ name, email });
          if (wantsPw) await NF.auth.changePassword(v['a-new'], v['a-old']);
        } catch (ex) { return err(ex.message || "L'enregistrement du compte a échoué."); }
        const oldM = NF.market(), newM = NF.market(v['s-market']);
        if (v['s-market'] !== NF.marketCode()) { // le pays de l'entreprise suit le pays d'activité tant qu'il n'a pas été personnalisé
          if (!s.company.country || s.company.country === oldM.name) s.company.country = newM.name;
          if (!s.company.city || s.company.city === oldM.city) s.company.city = newM.city;
        }
        Object.assign(s, { market: v['s-market'], timezone: v['s-timezone'], currency: v['s-currency'], fiscalStart: +v['s-fiscalStart'] || 1, vatEnabled: !!$('#s-vatEnabled').checked, vatDefault: NF.toNum(v['s-vatDefault']),
          modules: { ...s.modules, ...Object.fromEntries(['devis', 'avoir', 'proforma', 'commande', 'acompte', 'livraison', 'recu', 'solde', 'intervention', 'expenses', 'payments'].map(k => [k, !!v['m-' + k]])) } });
        await NF.data.saveSettings(s);
        NF.toast('Compte mis à jour.', 'ok'); NF.route();
      });
      NF.root.addEventListener('click', async e => {
        const a = e.target.closest('[data-act]'); if (!a) return;
        if (a.dataset.act === 'logout') NF.auth.logout();
        if (a.dataset.act === 'delete-account') {
          const ok = await NF.confirm('Supprimer le compte', 'Toutes les données de « ' + acc.name + ' » seront définitivement effacées.', { ok: 'Supprimer définitivement', danger: true, typeToConfirm: acc.name });
          if (!ok) return;
          await NF.backend.deleteAccount(acc);
          NF.backend.session.clear(); NF.backend.close(); NF.state = null;
          NF.toast('Compte supprimé.', 'ok'); location.hash = '#inscription';
        }
      });
    }
    if (tab === 'entreprise') {
      $('#co-logo').addEventListener('change', async e => {
        const file = e.target.files[0]; if (!file) return;
        try { co.logo = await shrinkImage(file); $('#logo-prev').innerHTML = logoPrev(co.logo); bindLogoDel(); }
        catch (ex) { NF.toast("Cette image n'a pas pu être lue.", 'bad'); }
      });
      const bindLogoDel = () => $('#logo-del')?.addEventListener('click', () => { co.logo = ''; $('#logo-prev').innerHTML = logoPrev(''); });
      bindLogoDel();
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const v = NF.formValues(form);
        if (!v['co-name'].trim()) { err('La raison sociale est obligatoire.'); $('#co-name').focus(); return; }
        if (v['co-email'] && !NF.validEmail(v['co-email'])) return err("L'adresse e-mail n'est pas valide.");
        Object.keys(co).forEach(k => { if ('co-' + k in v && k !== 'logo') co[k] = String(v['co-' + k]).trim(); });
        s.company = co;
        await save(s);
      });
    }
    if (tab === 'options') {
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const v = NF.formValues(form);
        Object.assign(s, { docLang: v['s-docLang'] || 'fr', paymentDays: Math.max(0, parseInt(v['s-paymentDays'], 10) || 0), quoteDays: Math.max(0, parseInt(v['s-quoteDays'], 10) || 0), defaultMethod: v['s-defaultMethod'], notes: v['s-notes'], terms: v['s-terms'] });
        await save(s);
      });
    }
    if (tab === 'impression') {
      const draw = () => { const host = $('#prev-wrap'); host.innerHTML = NF.renderPaper(sampleDoc(), { settings: liveSettings() }); host.firstElementChild.style.minHeight = ''; scalePaper(host, Math.min(0.62, (host.parentElement.clientWidth - 4) / 794)); };
      draw(); form.addEventListener('input', draw); form.addEventListener('change', draw);
      form.addEventListener('submit', async e => {
        e.preventDefault();
        Object.assign(s, liveSettings());
        await save(s);
      });
    }
    if (tab === 'numerotation') {
      const prev = () => {
        const v = NF.formValues(form);
        const tmp = { ...NF.state.settings, numberFormat: v['s-numberFormat'], prefixes: Object.fromEntries(Object.keys(NF.TYPES).map(t => [t, v['p-' + t]])) };
        const keep = NF.state.settings; NF.state.settings = tmp;
        $('#num-preview').textContent = 'Exemples : ' + ['facture', 'devis', 'avoir'].filter(NF.typeOn).map(t => NF.formatNumber(t, NF.today(), 1)).join(' · ');
        NF.state.settings = keep;
      };
      prev(); form.addEventListener('input', prev); form.addEventListener('change', prev);
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const v = NF.formValues(form);
        Object.assign(s, { numberFormat: v['s-numberFormat'], prefixes: Object.fromEntries(Object.keys(NF.TYPES).map(t => [t, (v['p-' + t] || '').trim().toUpperCase() || NF.state.settings.prefixes[t]])) });
        await save(s);
      });
    }
    if (tab === 'email' || tab === 'relances') {
      const isMail = tab === 'email';
      const sample = () => {
        const d = { ...sampleDoc(), dueDate: NF.addDays(NF.today(), isMail ? 30 : -12), issueDate: NF.addDays(NF.today(), isMail ? 0 : -42) };
        d.payments = []; return d;
      };
      const prev = () => {
        const v = NF.formValues(form), d = sample();
        const subj = NF.fillTemplate(v[isMail ? 's-emailSubject' : 's-remindSubject'], d), txt = NF.fillTemplate(v[isMail ? 's-emailBody' : 's-remindBody'], d);
        $('#mail-prev').innerHTML = '<strong>Objet : ' + esc(subj) + '</strong>\n\n' + esc(txt);
      };
      prev(); form.addEventListener('input', prev);
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const v = NF.formValues(form);
        if (isMail) Object.assign(s, { emailSubject: v['s-emailSubject'], emailBody: v['s-emailBody'] });
        else Object.assign(s, { remindSubject: v['s-remindSubject'], remindBody: v['s-remindBody'], remindAfter: Math.max(0, parseInt(v['s-remindAfter'], 10) || 0) });
        await save(s);
      });
    }
    if (tab === 'formats') {
      const thumbs = () => $$('[data-thumb]').forEach(el => { el.innerHTML = NF.renderPaper(sampleDoc(), { template: el.dataset.thumb }); const wrap = el.parentElement.clientWidth - 4; const k = Math.min(0.3, wrap / 794); scalePaper(el, k); el.style.height = Math.round(760 * k) + 'px'; });
      thumbs();
      form.addEventListener('change', e => { if (e.target.name === 's-template') { $$('.tpl').forEach(t => t.classList.toggle('on', t.dataset.tpl === e.target.value)); } });
      form.addEventListener('click', e => {
        const b = e.target.closest('[data-show]');
        if (b) NF.modal({ title: 'Aperçu — ' + NF.TEMPLATES.find(t => t[0] === b.dataset.show)[1], size: 'xl', body: '<div class="prev-modal">' + NF.renderPaper(sampleDoc(), { template: b.dataset.show }) + '</div>', onOpen: el => { const w = el.querySelector('.prev-modal'); const k = Math.min(1, (w.clientWidth - 8) / 794); scalePaper(w, k); } });
        if (e.target.closest('[data-show-letter]')) {
          const d = { ...sampleDoc(), dueDate: NF.addDays(NF.today(), -12), issueDate: NF.addDays(NF.today(), -42) };
          NF.modal({ title: 'Aperçu — lettre de relance', size: 'xl', body: '<div class="prev-modal">' + NF.renderReminderLetter(d, { template: s.template }) + '</div>', onOpen: el => { const w = el.querySelector('.prev-modal'); scalePaper(w, Math.min(1, (w.clientWidth - 8) / 794)); } });
        }
      });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        s.template = form.querySelector('input[name=s-template]:checked')?.value || 'classique';
        await save(s);
      });
    }
    if (tab === 'sauvegarde') {
      NF.root.addEventListener('click', async e => {
        const a = e.target.closest('[data-act]'); if (!a) return;
        if (a.dataset.act === 'export') { NF.data.saveSettings({ ...NF.state.settings, lastBackup: NF.today() }).catch(() => { }); NF.download('nosfacture-sauvegarde-' + acc.name + '-' + NF.today() + '.json', JSON.stringify(exportData(), null, 1), 'application/json'); }
        if (a.dataset.act === 'copy-json') NF.copyText(JSON.stringify(exportData()));
        if (a.dataset.act === 'demo') { a.disabled = true; await NF.loadDemo(); location.hash = '#tableau-de-bord'; }
        if (a.dataset.act === 'demo-del') { if (await NF.confirm('Supprimer la démonstration', 'Tous les éléments marqués « Démo » seront supprimés.', { ok: 'Supprimer', danger: true })) { await NF.removeDemo(); NF.route(); } }
      });
      $('#imp-file').addEventListener('change', async e => {
        const file = e.target.files[0]; if (!file) return;
        const ie = $('#imp-err'); ie.textContent = '';
        let data;
        try { data = JSON.parse(await file.text()); } catch (ex) { ie.textContent = "Ce fichier n'est pas une sauvegarde valide (JSON illisible)."; return; }
        const clean = validateImport(data);
        if (!clean) { ie.textContent = "Ce fichier n'est pas une sauvegarde de l'application."; return; }
        const replace = $('#imp-replace').checked;
        const counts = NF.COLLECTIONS.map(c => clean[c].length + ' ' + ({ documents: 'document(s)', contacts: 'contact(s)', products: 'produit(s)', expenses: 'dépense(s)' }[c])).join(', ');
        const ok = await NF.confirm('Importer la sauvegarde', (replace ? 'Vos données actuelles seront remplacées par : ' : 'Seront ajoutés ou mis à jour : ') + counts + (clean.settings ? ', ainsi que les paramètres de l\'entreprise.' : '.'), { ok: 'Importer', danger: replace });
        if (!ok) { e.target.value = ''; return; }
        NF.toast('Import en cours…');
        try {
          if (replace) for (const c of NF.COLLECTIONS) await NF.data.removeMany(c, NF.data.list(c).map(x => x.id));
          for (const c of NF.COLLECTIONS) if (clean[c].length) await NF.data.putMany(c, clean[c]);
          if (clean.settings) await NF.data.saveSettings({ ...NF.state.settings, ...clean.settings, company: { ...NF.state.settings.company, ...(clean.settings.company || {}) }, prefixes: { ...NF.state.settings.prefixes, ...(clean.settings.prefixes || {}) }, modules: { ...NF.state.settings.modules, ...(clean.settings.modules || {}) }, listColumns: { ...NF.state.settings.listColumns, ...(clean.settings.listColumns || {}) } });
          NF.toast('Import terminé.', 'ok'); location.hash = '#tableau-de-bord';
        } catch (ex) { console.error(ex); ie.textContent = "L'import s'est interrompu : une partie des données a pu être enregistrée."; }
      });
    }
  };

  const saveBar = () => '<p class="err" id="set-err" role="alert" style="margin-top:12px"></p><div class="sticky-save"><button class="btn pri" type="submit">' + icon('check') + 'Enregistrer les modifications</button></div>';
  const logoPrev = src => src ? '<img src="' + esc(src) + '" alt="Logo de l\'entreprise"><button type="button" class="btn sm danger" id="logo-del">' + icon('trash') + 'Retirer le logo</button>' : '<span class="muted">Aucun logo : le nom de l\'entreprise s\'affichera en tête des documents.</span>';
  async function save(s) {
    try { await NF.data.saveSettings(s); NF.toast('Paramètres enregistrés.', 'ok'); NF.route(); }
    catch (e) { NF.toast("Les paramètres n'ont pas pu être enregistrés.", 'bad'); }
  }

  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 480 / img.width, 200 / img.height);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        let out = c.toDataURL('image/png');
        if (out.length > 150000) {
          const c2 = document.createElement('canvas'); c2.width = c.width; c2.height = c.height;
          const g = c2.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c2.width, c2.height); g.drawImage(c, 0, 0);
          out = c2.toDataURL('image/jpeg', 0.85);
        }
        resolve(out);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }

  function exportData() {
    const a = NF.state.account;
    return { app: 'nosfacture', version: 1, exportedAt: new Date().toISOString(), account: { name: a.name, email: a.email }, settings: NF.state.settings, ...Object.fromEntries(NF.COLLECTIONS.map(c => [c, NF.data.list(c)])) };
  }
  function validateImport(d) {
    if (!d || typeof d !== 'object' || d.app !== 'nosfacture') return null;
    const okId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id);
    const out = {};
    for (const c of NF.COLLECTIONS) {
      const arr = Array.isArray(d[c]) ? d[c] : [];
      out[c] = arr.filter(x => x && typeof x === 'object' && !Array.isArray(x) && okId(x.id)).map(x => JSON.parse(JSON.stringify(x)));
    }
    out.documents = out.documents.filter(x => NF.TYPES[x.type] && Array.isArray(x.items)).map(x => ({ ...x, client: x.client || {}, payments: Array.isArray(x.payments) ? x.payments : [] }));
    out.contacts = out.contacts.filter(x => typeof x.name === 'string');
    out.products = out.products.filter(x => typeof x.name === 'string');
    out.expenses = out.expenses.filter(x => typeof x.date === 'string');
    if (d.settings && typeof d.settings === 'object') {
      const { dismissed, ...rest } = d.settings; void dismissed;
      out.settings = rest;
    }
    return out;
  }

  /* ---------- Démonstration ---------- */
  NF.hasDemo = () => NF.COLLECTIONS.some(c => NF.data.list(c).some(x => x.demo));
  NF.removeDemo = async function () {
    for (const c of NF.COLLECTIONS) await NF.data.removeMany(c, NF.data.list(c).filter(x => x.demo).map(x => x.id));
    NF.toast('Données de démonstration supprimées.', 'ok');
  };
  NF.loadDemo = async function () {
    NF.toast('Chargement de la démonstration…');
    const S = NF.state.settings, vat = S.vatEnabled ? S.vatDefault || 0 : 0;
    const mk = (o) => ({ id: NF.uid(), demo: true, ...o });
    // Les montants de la démonstration sont écrits en FCFA : on les convertit grossièrement dans la devise du compte
    const RATE = { XOF: 1, XAF: 1, GNF: 14.5, CDF: 4.9, MGA: 7.6, MRU: 0.065, MAD: 0.0165, DZD: 0.23, TND: 0.0052 }[S.currency] ?? 1;
    const sc = x => { const y = x * RATE; if (RATE === 1 || y <= 0) return x; const p = 10 ** Math.max(0, Math.floor(Math.log10(y)) - 1); return Math.max(1, Math.round(y / p) * p); };
    const MKT = NF.market(), pm = n => { const i = ['Orange Money', 'MTN MoMo', 'Moov Money', 'Wave'].indexOf(n); return i < 0 ? n : (MKT.money[i] || MKT.money[0]); };
    const contacts = [
      mk({ kind: 'client', name: 'Kouadio Bâtiment SARL', contactName: 'M. Kouadio', phone: '+225 07 11 22 33 44', email: 'contact@kouadio-batiment.example', address: 'Zone industrielle, lot 45', city: 'Yopougon', country: "Côte d'Ivoire", ncc: '2010457 K', rccm: 'CI-ABJ-2015-B-04521', notes: '' }),
      mk({ kind: 'client', name: 'Restaurant Le Baobab', contactName: 'Mme Traoré', phone: '+225 05 44 55 66 77', email: 'baobab@example.com', address: 'Boulevard Latrille', city: 'Cocody', country: "Côte d'Ivoire", ncc: '1834521 T', rccm: '', notes: '' }),
      mk({ kind: 'client', name: 'Aya Couture', contactName: 'Aya Koné', phone: '+225 01 23 45 67 89', email: '', address: 'Marché de Treichville', city: 'Abidjan', country: "Côte d'Ivoire", ncc: '', rccm: '', notes: 'Préfère être relancée par WhatsApp.' }),
      mk({ kind: 'client', name: 'Groupe Scolaire Les Palmiers', contactName: 'Le Directeur', phone: '+225 27 22 00 11 22', email: 'direction@lespalmiers.example', address: 'Riviera 3', city: 'Abidjan', country: "Côte d'Ivoire", ncc: '1956012 P', rccm: 'CI-ABJ-2009-B-11876', notes: '' }),
      mk({ kind: 'client', name: "Transports N'Guessan", contactName: "Yao N'Guessan", phone: '+225 07 98 76 54 32', email: 'nguessan.transports@example.com', address: 'Gare routière', city: 'Bouaké', country: "Côte d'Ivoire", ncc: '2103398 N', rccm: '', notes: '' }),
      mk({ kind: 'fournisseur', name: 'Ets Diallo & Frères', contactName: 'Ibrahim Diallo', phone: '+225 05 01 02 03 04', email: '', address: 'Adjamé, Rue 12', city: 'Abidjan', country: "Côte d'Ivoire", ncc: '', rccm: '', notes: '' }),
      mk({ kind: 'fournisseur', name: 'Imprimerie du Plateau', contactName: '', phone: '+225 27 20 30 40 50', email: '', address: 'Plateau', city: 'Abidjan', country: "Côte d'Ivoire", ncc: '', rccm: '', notes: '' }),
    ];
    contacts.forEach(c => { c.country = MKT.name; c.city = MKT.city; if (c.phone) c.phone = c.phone.replace('+225', MKT.dial); });
    const products = [
      mk({ name: 'Création de site web vitrine', code: 'WEB-01', kind: 'service', unit: 'forfait', price: 450000, vat, description: "Conception, intégration et mise en ligne d'un site de 5 pages." }),
      mk({ name: 'Maintenance informatique', code: 'MAINT', kind: 'service', unit: 'mois', price: 75000, vat, description: 'Contrat mensuel : interventions et mises à jour.' }),
      mk({ name: 'Formation bureautique', code: 'FORM-XL', kind: 'service', unit: 'jour', price: 120000, vat, description: 'Formation Excel et Word, jusqu\'à 8 participants.' }),
      mk({ name: 'Ordinateur portable 15 pouces', code: 'PC-15', kind: 'produit', unit: 'pièce', price: 385000, vat, description: '8 Go de RAM, SSD 256 Go.' }),
      mk({ name: "Cartouche d'encre noire", code: 'ENC-N', kind: 'produit', unit: 'pièce', price: 18500, vat, description: '' }),
      mk({ name: 'Hébergement web annuel', code: 'HEB-12', kind: 'service', unit: 'an', price: 60000, vat, description: 'Nom de domaine et hébergement pour un an.' }),
      mk({ name: 'Installation réseau Wi-Fi', code: 'NET-WIFI', kind: 'service', unit: 'forfait', price: 150000, vat, description: '' }),
      mk({ name: 'Rame de papier A4', code: 'PAP-A4', kind: 'produit', unit: 'paquet', price: 3500, vat, description: '500 feuilles, 80 g.' }),
    ];
    products.forEach(p => { p.price = sc(p.price); });
    // Les contacts et produits doivent exister pour la numérotation et les liens
    await NF.data.putMany('contacts', contacts);
    await NF.data.putMany('products', products);
    const cl = i => { const c = contacts[i]; return { clientId: c.id, client: { name: c.name, contactName: c.contactName, address: c.address, city: c.city, country: c.country, ncc: c.ncc, rccm: c.rccm, email: c.email, phone: c.phone } }; };
    const line = (pi, qty, discount = 0) => { const p = products[pi]; return { id: NF.uid(), productId: p.id, name: p.name, desc: p.description, qty, unit: p.unit, price: p.price, discount, vat: p.vat }; };
    const ago = n => NF.addDays(NF.today(), -n);
    const plan = [
      // [type, jours passés, client, lignes, payé ('full' | montant | 0), méthode, état devis]
      ['facture', 300, 0, [line(0, 1), line(5, 1)], 'full', 'Virement bancaire'],
      ['facture', 260, 3, [line(2, 3), line(7, 20)], 'full', 'Chèque'],
      ['facture', 220, 1, [line(6, 1), line(3, 2)], 'full', 'Orange Money'],
      ['facture', 180, 4, [line(1, 6, 10)], 'full', 'Wave'],
      ['facture', 140, 0, [line(3, 4), line(4, 6)], 'full', 'Virement bancaire'],
      ['facture', 100, 2, [line(0, 1, 15)], 200000, 'MTN MoMo'],
      ['facture', 75, 3, [line(1, 3), line(7, 40)], 'full', 'Espèces'],
      ['facture', 48, 4, [line(6, 1), line(3, 1)], 0, 'Virement bancaire'],
      ['facture', 30, 1, [line(2, 2)], 'full', 'Orange Money'],
      ['facture', 12, 0, [line(1, 1), line(4, 4)], 0, 'Wave'],
      ['facture', 2, 3, [line(5, 1), line(7, 10)], 0, 'Moov Money'],
      ['devis', 20, 4, [line(0, 1), line(5, 1), line(1, 12, 10)], 0, '', 'pending'],
      ['devis', 60, 1, [line(6, 1)], 0, '', 'accepted'],
      ['proforma', 8, 2, [line(3, 2), line(4, 2)], 0, 'Orange Money'],
      ['acompte', 58, 1, [{ ...line(6, 1), name: 'Acompte de 50 % : ' + products[6].name, price: Math.round(products[6].price / 2) }], 'full', 'Virement bancaire'],
      ['avoir', 20, 3, [line(7, 10)], 0, 'Espèces'],
      ['recu', 100, 2, [{ ...line(0, 1), name: 'Règlement partiel : ' + products[0].name, price: sc(200000), productId: '' }], 'full', 'MTN MoMo'],
      ['livraison', 45, 4, [line(6, 1), line(3, 1)], 0, ''],
    ];
    const docs = [];
    for (const [type, days, ci, items, paid, method, qs] of plan) {
      const issueDate = ago(days);
      const d = NF.newDoc(type, { ...cl(ci), items, issueDate, saleDate: issueDate, paymentMethod: pm(method), demo: true });
      d.dueDate = NF.TYPES[type].group === 'quote' ? NF.addDays(issueDate, 30) : NF.addDays(issueDate, 30);
      if (qs) d.status = qs;
      d.number = NF.nextNumber(type, issueDate);
      const t = NF.calc(d);
      if (paid === 'full') d.payments = [{ id: NF.uid(), date: NF.addDays(issueDate, 9), amount: t.ttc, method: pm(method) }];
      else if (paid) d.payments = [{ id: NF.uid(), date: NF.addDays(issueDate, 5), amount: sc(paid), method: pm(method) }];
      d.totals = NF.calc(d);
      d.createdAt = NF.parseDate(issueDate).getTime() + 9 * 3600000;
      NF.state.documents[d.id] = d; // pour la numérotation suivante
      docs.push(d);
    }
    // 30 factures supplémentaires : clients et prestations variés, payées, partielles ou impayées
    const more = [['Pharmacie Les Lagunes', 'Boulevard Latrille'], ['Ets Traoré & Fils', 'Marché principal'], ['Hôtel Le Baobab', 'Avenue du Commerce'], ['Boulangerie Délice du Nord', 'Quartier Commerce'], ['Cabinet Yao Conseil', 'Rue du Commerce'], ['Groupe Scolaire Les Étoiles', 'Centre-ville'], ['AgriSud Coopérative', 'Route de la côte'], ['Transports Diallo Express', 'Gare routière'], ['Salon Belle Époque', 'Rue 12'], ['Clinique Sainte-Marie', 'Zone 4'], ['Restaurant Chez Maman Awa', 'Angré'], ['Quincaillerie Ouattara', 'Sicogi'], ['Imprimerie Moderne CI', 'Zone 3'], ['Digital Wave SAS', 'Plateau']].map(([name, address], i) => mk({ kind: 'client', name, contactName: '', phone: MKT.dial + ' 07 ' + (10 + i * 5) + ' ' + (20 + i * 3) + ' ' + (30 + i * 4) + ' ' + (40 + i * 2), email: 'contact@' + name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 12) + '.example', address, city: MKT.city, country: MKT.name, ncc: String(1900000 + i * 7311) + ' ' + 'ABCDEFGHJK'[i % 10], rccm: '', notes: '' }));
    const cat = [['Identité visuelle (logo et charte)', 'forfait', 250000], ['Impression de flyers A5 (1000 ex.)', 'lot', 45000], ['Banderole 3 m × 1 m', 'pièce', 28000], ['Formation bureautique (2 jours)', 'jour', 150000], ['Câblage informatique', 'point', 12000], ['Imprimante multifonction', 'pièce', 165000], ['Onduleur 1000 VA', 'pièce', 72000], ['Audit comptable annuel', 'forfait', 500000], ['Tenue de comptabilité', 'mois', 90000], ['Déclaration fiscale annuelle', 'forfait', 120000], ['Gestion de campagne Facebook', 'mois', 140000], ['Shooting photo produits', 'demi-journée', 95000], ['Vidéo promotionnelle 60 s', 'forfait', 380000], ['Transport et livraison', 'forfait', 15000], ['Installation de caméras de surveillance', 'forfait', 280000], ['Contrat de support informatique', 'trimestre', 210000], ["Conception d'application mobile", 'forfait', 1200000], ['Consultation stratégique', 'heure', 25000], ['Climatisation split 12000 BTU', 'pièce', 295000]];
    const mprod = cat.map(([name, unit, price], i) => mk({ name, code: 'SRV-' + String(i + 1).padStart(2, '0'), kind: /pièce|lot/.test(unit) ? 'produit' : 'service', unit, price: sc(price), vat, description: '' }));
    await NF.data.putMany('contacts', more); await NF.data.putMany('products', mprod);
    const pay = ['Virement bancaire', 'Orange Money', 'Wave', 'MTN MoMo', 'Espèces', 'Chèque'];
    let sd = 7; const rnd = n => { sd = (sd * 9301 + 49297) % 233280; return Math.floor(sd / 233280 * n); };
    for (let i = 0; i < 30; i++) {
      const c = more[i % more.length], issueDate = ago(340 - i * 11), items = [], used = new Set();
      for (let n = 1 + rnd(4); items.length < n;) { const k = rnd(mprod.length); if (used.has(k)) continue; used.add(k); const p = mprod[k]; items.push({ id: NF.uid(), productId: p.id, name: p.name, desc: '', qty: /pièce|point|heure|mois|jour/.test(p.unit) ? 1 + rnd(6) : 1, unit: p.unit, price: p.price, discount: rnd(4) === 0 ? [5, 10, 15][rnd(3)] : 0, vat: p.vat }); }
      const method = pay[rnd(pay.length)];
      const d = NF.newDoc('facture', { clientId: c.id, client: { name: c.name, contactName: '', address: c.address, city: c.city, country: c.country, ncc: c.ncc, rccm: '', email: c.email, phone: c.phone }, items, issueDate, saleDate: issueDate, paymentMethod: pm(method), demo: true });
      d.dueDate = NF.addDays(issueDate, 30); d.number = NF.nextNumber('facture', issueDate);
      const t = NF.calc(d), r = rnd(10);
      if (r < 5) d.payments = [{ id: NF.uid(), date: NF.addDays(issueDate, 6), amount: t.ttc, method: pm(method) }];
      else if (r < 8) d.payments = [{ id: NF.uid(), date: NF.addDays(issueDate, 6), amount: Math.round(t.ttc * 0.4 / 1000) * 1000 || Math.round(t.ttc * 0.4), method: pm(method) }];
      d.totals = NF.calc(d); d.createdAt = NF.parseDate(issueDate).getTime() + 9 * 3600000;
      NF.state.documents[d.id] = d; docs.push(d);
    }
    contacts.push(...more); products.push(...mprod);
    await NF.data.putMany('documents', docs);
    const exp = (days, sup, category, description, amount, method, paid = true) => mk({ date: ago(days), number: '', supplierId: sup ? contacts[sup].id : '', supplier: sup ? contacts[sup].name : '', category, description, amount: sc(amount), vat: category === 'Loyer' || category === 'Salaires et charges' || category === 'Frais bancaires et Mobile Money' ? 0 : vat, paid, method: pm(method), currency: S.currency });
    const expenses = [
      exp(280, 5, 'Achats de marchandises', 'Ordinateurs portables (lot de 6)', 1650000, 'Virement bancaire'),
      exp(150, 5, 'Achats de marchandises', "Cartouches d'encre et papier", 180000, 'Espèces'),
      exp(90, 6, 'Marketing et publicité', 'Cartes de visite et flyers', 65000, 'Orange Money'),
      exp(60, 0, 'Loyer', 'Loyer du bureau', 250000, 'Virement bancaire'),
      exp(30, 0, 'Loyer', 'Loyer du bureau', 250000, 'Virement bancaire'),
      exp(25, 0, 'Téléphone et internet', 'Abonnement fibre', 35000, 'Wave'),
      exp(14, 0, 'Carburant', 'Déplacements clients', 42000, 'Espèces'),
      exp(5, 0, 'Frais bancaires et Mobile Money', 'Frais de retrait Mobile Money', 6500, 'Orange Money'),
      exp(3, 5, 'Achats de marchandises', 'Routeurs Wi-Fi', 210000, 'Virement bancaire', false),
    ];
    await NF.data.putMany('expenses', expenses);
    NF.toast('Démonstration chargée : ' + docs.length + ' documents, ' + contacts.length + ' contacts, ' + products.length + ' produits.', 'ok');
  };
}
