/* Générateur de facture — relevé de compte client, prise en main, aide */
{
  const NF = window.NF;
  const { esc, icon } = NF;
  const docTotals = d => d.totals || NF.calc(d);

  /* ---------- Relevé de compte client ---------- */
  function releveData(c) {
    const docs = NF.data.list('documents')
      .filter(d => d.clientId === c.id && d.status !== 'cancelled' && !d.test && (NF.SALES_TYPES.includes(d.type) || d.type === 'avoir'))
      .sort((a, b) => a.issueDate.localeCompare(b.issueDate));
    const cur = NF.state.settings.currency;
    const rows = docs.map(d => {
      const t = docTotals(d), neg = d.type === 'avoir';
      const total = neg ? -t.ttc : t.ttc;
      const paid = neg ? 0 : Math.max(0, t.ttc - t.rest);
      return { d, total, paid, rest: neg ? 0 : t.rest };
    });
    const sum = k => rows.reduce((a, r) => a + r[k], 0);
    return { rows, cur, total: sum('total'), paid: sum('paid'), rest: sum('rest') };
  }
  function releveHtml(c) {
    const s = NF.state.settings, co = s.company, r = releveData(c), today = NF.fdate(new Date().toISOString().slice(0, 10));
    const coName = co.name || NF.state.account.name;
    const legal = [co.legalForm, co.capital && 'au capital de ' + co.capital, co.rccm && NF.regShort() + ' ' + co.rccm, co.ncc && NF.taxShort() + ' ' + co.ncc, co.address, co.city].filter(Boolean).join(' · ');
    const pay = [co.mobileMoney && 'Mobile Money : ' + co.mobileMoney, (co.bank || co.iban) && 'Banque : ' + [co.bank, co.iban].filter(Boolean).join(' — ')].filter(Boolean);
    const late = r.rows.filter(x => x.rest > 0 && x.d.dueDate && x.d.dueDate < new Date().toISOString().slice(0, 10));
    return '<article class="paper t-classique releve" style="--dc:' + esc(s.docColor || '#0b6b8a') + '">' +
      '<div class="p-head"><div>' + (co.logo ? '<div class="p-logo"><img src="' + esc(co.logo) + '" alt=""></div>' : '<div class="p-co">' + esc(coName) + '</div>') + '</div>' +
      '<div class="p-title"><h2>Relevé de compte</h2><table><tr><td>Date</td><td>' + today + '</td></tr></table></div></div>' +
      '<div class="p-parties"><div class="p-box"><h4>Émetteur</h4><p class="nm">' + esc(coName) + '</p><p>' + esc([co.address, co.city].filter(Boolean).join(', ')) + '</p>' + (co.phone ? '<p>Tél. : ' + esc(co.phone) + '</p>' : '') + '</div>' +
      '<div class="p-box client"><h4>Client</h4><p class="nm">' + esc(c.name) + '</p><p>' + esc([c.address, c.city].filter(Boolean).join(', ')) + '</p>' + (c.phone ? '<p>Tél. : ' + esc(c.phone) + '</p>' : '') + '</div></div>' +
      '<table class="p-lines"><thead><tr><th>Date</th><th>Document</th><th>Échéance</th><th class="r">Montant</th><th class="r">Réglé</th><th class="r">Reste dû</th></tr></thead><tbody>' +
      (r.rows.length ? r.rows.map(x => '<tr><td>' + NF.fdate(x.d.issueDate) + '</td><td>' + esc(NF.TYPES[x.d.type].label + ' ' + x.d.number) + '</td><td>' + (x.d.dueDate ? NF.fdate(x.d.dueDate) : '') + '</td>' +
        '<td class="r">' + NF.money(x.total, x.d.currency) + '</td><td class="r">' + (x.paid ? NF.money(x.paid, x.d.currency) : '') + '</td><td class="r">' + (x.rest ? NF.money(x.rest, x.d.currency) : '') + '</td></tr>').join('')
        : '<tr><td colspan="6" style="text-align:center;padding:20px">Aucun document facturé.</td></tr>') + '</tbody></table>' +
      '<div class="p-sum"><table class="p-tot"><tr><td>Total facturé</td><td class="r">' + NF.money(r.total, r.cur) + '</td></tr><tr><td>Total réglé</td><td class="r">' + NF.money(r.paid, r.cur) + '</td></tr>' +
      '<tr class="g"><td>Solde à payer</td><td class="r">' + NF.money(r.rest, r.cur) + '</td></tr></table></div>' +
      (late.length ? '<div class="p-words"><strong>Attention :</strong> ' + late.length + ' facture' + (late.length > 1 ? 's sont échues' : ' est échue') + '. Merci de régulariser dans les meilleurs délais.</div>' : '') +
      (pay.length ? '<div class="p-info"><h4>Règlement</h4><p>' + pay.map(esc).join('<br>') + '</p></div>' : '') +
      (legal ? '<div class="p-foot">' + esc(legal) + '</div>' : '') + '</article>';
  }
  NF.releveHtml = releveHtml;

  NF.views.releve = function (id) {
    const c = NF.data.get('contacts', id);
    if (!c) return NF.views.notFound();
    const r = releveData(c);
    const phone = (c.mobile || c.phone || '').replace(/\D/g, '');
    const msg = 'Bonjour ' + (c.contactName || c.name) + ', veuillez trouver votre relevé de compte : solde à payer ' + NF.money(r.rest, r.cur) + '. Cordialement, ' + (NF.state.settings.company.name || NF.state.account.name);
    NF.render('<a class="crumb" href="#contact-' + c.id + '">' + icon('back') + esc(c.name) + '</a>' +
      '<div class="page-head"><h1>Relevé de compte</h1><div class="actions">' +
      '<button class="btn" data-act="print">' + icon('print') + 'Imprimer</button>' +
      '<button class="btn" data-act="pdf">' + icon('download') + 'Télécharger le PDF</button>' +
      '<a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/' + (phone.length >= 8 ? phone : '') + '?text=' + encodeURIComponent(msg) + '">' + icon('send') + 'WhatsApp</a></div></div>' +
      '<div class="paper-wrap releve-wrap" id="paper-wrap">' + releveHtml(c) + '</div>', 'contacts');
    NF.fitPaper && NF.fitPaper();
    NF.root.addEventListener('click', async e => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'print') window.print();
      if (a.dataset.act === 'pdf') {
        try { NF.toast('Préparation du PDF…'); await NF.download('Releve_' + c.name.replace(/[^\w]+/g, '_') + '.pdf', await NF.htmlToPdf(releveHtml(c)), 'application/pdf'); }
        catch (err) { NF.toast('Impossible de générer le PDF : ' + (err.message || err), 'bad'); }
      }
    });
  };

  /* ---------- Prise en main ---------- */
  NF.onboardingSteps = function () {
    const s = NF.state.settings, co = s.company, docs = NF.data.list('documents').filter(d => !d.demo);
    return [
      ['Renseigner mon entreprise', "Raison sociale, adresse, téléphone : ils apparaissent sur chaque document.", !!(co.name && (co.address || co.phone)), '#parametres-entreprise', 'Compléter'],
      ['Ajouter mon logo', 'Un logo rend vos factures plus professionnelles.', !!co.logo, '#parametres-entreprise', 'Ajouter'],
      ['Mentions légales et fiscales', NF.taxShort() + ' et ' + NF.regShort() + ' : obligatoires sur vos factures.', !!(co.ncc && co.rccm), '#parametres-entreprise', 'Renseigner'],
      ['Moyens de paiement', 'Mobile Money ou coordonnées bancaires, imprimés sur vos factures.', !!(co.mobileMoney || co.iban), '#parametres-entreprise', 'Renseigner'],
      ['Choisir un modèle de facture', 'Plus de 18 modèles disponibles, avec votre couleur.', !!s.template && s.template !== 'classique', '#parametres-impression', 'Choisir'],
      ['Créer mon premier client', 'Ajoutez un client pour préparer ses documents en un clic.', NF.data.list('contacts').some(c => !c.demo), '#nouveau-contact', 'Ajouter'],
      ['Ajouter un produit ou service', 'Réutilisez vos prix à chaque facture.', NF.data.list('products').some(p => !p.demo), '#produits', 'Ajouter'],
      ['Émettre ma première facture', 'Préparez, enregistrez puis envoyez-la par WhatsApp ou e-mail.', docs.some(d => d.type === 'facture'), '#nouvelle-facture', 'Créer'],
      ['Sauvegarder mes données', 'Exportez régulièrement une copie de sauvegarde.', !!NF.state.settings.lastBackup, '#parametres-sauvegarde', 'Sauvegarder'],
    ];
  };
  NF.views.onboarding = function () {
    const st = NF.onboardingSteps(), done = st.filter(x => x[2]).length, pct = Math.round(done / st.length * 100);
    NF.render('<div class="page-head"><h1>Prise en main</h1></div>' +
      '<div class="card ob-top"><div><h2>' + (done === st.length ? 'Bravo, votre espace est prêt !' : 'Configurez votre application en quelques minutes') + '</h2><p class="muted">' + done + ' étape' + (done > 1 ? 's' : '') + ' sur ' + st.length + ' terminée' + (done > 1 ? 's' : '') + '</p></div>' +
      '<div class="ob-bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><span style="width:' + pct + '%"></span></div><strong class="ob-pct">' + pct + ' %</strong></div>' +
      '<ol class="ob-list">' + st.map(([t, d, ok, href, cta], i) => '<li class="' + (ok ? 'ok' : '') + '"><span class="ob-n">' + (ok ? icon('check') : i + 1) + '</span><div><h3>' + esc(t) + '</h3><p class="muted">' + esc(d) + '</p></div>' +
        (ok ? '<span class="badge">Fait</span>' : '<a class="btn' + (i === st.findIndex(x => !x[2]) ? ' pri' : '') + '" href="' + href + '">' + esc(cta) + '</a>') + '</li>').join('') + '</ol>', 'parametres');
  };

  /* ---------- Aide ---------- */
  const FAQ = [
    ['Comment créer une facture ?', 'Menu Ventes → Nouvelle facture. Choisissez le client, ajoutez vos lignes (produit, quantité, prix), puis « Sauvegarder et afficher ». Le montant en lettres est ajouté automatiquement.'],
    ['Comment envoyer une facture par WhatsApp ?', "Ouvrez la facture, cliquez sur Envoyer : téléchargez le PDF puis envoyez-le avec le message prérempli via le bouton WhatsApp."],
    ['Comment encaisser un paiement Mobile Money ?', 'Dans la facture, utilisez le bouton d\'état (Payée ▾) ou ajoutez un règlement en indiquant Orange Money, MTN MoMo, Moov Money ou Wave. Le reste à payer est mis à jour.'],
    ['Quelle différence entre devis, proforma et bon de commande ?', "Le devis est une offre de prix. La proforma sert de justificatif avant paiement (douane, banque). Le bon de commande confirme la commande du client. Chacun peut être converti en facture depuis « Créer / Plus »."],
    ['Comment facturer un acompte puis le solde ?', "Depuis un devis ou une commande : Créer / Plus → Facture d'acompte (pourcentage au choix). Ensuite, Créer / Plus → Facture de solde déduit automatiquement les acomptes déjà facturés."],
    ['Comment changer le modèle ou la couleur de mes factures ?', "Mon compte → Modèles et impression : plus de 18 modèles avec aperçu, choix de la couleur et du logo."],
    ['Où trouver le relevé de compte d\'un client ?', "Ouvrez la fiche du client puis « Relevé de compte » : imprimable, téléchargeable en PDF et envoyable par WhatsApp pour relancer."],
    ['Mes données sont-elles sauvegardées ?', "Elles sont enregistrées dans votre espace. Faites aussi une copie régulière : Mon compte → Sauvegarde (export téléchargeable, et restauration)."],
    ['Puis-je utiliser l\'application sans connexion Internet ?', 'La version fichier unique (fichier HTML) fonctionne hors ligne, les données restant dans votre navigateur. Pensez à les sauvegarder.'],
  ];
  NF.views.help = function () {
    const c = NF.state.settings.company;
    NF.render('<div class="page-head"><h1>Aide</h1><div class="actions"><a class="btn" href="#documentation">' + icon('file') + 'Documentation</a><a class="btn pri" href="#prise-en-main">' + icon('check') + 'Prise en main</a></div></div>' +
      '<div class="card"><h2>Questions fréquentes</h2><div class="faq">' + FAQ.map(([q, a]) => '<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>').join('') + '</div></div>' +
      '<div class="card"><h2>Raccourcis utiles</h2><div class="help-links">' +
      [['#nouvelle-facture', 'Nouvelle facture'], ['#nouveau-devis', 'Nouveau devis'], ['#nouveau-contact', 'Nouveau contact'], ['#rapports-impayes', 'Impayés et relances'], ['#parametres-sauvegarde', 'Sauvegarde et import'], ['#parametres-impression', 'Modèles et impression']]
        .map(([h, l]) => '<a class="btn" href="' + h + '">' + esc(l) + '</a>').join('') + '</div></div>' +
      '<p class="muted small">Votre compte : ' + esc(NF.state.account.email || '') + (c.name ? ' · ' + esc(c.name) : '') + '</p>', 'parametres');
  };
}
