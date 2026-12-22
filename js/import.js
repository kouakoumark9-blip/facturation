/* Générateur de facture — import de contacts et de produits depuis un fichier CSV (Excel) */
{
  const NF = window.NF, esc = NF.esc, $ = s => document.querySelector(s);
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  /* Lecture CSV : détecte le séparateur (; , tabulation), gère les guillemets */
  function parseCsv(text) {
    text = text.replace(/^\ufeff/, '');
    const first = text.split(/\r?\n/)[0] || '';
    const sep = [';', ',', '\t'].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => String(c).trim() !== ''));
  }

  const FIELDS = {
    contacts: [
      ['name', 'Nom / raison sociale', ['nom', 'nom usage', 'raison sociale', 'societe', 'entreprise', 'client', 'name', 'nom du client']],
      ['contactName', 'Personne à contacter', ['contact', 'personne', 'interlocuteur', 'nom du contact']],
      ['email', 'E-mail', ['email', 'e mail', 'mail', 'courriel']],
      ['phone', 'Téléphone', ['telephone', 'tel', 'phone', 'mobile', 'portable', 'whatsapp']],
      ['address', 'Adresse', ['adresse', 'rue', 'address']],
      ['city', 'Ville', ['ville', 'city', 'commune']],
      ['country', 'Pays', ['pays', 'country']],
      ['ncc', 'NCC / n° fiscal', ['ncc', 'nif', 'ifu', 'numero fiscal', 'n fiscal', 'tva', 'tax id']],
      ['rccm', 'RCCM', ['rccm', 'rc', 'registre de commerce']]
    ],
    products: [
      ['name', 'Désignation', ['nom', 'designation', 'produit', 'article', 'libelle', 'name', 'service']],
      ['code', 'Référence', ['reference', 'ref', 'code', 'sku']],
      ['price', 'Prix unitaire', ['prix', 'prix unitaire', 'pu', 'tarif', 'price', 'montant']],
      ['unit', 'Unité', ['unite', 'unit']],
      ['description', 'Description', ['description', 'details', 'detail']],
      ['kind', 'Type (produit / service)', ['type', 'nature', 'categorie']]
    ]
  };

  function open(kind) {
    const F = FIELDS[kind], label = kind === 'contacts' ? 'contacts' : 'produits et services';
    let rows = [], map = {};
    const m = NF.modal({
      title: 'Importer des ' + label + ' (CSV)', size: 'lg',
      body: '<p class="muted small">Exportez votre tableau Excel au format <strong>CSV</strong> (séparateur « ; » ou « , »). La première ligne doit contenir les titres des colonnes.</p>' +
        '<div class="field"><label for="imp-file">Fichier CSV</label><input type="file" id="imp-file" accept=".csv,.txt,text/csv"></div><div id="imp-out"></div>',
      foot: '<button class="btn pri" id="imp-go" disabled>Importer</button><button class="btn" data-close>Annuler</button>'
    });
    const out = () => $('#imp-out'), go = () => $('#imp-go');
    const draw = () => {
      const head = rows[0], body = rows.slice(1);
      out().innerHTML = '<p><strong>' + body.length + '</strong> ligne' + (body.length > 1 ? 's' : '') + ' trouvée' + (body.length > 1 ? 's' : '') + '. Vérifiez la correspondance des colonnes :</p>' +
        '<div class="grid g2">' + F.map(([k, l]) => '<div class="field"><label>' + esc(l) + (k === 'name' ? ' *' : '') + '</label><select data-map="' + k + '"><option value="">— ignorer —</option>' +
          head.map((h, i) => '<option value="' + i + '"' + (map[k] === i ? ' selected' : '') + '>' + esc(String(h).trim() || 'Colonne ' + (i + 1)) + '</option>').join('') + '</select></div>').join('') + '</div>' +
        '<p class="muted small" id="imp-note"></p>';
      out().querySelectorAll('[data-map]').forEach(s => s.addEventListener('change', () => { map[s.dataset.map] = s.value === '' ? undefined : +s.value; note(); }));
      note();
    };
    const note = () => {
      const n = rows.slice(1).filter(r => map.name !== undefined && String(r[map.name] || '').trim()).length;
      $('#imp-note').textContent = map.name === undefined ? 'Choisissez la colonne qui contient le nom.' : n + ' ligne' + (n > 1 ? 's' : '') + ' seront importée' + (n > 1 ? 's' : '') + '.';
      go().disabled = !n;
    };
    $('#imp-file').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 5e6) { out().innerHTML = '<p class="err">Fichier trop volumineux (5 Mo maximum).</p>'; return; }
      rows = parseCsv(await f.text());
      if (rows.length < 2) { out().innerHTML = '<p class="err">Fichier vide ou sans ligne de données.</p>'; go().disabled = true; return; }
      map = {};
      F.forEach(([k, , alias]) => { const i = rows[0].findIndex(h => alias.includes(norm(h))); if (i >= 0) map[k] = i; });
      draw();
    });
    go().addEventListener('click', async () => {
      const body = rows.slice(1).filter(r => map.name !== undefined && String(r[map.name] || '').trim());
      const g = (r, k) => map[k] === undefined ? '' : String(r[map[k]] ?? '').trim();
      let objs;
      if (kind === 'contacts') {
        const have = new Set(NF.data.list('contacts').map(c => norm(c.name)));
        const mk = NF.market();
        objs = body.filter(r => !have.has(norm(g(r, 'name')))).map(r => ({
          id: NF.uid(), kind: 'client', nature: 'pro', name: g(r, 'name'), civility: '', firstName: '', lastName: '', alias: '', ncc: g(r, 'ncc'), rccm: g(r, 'rccm'),
          address: g(r, 'address'), postal: '', city: g(r, 'city') || mk.city, country: g(r, 'country') || mk.name, phone: g(r, 'phone'), mobile: '', email: g(r, 'email'),
          reminderEmail: '', notes: '', tags: [], bank: '', iban: '', bic: '', discount: '', vat: '', term: '', method: '', website: '', contactName: g(r, 'contactName'), code: '', birthDate: '', noReminder: false
        }));
      } else {
        const have = new Set(NF.data.list('products').map(p => norm(p.name) + '|' + norm(p.code)));
        objs = body.map(r => ({
          id: NF.uid(), name: g(r, 'name'), code: g(r, 'code'), kind: /serv/i.test(g(r, 'kind')) ? 'service' : 'produit', unit: g(r, 'unit') || 'u',
          price: NF.toNum(g(r, 'price').replace(/\s/g, '')) || 0, vat: 0, description: g(r, 'description')
        })).filter(p => !have.has(norm(p.name) + '|' + norm(p.code)));
      }
      const skipped = body.length - objs.length;
      if (!objs.length) { NF.toast('Rien à importer : ces lignes existent déjà.', 'bad'); return; }
      go().disabled = true;
      await NF.data.putMany(kind, objs);
      m.close();
      NF.toast(objs.length + ' ' + (kind === 'contacts' ? 'contact' : 'produit') + (objs.length > 1 ? 's' : '') + ' importé' + (objs.length > 1 ? 's' : '') + (skipped ? ' (' + skipped + ' déjà existant' + (skipped > 1 ? 's' : '') + ' ignoré' + (skipped > 1 ? 's' : '') + ')' : '') + '.', 'ok');
      NF.route();
    });
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act="import-ct"], [data-act="import-pr"]'); if (!a) return;
    open(a.dataset.act === 'import-ct' ? 'contacts' : 'products');
  });
  NF.importCsv = { parseCsv };
}
