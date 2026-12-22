/* Générateur de facture — comptabilité simplifiée (journal, grand livre, balance, résultat, bilan)
   Les écritures sont calculées à la volée à partir des factures, avoirs, règlements et dépenses : rien n'est stocké en double. */
{
  const NF = window.NF;
  const { $, esc, icon } = NF;

  // Plan comptable simplifié, inspiré du SYSCOHADA (à faire valider par votre comptable)
  const ACCOUNTS = {
    '244': 'Matériel et équipement', '401': 'Fournisseurs', '411': 'Clients', '4431': 'TVA facturée (collectée)', '4452': 'TVA récupérable sur achats',
    '521': 'Banque', '571': 'Caisse', '585': 'Mobile Money',
    '601': 'Achats de marchandises', '604': 'Fournitures de bureau', '605': 'Eau, électricité, carburant', '61': 'Transports', '621': 'Sous-traitance',
    '622': 'Loyers', '624': 'Entretien et réparations', '627': 'Publicité et marketing', '628': 'Téléphone et internet', '631': 'Frais bancaires et Mobile Money',
    '64': 'Impôts et taxes', '66': 'Charges de personnel', '658': 'Charges diverses', '701': 'Ventes de marchandises et services',
  };
  const CAT_ACC = {
    'Achats de marchandises': '601', 'Loyer': '622', 'Salaires et charges': '66', 'Transport et déplacements': '61', 'Carburant': '605', 'Électricité et eau': '605',
    'Téléphone et internet': '628', 'Fournitures de bureau': '604', 'Matériel et équipement': '244', 'Marketing et publicité': '627',
    'Frais bancaires et Mobile Money': '631', 'Impôts et taxes': '64', 'Sous-traitance': '621', 'Entretien et réparations': '624', 'Autres': '658',
  };
  const JOURNALS = { VT: 'Ventes', AC: 'Achats', CA: 'Caisse', BQ: 'Banque', MM: 'Mobile Money' };
  const treasury = method => {
    const t = String(method || '').toLowerCase();
    if (!t || /esp[eè]ces|cash|liquide/.test(t)) return ['571', 'CA'];
    if (/mobile|orange|mtn|moov|wave|money|momo|airtel/.test(t)) return ['585', 'MM'];
    return ['521', 'BQ'];
  };
  NF.accountName = n => ACCOUNTS[n] || (n + '');

  /* Toutes les écritures de l'entreprise : [{date, journal, piece, label, ref, lines:[{acc, d, c}]}] */
  NF.accountingEntries = function () {
    const s = NF.state.settings, cur = s.currency, R = x => NF.round(x, NF.cur(cur).dec), out = [];
    const add = (date, journal, piece, label, ref, lines) => {
      lines = lines.map(l => ({ acc: l.acc, d: R(l.d || 0), c: R(l.c || 0) })).filter(l => l.d || l.c);
      if (lines.length) out.push({ date, journal, piece, label, ref, lines });
    };
    NF.data.list('documents').filter(d => d.status !== 'cancelled' && !d.test && d.currency === cur && (NF.SALES_TYPES.includes(d.type) || d.type === 'avoir')).forEach(d => {
      const t = d.totals || NF.calc(d), k = d.type === 'avoir' ? -1 : 1, who = d.client?.name || '';
      const L = [{ acc: '411', d: Math.max(0, k * t.ttc), c: Math.max(0, -k * t.ttc) }, { acc: '701', d: Math.max(0, -k * t.ht), c: Math.max(0, k * t.ht) }];
      if (t.tva) L.push({ acc: '4431', d: Math.max(0, -k * t.tva), c: Math.max(0, k * t.tva) });
      add(d.issueDate, 'VT', d.number, (d.type === 'avoir' ? 'Avoir ' : 'Facture ') + who, d.id, L);
      (d.payments || []).forEach(p => {
        const [acc, j] = treasury(p.method), a = NF.toNum(p.amount);
        add(p.date || d.issueDate, j, d.number, (d.type === 'avoir' ? 'Remboursement ' : 'Règlement ') + who, d.id,
          d.type === 'avoir' ? [{ acc: '411', d: a }, { acc, c: a }] : [{ acc, d: a }, { acc: '411', c: a }]);
      });
    });
    NF.data.list('expenses').filter(x => (x.currency || cur) === cur).forEach(x => {
      const t = NF.expenseTotals(x), acc = CAT_ACC[x.category] || '658', label = (x.supplier || 'Fournisseur') + (x.description ? ' — ' + x.description : '');
      const L = [{ acc, d: t.ht }, { acc: '401', c: t.ttc }]; if (t.tva) L.splice(1, 0, { acc: '4452', d: t.tva });
      add(x.date, 'AC', x.number || '', label, x.id, L);
      if (x.paid) { const [a2, j] = treasury(x.method); add(x.date, j, x.number || '', 'Paiement ' + (x.supplier || 'fournisseur'), x.id, [{ acc: '401', d: t.ttc }, { acc: a2, c: t.ttc }]); }
    });
    return out.sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.journal.localeCompare(b.journal) || String(a.piece).localeCompare(String(b.piece)));
  };

  // Soldes par compte jusqu'à une date (ou sur une période)
  const balances = (entries, from, to) => {
    const m = {};
    entries.forEach(e => { if ((from && e.date < from) || (to && e.date > to)) return; e.lines.forEach(l => { const a = m[l.acc] = m[l.acc] || { acc: l.acc, d: 0, c: 0 }; a.d += l.d; a.c += l.c; }); });
    return Object.values(m).sort((a, b) => a.acc.localeCompare(b.acc, 'fr', { numeric: true }));
  };
  NF.accountingBalances = balances;

  const TABS = [['journal', 'Journal'], ['grandlivre', 'Grand livre'], ['balance', 'Balance'], ['resultat', 'Compte de résultat'], ['bilan', 'Bilan simplifié']];

  NF.views.accounting = function (tab) {
    const s = NF.state.settings, cur = s.currency, m = v => NF.money(v, cur), R = x => NF.round(x, NF.cur(cur).dec);
    const entries = NF.accountingEntries();
    const years = [...new Set([new Date().getFullYear(), ...entries.map(e => +String(e.date).slice(0, 4))])].filter(Boolean).sort((a, b) => b - a);
    const year = NF.accYear && years.includes(NF.accYear) ? NF.accYear : years[0];
    const from = year + '-01-01', to = year + '-12-31', inYear = entries.filter(e => e.date >= from && e.date <= to);
    const st = NF.accState = NF.accState || { journal: '', acc: '' };
    let body = '', csv = null;
    const cell = v => v ? m(v) : '';

    if (tab === 'journal') {
      const list = inYear.filter(e => !st.journal || e.journal === st.journal);
      const rows = []; list.forEach(e => e.lines.forEach((l, i) => rows.push([NF.fdate(e.date), e.journal, e.piece, e.label, l.acc, NF.accountName(l.acc), l.d, l.c, i === 0])));
      const td = rows.reduce((a, r) => a + r[6], 0), tc = rows.reduce((a, r) => a + r[7], 0);
      body = '<div class="card"><div class="toolbar"><select id="ac-journal" aria-label="Journal"><option value="">Tous les journaux</option>' + Object.entries(JOURNALS).map(([k, l]) => '<option value="' + k + '"' + (st.journal === k ? ' selected' : '') + '>' + k + ' — ' + l + '</option>').join('') + '</select></div>' +
        (rows.length ? '<div class="scroll"><table class="tbl stack"><thead><tr><th>Date</th><th>Jnl</th><th>Pièce</th><th>Libellé</th><th>Compte</th><th class="num">Débit</th><th class="num">Crédit</th></tr></thead><tbody>' +
          rows.map(r => '<tr><td>' + (r[8] ? r[0] : '') + '</td><td>' + (r[8] ? r[1] : '') + '</td><td>' + (r[8] ? esc(r[2]) : '') + '</td><td>' + (r[8] ? esc(r[3]) : '') + '</td><td>' + r[4] + ' ' + esc(r[5]) + '</td><td class="num">' + cell(r[6]) + '</td><td class="num">' + cell(r[7]) + '</td></tr>').join('') +
          '</tbody><tfoot><tr><td colspan="5">Total</td><td class="num">' + m(td) + '</td><td class="num">' + m(tc) + '</td></tr></tfoot></table></div>' : '<div class="empty"><p>Aucune écriture en ' + year + '. Les écritures sont créées automatiquement par vos factures, avoirs, règlements et dépenses.</p></div>') + '</div>';
      csv = [['Date', 'Journal', 'Pièce', 'Libellé', 'Compte', 'Intitulé', 'Débit', 'Crédit'], rows.map(r => [r[0], r[1], r[2], r[3], r[4], r[5], NF.csvNum(r[6], 2), NF.csvNum(r[7], 2)])];
    }

    if (tab === 'grandlivre') {
      const all = balances(entries).map(b => b.acc), accs = all.length ? all : [];
      if (!st.acc || !accs.includes(st.acc)) st.acc = accs[0] || '';
      const open = balances(entries, null, NF.addDays(from, -1)).find(b => b.acc === st.acc);
      let run = open ? open.d - open.c : 0;
      const rows = []; inYear.forEach(e => e.lines.forEach(l => { if (l.acc === st.acc) { run += l.d - l.c; rows.push([NF.fdate(e.date), e.journal, e.piece, e.label, l.d, l.c, run]); } }));
      body = '<div class="card"><div class="toolbar"><select id="ac-acc" aria-label="Compte">' + accs.map(a => '<option value="' + a + '"' + (st.acc === a ? ' selected' : '') + '>' + a + ' — ' + esc(NF.accountName(a)) + '</option>').join('') + '</select></div>' +
        (accs.length ? '<div class="scroll"><table class="tbl stack"><thead><tr><th>Date</th><th>Jnl</th><th>Pièce</th><th>Libellé</th><th class="num">Débit</th><th class="num">Crédit</th><th class="num">Solde</th></tr></thead><tbody>' +
          (open && (open.d - open.c) ? '<tr><td colspan="6"><em>Report des exercices précédents</em></td><td class="num">' + m(open.d - open.c) + '</td></tr>' : '') +
          rows.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td><td class="num">' + cell(r[4]) + '</td><td class="num">' + cell(r[5]) + '</td><td class="num">' + m(r[6]) + '</td></tr>').join('') +
          '</tbody></table></div><p class="small muted">Solde positif = débiteur, négatif = créditeur.</p>' : '<div class="empty"><p>Aucune écriture.</p></div>') + '</div>';
      csv = [['Date', 'Journal', 'Pièce', 'Libellé', 'Débit', 'Crédit', 'Solde'], rows.map(r => [r[0], r[1], r[2], r[3], NF.csvNum(r[4], 2), NF.csvNum(r[5], 2), NF.csvNum(r[6], 2)])];
    }

    if (tab === 'balance') {
      const rows = balances(entries, null, to), td = rows.reduce((a, r) => a + r.d, 0), tc = rows.reduce((a, r) => a + r.c, 0);
      body = '<div class="card"><p class="muted small" style="margin-top:0">Cumul de toutes les écritures jusqu\'au 31/12/' + year + '.</p>' + (rows.length ? '<div class="scroll"><table class="tbl stack"><thead><tr><th>Compte</th><th class="num">Total débit</th><th class="num">Total crédit</th><th class="num">Solde débiteur</th><th class="num">Solde créditeur</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + r.acc + ' — ' + esc(NF.accountName(r.acc)) + '</td><td class="num">' + m(r.d) + '</td><td class="num">' + m(r.c) + '</td><td class="num">' + cell(R(Math.max(0, r.d - r.c))) + '</td><td class="num">' + cell(R(Math.max(0, r.c - r.d))) + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td>Total</td><td class="num">' + m(td) + '</td><td class="num">' + m(tc) + '</td><td class="num">' + m(rows.reduce((a, r) => a + Math.max(0, r.d - r.c), 0)) + '</td><td class="num">' + m(rows.reduce((a, r) => a + Math.max(0, r.c - r.d), 0)) + '</td></tr></tfoot></table></div>' +
        '<p class="small" style="color:' + (Math.abs(td - tc) < 1 ? 'var(--ok,#0a7a3d)' : 'var(--bad)') + '">' + (Math.abs(td - tc) < 1 ? '✔ Total débit = total crédit : la comptabilité est équilibrée.' : '⚠ Écart de ' + m(td - tc) + ' entre débit et crédit.') + '</p>' : '<div class="empty"><p>Aucune écriture.</p></div>') + '</div>';
      csv = [['Compte', 'Intitulé', 'Débit', 'Crédit', 'Solde débiteur', 'Solde créditeur'], rows.map(r => [r.acc, NF.accountName(r.acc), NF.csvNum(r.d, 2), NF.csvNum(r.c, 2), NF.csvNum(Math.max(0, r.d - r.c), 2), NF.csvNum(Math.max(0, r.c - r.d), 2)])];
    }

    if (tab === 'resultat') {
      const rows = balances(entries, from, to), prod = rows.filter(r => r.acc[0] === '7').map(r => ({ ...r, v: R(r.c - r.d) })), chg = rows.filter(r => r.acc[0] === '6').map(r => ({ ...r, v: R(r.d - r.c) }));
      const tp = prod.reduce((a, r) => a + r.v, 0), tch = chg.reduce((a, r) => a + r.v, 0), res = R(tp - tch);
      const tbl = (title, list, tot) => '<div class="card"><h2>' + title + '</h2>' + (list.length ? '<table class="tbl"><tbody>' + list.map(r => '<tr><td>' + r.acc + ' — ' + esc(NF.accountName(r.acc)) + '</td><td class="num">' + m(r.v) + '</td></tr>').join('') + '</tbody><tfoot><tr><td>Total</td><td class="num">' + m(tot) + '</td></tr></tfoot></table>' : '<p class="muted">Aucune écriture.</p>') + '</div>';
      body = '<div class="card"><h2 style="color:' + (res < 0 ? 'var(--bad)' : 'inherit') + '">' + (res >= 0 ? 'Bénéfice' : 'Perte') + ' de ' + year + ' : ' + m(Math.abs(res)) + '</h2><p class="muted small" style="margin:0">Produits hors taxes moins charges hors TVA récupérable. Le matériel acheté est traité comme un bien durable et non comme une charge ; les amortissements ne sont pas calculés.</p></div>' +
        '<div class="dash">' + tbl('Produits (classe 7)', prod, tp) + tbl('Charges (classe 6)', chg, tch) + '</div>';
      csv = [['Type', 'Compte', 'Intitulé', 'Montant'], [...prod.map(r => ['Produit', r.acc, NF.accountName(r.acc), NF.csvNum(r.v, 2)]), ...chg.map(r => ['Charge', r.acc, NF.accountName(r.acc), NF.csvNum(r.v, 2)]), ['Résultat', '', '', NF.csvNum(res, 2)]]];
    }

    if (tab === 'bilan') {
      const rows = balances(entries, null, to), A = [], P = [];
      const ASSET = n => /^(2|411|4452|5)/.test(n);
      rows.filter(r => r.acc[0] !== '6' && r.acc[0] !== '7').forEach(r => {
        const bal = R(r.d - r.c), label = r.acc + ' — ' + NF.accountName(r.acc);
        if (ASSET(r.acc)) (bal >= 0 ? A : P).push({ label: bal >= 0 ? label : label + ' (créditeur)', v: Math.abs(bal) });
        else (bal <= 0 ? P : A).push({ label: bal <= 0 ? label : label + ' (débiteur)', v: Math.abs(bal) });
      });
      const res = R(rows.filter(r => r.acc[0] === '7').reduce((a, r) => a + r.c - r.d, 0) - rows.filter(r => r.acc[0] === '6').reduce((a, r) => a + r.d - r.c, 0));
      if (res >= 0) P.push({ label: 'Résultat cumulé (bénéfice)', v: res }); else A.push({ label: 'Résultat cumulé (perte)', v: -res });
      const ta = R(A.reduce((a, r) => a + r.v, 0)), tp = R(P.reduce((a, r) => a + r.v, 0));
      const side = (title, list, tot) => '<div class="card"><h2>' + title + '</h2>' + (list.length ? '<table class="tbl"><tbody>' + list.map(r => '<tr><td>' + esc(r.label) + '</td><td class="num">' + m(r.v) + '</td></tr>').join('') + '</tbody><tfoot><tr><td>Total ' + title.toLowerCase() + '</td><td class="num">' + m(tot) + '</td></tr></tfoot></table>' : '<p class="muted">Rien à afficher.</p>') + '</div>';
      body = '<div class="card"><p class="muted small" style="margin:0">Situation au 31/12/' + year + ', construite uniquement à partir de vos factures, règlements et dépenses. <strong>Ce n\'est pas un bilan légal</strong> : le capital, les emprunts, les stocks, les amortissements et les soldes d\'ouverture ne sont pas gérés. Faites établir vos états financiers par un comptable.</p></div>' +
        '<div class="dash">' + side('Actif', A, ta) + side('Passif', P, tp) + '</div>' +
        '<p class="small" style="color:' + (Math.abs(ta - tp) < 1 ? 'var(--ok,#0a7a3d)' : 'var(--bad)') + '">' + (Math.abs(ta - tp) < 1 ? '✔ Actif = passif : la situation est équilibrée.' : '⚠ Écart de ' + m(ta - tp) + ' entre actif et passif.') + '</p>';
      csv = [['Côté', 'Libellé', 'Montant'], [...A.map(r => ['Actif', r.label, NF.csvNum(r.v, 2)]), ...P.map(r => ['Passif', r.label, NF.csvNum(r.v, 2)])]];
    }

    NF.render('<div class="page-head"><h1>Comptabilité</h1><div class="actions"><label class="sr" for="ac-year">Année</label><select id="ac-year" style="width:auto">' + years.map(y => '<option' + (y === year ? ' selected' : '') + '>' + y + '</option>').join('') + '</select>' +
      '<button class="btn" data-act="csv">' + icon('download') + 'Exporter en CSV</button></div></div>' +
      '<nav class="tabs" aria-label="Comptabilité">' + TABS.map(([k, l]) => '<a href="#comptabilite-' + k + '" class="' + (k === tab ? 'on' : '') + '">' + l + '</a>').join('') + '</nav>' +
      '<div class="stack-gap">' + body + '</div>' +
      '<p class="small muted" style="margin-top:16px">Comptabilité simplifiée générée automatiquement (plan inspiré du SYSCOHADA) en ' + esc(NF.cur(cur).label) + '. Elle ne remplace pas la tenue des comptes par un professionnel.</p>', 'rapports');
    $('#ac-year').addEventListener('change', e => { NF.accYear = +e.target.value; NF.route(); });
    $('#ac-journal')?.addEventListener('change', e => { st.journal = e.target.value; NF.route(); });
    $('#ac-acc')?.addEventListener('change', e => { st.acc = e.target.value; NF.route(); });
    NF.root.addEventListener('click', e => { if (e.target.closest('[data-act=csv]') && csv) NF.download('comptabilite-' + tab + '-' + year + '.csv', NF.csv(csv[0], csv[1]), 'text/csv;charset=utf-8'); });
  };
}
