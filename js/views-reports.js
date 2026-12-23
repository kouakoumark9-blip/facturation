/* Générateur de facture — rapports */
{
  const NF = window.NF;
  const { $, esc, icon } = NF;
  const docTotals = d => d.totals || NF.calc(d);
  const TABS = [['decision', 'Décisionnel'], ['ventes', 'CA'], ['commissions', 'Commissions'], ['clients', 'Par client'], ['produits', 'Par produit'], ['impayes', 'Impayés'], ['echeancier', 'Échéancier'], ['tva', 'TVA'], ['resultat', 'Revenus et dépenses']];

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


    if (tab === 'tva') {
      const rows = NF.MONTHS_FULL.map(mn => ({ m: mn, base: 0, col: 0, ded: 0 })), rates = {};
      sales.forEach(d => { const t = docTotals(d), k = sign(d), r = rows[+d.issueDate.slice(5, 7) - 1]; r.base += k * t.ht; r.col += k * t.tva;
        Object.entries(t.byRate || {}).forEach(([rt, v]) => { const a = rates[rt] = rates[rt] || { base: 0, tva: 0 }; a.base += k * v.base; a.tva += k * v.tva; }); });
      expenses.forEach(x => { rows[+x.date.slice(5, 7) - 1].ded += NF.expenseTotals(x).tva; });
      const tot = rows.reduce((a, r) => ({ base: a.base + r.base, col: a.col + r.col, ded: a.ded + r.ded }), { base: 0, col: 0, ded: 0 }), due = tot.col - tot.ded;
      const rateRows = Object.entries(rates).sort((a, b) => a[0] - b[0]);
      body = '<div class="card"><h2>' + (due >= 0 ? 'TVA à reverser en ' + year + ' : ' + m(due) : 'Crédit de TVA en ' + year + ' : ' + m(-due)) + '</h2>' +
        '<p class="muted small" style="margin-top:0">TVA collectée (factures, acomptes et soldes, moins les avoirs, à la date du document) moins TVA récupérable saisie sur vos dépenses. Chiffres indicatifs : confirmez la méthode (débits ou encaissements) et les taux avec votre administration fiscale ou votre comptable.</p>' +
        '<div class="kpis" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px"><div class="card" style="margin:0"><small class="muted">TVA collectée</small><br><strong style="font-size:20px">' + m(tot.col) + '</strong></div>' +
        '<div class="card" style="margin:0"><small class="muted">TVA récupérable</small><br><strong style="font-size:20px">' + m(tot.ded) + '</strong></div>' +
        '<div class="card" style="margin:0"><small class="muted">Ventes HT</small><br><strong style="font-size:20px">' + m(tot.base) + '</strong></div></div></div>' +
        '<div class="dash"><div class="card"><div class="scroll"><table class="tbl stack" id="rep-table"><thead><tr><th>Mois</th><th class="num">Ventes HT</th><th class="num">TVA collectée</th><th class="num">TVA récupérable</th><th class="num">TVA nette</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + esc(r.m) + '</td><td class="num">' + m(r.base) + '</td><td class="num">' + m(r.col) + '</td><td class="num">' + m(r.ded) + '</td><td class="num"><strong>' + m(r.col - r.ded) + '</strong></td></tr>').join('') +
        '</tbody><tfoot><tr><td>Total</td><td class="num">' + m(tot.base) + '</td><td class="num">' + m(tot.col) + '</td><td class="num">' + m(tot.ded) + '</td><td class="num">' + m(due) + '</td></tr></tfoot></table></div></div>' +
        '<div class="card"><h2>TVA collectée par taux</h2>' + (rateRows.length ? '<table class="tbl"><thead><tr><th>Taux</th><th class="num">Base HT</th><th class="num">TVA</th></tr></thead><tbody>' + rateRows.map(([r, v]) => '<tr><td>' + NF.pct(r) + '</td><td class="num">' + m(v.base) + '</td><td class="num">' + m(v.tva) + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Aucune TVA collectée en ' + year + '.</p>') + '</div></div>';
      csv = [['Mois', 'Ventes HT', 'TVA collectée', 'TVA récupérable', 'TVA nette'], rows.map(r => [r.m, NF.csvNum(r.base), NF.csvNum(r.col), NF.csvNum(r.ded), NF.csvNum(r.col - r.ded)])];
    }


    if (tab === 'decision') {
      const prev = NF.data.list('documents').filter(d => d.status !== 'cancelled' && !d.test && d.currency === cur && (NF.SALES_TYPES.includes(d.type) || d.type === 'avoir') && String(d.issueDate).slice(0, 4) === String(year - 1));
      const sum = (list, f) => list.reduce((a, d) => a + sign(d) * f(docTotals(d)), 0);
      const ca = sum(sales, t => t.ttc), caHt = sum(sales, t => t.ht), paid = sum(sales, t => t.paid), caPrev = sum(prev, t => t.ttc);
      const exp = expenses.reduce((a, x) => a + NF.expenseTotals(x).ht, 0), res = caHt - exp;
      const open = sales.filter(d => NF.SALES_TYPES.includes(d.type)), rest = open.reduce((a, d) => a + Math.max(0, docTotals(d).rest || 0), 0);
      const today = NF.today(), late = open.filter(d => d.dueDate && d.dueDate < today).reduce((a, d) => a + Math.max(0, docTotals(d).rest || 0), 0);
      const growth = caPrev ? (ca - caPrev) / caPrev * 100 : null, rate = ca ? paid / ca * 100 : 0, margin = caHt ? res / caHt * 100 : 0;
      const months = NF.MONTHS.map((mn, i) => ({ m: mn, a: sales.filter(d => +d.issueDate.slice(5, 7) === i + 1).reduce((a, d) => a + sign(d) * docTotals(d).ht, 0), b: expenses.filter(x => +x.date.slice(5, 7) === i + 1).reduce((a, x) => a + NF.expenseTotals(x).ht, 0), title: NF.MONTHS_FULL[i] }));
      months.forEach(v => v.title += ' : ventes ' + m(v.a) + ' · dépenses ' + m(v.b));
      const cl = {}; sales.forEach(d => { const k = d.clientId || 'n:' + d.client?.name, r = cl[k] = cl[k] || { name: d.client?.name || '—', v: 0 }; r.v += sign(d) * docTotals(d).ttc; });
      const top = Object.values(cl).sort((a, b) => b.v - a.v).slice(0, 5), pr = {};
      sales.forEach(d => d.items.forEach(l => { if (l.kind) return; const r = pr[l.productId || NF.norm(l.name)] = pr[l.productId || NF.norm(l.name)] || { name: l.name || '—', v: 0 }; r.v += sign(d) * NF.lineCalc(l, d.vatEnabled !== false).ht; }));
      const topP = Object.values(pr).sort((a, b) => b.v - a.v).slice(0, 5);
      const kpi = (l, v, sub, bad) => '<div class="card" style="margin:0"><small class="muted">' + l + '</small><br><strong style="font-size:21px;color:' + (bad ? 'var(--bad)' : 'inherit') + '">' + v + '</strong>' + (sub ? '<br><small class="muted">' + sub + '</small>' : '') + '</div>';
      const rank = (list, tot) => list.length ? list.map(r => '<div class="hbar" style="margin-bottom:10px"><small><strong>' + esc(r.name) + '</strong> — ' + m(r.v) + '</small><div class="track"><div class="fill" style="width:' + Math.max(1, r.v / (tot || 1) * 100) + '%"></div></div></div>').join('') : '<p class="muted">Aucune donnée en ' + year + '.</p>';
      body = '<div class="card"><h2>Vue d\'ensemble ' + year + '</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">' +
        kpi('Chiffre d\'affaires TTC', m(ca), growth === null ? 'Pas d\'année précédente' : (growth >= 0 ? '▲ +' : '▼ ') + NF.num(growth) + ' % vs ' + (year - 1), growth !== null && growth < 0) +
        kpi('Encaissé', m(paid), NF.num(rate) + ' % du chiffre d\'affaires') +
        kpi('Reste à encaisser', m(rest), late ? 'dont ' + m(late) + ' en retard' : 'Aucun retard', late > 0) +
        kpi('Dépenses HT', m(exp)) +
        kpi('Résultat (ventes HT − dépenses HT)', m(res), 'Marge : ' + NF.num(margin) + ' %', res < 0) + '</div></div>' +
        '<div class="card"><h2>Ventes et dépenses par mois (HT)</h2>' + bars(months, { pair: true }) + '<p class="legend"><span><i style="background:var(--pri)"></i>Ventes</span><span><i style="background:var(--brown)"></i>Dépenses</span></p></div>' +
        '<div class="grid g2" style="gap:16px;align-items:start"><div class="card" style="margin:0"><h2>Meilleurs clients</h2>' + rank(top, ca) + '</div><div class="card" style="margin:0"><h2>Produits et services les plus vendus (HT)</h2>' + rank(topP, caHt) + '</div></div>';
      csv = [['Indicateur', 'Valeur'], [['Chiffre d\'affaires TTC', NF.csvNum(ca)], ['Encaissé', NF.csvNum(paid)], ['Reste à encaisser', NF.csvNum(rest)], ['En retard', NF.csvNum(late)], ['Dépenses HT', NF.csvNum(exp)], ['Résultat', NF.csvNum(res)]]];
    }

    if (tab === 'commissions') {
      const people = (s.salespeople || []).filter(p => p && p.name);
      const key = n => String(n || '').trim().toLowerCase();
      const rows = people.map(p => ({ p, n: 0, ca: 0, paid: 0, com: 0 }));
      let none = 0;
      sales.filter(d => NF.SALES_TYPES.includes(d.type) || d.type === 'avoir').forEach(d => {
        const r = rows.find(x => key(x.p.name) === key(d.salesperson)); if (!r) { if (!d.salesperson) none++; return; }
        const t = docTotals(d), k = sign(d), base = t.ttc ? t.paid * t.ht / t.ttc : 0;
        if (k > 0) r.n++; r.ca += k * t.ht; r.paid += k * base; r.com += k * base * (+r.p.rate || 0) / 100;
      });
      const tot = rows.reduce((a, r) => ({ ca: a.ca + r.ca, paid: a.paid + r.paid, com: a.com + r.com }), { ca: 0, paid: 0, com: 0 });
      body = '<div class="card"><h2>Commerciaux et taux de commission</h2><p class="muted small" style="margin-top:0">La commission est calculée sur le montant <strong>hors taxes réellement encaissé</strong> des documents portant le nom du commercial dans le champ « Nom du vendeur ». Les avoirs la diminuent.</p>' +
        '<div class="scroll"><table class="tbl" id="sp-table"><thead><tr><th>Nom</th><th class="num" style="width:150px">Commission (%)</th><th style="width:60px"></th></tr></thead><tbody>' +
        people.map((p, i) => '<tr><td><input data-sp="name" data-i="' + i + '" value="' + esc(p.name) + '" aria-label="Nom"></td><td class="num"><input data-sp="rate" data-i="' + i + '" value="' + esc(p.rate ?? '') + '" inputmode="decimal" aria-label="Taux" style="text-align:right"></td><td><button class="btn sm" data-sp-del="' + i + '" aria-label="Supprimer">✕</button></td></tr>').join('') +
        '</tbody></table></div><div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="sp-add">+ Ajouter un commercial</button></div></div>' +
        (people.length ? '<div class="card"><h2>Commissions ' + year + (tot.com ? ' : ' + m(tot.com) : '') + '</h2><div class="scroll"><table class="tbl stack" id="rep-table"><thead><tr><th>Commercial</th><th class="num">Factures</th><th class="num">Ventes HT</th><th class="num">Encaissé HT</th><th class="num">Taux</th><th class="num">Commission</th></tr></thead><tbody>' +
          rows.map(r => '<tr><td>' + esc(r.p.name) + '</td><td class="num">' + r.n + '</td><td class="num">' + m(r.ca) + '</td><td class="num">' + m(r.paid) + '</td><td class="num">' + NF.pct(+r.p.rate || 0) + '</td><td class="num"><strong>' + m(r.com) + '</strong></td></tr>').join('') +
          '</tbody><tfoot><tr><td>Total</td><td></td><td class="num">' + m(tot.ca) + '</td><td class="num">' + m(tot.paid) + '</td><td></td><td class="num">' + m(tot.com) + '</td></tr></tfoot></table></div>' +
          (none ? '<p class="small muted">' + none + ' facture(s) sans vendeur ne sont comptées pour personne.</p>' : '') + '</div>' : '');
      csv = [['Commercial', 'Factures', 'Ventes HT', 'Encaissé HT', 'Taux %', 'Commission'], rows.map(r => [r.p.name, r.n, NF.csvNum(r.ca), NF.csvNum(r.paid), r.p.rate || 0, NF.csvNum(r.com)])];
    }

    if (tab === 'echeancier') {
      const today = NF.today(), dayDiff = iso => Math.round((Date.parse(iso) - Date.parse(today)) / 864e5);
      const BUCKETS = [['late', 'En retard'], ['w1', "Cette semaine (0 à 7 jours)"], ['w2', 'Dans 8 à 14 jours'], ['d30', 'Dans 15 à 30 jours'], ['d60', 'Dans 31 à 60 jours'], ['later', 'Dans plus de 60 jours'], ['none', "Sans date d'échéance"]];
      const bucket = d => { if (!d.dueDate) return 'none'; const n = dayDiff(d.dueDate); return n < 0 ? 'late' : n <= 7 ? 'w1' : n <= 14 ? 'w2' : n <= 30 ? 'd30' : n <= 60 ? 'd60' : 'later'; };
      const open = docs.filter(d => NF.SALES_TYPES.includes(d.type)).map(d => ({ d, t: NF.calc(d) })).filter(x => x.t.rest > 0).sort((a, b) => (a.d.dueDate || '9999').localeCompare(b.d.dueDate || '9999'));
      const by = Object.fromEntries(BUCKETS.map(([k]) => [k, []])); open.forEach(x => by[bucket(x.d)].push(x));
      const sum = list => list.reduce((a, x) => a + x.t.rest, 0);
      const toPay = NF.data.list('expenses').filter(x => !x.paid && (x.currency || cur) === cur), payTotal = toPay.reduce((a, x) => a + NF.expenseTotals(x).ttc, 0);
      const inTotal = sum(open), late = sum(by.late);
      body = '<div class="card"><h2>À encaisser : ' + m(inTotal) + '</h2><p class="muted small" style="margin-top:0">Factures, acomptes et soldes non réglés, classés selon leur date d\'échéance (tous les exercices, document par document).</p>' +
        '<div class="kpis" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px"><div class="card" style="margin:0"><small class="muted">Dont en retard</small><br><strong style="font-size:20px;color:' + (late ? 'var(--bad)' : 'inherit') + '">' + m(late) + '</strong></div>' +
        '<div class="card" style="margin:0"><small class="muted">Dépenses à payer</small><br><strong style="font-size:20px">' + m(payTotal) + '</strong></div>' +
        '<div class="card" style="margin:0"><small class="muted">Solde prévisionnel</small><br><strong style="font-size:20px;color:' + (inTotal - payTotal < 0 ? 'var(--bad)' : 'inherit') + '">' + m(inTotal - payTotal) + '</strong></div></div></div>' +
        BUCKETS.filter(([k]) => by[k].length).map(([k, l]) => '<div class="card"><details' + (k === 'late' || k === 'w1' ? ' open' : '') + '><summary style="cursor:pointer"><strong>' + l + '</strong> — ' + by[k].length + ' facture' + (by[k].length > 1 ? 's' : '') + ' · <strong>' + m(sum(by[k])) + '</strong></summary>' +
          '<div class="scroll"><table class="tbl stack"><thead><tr><th>N°</th><th>Client</th><th>Échéance</th><th class="num">Reste dû</th></tr></thead><tbody>' + by[k].map(x => '<tr class="click" onclick="location.hash=\'#document-' + x.d.id + '\'"><td><a href="#document-' + x.d.id + '">' + esc(x.d.number) + '</a></td><td>' + esc(x.d.client?.name || '') + '</td><td>' + (x.d.dueDate ? NF.fdate(x.d.dueDate) : '—') + '</td><td class="num">' + m(x.t.rest) + '</td></tr>').join('') + '</tbody></table></div></details></div>').join('') +
        (open.length ? '' : '<div class="card"><p class="muted">Aucune facture en attente de règlement.</p></div>');
      csv = [['Tranche', 'Facture', 'Client', 'Échéance', 'Reste dû'], open.map(x => [BUCKETS.find(b => b[0] === bucket(x.d))[1], x.d.number, x.d.client?.name, x.d.dueDate ? NF.fdate(x.d.dueDate) : '', NF.csvNum(x.t.rest)])];
    }

    NF.render('<div class="page-head"><h1>Rapports</h1><div class="actions"><label class="sr" for="rep-year">Année</label><select id="rep-year" style="width:auto">' + years.map(y => '<option' + (y === year ? ' selected' : '') + '>' + y + '</option>').join('') + '</select>' +
      '<button class="btn" data-act="csv">' + icon('download') + 'Exporter en CSV</button></div></div>' +
      '<nav class="tabs" aria-label="Rapports">' + TABS.map(([k, l]) => '<a href="#rapports-' + k + '" class="' + (k === tab ? 'on' : '') + '">' + l + '</a>').join('') + '</nav>' +
      '<div class="stack-gap">' + body + '</div>' +
      '<p class="small muted" style="margin-top:16px">Montants en ' + esc(NF.cur(cur).label) + ' ; les documents dans une autre devise et les documents annulés sont exclus.</p>', 'rapports');

    const saveSp = async list => { const n = NF.clone(NF.state.settings); n.salespeople = list; await NF.data.saveSettings(n); NF.route(); };
    if (tab === 'commissions') {
      const cur0 = () => (NF.state.settings.salespeople || []).map(x => ({ ...x }));
      $('#sp-add').addEventListener('click', () => { const l = cur0(); l.push({ id: NF.uid ? NF.uid() : String(Date.now()), name: 'Nouveau commercial', rate: 5 }); saveSp(l); });
      NF.root.querySelectorAll('[data-sp]').forEach(el => el.addEventListener('change', () => { const l = cur0(), i = +el.dataset.i; if (el.dataset.sp === 'name') { if (!el.value.trim()) return NF.route(); l[i].name = el.value.trim(); } else l[i].rate = Math.max(0, Math.min(100, parseFloat(String(el.value).replace(',', '.')) || 0)); saveSp(l); }));
      NF.root.querySelectorAll('[data-sp-del]').forEach(el => el.addEventListener('click', () => { const l = cur0(); l.splice(+el.dataset.spDel, 1); saveSp(l); }));
    }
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
