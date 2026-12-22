/* Générateur de facture — fichiers joints à un document (photos, bons de commande signés, PDF…)
   Les fichiers sont enregistrés avec le document (jamais imprimés ni envoyés). Limites : 5 fichiers, 1,5 Mo au total par document. */
{
  const NF = window.NF;
  const { $, esc, icon } = NF;
  const MAX_FILES = 5, MAX_TOTAL = 1.5e6;
  const kb = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1000)) + ' Ko';
  const total = doc => (doc.attachments || []).reduce((a, f) => a + (f.size || 0), 0);

  // Lit un fichier ; les photos sont réduites (1600 px, JPEG) pour rester légères
  const readFile = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Lecture impossible.')); r.readAsDataURL(file); });
  const shrink = (url, max = 1600) => new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => res(null); img.src = url;
  });
  const bytes = url => Math.round((url.length - url.indexOf(',') - 1) * 3 / 4);

  NF.attachFromFile = async function (file, doc) {
    const isImg = /^image\//.test(file.type), isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isImg && !isPdf) throw new Error('« ' + file.name + ' » : seuls les images et les PDF sont acceptés.');
    let data = await readFile(file);
    if (isImg) { const s = await shrink(data); if (!s) throw new Error('« ' + file.name + ' » : image illisible.'); data = s; }
    const size = bytes(data);
    if ((doc.attachments || []).length >= MAX_FILES) throw new Error('Maximum ' + MAX_FILES + ' fichiers par document.');
    if (total(doc) + size > MAX_TOTAL) throw new Error('« ' + file.name + ' » (' + kb(size) + ') dépasse la limite de ' + kb(MAX_TOTAL) + ' par document.');
    return { id: NF.uid(), name: file.name.replace(/\.[^.]+$/, '') + (isImg ? '.jpg' : '.pdf'), type: isImg ? 'image/jpeg' : 'application/pdf', size, data, date: NF.today() };
  };

  NF.attachCard = function (doc) {
    const list = doc.attachments || [], can = NF.can('write');
    return '<div class="card" id="att-card"><h2>Fichiers joints</h2>' +
      (list.length ? '<ul class="pay-list">' + list.map(f => '<li><span><a href="#" data-att-open="' + f.id + '">' + esc(f.name) + '</a><br><small class="muted">' + kb(f.size) + ' · ' + NF.fdate(f.date) + '</small></span>' +
        '<button class="btn icon sm" data-att-dl="' + f.id + '" aria-label="Télécharger ' + esc(f.name) + '" title="Télécharger">' + icon('download') + '</button>' +
        (can ? '<button class="btn icon sm danger" data-att-rm="' + f.id + '" aria-label="Retirer ' + esc(f.name) + '" title="Retirer">' + icon('trash') + '</button>' : '') + '</li>').join('') + '</ul>' : '<p class="muted small" style="margin:0 0 8px">Aucun fichier. Joignez un bon de commande signé, une photo, un justificatif…</p>') +
      (can && list.length < MAX_FILES ? '<label class="btn" style="width:100%;cursor:pointer">' + icon('plus') + 'Ajouter un fichier<input type="file" id="att-input" accept="image/*,application/pdf" multiple hidden></label>' : '') +
      '<small class="muted">Images et PDF · ' + MAX_FILES + ' fichiers, ' + kb(MAX_TOTAL) + ' au plus. Jamais imprimés ni envoyés avec le document.</small></div>';
  };

  const blobOf = f => { const [h, b] = f.data.split(','), bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: f.type }); };

  NF.attachBind = function (doc) {
    $('#att-input')?.addEventListener('change', async e => {
      const files = [...e.target.files]; e.target.value = '';
      for (const f of files) {
        try { doc.attachments = [...(doc.attachments || []), await NF.attachFromFile(f, doc)]; }
        catch (ex) { NF.toast(ex.message || 'Échec.', 'bad'); }
      }
      try { await NF.data.put('documents', doc); } catch (ex) { NF.toast(ex.message || 'Enregistrement impossible.', 'bad'); }
      NF.route();
    });
    $('#att-card')?.addEventListener('click', async e => {
      const o = e.target.closest('[data-att-open]'), d = e.target.closest('[data-att-dl]'), r = e.target.closest('[data-att-rm]');
      const f = (doc.attachments || []).find(x => x.id === (o || d || r)?.dataset[o ? 'attOpen' : d ? 'attDl' : 'attRm']);
      if (!f) return;
      if (o) { e.preventDefault(); if (NF.IN_ARTIFACT) return NF.download(f.name, blobOf(f), f.type); const w = window.open(URL.createObjectURL(blobOf(f)), '_blank'); if (!w) NF.download(f.name, blobOf(f), f.type); }
      if (d) NF.download(f.name, blobOf(f), f.type);
      if (r && await NF.confirm('Retirer le fichier', '« ' + f.name + ' » sera retiré de ce document.', { ok: 'Retirer', danger: true })) {
        doc.attachments = doc.attachments.filter(x => x.id !== f.id); await NF.data.put('documents', doc); NF.route();
      }
    });
  };
}
