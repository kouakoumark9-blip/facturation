/* Générateur de facture — rapports */
{
  const NF = window.NF;
  const { $, esc, icon } = NF;
  const docTotals = d => d.totals || NF.calc(d);
  const TABS = [['ventes', 'CA'], ['clients', 'Par client'], ['produits', 'Par produit'], ['impayes', 'Impayés'], ['resultat', 'Revenus et dépenses']];

  NF.views.reports = function (tab) {
    const s = NF.state.settings, cur = s.currency, m = v => NF.money(v, cur);
    const docs = NF.data.list('documents').filter(d => d.status !== 'cancelled' && !d.test && d.currency === cur);
    const years = [...new Set([new Date().getFullYear(), ...NF.data.list('documents').map(d => +String(d.issueDate).slice(0, 4)), ...NF.data.list('expenses').map(x => +String(x.date).slice(0, 4))])].filter(Boolean).sort((a, b) => b - a);
    const year = NF.reportYear && years.includes(NF.reportYear) ? NF.reportYear : years[0];
    const inYear = date => String(date).slice(0, 4) === String(year);
    const sign = d => d.type === 'avoir' ? -1 : 1;
    const sales = docs.filter(d => (NF.SALES_TYPES.includes(d.type) || d.type === 'avoir') && inYear(d.issueDate));
    const expenses = NF.data.list('expenses').filter(x => (x.currency || cur) === cur && inYear(x.date));
    let body = '', csv = null;

    const bars = (vals, opts = {}) => {
      const max = Math.max(1, ...vals.flatMap(v => [Math.abs(v.a), Math.abs(v.b || 0)]));
      return '<div class="bars">' + vals.map(v => '<div class="b" title="' + esc(v.title || '') + '">' +
        (opts.pair ? '<div class="pair"><div class="col" style="height:' + Math.max(.5, Math.max(0, v.a) / max * 100) + '%"></div><div class="col alt" style="height:' + Math.max(.5, Math.max(0, v.b) / max * 100) + '%"></div></div>' :
          '<span class="v">' + (v.a ? NF.num(Math.round(v.a / 1000)) + 'k' : '') + '</span><div class="col' + (v.cur ? ' cur' : '') + '" style="height:' + Math.max(.5, Math.max(0, v.a) / max * 100) + '%"></div>') +
        '<span class="m">' + esc(v.m) + '</span></div>').join('') + '</div>';
    };
    const nowMonth = new Date().getFullYear() === year ? new Date().getMonth() : -1;

    if (tab === 'ventes') {
      const rows = NF.MONTHS_FULL.map((mn, i) => {
        const r = { m: mn, n: 0, ht: 0, tva: 0, ttc: 0, paid: 0 };
        sales.filter(d => +d.issueDate.slice(5, 7) === i + 1).forEach(d => { const t = docTotals(d), k = sign(d); if (k > 0) r.n++; r.ht += k * t.ht; r.tva += k * t.tva; r.ttc += k * t.ttc; r.paid += k * t.paid; });
        return r;
      });
      const tot = rows.reduce((a, r) => ({ n: a.n + r.n, ht: a.ht + r.ht, tva: a.tva + r.tva, ttc: a.ttc + r.ttc, paid: a.paid + r.paid }), { n: 0, ht: 0, tva: 0, ttc: 0, paid: 0 });
      const best = rows.reduce((a, r) => r.ttc > a.ttc ? r : a, rows[0]);
      body = '<div class="card"><div class="card-head"><h2>' + (tot.ttc ? m(tot.ttc) + ' facturés en ' + year : 'Aucune vente en ' + year) + '</h2>' + (tot.ttc ? '<span class="muted">Meilleur mois : ' + esc(best.m) + ' (' + m(best.ttc) + ')</span>' : '') + '</div>' +
        bars(rows.map((r, i) => ({ a: r.ttc, m: NF.MONTHS[i], cur: i === nowMonth, title: r.m + ' : ' + m(r.ttc) }))) +
        '<p class="legend"><span><i style="background:var(--pri)"></i>Ventes nettes des avoirs (milliers de ' + esc(NF.cur(cur).sym) + ')</span>' + (nowMonth >= 0 ? '<span><i style="background:var(--acc)"></i>Mois en cours</span>' : '') + '</p></div>' +
        '<div class="card"><div class="scroll"><table class="tbl stack" id="rep-table"><thead><tr><th>Mois</th><th class="num">Factures</th><th class="num">Total</th><th class="num">Encaissé</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + esc(r.m) + '</td><td class="num">' + r.n + '</td><td class="num">' + m(r.ttc) + '</td><td class="num">' + m(r.paid) + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td>Total ' + year + '</td><td class="num">' + tot.n + '</td><td class="num">' + m(tot.ttc) + '</td><td class="num">' + m(tot.paid) + '</td></tr></tfoot></table></div></div>';
      csv = [['Mois', 'Factures', 'Total', 'Encaissé'], rows.map(r => [r.m, r.n, NF.csvNum(r.ttc), NF.csvNum(r.paid)])];
    }

    if (tab === 'clients') {
      const map = {};
      sales.forEach(d => { const k = d.clientId || 'n:' + d.client?.name; const r = map[k] = map[k] || { id: d.clientId, name: d.client?.name || '—', n: 0, ht: 0, ttc: 0, rest: 0 }; const t = docTotals(d), sg = sign(d); if (sg > 0) r.n++; r.ht += sg * t.ht; r.ttc += sg * t.ttc; if (sg > 0) r.rest += t.rest; });
      const rows = Object.values(map).sort((a, b) => b.ttc - a.ttc);
      const total = rows.reduce((a, r) => a + r.ttc, 0) || 1;
      body = '<div class="card"><h2>' + (rows.length ? esc(rows[0].name) + ' : ' + NF.num(rows[0].ttc / total * 100) + ' % du chiffre d\'affaires ' + year : 'Aucune vente en ' + year) + '</h2>' +
        (rows.length ? '<div class="scroll"><table class="tbl stack" id="rep-table"><thead><tr><th>Client</th><th class="num">Factures</th><th class="num">CA</th><th>Part</th><th class="num">Reste dû</th></tr></thead><tbody>' +
          rows.map(r => '<tr><td>' + (r.id ? '<a class="ref" href="#contact-' + r.id + '">' + esc(r.name) + '</a>' : esc(r.name)) + '</td><td class="num">' + r.n + '</td><td class="num">' + m(r.ttc) + '</td><td style="min-width:120px"><div class="hbar"><small>' + NF.num(r.ttc / total * 100, 1) + ' %</small><div class="track"><div class="fill" style="width:' + Math.max(0, r.ttc / total * 100) + '%"></div></div></div></td><td class="num">' + (r.rest ? '<strong>' + m(r.rest) + '</strong>' : '') + '</td></tr>').join('') +
          '</tbody></table></div>' : '') + '</div>';
      csv = [['Client', 'Factures', 'CA', 'Reste dû'], rows.map(r => [r.name, r.n, NF.csvNum(r.ttc), NF.csvNum(r.rest)])];
    }

    if (tab === 'produits') {
      const map = {};
      sales.forEach(d => d.items.forEach(l => { const k = l.productId || 'n:' + NF.norm(l.name); const r = map[k] = map[k] || { name: l.name || '—', qty: 0, ht: 0, n: 0 }; const c = NF.lineCalc(l, d.vatEnabled !== false), sg = sign(d); r.qty += sg * NF.toNum(l.qty); r.ht += sg * c.ht; r.n++; }));
      const rows = Object.values(map).sort((a, b) => b.ht - a.ht);
      const total = rows.reduce((a, r) => a + r.ht, 0) || 1;
      body = '<div class="card"><h2>' + (rows.length ? 'Produit le plus vendu en ' + year + ' : ' + esc(rows[0].name) : 'Aucune vente en ' + year) + '</h2>' +
        (rows.length ? '<div class="scroll"><table class="tbl stack" id="rep-table"><thead><tr><th>Produit ou service</th><th class="num">Quantité</th><th class="num">Lignes</th><th class="num">CA</th><th>Part</th></tr></thead><tbody>' +
          rows.map(r => '<tr><td><strong>' + esc(r.name) + '</strong></td><td class="num">' + NF.num(r.qty, Number.isInteger(r.qty) ? 0 : 2) + '</td><td class="num">' + r.n + '</td><td class="num">' + m(r.ht) + '</td><td style="min-width:120px"><div class="hbar"><small>' + NF.num(r.ht / total * 100, 1) + ' %</small><div class="track"><div class="fill" style="width:' + Math.max(0, r.ht / total * 100) + '%"></div></div></div></td></tr>').join('') +
          '</tbody></table></div>' : '') + '</div>';
      csv = [['Produit', 'Quantité', 'Lignes', 'CA'], rows.map(r => [r.name, NF.csvNum(r.qty, 2), r.n, NF.csvNum(r.ht)])];
    }


    if (tab === 'impayes') {
      const today = NF.today();
      const list = NF.unpaid().filter(d => d.currency === cur).map(d => ({ d, late: d.dueDate ? NF.daysBetween(d.dueDate, today) : 0, rest: docTotals(d).rest })).sort((a, b) => b.late - a.late);
      const B = [['Non échues', x => x.late <= 0], ['1 à 30 jours', x => x.late > 0 && x.late <= 30], ['31 à 60 jours', x => x.late > 30 && x.late <= 60], ['61 à 90 jours', x => x.late > 60 && x.late <= 90], ['Plus de 90 jours', x => x.late > 90]];
      const total = list.reduce((a, x) => a + x.rest, 0);
      const late = list.filter(x => x.late > 0).reduce((a, x) => a + x.rest, 0);
      body = '<div class="card"><h2>' + (list.length ? m(total) + ' à encaisser, dont ' + m(late) + ' en retard' : 'Aucune facture impayée') + '</h2>' +
        '<div class="aging">' + B.map(([l, fn], i) => { const v = list.filter(fn).reduce((a, x) => a + x.rest, 0); return '<div class="' + (i > 0 && v ? 'hot' : '') + '"><span>' + l + '</span><strong>' + m(v) + '</strong></div>'; }).join('') + '</div>' +
        (list.length ? '<div class="scroll"><table class="tbl stack" id="rep-table"><thead><tr><th>Facture</th><th>Client</th><th>Téléphone</th><th>Échéance</th><th class="num">Retard</th><th class="num">Reste dû</th><th></th></tr></thead><tbody>' +
          list.map(x => { const ct = NF.data.get('contacts', x.d.clientId), after = Math.max(0, +NF.state.settings.remindAfter || 0); return '<tr><td><a class="ref" href="#document-' + x.d.id + '">' + esc(x.d.number) + '</a></td><td>' + esc(x.d.client?.name || '') + '</td><td class="nowrap">' + esc(x.d.client?.phone || '') + '</td><td>' + NF.fdate(x.d.dueDate) + '</td><td class="num">' + (x.late > 0 ? '<span class="badge bad">' + x.late + ' j</span>' : '<span class="badge">à venir</span>') + '</td><td class="num"><strong>' + m(x.rest) + '</strong></td><td class="acts">' + (ct?.noReminder ? '<span class="badge">Ne pas relancer</span>' : '<button class="btn sm' + (x.late >= Math.max(1, after) ? ' pri' : '') + '" data-remind="' + x.d.id + '">' + icon('send') + 'Relancer</button>') + '</td></tr>'; }).join('') +
          '</tbody></table></div>' : '<p class="muted">Toutes vos factures sont réglées.</p>') + '</div>';
      csv = [['Facture', 'Client', 'Téléphone', 'Échéance', 'Jours de retard', 'Reste dû'], list.map(x => [x.d.number, x.d.client?.name, x.d.client?.phone, NF.fdate(x.d.dueDate), Math.max(0, x.late), NF.csvNum(x.rest)])];
    }

    if (tab === 'resultat') {
      const rows = NF.MONTHS_FULL.map((mn, i) => {
        const rev = sales.filter(d => +d.issueDate.slice(5, 7) === i + 1).reduce((a, d) => a + sign(d) * docTotals(d).ht, 0);
        const exp = expenses.filter(x => +x.date.slice(5, 7) === i + 1).reduce((a, x) => a + NF.expenseTotals(x).ht, 0);
        return { m: mn, rev, exp, res: rev - exp };
      });
      const tot = rows.reduce((a, r) => ({ rev: a.rev + r.rev, exp: a.exp + r.exp, res: a.res + r.res }), { rev: 0, exp: 0, res: 0 });
      const cats = {};
      expenses.forEach(x => { cats[x.category] = (cats[x.category] || 0) + NF.expenseTotals(x).ht; });
      const catRows = Object.entries(cats).sort((a, b) => b[1] - a[1]);
      body = '<div class="card"><h2>' + (tot.res >= 0 ? 'Résultat ' + year + ' : +' + m(tot.res) : 'Résultat ' + year + ' : ' + m(tot.res)) + '</h2>' +
        '<p class="muted small" style="margin-top:0">Revenus (factures et acomptes, moins les avoirs) comparés aux dépenses saisies dans l\'application.</p>' +
        bars(rows.map((r, i) => ({ a: r.rev, b: r.exp, m: NF.MONTHS[i], title: r.m + ' — revenus ' + m(r.rev) + ', dépenses ' + m(r.exp) })), { pair: true }) +
        '<p class="legend"><span><i style="background:var(--pri)"></i>Revenus</span><span><i style="background:var(--brown)"></i>Dépenses</span></p></div>' +
        '<div class="dash"><div class="card"><div class="scroll"><table class="tbl stack" id="rep-table"><thead><tr><th>Mois</th><th class="num">Revenus</th><th class="num">Dépenses</th><th class="num">Résultat</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + esc(r.m) + '</td><td class="num">' + m(r.rev) + '</td><td class="num">' + m(r.exp) + '</td><td class="num" style="color:' + (r.res < 0 ? 'var(--bad)' : 'inherit') + '"><strong>' + m(r.res) + '</strong></td></tr>').join('') +
        '</tbody><tfoot><tr><td>Total</td><td class="num">' + m(tot.rev) + '</td><td class="num">' + m(tot.exp) + '</td><td class="num">' + m(tot.res) + '</td></tr></tfoot></table></div></div>' +
        '<div class="card"><h2>Dépenses par catégorie</h2>' + (catRows.length ? catRows.map(([c, v]) => '<div class="hbar" style="margin-bottom:12px"><small><strong>' + esc(c) + '</strong> — ' + m(v) + '</small><div class="track"><div class="fill" style="background:var(--brown);width:' + (v / (tot.exp || 1) * 100) + '%"></div></div></div>').join('') : '<p class="muted">Aucune dépense en ' + year + '.</p>') + '</div></div>';
      csv = [['Mois', 'Revenus', 'Dépenses', 'Résultat'], rows.map(r => [r.m, NF.csvNum(r.rev), NF.csvNum(r.exp), NF.csvNum(r.res)])];
    }

    NF.render('<div class="page-head"><h1>Rapports</h1><div class="actions"><label class="sr" for="rep-year">Année</label><select id="rep-year" style="width:auto">' + years.map(y => '<option' + (y === year ? ' selected' : '') + '>' + y + '</option>').join('') + '</select>' +
      '<button class="btn" data-act="csv">' + icon('download') + 'Exporter en CSV</button></div></div>' +
      '<nav class="tabs" aria-label="Rapports">' + TABS.map(([k, l]) => '<a href="#rapports-' + k + '" class="' + (k === tab ? 'on' : '') + '">' + l + '</a>').join('') + '</nav>' +
      '<div class="stack-gap">' + body + '</div>' +
      '<p class="small muted" style="margin-top:16px">Montants en ' + esc(NF.cur(cur).label) + ' ; les documents dans une autre devise et les documents annulés sont exclus.</p>', 'rapports');

    $('#rep-year').addEventListener('change', e => { NF.reportYear = +e.target.value; NF.route(); });
    NF.root.addEventListener('click', e => {
      if (e.target.closest('[data-act=csv]') && csv) NF.download('nosfacture-rapport-' + tab + '-' + year + '.csv', NF.csv(csv[0], csv[1]), 'text/csv;charset=utf-8');
      const r = e.target.closest('[data-remind]');
      if (r) NF.remindModal(NF.data.get('documents', r.dataset.remind));
    });
  };

  NF.remindModal = function (doc) {
    const txt = NF.remindText(doc), subject = NF.remindSubject(doc);
    const phone = String(doc.client?.phone || '').replace(/[^\d]/g, '');
    const mailTo = NF.data.get('contacts', doc.clientId)?.reminderEmail || doc.client?.email || '';
    NF.modal({
      title: 'Relance — ' + doc.number, size: 'lg',
      body: '<div class="share-box">' + esc(txt) + '</div>',
      foot: '<button class="btn" id="rm-copy">' + icon('copy') + 'Copier</button><button class="btn" id="rm-pdf">' + icon('download') + 'PDF de la facture</button><button class="btn" id="rm-letter">' + icon('download') + 'Lettre de relance (PDF)</button>' +
        (mailTo ? '<a class="btn" href="mailto:' + esc(mailTo) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(txt) + '">E-mail</a>' : '') +
        '<a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/' + (phone.length >= 8 ? phone : '') + '?text=' + encodeURIComponent(txt) + '">' + icon('chat') + 'WhatsApp</a>',
      onOpen: el => { el.querySelector('#rm-copy').addEventListener('click', () => NF.copyText(txt)); el.querySelector('#rm-pdf').addEventListener('click', () => NF.downloadPdf(doc)); el.querySelector('#rm-letter').addEventListener('click', async () => { try { NF.toast('Préparation de la lettre…'); const b = await NF.htmlToPdf(NF.renderReminderLetter(doc)); await NF.download('Relance_' + doc.number + '.pdf', b, 'application/pdf'); } catch (e) { NF.toast('Impossible de générer la lettre : ' + (e.message || e), 'bad'); } }); },
    });
  };
}
