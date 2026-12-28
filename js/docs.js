/* Générateur de facture — documents commerciaux : types, calculs, numérotation, rendu imprimable */
{
  const NF = window.NF;
  const { esc } = NF;

  // group : 'invoice' (comptable, paiements), 'quote' (acceptation), 'other'
  NF.TYPES = {
    facture: { label: 'Facture', title: 'Facture', group: 'invoice', route: 'nouvelle-facture', newLabel: 'Nouvelle facture', art: 'la facture', words: 'Arrêtée la présente facture' },
    devis: { label: 'Devis', title: 'Devis', group: 'quote', route: 'nouveau-devis', newLabel: 'Nouveau devis', art: 'le devis', words: 'Arrêté le présent devis' },
    proforma: { label: 'Facture proforma', title: 'Facture proforma', group: 'quote', route: 'nouvelle-proforma', newLabel: 'Nouvelle facture proforma', art: 'la facture proforma', words: 'Arrêtée la présente facture proforma' },
    commande: { label: 'Bon de commande', title: 'Bon de commande', group: 'quote', route: 'nouveau-bon-commande', newLabel: 'Nouveau bon de commande', art: 'le bon de commande', words: 'Arrêté le présent bon de commande' },
    acompte: { label: "Facture d'acompte", title: "Facture d'acompte", group: 'invoice', route: 'nouvelle-facture-acompte', newLabel: "Nouvelle facture d'acompte", art: "la facture d'acompte", words: "Arrêtée la présente facture d'acompte" },
    solde: { label: 'Facture de solde', title: 'Facture de solde', group: 'invoice', route: 'nouvelle-facture-solde', newLabel: 'Nouvelle facture de solde', art: 'la facture de solde', words: 'Arrêtée la présente facture de solde' },
    avoir: { label: 'Avoir', title: 'Facture d\'avoir', group: 'invoice', route: 'nouvel-avoir', newLabel: 'Nouvel avoir', art: "la facture d'avoir", words: "Arrêtée la présente facture d'avoir" },
    livraison: { label: 'Bon de livraison', title: 'Bon de livraison', group: 'other', route: 'nouveau-bon-livraison', newLabel: 'Nouveau bon de livraison', art: 'le bon de livraison', words: '' },
    intervention: { label: "Bon d'intervention", title: "Bon d'intervention", group: 'other', route: 'nouveau-bon-intervention', newLabel: "Nouveau bon d'intervention", art: "le bon d'intervention", words: '' },
    recu: { label: 'Reçu', title: 'Reçu de paiement', group: 'other', route: 'nouveau-recu', newLabel: 'Nouveau reçu', art: 'le reçu', words: 'Arrêté le présent reçu' },
  };
  // Identité visuelle et règles propres à chaque type de document
  NF.TYPE_NOTES = {
    facture: 'Facture : document comptable. Les paiements sont suivis et le reste à payer est calculé.',
    devis: "Devis : offre valable jusqu'à une date, à faire accepter par le client. Aucun paiement à enregistrer.",
    proforma: 'Facture proforma : document préalable, non comptabilisé. Elle ne vaut pas facture.',
    commande: "Bon de commande : engagement d'achat. Aucun paiement à enregistrer.",
    acompte: "Facture d'acompte : somme versée d'avance, à déduire de la facture de solde.",
    solde: 'Facture de solde : reste à payer une fois les acomptes déduits.',
    avoir: 'Avoir : annule ou réduit une facture. Les montants sont déduits et le remboursement est suivi.',
    livraison: 'Bon de livraison : atteste la remise des marchandises. Les prix peuvent être masqués.',
    intervention: "Bon d'intervention : atteste le travail réalisé chez le client.",
    recu: 'Reçu : atteste un paiement reçu, sans reste à payer.',
  };
  NF.typeBadge = t => '<span class="tbadge t-' + t + '">' + esc(NF.TYPES[t].label) + '</span>';
  NF.typeByRoute = r => Object.keys(NF.TYPES).find(k => NF.TYPES[k].route === r);
  // Types de documents activés dans « Votre compte » (la facture l'est toujours)
  NF.typeOn = t => t === 'facture' || NF.state?.settings?.modules?.[t] !== false;
  NF.enabledTypes = () => Object.keys(NF.TYPES).filter(NF.typeOn);
  NF.moduleOn = k => NF.state?.settings?.modules?.[k] !== false;
  NF.SALES_TYPES = ['facture', 'acompte', 'solde']; // chiffre d'affaires
  NF.ACCOUNTING_TYPES = ['facture', 'acompte', 'solde', 'avoir'];

  NF.UNITS = ['', 'u', 'pièce', 'h', 'jour', 'mois', 'an', 'forfait', 'kg', 'g', 'L', 'm', 'm²', 'm³', 'carton', 'lot', 'paquet', 'sac'];
  NF.EXPENSE_CATEGORIES = ['Achats de marchandises', 'Loyer', 'Salaires et charges', 'Transport et déplacements', 'Carburant', 'Électricité et eau', 'Téléphone et internet', 'Fournitures de bureau', 'Matériel et équipement', 'Marketing et publicité', 'Frais bancaires et Mobile Money', 'Impôts et taxes', 'Sous-traitance', 'Entretien et réparations', 'Autres'];
  NF.QUOTE_STATUSES = { pending: 'En attente', accepted: 'Accepté', rejected: 'Refusé', invoiced: 'Facturé' };

  /* ---------- Calculs ---------- */
  NF.lineCalc = (l, vatOn = true) => {
    const qty = NF.toNum(l.qty), price = NF.toNum(l.price), brut = qty * price;
    // Remise de ligne : en % (par défaut) ou en montant (l.discType === 'amt'), jamais au-delà du montant de la ligne
    const dv = Math.max(0, NF.toNum(l.discount));
    // 'amt' : montant retiré ; 'price' : prix final de la ligne (la remise est la différence) ; sinon : pourcentage
    const ht = l.discType === 'amt' ? Math.max(0, brut - Math.min(Math.abs(brut), dv)) : l.discType === 'price' ? (dv > 0 ? Math.min(brut, dv) : brut) : brut * (1 - Math.min(100, dv) / 100);
    const vat = vatOn && !l.vatOff ? NF.toNum(l.vat === '' || l.vat == null ? NF.market().vat : l.vat) : 0;
    return { ht, vat, tva: ht * vat / 100, ttc: ht * (1 + vat / 100) };
  };
  NF.calc = function (doc) {
    const dec = NF.cur(doc.currency).dec;
    const vatOn = !!doc.vatEnabled;
    let ht = 0, tva = 0;
    const byRate = {};
    (doc.items || []).forEach(l => {
      if (l.kind) return; // ligne de texte, saut de page ou sous-total
      const c = NF.lineCalc(l, vatOn);
      ht += c.ht; tva += c.tva;
      if (vatOn && c.vat) { byRate[c.vat] = byRate[c.vat] || { base: 0, tva: 0 }; byRate[c.vat].base += c.ht; byRate[c.vat].tva += c.tva; }
    });
    // Remise globale (en %) appliquée à tout le document : le HT et la TVA de chaque taux sont réduits dans la même proportion
    const gross = NF.round(ht, dec), gdv = Math.max(0, NF.toNum(doc.globalDiscount));
    const gd = doc.gdType === 'amt' ? (gross > 0 ? Math.min(100, gdv / gross * 100) : 0) : doc.gdType === 'price' ? (gross > 0 && gdv > 0 ? Math.max(0, 100 - Math.min(gdv, gross) / gross * 100) : 0) : Math.min(100, gdv);
    if (gd > 0) { const f = 1 - gd / 100; ht *= f; tva *= f; Object.values(byRate).forEach(r => { r.base *= f; r.tva *= f; }); }
    ht = NF.round(ht, dec); tva = NF.round(tva, dec);
    const discount = gd > 0 ? NF.round(gross - ht, dec) : 0;
    const ttc = NF.round(ht + tva, dec);
    const paid = NF.round((doc.payments || []).reduce((s, p) => s + NF.toNum(p.amount), 0), dec);
    return { ht, tva, ttc, byRate, paid, gross, discount, gd, gdType: doc.gdType === 'amt' || doc.gdType === 'price' ? doc.gdType : 'pct', rest: NF.round(Math.max(0, ttc - paid), dec) };
  };

  // État affiché : { key, label, cls }
  NF.docStatus = function (doc) {
    const g = NF.TYPES[doc.type]?.group;
    if (doc.status === 'cancelled') return { key: 'cancelled', label: 'Annulé' + (doc.type === 'facture' || doc.type === 'proforma' ? 'e' : ''), cls: '' };
    if (g === 'quote') {
      const k = doc.status in NF.QUOTE_STATUSES ? doc.status : 'pending';
      if (k === 'pending' && doc.dueDate && doc.dueDate < NF.today()) return { key: 'expired', label: 'Expiré', cls: 'warn' };
      return { key: k, label: NF.QUOTE_STATUSES[k], cls: { accepted: 'ok', rejected: 'bad', invoiced: 'info', pending: 'warn' }[k] };
    }
    if (g === 'invoice') {
      const t = doc.totals || NF.calc(doc);
      const fem = doc.type !== 'avoir';
      if (t.ttc > 0 && t.paid >= t.ttc) return { key: 'paid', label: doc.type === 'avoir' ? 'Remboursé' : 'Payée', cls: 'ok' };
      if (t.paid > 0) return { key: 'partial', label: fem ? 'Partiellement payée' : 'Partiellement remboursé', cls: 'info' };
      if (doc.dueDate && doc.dueDate < NF.today() && doc.type !== 'avoir') return { key: 'overdue', label: 'En retard', cls: 'bad' };
      if (doc.status === 'sent') return { key: 'sent', label: fem ? 'Envoyée' : 'Envoyé', cls: 'info' };
      return { key: 'issued', label: fem ? 'Créée' : 'Créé', cls: 'warn' };
    }
    return { key: 'issued', label: 'Émis', cls: 'info' };
  };
  // Exercice comptable contenant la date (début paramétrable, janvier par défaut)
  NF.fiscalRange = function (date = NF.today(), offset = 0) {
    const m0 = Math.min(12, Math.max(1, parseInt(NF.state?.settings?.fiscalStart, 10) || 1)) - 1;
    const d = NF.parseDate(date) || new Date();
    let y = d.getFullYear(); if (d.getMonth() < m0) y--;
    y += offset;
    return [NF.iso(new Date(y, m0, 1)), NF.iso(new Date(y + 1, m0, 0))];
  };
  NF.STATUS_FILTERS = [
    ['issued', 'Créée / en attente de paiement'], ['sent', 'Envoyée'], ['overdue', 'En retard'], ['partial', 'Partiellement payée'], ['paid', 'Payée'],
    ['pending', 'Devis en attente'], ['accepted', 'Accepté'], ['rejected', 'Refusé'], ['invoiced', 'Facturé'], ['expired', 'Expiré'], ['cancelled', 'Annulé(e)'],
  ];

  /* ---------- Échéances ---------- */
  NF.TERMS = [['d:5', '5 jours'], ['d:10', '10 jours'], ['d:15', '15 jours'], ['d:30', '30 jours'], ['d:45', '45 jours'], ['d:60', '60 jours'], ['d:90', '90 jours'],
    ['d:0', 'À réception'], ['order', 'À la commande'], ['eom', 'Fin du mois'], ['eom:30', '30 jours fin de mois'], ['eom:45', '45 jours fin de mois'], ['eom:60', '60 jours fin de mois'], ['custom', 'Date choisie']];
  NF.dueFromTerm = function (code, issue) {
    if (!issue) return '';
    const endOfMonth = iso => { const d = NF.parseDate(iso); return NF.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
    if (code === 'order') return issue;
    if (code === 'eom') return endOfMonth(issue);
    if (code.startsWith('eom:')) return endOfMonth(NF.addDays(issue, +code.slice(4)));
    if (code.startsWith('d:')) return NF.addDays(issue, +code.slice(2));
    return '';
  };
  NF.guessTerm = function (issue, due) {
    if (!due) return 'custom';
    const hit = NF.TERMS.find(t => t[0] !== 'custom' && t[0] !== 'order' && NF.dueFromTerm(t[0], issue) === due);
    return hit ? hit[0] : 'custom';
  };
  // Service émetteur : ses coordonnées remplacent celles de l'entreprise sur le document
  NF.docSeller = function (doc, settings) {
    const s = settings || NF.state.settings, co = { ...s.company, ...(doc.seller || {}) };
    const dep = doc.departmentId && (s.departments || []).find(d => d.id === doc.departmentId);
    if (dep) ['name', 'address', 'postal', 'city', 'phone', 'email'].forEach(k => { if (String(dep[k] || '').trim()) co[k] = dep[k]; });
    return co;
  };
  NF.sellerFromSettings = function () {
    const co = NF.state.settings.company;
    return { name: co.name || NF.state.account.name, legalName: co.legalName || '', address: co.address, postal: co.postal || '', city: co.city, country: co.country, ncc: co.ncc, rccm: co.rccm, phone: co.phone, email: co.email };
  };
  // Fiche contact -> bloc « Acheteur » d'un document
  NF.contactToClient = c => ({ name: c.name, nature: c.nature || 'pro', contactName: c.contactName || '', address: c.address || '', postal: c.postal || '', city: c.city || '', country: c.country || '', ncc: c.ncc || '', rccm: c.rccm || '',
    email: c.email || '', reminderEmail: c.reminderEmail || '', phone: c.mobile || c.phone || '' });
  // Réduction, taxe, échéance et mode de règlement par défaut du contact (nouveaux documents)
  NF.applyContactDefaults = function (doc, c) {
    const g = NF.TYPES[doc.type].group;
    if (c.method && g !== 'other') doc.paymentMethod = c.method;
    if (c.term && g === 'invoice' && doc.type !== 'avoir') { doc.paymentTerm = c.term; doc.dueDate = NF.dueFromTerm(c.term, doc.issueDate); }
    (doc.items || []).forEach(l => {
      if (l.kind) return;
      if (c.discount) l.discount = c.discount;
      if (c.vat !== '' && c.vat != null && false) l.vat = c.vat;
    });
    if (c.discount) doc.showDiscount = true;
    return doc;
  };
  NF.DATE_LABELS = ['Date de vente', 'Date de livraison', 'Date de prestation', 'Date de commande'];

  /* ---------- Numérotation ---------- */
  NF.formatNumber = function (type, date, n) {
    const s = NF.state.settings;
    const d = NF.parseDate(date) || new Date();
    return (s.numberFormat || '{P}-{AAAA}-{NUM}')
      .replace('{P}', s.prefixes?.[type] || type.slice(0, 2).toUpperCase())
      .replace('{AAAA}', d.getFullYear()).replace('{AA}', String(d.getFullYear()).slice(2))
      .replace('{MM}', String(d.getMonth() + 1).padStart(2, '0'))
      .replace('{NUM}', String(n).padStart(4, '0'));
  };
  NF.nextNumber = function (type, date, exceptId) {
    const year = (date || NF.today()).slice(0, 4);
    const fmt = NF.state.settings.numberFormat || '';
    const perYear = fmt.includes('{AAAA}') || fmt.includes('{AA}');
    let max = 0;
    NF.data.list('documents').forEach(d => {
      if (d.type !== type || d.id === exceptId) return;
      if (perYear && (d.issueDate || '').slice(0, 4) !== year) return;
      const m = String(d.number || '').match(/(\d+)\s*$/);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return NF.formatNumber(type, date, max + 1);
  };

  NF.newDoc = function (type, extra = {}) {
    const s = NF.state.settings;
    const g = NF.TYPES[type].group;
    const issueDate = NF.today();
    const doc = {
      id: NF.uid(), type, number: '', issueDate, saleDate: issueDate, saleLabel: 'Date de vente', place: s.company.city || '',
      dueDate: g === 'quote' ? NF.addDays(issueDate, s.quoteDays || 30) : g === 'invoice' && type !== 'avoir' ? NF.addDays(issueDate, s.paymentDays ?? 30) : '',
      seller: NF.sellerFromSettings(), subject: '', salesperson: '', test: false, template: '', showDiscount: false, hideSignature: false, departmentId: '', warehouseId: '', lang: s.docLang || 'fr',
      currency: s.currency || 'XOF', vatEnabled: !!s.vatEnabled,
      clientId: '', client: { name: '', nature: 'pro', contactName: '', address: '', postal: '', city: '', country: s.company.country || '', ncc: '', rccm: '', email: '', phone: '' },
      items: [NF.newLine()], payments: [], status: g === 'quote' ? 'pending' : 'issued',
      notes: s.notes || '', terms: s.terms || '', sourceId: '', paymentMethod: g === 'invoice' || type === 'proforma' ? (s.defaultMethod || '') : '',
      ...extra,
    };
    doc.number = NF.nextNumber(type, doc.issueDate);
    doc.paymentTerm = NF.guessTerm(issueDate, doc.dueDate);
    return doc;
  };
  // Taux de TVA proposés sur chaque ligne : taux du pays en premier, puis les taux courants
  NF.lineVatRates = () => {
    const base = NF.market().vat, list = [0, 2.1, 5, 7.7, 8.5, 9, 10, 14, 15, 18, 19, 20];
    return [base, ...list.filter(r => r !== base)];
  };
  NF.newLine = () => ({ id: NF.uid(), productId: '', name: '', desc: '', qty: 1, unit: '', price: 0, discount: 0, vat: NF.state?.settings?.vatEnabled ? NF.state.settings.vatDefault ?? NF.market().vat : 0 });

  // Créer un document à partir d'un autre (conversion, avoir, duplication)
  NF.derive = function (src, type) {
    const base = NF.newDoc(type);
    const d = {
      ...base,
      currency: src.currency, vatEnabled: src.vatEnabled, clientId: src.clientId, client: NF.clone(src.client),
      items: NF.clone(src.items).map(l => ({ ...l, id: NF.uid() })), notes: src.notes, terms: src.terms,
      paymentMethod: src.paymentMethod, sourceId: src.id,
      seller: NF.clone(src.seller || base.seller), subject: src.subject || '', salesperson: src.salesperson || '', template: src.template || '', showDiscount: !!src.showDiscount,
      hideSignature: !!src.hideSignature, reverseCharge: !!src.reverseCharge, place: src.place || base.place,
      departmentId: src.departmentId || '', warehouseId: src.warehouseId || '', lang: src.lang || base.lang, globalDiscount: src.globalDiscount || 0, gdType: src.gdType || 'pct', internalNote: src.internalNote || '',
    };
    return d;
  };

  /* ---------- Stock : mouvements saisis + ventes (factures, acomptes) − avoirs ---------- */
  // Entrepôts : sans entrepôt défini, le stock est global ; sinon un mouvement sans entrepôt (ou d'un entrepôt supprimé) va au premier
  NF.warehouses = () => NF.state?.settings?.warehouses || [];
  const whOf = id => { const l = NF.warehouses(); return l.some(w => w.id === id) ? id : (l[0]?.id || ''); };
  // { produit : { entrepôt : quantité } }
  NF.stockTable = function () {
    const t = {}, add = (pid, wh, q) => { if (pid in t) t[pid][wh] = (t[pid][wh] || 0) + q; };
    NF.data.list('products').forEach(p => { if (p.track) { t[p.id] = {}; (p.moves || []).forEach(x => add(p.id, whOf(x.wh), NF.toNum(x.qty))); } });
    NF.data.list('documents').forEach(d => {
      if (d.status === 'cancelled' || d.test || !(NF.ACCOUNTING_TYPES.includes(d.type))) return;
      const k = d.type === 'avoir' ? 1 : -1, wh = whOf(d.warehouseId);
      (d.items || []).forEach(l => { if (l.productId) add(l.productId, wh, k * NF.toNum(l.qty)); });
    });
    return t;
  };
  NF.stockMap = function (whId) {
    const m = {}, t = NF.stockTable();
    Object.keys(t).forEach(pid => { m[pid] = whId === undefined ? Object.values(t[pid]).reduce((a, b) => a + b, 0) : (t[pid][whId] || 0); });
    return m;
  };

  /* ---------- Factures récurrentes ---------- */
  NF.RECUR = { week: ['Toutes les semaines', 7, 0], month: ['Tous les mois', 0, 1], bimonth: ['Tous les 2 mois', 0, 2], quarter: ['Tous les trimestres', 0, 3], semester: ['Tous les semestres', 0, 6], year: ['Tous les ans', 0, 12] };
  NF.recurNext = (date, every) => {
    const [, days, months] = NF.RECUR[every] || NF.RECUR.month;
    if (days) return NF.addDays(date, days);
    const d = NF.parseDate(date), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + months);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));   // 31 janvier + 1 mois = 28/29 février
    return NF.iso(d);
  };
  // Crée les factures dont la date est arrivée (au plus 12 rattrapages par modèle) ; renvoie leur nombre
  NF.runRecurring = async function () {
    if (!NF.can('write')) return 0; // un lecteur ne crée rien
    const today = NF.today(); let made = 0;
    for (const src of NF.data.list('documents')) {
      const r = src.recur; if (!r || !r.next || r.stopped) continue;
      let guard = 0;
      while (r.next <= today && (!r.end || r.next <= r.end) && guard++ < 12) {
        const d = NF.derive(src, src.type);
        d.issueDate = d.saleDate = r.next;
        d.dueDate = src.dueDate && src.issueDate ? NF.addDays(r.next, Math.round((NF.parseDate(src.dueDate) - NF.parseDate(src.issueDate)) / 864e5)) : d.dueDate;
        d.paymentTerm = NF.guessTerm(d.issueDate, d.dueDate);
        d.number = NF.nextNumber(d.type, d.issueDate); d.sourceId = ''; d.recurFrom = src.id; d.totals = NF.calc(d);
        await NF.data.put('documents', d); made++;
        r.next = NF.recurNext(r.next, r.every);
      }
      if (r.end && r.next > r.end) r.stopped = true;
      await NF.data.put('documents', src);
    }
    if (made) NF.toast(made + ' facture(s) récurrente(s) créée(s) automatiquement.', 'ok');
    return made;
  };

  /* ---------- Rendu du document (A4) ---------- */
  NF.TEMPLATES = [
    ['prestige', 'Prestige doré', 'Titre souligné, cadres dorés, visas propres à chaque type'],
    ['classique', 'Classique', 'Logo à gauche, titre à droite'],
    ['droite', 'Logo à droite', 'En-tête inversé'],
    ['bandeau', 'Bandeau', 'En-tête sur fond de couleur'],
    ['encadre', 'Encadré', 'Blocs et tableau bordés'],
    ['gris', 'Gris', 'Tons neutres, en-têtes gris'],
    ['sobre', 'Noir et blanc', 'Sans couleur, idéal à photocopier'],
    ['elegant', 'Élégant', 'Titres à empattements, centré'],
    ['compact', 'Compact', 'Texte resserré pour les longues listes'],
    ['moderne', 'Moderne', 'Barre de couleur à gauche, titre léger'],
    ['executif', 'Exécutif', 'En-tête sombre, filets dorés'],
    ['minimal', 'Minimal', 'Épuré : filets fins, beaucoup d\'air'],
    ['bandes', 'Bandes', 'Grand titre, filet épais et bande en pied de page'],
    ['cartouche', 'Cartouche', 'Titre et dates dans un cadre, tableau quadrillé'],
    ['ruban', 'Ruban', 'Étiquette de couleur pour le type et le numéro'],
    ['classe', 'Classique doré', 'Sobre, serif, filets dorés'],
    ['ardoise', 'Ardoise', 'Colonne grise pour les totaux, tons neutres'],
    ['pointille', 'Pointillé', 'Séparateurs en pointillés, style carnet'],
    ['vibrant', 'Vibrant', 'Cartes arrondies et teintes de la couleur choisie'],
  ];

  // Facture en anglais : libellés fixes du document (le contenu saisi n'est jamais traduit)
  NF.DOC_LANGS = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['ar', 'العربية']];
  const EN = {
    'Facture': 'Invoice', 'Devis': 'Quote', 'Facture proforma': 'Proforma invoice', 'Bon de commande': 'Purchase order', "Facture d'acompte": 'Down payment invoice',
    'Facture de solde': 'Final invoice', "Facture d'avoir": 'Credit note', 'Bon de livraison': 'Delivery note', "Bon d'intervention": 'Service report', 'Reçu de paiement': 'Payment receipt',
    'Expéditeur': 'Sender', 'Destinataire': 'Recipient', 'Émetteur': 'Issuer', 'Fournisseur': 'Supplier', 'Prestataire': 'Service provider', 'Client': 'Customer', 'Payeur': 'Payer',
    'Vendeur': 'Seller', 'Acheteur': 'Buyer', 'Facturé à': 'Bill to',
    'Visa expéditeur': 'Sender signature', 'Visa client': 'Customer signature', 'Visa émetteur': 'Issuer signature', 'Acceptation fournisseur': 'Supplier acceptance', 'Visa technicien': 'Technician signature',
    'Cachet / signature': 'Stamp / signature', 'Acceptation client': 'Customer acceptance', 'Accusé client': 'Customer acknowledgement', 'Mention Lu et approuvé': 'Write "Read and approved"', 'Mention Bon pour accord': 'Write "Agreed"',
    'N°': 'No.', 'Date': 'Date', 'Lieu': 'Place', 'Date de vente': 'Sale date', 'N° de commande': 'Order no.', 'Contact client': 'Customer contact', 'Émis par': 'Issued by',
    'Livraison prévue': 'Expected delivery', "Valable jusqu'au": 'Valid until', 'Livraison': 'Delivery', 'Échéance': 'Due date',
    'Réf.': 'Ref.', 'Désignation': 'Description', 'Quantité': 'Quantity', 'Unité': 'Unit', 'Qté': 'Qty', 'P.U.': 'Unit price', 'Remise': 'Discount', 'TVA': 'VAT', 'Total': 'Total',
    'Sous-total': 'Subtotal', 'Aucune ligne': 'No items', 'Acompte(s) lié(s)': 'Linked down payment(s)', 'Acompte ': 'Down payment ', 'Total HT': 'Total excl. VAT', 'Total TTC': 'Total incl. VAT', 'Total à déduire': 'Total to deduct',
    'Montant payé': 'Amount paid', 'Remboursé': 'Refunded', 'Déjà payé': 'Already paid', 'Reste à payer': 'Balance due',
    'Document non contractuel — ne vaut pas facture': 'Non-contractual document — not an invoice', 'Avoir sur la facture n° ': 'Credit note for invoice no. ', 'Avoir — montant à déduire': 'Credit note — amount to deduct', 'Acompte — à déduire de la facture de solde': 'Down payment — to be deducted from the final invoice', 'Solde après acomptes': 'Balance after down payments', 'Reçu pour acquit': 'Received with thanks',
    'Règlement': 'Payment', 'Informations': 'Information', 'Conditions de livraison': 'Delivery conditions', 'Réserves et mentions légales': 'Reservations and legal notices', 'Conditions': 'Terms', 'Mentions': 'Notes',
    'Mode de règlement : ': 'Payment method: ', 'À régler avant le ': 'Payable before ', 'Banque : ': 'Bank: ', 'Mobile Money : ': 'Mobile Money: ',
    'Objet :': 'Subject:', 'Réf. : ': 'Ref.: ', 'Date : ': 'Date: ', 'Signature :': 'Signature:', 'Document test': 'Test document', 'au capital de ': 'share capital ',
    'Tél. : ': 'Tel.: ', 'Dénomination sociale : ': 'Legal name: ', 'Régime : ': 'Tax regime: ', "À l'attention de ": 'Attn: ', 'Autoliquidation': 'Reverse charge', ' : la taxe est due par le preneur.': ': the tax is payable by the customer.',
    'Client : ': 'Customer: ', 'Tél. ': 'Tel. ', 'N° ': 'No. ', 'TOTAL TTC': 'TOTAL INCL. VAT', 'TOTAL': 'TOTAL', 'PAYÉ': 'PAID', 'Paiement': 'Payment', 'Merci pour votre confiance.': 'Thank you for your business.', 'Remise ': 'Discount ',
    'Payée': 'Paid', 'Payé': 'Paid', 'Annulée': 'Cancelled', 'Annulé': 'Cancelled', 'Montants exprimés en ': 'Amounts in ',
  };
  const ENT = { avoir: 'Credit note', recu: 'Payment receipt' };
  Object.assign(EN, { '#avoir': 'Credit note', '#recu': 'Payment receipt', ' HT': ' excl. VAT', ' sur ': ' on ', ' n° ': ' no. ', ' du ': ' of ' });
  const DT = { en: EN, ...(window.NF_DOC_TR || {}) };
  NF.docLang = doc => (doc && DT[doc.lang]) ? doc.lang : 'fr';
  // Traduction d'un libellé fixe selon la langue du document (tickets, e-mails)
  NF.docTr = (doc, x) => { const t = DT[NF.docLang(doc)]; return (t && t[x]) || x; };
  NF.typeLabel = doc => { const T = NF.TYPES[doc.type], t = DT[NF.docLang(doc)]; return t ? (t['#' + doc.type] || t[T.label] || T.label) : T.label; };
  const typeTitle = (doc, T) => { const t = DT[NF.docLang(doc)]; return t ? (t['#' + doc.type] || t[T.title] || T.title) : T.title; };
  // Libellés des parties et cases de visa propres à chaque type de document
  const PL = { livraison: ['Expéditeur', 'Destinataire'], commande: ['Émetteur', 'Fournisseur'], intervention: ['Prestataire', 'Client'], recu: ['Émetteur', 'Payeur'],
    devis: ['Émetteur', 'Client'], proforma: ['Émetteur', 'Client'], avoir: ['Émetteur', 'Client'], solde: ['Émetteur', 'Client'], acompte: ['Émetteur', 'Client'] };
  const OK = 'Mention Lu et approuvé', BPA = 'Mention Bon pour accord';
  const VISA = { livraison: [['Visa expéditeur'], ['Visa client', OK]], commande: [['Visa émetteur'], ['Acceptation fournisseur', BPA]], intervention: [['Visa technicien'], ['Visa client', OK]],
    recu: [['Visa émetteur'], ['Cachet / signature']], devis: [['Visa émetteur'], ['Acceptation client', BPA]], proforma: [['Visa émetteur'], ['Acceptation client', BPA]],
    avoir: [['Visa émetteur'], ['Accusé client', OK]], solde: [['Visa émetteur'], ['Visa client', OK]], acompte: [['Visa émetteur'], ['Visa client', OK]] };
  NF.renderPaper = function (doc, opts = {}) {
    const s = { ...NF.state.settings, ...(opts.settings || {}) }, T = NF.TYPES[doc.type];
    const lg = NF.docLang(doc), en = lg !== 'fr', L = x => NF.docTr(doc, x);
    const co = NF.docSeller(doc, s);
    const tpl0 = opts.template || doc.template || s.template || 'prestige', tpl = NF.TEMPLATES.some(x => x[0] === tpl0) ? tpl0 : 'prestige';
    const t = NF.calc(doc), c = doc.currency, m = v => NF.money(v, c);
    const vatOn = !!doc.vatEnabled;
    const KIND = { proforma: 'Document non contractuel — ne vaut pas facture', avoir: 'Avoir — montant à déduire', acompte: 'Acompte — à déduire de la facture de solde', solde: 'Solde après acomptes', recu: 'Reçu pour acquit' };
    const showPrices = !(doc.type === 'livraison' && doc.hidePrices);
    const st = NF.docStatus(doc);
    const src = doc.sourceId ? NF.data.get('documents', doc.sourceId) : null;
    const line = (...a) => a.filter(Boolean).map(esc).join('<br>');
    const coLines = line(co.legalName && L('Dénomination sociale : ') + co.legalName, co.address, [co.postal, co.city].filter(Boolean).join(' ') + (co.country ? (co.postal || co.city ? ', ' : '') + co.country : ''), co.phone && L('Tél. : ') + co.phone, co.email, co.website,
      co.ncc && NF.taxShort() + ' : ' + co.ncc, co.rccm && NF.regShort() + ' : ' + co.rccm, co.taxRegime && L('Régime : ') + co.taxRegime + (co.taxOffice ? ' — ' + co.taxOffice : ''));
    const cl = doc.client || {};
    const clLines = line(cl.contactName && L("À l'attention de ") + cl.contactName, cl.address, [cl.postal, cl.city].filter(Boolean).join(' ') + (cl.country ? (cl.postal || cl.city ? ', ' : '') + cl.country : ''),
      cl.phone && L('Tél. : ') + cl.phone, cl.email, cl.ncc && NF.taxShort() + ' : ' + cl.ncc, cl.rccm && NF.regShort() + ' : ' + cl.rccm);
    const dates = [
      [L('N°'), doc.number],
      [L('Date'), NF.fdate(doc.issueDate)],
      doc.place ? [L('Lieu'), doc.place] : null,
      doc.saleDate && (doc.saleDate !== doc.issueDate || (doc.saleLabel && doc.saleLabel !== 'Date de vente')) && doc.type !== 'recu' ? [L(doc.saleLabel || 'Date de vente'), NF.fdate(doc.saleDate)] : null,
      doc.type === 'livraison' && src && src.type === 'commande' ? [L('N° de commande'), src.number] : null,
      doc.type === 'livraison' && cl.contactName ? [L('Contact client'), cl.contactName] : null,
      doc.salesperson ? [L(doc.type === 'livraison' ? 'Émis par' : 'Vendeur'), doc.salesperson] : null,
      doc.dueDate ? [L(doc.type === 'commande' ? 'Livraison prévue' : T.group === 'quote' ? "Valable jusqu'au" : doc.type === 'livraison' ? 'Livraison' : 'Échéance'), NF.fdate(doc.dueDate)] : null,
    ].filter(Boolean);

    const hasDiscount = !!doc.showDiscount || (doc.items || []).some(l => !l.kind && NF.toNum(l.discount));
    const isBL = doc.type === 'livraison' && !showPrices;
    const cols = isBL ? 4 : 2 + (showPrices ? 2 + (hasDiscount ? 1 : 0) + (vatOn ? 1 : 0) : 0);
    const head = isBL ? '<thead><tr><th>' + L('Réf.') + '</th><th>' + L('Désignation') + '</th><th class="r">' + L('Quantité') + '</th><th>' + L('Unité') + '</th></tr></thead>' : '<thead><tr><th>' + L('Désignation') + '</th><th class="r">' + L('Qté') + '</th>' + (showPrices ? '<th class="r">' + L('P.U.') + '</th>' + (hasDiscount ? '<th class="r">' + L('Remise') + '</th>' : '') + (vatOn ? '<th class="r">' + L('TVA') + '</th>' : '') + '<th class="r">' + L('Total') + '</th>' : '') + '</tr></thead>';
    // Les sauts de page découpent le tableau en plusieurs segments
    const segs = [[]], linked = [];
    let run = 0;
    (doc.items || []).forEach(l => {
      if (l.kind === 'break') { segs.push([]); return; }
      if (l.kind === 'text') { if (String(l.text || '').trim()) segs[segs.length - 1].push('<tr class="tx"><td colspan="' + cols + '">' + esc(l.text) + '</td></tr>'); return; }
      if (l.kind === 'subtotal') { segs[segs.length - 1].push('<tr class="st"><td colspan="' + (cols - 1) + '">' + L('Sous-total') + (vatOn ? L(' HT') : '') + '</td><td class="r">' + m(run) + '</td></tr>'); run = 0; return; }
      if (!(l.name || l.desc || NF.toNum(l.price))) return;
      const lc = NF.lineCalc(l, vatOn);
      if (l.acompteOf) { linked.push({ label: l.name, amount: lc.ht }); return; }
      run += lc.ht;
      if (isBL) { segs[segs.length - 1].push('<tr><td class="rf2">' + esc(l.ref || '') + '</td><td><strong>' + esc(l.name) + '</strong>' + (l.desc ? '<div class="d">' + esc(l.desc) + '</div>' : '') + '</td><td class="r">' + NF.num(l.qty, Number.isInteger(NF.toNum(l.qty)) ? 0 : 2) + '</td><td>' + esc(l.unit || '') + '</td></tr>'); return; }
      segs[segs.length - 1].push('<tr><td><strong>' + esc(l.name) + '</strong>' + (l.ref ? ' <span class="rf">' + L('Réf.') + ' ' + esc(l.ref) + '</span>' : '') + (l.desc ? '<div class="d">' + esc(l.desc) + '</div>' : '') + '</td>' +
        '<td class="r">' + NF.num(l.qty, Number.isInteger(NF.toNum(l.qty)) ? 0 : 2) + (l.unit ? ' ' + esc(l.unit) : '') + '</td>' +
        (showPrices ? '<td class="r">' + m(l.price) + '</td>' +
          (hasDiscount ? '<td class="r">' + (NF.toNum(l.discount) ? (l.discType === 'amt' ? m(l.discount) : l.discType === 'price' ? m(Math.max(0, NF.toNum(l.qty) * NF.toNum(l.price) - lc.ht)) : NF.pct(l.discount)) : '—') + '</td>' : '') +
          (vatOn ? '<td class="r">' + (l.vatOff ? '—' : NF.pct(lc.vat)) + '</td>' : '') +
          '<td class="r">' + m(lc.ht) + '</td>' : '') + '</tr>');
    });
    const linesHtml = segs.map((rows, i) => (i ? '<div class="p-break" style="break-after:page;page-break-after:always"></div>' : '') + '<table class="p-lines">' + head + '<tbody>' + (rows.join('') || (i ? '' : '<tr><td colspan="' + cols + '" style="color:#64737a">' + L('Aucune ligne') + '</td></tr>')) + '</tbody></table>').join('');

    const linkedHtml = linked.length ? '<div class="p-linked avoid-break"><h4>' + L('Acompte(s) lié(s)') + '</h4><table>' + linked.map(a => '<tr><td>' + esc(a.label.replace(/^Acompte déjà facturé : /, L('Acompte '))) + '</td><td class="r">' + m(-a.amount) + '</td></tr>').join('') + '</table></div>' : '';
    const curNote = T.group === 'quote' && showPrices ? '<p class="p-curnote">' + L('Montants exprimés en ') + esc(NF.CURRENCIES[c]?.label || c) + '</p>' : '';
    const rates = Object.keys(t.byRate).sort((a, b) => a - b);
    const tot = showPrices ? '<table class="p-tot">' +
      (t.discount > 0 ? '<tr><td>' + L('Sous-total') + '</td><td>' + m(t.gross) + '</td></tr><tr><td>' + L('Remise') + (t.gdType === 'pct' ? ' ' + NF.pct(t.gd) : '') + '</td><td>−' + m(t.discount) + '</td></tr>' : '') +
      (vatOn ? '<tr><td>' + L('Total HT') + '</td><td>' + m(t.ht) + '</td></tr>' : '') +
      (vatOn ? rates.map(r => '<tr><td>' + L('TVA') + ' ' + NF.pct(r) + (rates.length > 1 ? L(' sur ') + m(t.byRate[r].base) : '') + '</td><td>' + m(t.byRate[r].tva) + '</td></tr>').join('') || '<tr><td>' + L('TVA') + '</td><td>' + m(0) + '</td></tr>' : '') +
      '<tr class="g"><td>' + L(doc.type === 'avoir' ? 'Total à déduire' : vatOn ? 'Total TTC' : 'Total') + '</td><td>' + m(t.ttc) + '</td></tr>' +
      (doc.type === 'recu' ? '<tr class="rest"><td>' + L('Montant payé') + '</td><td>' + m(t.ttc) + '</td></tr>' : '') +
      (T.group === 'invoice' && t.paid > 0 ? '<tr><td>' + L(doc.type === 'avoir' ? 'Remboursé' : 'Déjà payé') + '</td><td>' + m(t.paid) + '</td></tr><tr class="rest"><td>' + L('Reste à payer') + '</td><td>' + m(t.rest) + '</td></tr>' : '') +
      '</table>' : '';

    const words = showPrices && T.words && s.showWords !== false && !en ? '<p class="p-words"><strong>Montant en lettres</strong>' + esc(T.words) + ' à la somme de : <b>' + esc(NF.amountInWords(t.ttc, c).replace(/^./, ch => ch.toLowerCase())) + (vatOn ? ' TTC' : '') + '</b>.</p>' : '';

    const pay = [];
    if (doc.paymentMethod) pay.push(L('Mode de règlement : ') + doc.paymentMethod);
    if (T.group === 'invoice' && doc.dueDate && doc.type !== 'avoir') pay.push(L('À régler avant le ') + NF.fdate(doc.dueDate));
    if (s.showPayInfo !== false && (co.bank || co.iban)) pay.push(L('Banque : ') + [co.bank, co.iban].filter(Boolean).join(' — '));
    if (s.showPayInfo !== false && co.mobileMoney) pay.push(L('Mobile Money : ') + co.mobileMoney);
    const info = (pay.length && showPrices ? '<div><h4>' + L('Règlement') + '</h4><p>' + esc(pay.join('\n')) + '</p></div>' : '<div></div>') +
      (doc.notes ? '<div><h4>' + L(doc.type === 'livraison' ? 'Conditions de livraison' : 'Informations') + '</h4><p>' + esc(doc.notes) + '</p></div>' : '') +
      (doc.terms ? '<div><h4>' + L(doc.type === 'livraison' ? 'Réserves et mentions légales' : T.group === 'quote' ? 'Conditions' : 'Mentions') + '</h4><p>' + esc(doc.terms) + '</p></div>' : '');

    const stamp = doc.test ? '<div class="p-stamp test">' + L('Document test') + '</div>' : st.key === 'paid' || (doc.type === 'recu' && doc.status !== 'cancelled') ? '<div class="p-stamp paid">' + esc(L(doc.type === 'recu' ? 'Payé' : st.label)) + '</div>' : st.key === 'cancelled' ? '<div class="p-stamp cancel">' + esc(L(st.label)) + '</div>' : '';
    const legal = s.footer || [co.name, co.legalForm, co.capital && L('au capital de ') + co.capital, co.rccm && NF.regShort() + ' ' + co.rccm, co.ncc && NF.taxShort() + ' ' + co.ncc, co.address, co.city].filter(Boolean).join(' — ');
    const coName = co.name || NF.state.account.name;

    return '<article class="paper t-' + esc(tpl) + '"' + (lg === 'ar' ? ' dir="rtl"' : '') + ' style="--dc:' + esc(s.docColor || '#0b6b8a') + '">' + stamp +
      '<div class="p-head"><div>' + (co.logo ? '<div class="p-logo"><img src="' + esc(co.logo) + '" alt=""></div>' : '<div class="p-co">' + esc(coName) + '</div>') + '</div>' +
      '<div class="p-title"><h2>' + esc(typeTitle(doc, T)) + '</h2><table>' + dates.map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + esc(v) + '</td></tr>').join('') + '</table>' +
      (KIND[doc.type] ? '<div class="p-kind t-' + doc.type + '">' + esc(L(doc.type === 'avoir' && src ? 'Avoir sur la facture n° ' : KIND[doc.type]) + (doc.type === 'avoir' && src ? src.number : '')) + '</div>' : '') + '</div></div>' +
      '<div class="p-parties"><div class="p-box"><h4>' + L(PL[doc.type] ? PL[doc.type][0] : T.group === 'quote' ? 'Vendeur' : 'Émetteur') + '</h4><div class="nm">' + esc(coName) + '</div>' + (co.legalForm ? '<div>' + esc(co.legalForm) + '</div>' : '') + coLines + '</div>' +
      '<div class="p-box client"><h4>' + L(PL[doc.type] ? PL[doc.type][1] : T.group === 'quote' ? 'Acheteur' : 'Facturé à') + '</h4><div class="nm">' + esc(cl.name || '—') + '</div>' + clLines + '</div></div>' +
      (doc.subject ? '<p class="p-subject"><strong>' + L('Objet :') + '</strong> ' + esc(doc.subject) + '</p>' : '') +
      (src ? '<p class="p-ref">' + L('Réf. : ') + esc(NF.typeLabel({ type: src.type, lang: doc.lang })) + L(' n° ') + esc(src.number) + L(' du ') + NF.fdate(src.issueDate) + '</p>' : '') +
      curNote + linesHtml + linkedHtml +
      '<div class="p-sum avoid-break">' + tot + '</div>' + words +
      (doc.reverseCharge ? '<p class="p-rc"><strong>' + L('Autoliquidation') + '</strong>' + L(' : la taxe est due par le preneur.') + '</p>' : '') +
      '<div class="p-info avoid-break">' + info + '</div>' +
      (s.showSignature !== false && !doc.hideSignature && VISA[doc.type] ? '<div class="p-sign2 avoid-break">' + VISA[doc.type].map(v => '<div><h4>' + esc(L(v[0])) + '</h4>' + (v[1] ? '<p class="mention">(' + esc(L(v[1])) + ')</p>' : '') + '<p>' + L('Date : ') + '</p><p>' + L('Signature :') + '</p></div>').join('') + '</div>' : '') +
      '<div class="p-foot">' + esc(legal) + '</div></article>';
  };

  // Fichier HTML autonome (styles inclus) : s'ouvre dans n'importe quel navigateur et s'imprime en A4
  NF.docHtml = function (doc) { return NF.docsHtml([doc], NF.TYPES[doc.type].label + ' ' + doc.number); };
  NF.docsHtml = function (docs, title) {
    let css = '';
    for (const sh of document.styleSheets) { try { css += Array.from(sh.cssRules).map(r => r.cssText).join('\n') + '\n'; } catch (e) { /* feuille externe (polices) : ignorée */ } }
    return '<!DOCTYPE html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>' + css +
      '\nbody{background:#e9ecef;margin:0;padding:24px 12px;display:flex;justify-content:center}.paper-wrap{max-width:794px;width:100%}.paper{margin:0 auto;box-shadow:0 2px 12px rgba(0,0,0,.15)}' +
      '.paper-wrap+.paper-wrap{margin-top:24px}@page{size:A4;margin:0}@media print{body{background:#fff;padding:0;display:block}.paper{box-shadow:none}.paper-wrap{break-after:page}.paper-wrap+.paper-wrap{margin-top:0}}</style></head><body><div>' + docs.map(d => '<div class="paper-wrap">' + NF.renderPaper(d) + '</div>').join('') + '</div></body></html>';
  };
  NF.docFilename = doc => (NF.TYPES[doc.type].label + ' ' + doc.number).replace(/[^\w\-àâäéèêëïîôöùûüç' ]+/gi, '-').replace(/\s+/g, '_') + '.pdf';

  /* PDF : html2pdf (fourni dans vendor/) */
  const PDF_OPT = () => ({
    margin: 0,
    image: { type: 'jpeg', quality: 0.95 },
    html2canvas: { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['css'], avoid: ['tr', '.avoid-break'] },
  });
  const pdfReady = async () => {
    await NF.loadScript('vendor/html2pdf.bundle.min.js');
    try { await document.fonts?.ready; } catch (e) { }
  };
  const paperEl = html => {
    const host = document.createElement('div');
    host.className = 'pdf-host';
    host.innerHTML = html;
    const el = host.firstElementChild;
    el.classList.add('pdf'); // html2pdf clone l'élément hors de .pdf-host : la classe doit être sur la feuille
    el.style.minHeight = '1122px';
    return el;
  };
  // Une ou plusieurs pages A4 à partir du HTML d'une feuille (.paper)
  NF.htmlToPdf = async function (html) {
    await pdfReady();
    return window.html2pdf().set(PDF_OPT()).from(paperEl(html)).outputPdf('blob');
  };
  NF.makePdf = async function (doc) {
    NF.toast('Préparation du PDF…');
    return NF.htmlToPdf(NF.renderPaper(doc));
  };
  // Plusieurs feuilles dans un seul PDF : chaque feuille commence sur une nouvelle page
  NF.htmlsToPdf = async function (htmls, onProgress) {
    await pdfReady();
    const pdf = await window.html2pdf().set(PDF_OPT()).from(paperEl(htmls[0])).toPdf().get('pdf');
    for (let i = 1; i < htmls.length; i++) {
      onProgress?.(i + 1, htmls.length);
      const canvas = await window.html2pdf().set(PDF_OPT()).from(paperEl(htmls[i])).toCanvas().get('canvas');
      const pageH = Math.floor(canvas.width * 297 / 210);
      for (let y = 0; y < canvas.height - 4; y += pageH) {
        const h = Math.min(pageH, canvas.height - y);
        const c = document.createElement('canvas'); c.width = canvas.width; c.height = h;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, h); g.drawImage(canvas, 0, y, c.width, h, 0, 0, c.width, h);
        pdf.addPage();
        pdf.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, h * 210 / canvas.width);
      }
    }
    return pdf.output('blob');
  };
  NF.downloadPdf = async function (doc) {
    try {
      const blob = await NF.makePdf(doc);
      await NF.download(NF.docFilename(doc), blob, 'application/pdf');
    } catch (e) {
      console.error(e);
      NF.toast('Impossible de générer le PDF : ' + (e.message || e), 'bad');
    }
  };

  /* Modèles de messages (paramètres « Envoi par e-mail » et « Relances ») */
  NF.PLACEHOLDERS = [
    ['{destinataire}', 'Personne de contact, ou nom du client'], ['{client}', 'Nom du client'], ['{document}', 'Ex. : « la facture n° FA-2026-0001 »'],
    ['{type}', 'Type du document (Facture, Devis…)'], ['{numero}', 'Numéro du document'], ['{date}', "Date d'émission"],
    ['{montant}', 'Montant total'], ['{reste}', 'Reste à payer'], ['{echeance}', "Date d'échéance ou de validité"],
    ['{echeance_phrase}', 'Phrase adaptée : « Merci de procéder au règlement avant le… » ou « Cette offre est valable jusqu\'au… »'],
    ['{retard}', 'Nombre de jours de retard'], ['{retard_phrase}', 'Ex. : « , échu depuis le 01/12/2026 (20 jours) »'],
    ['{moyens_paiement}', 'Ex. : « (Mobile Money : … ou virement : …) »'], ['{entreprise}', 'Nom de votre entreprise'], ['{telephone}', 'Votre téléphone'],
  ];
  NF.fillTemplate = function (tpl, doc) {
    const s = NF.state.settings, co = s.company, T = NF.TYPES[doc.type], t = NF.calc(doc);
    const today = NF.today(), late = doc.dueDate ? NF.daysBetween(doc.dueDate, today) : 0;
    const ttc = NF.money(t.ttc, doc.currency) + '';
    const en = doc.lang === 'en';
    const ways = en ? [co.mobileMoney && 'Mobile Money: ' + co.mobileMoney, co.iban && 'bank transfer: ' + [co.bank, co.iban].filter(Boolean).join(' ')].filter(Boolean)
      : [co.mobileMoney && 'Mobile Money : ' + co.mobileMoney, co.iban && 'virement : ' + [co.bank, co.iban].filter(Boolean).join(' ')].filter(Boolean);
    let ech = '';
    if (T.group === 'invoice' && doc.type !== 'avoir' && t.rest > 0 && doc.dueDate) ech = en ? 'Please arrange payment before ' + NF.fdate(doc.dueDate) + (co.mobileMoney ? ' (Mobile Money: ' + co.mobileMoney + ')' : '') + '.' : 'Merci de procéder au règlement avant le ' + NF.fdate(doc.dueDate) + (co.mobileMoney ? ' (Mobile Money : ' + co.mobileMoney + ')' : '') + '.';
    else if (doc.type === 'commande' && doc.dueDate) ech = en ? 'Expected delivery on ' + NF.fdate(doc.dueDate) + '.' : 'Livraison prévue le ' + NF.fdate(doc.dueDate) + '.';
    else if (T.group === 'quote' && doc.dueDate) ech = en ? 'This offer is valid until ' + NF.fdate(doc.dueDate) + '.' : 'Cette offre est valable jusqu\'au ' + NF.fdate(doc.dueDate) + '.';
    const map = {
      destinataire: doc.client?.contactName || doc.client?.name || '', client: doc.client?.name || '',
      document: en ? NF.typeLabel(doc).toLowerCase() + ' no. ' + doc.number : T.art + ' n° ' + doc.number, type: NF.typeLabel(doc), numero: doc.number, date: NF.fdate(doc.issueDate),
      montant: ttc, reste: NF.money(t.rest, doc.currency), echeance: doc.dueDate ? NF.fdate(doc.dueDate) : '',
      echeance_phrase: ech, retard: String(Math.max(0, late)),
      retard_phrase: en ? (late > 0 ? ', overdue since ' + NF.fdate(doc.dueDate) + ' (' + late + ' day' + (late > 1 ? 's' : '') + ')' : doc.dueDate ? ', payable before ' + NF.fdate(doc.dueDate) : '')
        : (late > 0 ? ', échu depuis le ' + NF.fdate(doc.dueDate) + ' (' + late + ' jour' + (late > 1 ? 's' : '') + ')' : doc.dueDate ? ', à régler avant le ' + NF.fdate(doc.dueDate) : ''),
      moyens_paiement: ways.length ? ' (' + ways.join(en ? ' or ' : ' ou ') + ')' : '',
      entreprise: co.name || NF.state.account.name, telephone: co.phone || '',
    };
    const MX = (window.NF_DOC_MAIL || {})[NF.docLang(doc)];
    if (MX) {
      let e2 = '';
      if (T.group === 'invoice' && doc.type !== 'avoir' && t.rest > 0 && doc.dueDate) e2 = MX.due + NF.fdate(doc.dueDate) + '.';
      else if (doc.type === 'commande' && doc.dueDate) e2 = MX.deliv + NF.fdate(doc.dueDate) + '.';
      else if (T.group === 'quote' && doc.dueDate) e2 = MX.valid + NF.fdate(doc.dueDate) + '.';
      map.echeance_phrase = e2;
      map.retard_phrase = late > 0 ? MX.late(NF.fdate(doc.dueDate), late) : doc.dueDate ? MX.soon(NF.fdate(doc.dueDate)) : '';
      map.moyens_paiement = ''; map.document = NF.typeLabel(doc).toLowerCase() + ' ' + MX.art + ' ' + doc.number;
    }
    return String(tpl || '').replace(/\{([a-z_]+)\}/g, (m, k) => k in map ? map[k] : m)
      .replace(/Bonjour ,/g, 'Bonjour,').replace(/Hello ,/g, 'Hello,').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  };
  // Messages en anglais pour les documents en anglais (modèles intégrés, non modifiables dans les paramètres)
  const MAIL_EN = {
    subject: '{type} no. {numero} — {entreprise}',
    body: 'Hello {destinataire},\n\nPlease find attached {document} dated {date}, for an amount of {montant}.\n{echeance_phrase}\n\nKind regards,\n{entreprise}\n{telephone}',
    remindSubject: 'Reminder: {type} no. {numero} — {entreprise}',
    remindBody: 'Hello {destinataire},\n\nIf we are not mistaken, {document} dated {date} shows an outstanding balance of {reste}{retard_phrase}.\nPlease arrange payment{moyens_paiement}.\nIf payment has already been made, please disregard this message.\n\nKind regards,\n{entreprise}\n{telephone}',
  };
  const pick = (doc, fr, en) => { const lg = NF.docLang(doc); return lg === 'en' ? MAIL_EN[en] : (window.NF_DOC_MAIL || {})[lg] ? window.NF_DOC_MAIL[lg][en] : NF.state.settings[fr]; };
  NF.shareText = doc => NF.fillTemplate(pick(doc, 'emailBody', 'body'), doc);
  NF.shareSubject = doc => NF.fillTemplate(pick(doc, 'emailSubject', 'subject'), doc);
  NF.remindText = doc => NF.fillTemplate(pick(doc, 'remindBody', 'remindBody'), doc);
  NF.remindSubject = doc => NF.fillTemplate(pick(doc, 'remindSubject', 'remindSubject'), doc);

  /* Lettre de relance imprimable */
  NF.renderReminderLetter = function (doc, opts = {}) {
    const s = { ...NF.state.settings, ...(opts.settings || {}) }, co = s.company, cl = doc.client || {};
    const tpl = opts.template || s.template || 'classique';
    const coName = co.name || NF.state.account.name;
    const line = (...a) => a.filter(Boolean).map(esc).join('<br>');
    const text = opts.text ?? NF.remindText(doc);
    const t = NF.calc(doc), m = v => NF.money(v, doc.currency);
    return '<article class="paper letter t-' + esc(tpl) + '" style="--dc:' + esc(s.docColor || '#0b6b8a') + '">' +
      '<div class="p-head"><div>' + (co.logo ? '<div class="p-logo"><img src="' + esc(co.logo) + '" alt=""></div>' : '<div class="p-co">' + esc(coName) + '</div>') + '</div>' +
      '<div class="p-title"><h2>Relance</h2><table><tr><td>Date</td><td>' + NF.fdate(NF.today()) + '</td></tr><tr><td>Objet</td><td>' + esc(NF.TYPES[doc.type].label + ' n° ' + doc.number) + '</td></tr></table></div></div>' +
      '<div class="p-parties"><div class="p-box"><h4>Expéditeur</h4><div class="nm">' + esc(coName) + '</div>' + line(co.address, [co.city, co.country].filter(Boolean).join(', '), co.phone && 'Tél. : ' + co.phone, co.email) + '</div>' +
      '<div class="p-box client"><h4>Destinataire</h4><div class="nm">' + esc(cl.name || '—') + '</div>' + line(cl.contactName && 'À l\'attention de ' + cl.contactName, cl.address, [cl.city, cl.country].filter(Boolean).join(', ')) + '</div></div>' +
      '<table class="p-lines"><thead><tr><th>Document</th><th>Date</th><th>Échéance</th><th class="r">Montant</th><th class="r">Payé</th><th class="r">Reste dû</th></tr></thead><tbody>' +
      '<tr><td><strong>' + esc(NF.TYPES[doc.type].label + ' ' + doc.number) + '</strong></td><td>' + NF.fdate(doc.issueDate) + '</td><td>' + NF.fdate(doc.dueDate) + '</td><td class="r">' + m(t.ttc) + '</td><td class="r">' + m(t.paid) + '</td><td class="r"><strong>' + m(t.rest) + '</strong></td></tr></tbody></table>' +
      '<div class="letter-body">' + esc(text).replace(/\n/g, '<br>') + '</div>' +
      '<div class="p-foot">' + esc(s.footer || [coName, co.rccm && NF.regShort() + ' ' + co.rccm, co.ncc && NF.taxShort() + ' ' + co.ncc, co.address, co.city].filter(Boolean).join(' — ')) + '</div></article>';
  };
}
