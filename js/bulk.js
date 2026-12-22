/* Générateur de facture — actions groupées sur les listes (cases à cocher) */
{
  const NF = window.NF;
  const LISTS = {
    'doc-list': { col: 'documents', one: 'document', many: 'documents' },
    'ct-list': { col: 'contacts', one: 'contact', many: 'contacts' },
    'pr-list': { col: 'products', one: 'produit', many: 'produits' },
    'ex-list': { col: 'expenses', one: 'dépense', many: 'dépenses', f: 1 }
  };
  let bar = null, current = null;
  const rowsOf = t => [...t.querySelectorAll('tbody tr[data-id]')].filter(tr => tr.querySelector('.chk input')?.checked);
  const hide = () => { if (bar) { bar.remove(); bar = null; } current = null; };

  function cellText(td) { if (!td) return ''; const c = td.cloneNode(true); c.querySelectorAll('.badge, .tag, .dd, script').forEach(n => n.remove()); return c.textContent; }

  function csvOf(t, rows) {
    const heads = [...t.querySelectorAll('thead th')].map((th, i) => ({ i, th })).filter(x => !x.th.classList.contains('chk') && x.th.textContent.trim());
    const header = heads.map(x => x.th.textContent.replace(/[↑↓]/g, '').trim());
    const body = rows.map(tr => heads.map(x => cellText(tr.children[x.i]).replace(/\s+/g, ' ').trim()));
    return NF.csv(header, body);
  }

  function refresh(t) {
    const rows = rowsOf(t), cfg = LISTS[t.id];
    if (!rows.length) { hide(); return; }
    current = t;
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'bulkbar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Actions groupées');
      document.body.appendChild(bar);
      bar.addEventListener('click', async e => {
        const b = e.target.closest('[data-bulk]'); if (!b || !current) return;
        const tb = current, sel = rowsOf(tb), c = LISTS[tb.id]; if (!sel.length) return;
        if (b.dataset.bulk === 'clear') { tb.querySelectorAll('.chk input').forEach(i => { i.checked = false; }); hide(); return; }
        if (b.dataset.bulk === 'csv') {
          NF.download('export-' + c.col + '-' + NF.today() + '.csv', csvOf(tb, sel), 'text/csv;charset=utf-8');
          NF.toast(sel.length + ' ligne' + (sel.length > 1 ? 's' : '') + ' exportée' + (sel.length > 1 ? 's' : '') + '.', 'ok'); return;
        }
        if (b.dataset.bulk === 'del') {
          const n = sel.length;
          const msg = c.col === 'documents' ? 'Supprimer définitivement ' + n + ' document' + (n > 1 ? 's' : '') + ' ? Cette action est irréversible. Pour une facture déjà envoyée, préférez l\'annuler ou émettre un avoir.'
            : c.col === 'contacts' ? 'Supprimer ' + n + ' contact' + (n > 1 ? 's' : '') + ' ? Les documents existants sont conservés avec les coordonnées déjà saisies.'
              : 'Supprimer définitivement ' + n + ' ' + (n > 1 ? c.many : c.one) + ' ?';
          if (!await NF.confirm('Supprimer la sélection', msg, { ok: 'Supprimer', danger: true })) return;
          await NF.data.removeMany(c.col, sel.map(tr => tr.dataset.id));
          hide(); NF.toast(n + ' ' + (n > 1 ? c.many : c.one) + ' supprimé' + (c.f ? 'e' : '') + (n > 1 ? 's' : '') + '.', 'ok'); NF.route();
        }
      });
    }
    const n = rows.length;
    bar.innerHTML = '<span class="bb-n"><strong>' + n + '</strong> ' + (n > 1 ? cfg.many + ' sélectionné' + (cfg.f ? 'e' : '') + 's' : cfg.one + ' sélectionné' + (cfg.f ? 'e' : '')) + '</span>' +
      '<button type="button" class="btn sm" data-bulk="csv">' + NF.icon('download') + 'Exporter en CSV</button>' +
      '<button type="button" class="btn sm danger" data-bulk="del">' + NF.icon('trash') + 'Supprimer</button>' +
      '<button type="button" class="btn sm ghost" data-bulk="clear" aria-label="Désélectionner">Annuler</button>';
  }

  document.addEventListener('change', e => {
    const i = e.target;
    if (!(i instanceof HTMLInputElement) || i.type !== 'checkbox') return;
    const t = i.closest('table.ct-tbl'); if (!t || !LISTS[t.id]) return;
    if (i.closest('thead')) t.querySelectorAll('tbody .chk input').forEach(x => { x.checked = i.checked; });
    refresh(t);
  });
  /* La barre disparaît quand on change de page ou que la liste est redessinée */
  window.addEventListener('hashchange', hide);
  new MutationObserver(() => { if (current && !document.body.contains(current)) hide(); }).observe(document.body, { childList: true, subtree: true });
}
