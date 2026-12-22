/* Générateur de facture — impression sur imprimante thermique (tickets 58 mm et 80 mm) */
{
  const NF = window.NF, esc = NF.esc;

  NF.ticketParts = function (doc, mm = 80) {
    const s = NF.state.settings, co = NF.docSeller(doc, s), cl = doc.client || {}, T = NF.TYPES[doc.type] || { label: 'Document' };
    const cur = doc.currency || s.currency, t = doc.totals || NF.calc(doc), dec = NF.cur(cur).dec;
    const m = n => NF.money(n, cur);
    const narrow = mm <= 58, L = x => NF.docTr(doc, x);
    const sep = '<div class="sep"></div>';
    const lines = (doc.items || []).filter(l => !l.kind && (l.name || NF.toNum(l.price))).map(l => {
      const lc = NF.lineCalc(l, false);
      return '<div class="ln"><div class="nm">' + esc(l.name || '') + '</div><div class="row"><span>' + NF.num(l.qty, Number.isInteger(NF.toNum(l.qty)) ? 0 : 2) + (l.unit ? ' ' + esc(l.unit) : '') + ' × ' + NF.num(l.price, dec) + (NF.toNum(l.discount) ? ' (−' + NF.pct(l.discount) + ')' : '') + '</span><b>' + NF.num(lc.ht, dec) + '</b></div></div>';
    }).join('');
    const pays = (doc.payments || []).map(p => '<div class="row"><span>' + esc(NF.fdate(p.date)) + ' · ' + esc(p.method || L('Paiement')) + '</span><span>' + m(p.amount) + '</span></div>').join('');
    const addr = [co.address, [co.postal, co.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    const css = '.tk{box-sizing:border-box;width:' + mm + 'mm;background:#fff;padding:' + (narrow ? '2mm 2.5mm' : '3mm 4mm') + ';font:' + (narrow ? '11px' : '12.5px') + '/1.35 "Courier New",ui-monospace,Menlo,monospace;color:#000}' +
      '.tk *{box-sizing:border-box}.tk .c{text-align:center}.tk .co{font-size:1.2em;font-weight:700;text-transform:uppercase}.tk .sep{border-top:1px dashed #000;margin:6px 0}' +
      '.tk .row{display:flex;justify-content:space-between;gap:6px}.tk .row>span:first-child{min-width:0;flex:1 1 auto;overflow-wrap:anywhere}.tk .row>span:last-child,.tk .row>b{flex:none}.tk .row b,.tk .row span:last-child{white-space:nowrap}.tk .nm{font-weight:700;word-break:break-word}.tk .ln{margin:3px 0}' +
      '.tk .tot{font-size:1.25em;font-weight:700}.tk .sm{font-size:.9em}.tk .stamp{margin:6px 0;text-align:center;font-weight:700;border:2px solid #000;padding:2px}';
    const inner = '<div class="c"><div class="co">' + esc(co.name || '') + '</div>' + (addr ? '<div>' + esc(addr) + '</div>' : '') +
      (co.phone ? '<div>' + L('Tél. ') + esc(co.phone) + '</div>' : '') + (co.ncc ? '<div>' + esc(NF.taxShort ? NF.taxShort() : 'NCC') + ' : ' + esc(co.ncc) + '</div>' : '') + '</div>' + sep +
      '<div class="c"><b>' + esc(NF.typeLabel(doc).toUpperCase()) + '</b><br>' + L('N° ') + esc(doc.number || '') + '</div>' +
      '<div class="row sm"><span>' + esc(NF.fdate(doc.issueDate)) + '</span><span>' + esc(doc.place || '') + '</span></div>' +
      (cl.name ? '<div class="sm">' + L('Client : ') + esc(cl.name) + (cl.phone || cl.mobile ? ' · ' + esc(cl.mobile || cl.phone) : '') + '</div>' : '') + sep +
      lines + sep +
      (t.discount > 0 ? '<div class="row"><span>' + L('Sous-total') + '</span><span>' + m(t.gross) + '</span></div><div class="row"><span>' + L('Remise ') + NF.pct(t.gd) + '</span><span>-' + m(t.discount) + '</span></div>' : '') +
      (doc.vatEnabled ? '<div class="row"><span>' + L('Total HT') + '</span><span>' + m(t.ht) + '</span></div><div class="row"><span>' + L('TVA') + '</span><span>' + m(t.tva) + '</span></div>' : '') +
      '<div class="row tot"><span>' + L(doc.vatEnabled ? 'TOTAL TTC' : 'TOTAL') + '</span><span>' + m(t.ttc) + '</span></div>' +
      (pays ? sep + pays + '<div class="row"><b>' + L('Reste à payer') + '</b><b>' + m(t.rest) + '</b></div>' : '') +
      (t.paid >= t.ttc && t.ttc > 0 ? '<div class="stamp">' + L('PAYÉ') + '</div>' : '') + sep +
      '<div class="c sm">' + esc(L(doc.notes || s.notes || 'Merci pour votre confiance.').split('\n')[0]) + '</div><div class="c sm">&nbsp;</div>';
    return { css, inner, title: NF.typeLabel(doc) + ' ' + (doc.number || '') };
  };
  NF.ticketHtml = function (doc, mm = 80) {
    const p = NF.ticketParts(doc, mm);
    return '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>' + esc(p.title) + '</title><style>@page{size:' + mm + 'mm auto;margin:0}html,body{margin:0;padding:0;background:#fff}' + p.css +
      '@media screen{.tk{margin:12px auto;border:1px solid #ccc;box-shadow:0 2px 10px rgba(0,0,0,.15)}}</style></head><body><div class="tk">' + p.inner + '</div></body></html>';
  };

  // PDF au format ticket : largeur du rouleau, hauteur adaptée au contenu
  NF.ticketPdf = async function (doc, mm = 80) {
    try {
      await NF.loadScript('vendor/html2pdf.bundle.min.js');
      const p = NF.ticketParts(doc, mm), host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-10000px;top:0;background:#fff';
      host.innerHTML = '<style>' + p.css + '</style><div class="tk">' + p.inner + '</div>';
      document.body.appendChild(host);
      const el = host.querySelector('.tk'), hmm = Math.ceil(el.offsetHeight * 25.4 / 96) + 1;
      const blob = await window.html2pdf().set({ margin: 0, image: { type: 'jpeg', quality: 0.98 }, html2canvas: { scale: 3, backgroundColor: '#ffffff', logging: false },
        jsPDF: { unit: 'mm', format: [mm, hmm], orientation: 'portrait' } }).from(el).outputPdf('blob');
      host.remove();
      await NF.download('ticket-' + (doc.number || 'document') + '-' + mm + 'mm.pdf', blob, 'application/pdf');
    } catch (e) { console.error(e); NF.toast('Impossible de générer le PDF du ticket : ' + (e.message || e), 'bad'); }
  };

  NF.printTicket = function (doc, mm) {
    const html = NF.ticketHtml(doc, mm);
    if (NF.IN_ARTIFACT) { NF.download('ticket-' + (doc.number || 'document') + '-' + mm + 'mm.html', html, 'text/html;charset=utf-8'); NF.toast('Ticket téléchargé : ouvrez-le puis lancez l\'impression.', 'ok'); return; }
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    f.srcdoc = html;
    f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { NF.toast('Impression impossible : ' + e.message, 'bad'); } setTimeout(() => f.remove(), 60000); };
  };
}
