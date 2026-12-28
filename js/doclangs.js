/* Générateur de facture — langues supplémentaires des DOCUMENTS (espagnol, portugais, arabe).
   Chaque ligne : [français, espagnol, portugais, arabe]. Le contenu saisi (noms, descriptions) n'est jamais traduit. */
(function () {
  const R = [
    ['Facture', 'Factura', 'Fatura', 'فاتورة'], ['Devis', 'Presupuesto', 'Orçamento', 'عرض سعر'], ['Facture proforma', 'Factura proforma', 'Fatura proforma', 'فاتورة مبدئية'],
    ['Bon de commande', 'Orden de compra', 'Ordem de compra', 'أمر شراء'], ["Facture d'acompte", 'Factura de anticipo', 'Fatura de adiantamento', 'فاتورة دفعة مقدمة'], ['Facture de solde', 'Factura de saldo', 'Fatura de saldo', 'فاتورة الرصيد'],
    ["Facture d'avoir", 'Nota de crédito', 'Nota de crédito', 'إشعار دائن'], ['Bon de livraison', 'Albarán de entrega', 'Guia de entrega', 'إشعار تسليم'], ["Bon d'intervention", 'Parte de intervención', 'Relatório de intervenção', 'تقرير تدخل'],
    ['Reçu de paiement', 'Recibo de pago', 'Recibo de pagamento', 'إيصال دفع'], ['Expéditeur', 'Remitente', 'Remetente', 'المرسل'], ['Destinataire', 'Destinatario', 'Destinatário', 'المستلم'], ['Émetteur', 'Emisor', 'Emitente', 'المُصدر'],
    ['Fournisseur', 'Proveedor', 'Fornecedor', 'المورّد'], ['Prestataire', 'Prestador de servicios', 'Prestador de serviços', 'مقدّم الخدمة'], ['Client', 'Cliente', 'Cliente', 'العميل'], ['Payeur', 'Pagador', 'Pagador', 'الدافع'],
    ['Vendeur', 'Vendedor', 'Vendedor', 'البائع'], ['Acheteur', 'Comprador', 'Comprador', 'المشتري'], ['Facturé à', 'Facturar a', 'Faturar a', 'فاتورة إلى'],
    ['Visa expéditeur', 'Firma del remitente', 'Assinatura do remetente', 'توقيع المرسل'], ['Visa client', 'Firma del cliente', 'Assinatura do cliente', 'توقيع العميل'], ['Visa émetteur', 'Firma del emisor', 'Assinatura do emitente', 'توقيع المُصدر'],
    ['Acceptation fournisseur', 'Aceptación del proveedor', 'Aceitação do fornecedor', 'موافقة المورّد'], ['Visa technicien', 'Firma del técnico', 'Assinatura do técnico', 'توقيع الفني'], ['Cachet / signature', 'Sello / firma', 'Carimbo / assinatura', 'الختم / التوقيع'],
    ['Acceptation client', 'Aceptación del cliente', 'Aceitação do cliente', 'موافقة العميل'], ['Accusé client', 'Acuse del cliente', 'Aviso de receção do cliente', 'إقرار العميل'],
    ['Mention Lu et approuvé', 'Escriba «Leído y aprobado»', 'Escreva «Lido e aprovado»', 'اكتب «قُرئ وتمت الموافقة»'], ['Mention Bon pour accord', 'Escriba «De acuerdo»', 'Escreva «Bom para acordo»', 'اكتب «موافق»'],
    ['N°', 'N.º', 'N.º', 'رقم'], ['Date', 'Fecha', 'Data', 'التاريخ'], ['Lieu', 'Lugar', 'Local', 'المكان'], ['Date de vente', 'Fecha de venta', 'Data da venda', 'تاريخ البيع'], ['N° de commande', 'N.º de pedido', 'N.º de encomenda', 'رقم الطلب'],
    ['Contact client', 'Contacto del cliente', 'Contacto do cliente', 'جهة اتصال العميل'], ['Émis par', 'Emitido por', 'Emitido por', 'صادر عن'], ['Livraison prévue', 'Entrega prevista', 'Entrega prevista', 'التسليم المتوقع'],
    ["Valable jusqu'au", 'Válido hasta', 'Válido até', 'صالح حتى'], ['Livraison', 'Entrega', 'Entrega', 'التسليم'], ['Échéance', 'Vencimiento', 'Vencimento', 'تاريخ الاستحقاق'],
    ['Réf.', 'Ref.', 'Ref.', 'المرجع'], ['Désignation', 'Descripción', 'Descrição', 'البيان'], ['Quantité', 'Cantidad', 'Quantidade', 'الكمية'], ['Unité', 'Unidad', 'Unidade', 'الوحدة'], ['Qté', 'Cant.', 'Qtd.', 'الكمية'],
    ['P.U.', 'P. unit.', 'P. unit.', 'سعر الوحدة'], ['Remise', 'Descuento', 'Desconto', 'خصم'], ['TVA', 'IVA', 'IVA', 'ضريبة القيمة المضافة'], ['Total', 'Total', 'Total', 'المجموع'], ['Sous-total', 'Subtotal', 'Subtotal', 'المجموع الفرعي'],
    ['Aucune ligne', 'Sin líneas', 'Sem linhas', 'لا توجد بنود'], ['Acompte(s) lié(s)', 'Anticipo(s) vinculado(s)', 'Adiantamento(s) associado(s)', 'الدفعات المقدمة المرتبطة'], ['Acompte ', 'Anticipo ', 'Adiantamento ', 'دفعة مقدمة '],
    ['Total HT', 'Total sin IVA', 'Total sem IVA', 'المجموع بدون ضريبة'], ['Total TTC', 'Total con IVA', 'Total com IVA', 'المجموع شامل الضريبة'], ['Total à déduire', 'Total a deducir', 'Total a deduzir', 'المجموع المراد خصمه'],
    ['Montant payé', 'Importe pagado', 'Montante pago', 'المبلغ المدفوع'], ['Remboursé', 'Reembolsado', 'Reembolsado', 'المبلغ المسترد'], ['Déjà payé', 'Ya pagado', 'Já pago', 'مدفوع سابقاً'], ['Reste à payer', 'Pendiente de pago', 'Em dívida', 'المتبقي للدفع'],
    ['Document non contractuel — ne vaut pas facture', 'Documento no contractual — no es una factura', 'Documento não contratual — não é uma fatura', 'مستند غير تعاقدي — ليس فاتورة'],
    ['Avoir sur la facture n° ', 'Nota de crédito de la factura n.º ', 'Nota de crédito da fatura n.º ', 'إشعار دائن للفاتورة رقم '], ['Avoir — montant à déduire', 'Nota de crédito — importe a deducir', 'Nota de crédito — montante a deduzir', 'إشعار دائن — المبلغ المراد خصمه'],
    ['Acompte — à déduire de la facture de solde', 'Anticipo — a deducir de la factura de saldo', 'Adiantamento — a deduzir da fatura de saldo', 'دفعة مقدمة — تُخصم من فاتورة الرصيد'],
    ['Solde après acomptes', 'Saldo tras anticipos', 'Saldo após adiantamentos', 'الرصيد بعد الدفعات المقدمة'], ['Reçu pour acquit', 'Recibí conforme', 'Recebido com agradecimento', 'استلمت بموجبه'],
    ['Règlement', 'Pago', 'Pagamento', 'الدفع'], ['Informations', 'Información', 'Informações', 'معلومات'], ['Conditions de livraison', 'Condiciones de entrega', 'Condições de entrega', 'شروط التسليم'],
    ['Réserves et mentions légales', 'Reservas y menciones legales', 'Reservas e menções legais', 'التحفظات والبيانات القانونية'], ['Conditions', 'Condiciones', 'Condições', 'الشروط'], ['Mentions', 'Notas', 'Notas', 'ملاحظات'],
    ['Mode de règlement : ', 'Forma de pago: ', 'Forma de pagamento: ', 'طريقة الدفع: '], ['À régler avant le ', 'A pagar antes del ', 'A pagar até ', 'يُدفع قبل '], ['Banque : ', 'Banco: ', 'Banco: ', 'البنك: '], ['Mobile Money : ', 'Mobile Money: ', 'Mobile Money: ', 'Mobile Money: '],
    ['Objet :', 'Asunto:', 'Assunto:', 'الموضوع:'], ['Réf. : ', 'Ref.: ', 'Ref.: ', 'المرجع: '], ['Date : ', 'Fecha: ', 'Data: ', 'التاريخ: '], ['Signature :', 'Firma:', 'Assinatura:', 'التوقيع:'], ['Document test', 'Documento de prueba', 'Documento de teste', 'مستند تجريبي'],
    ['au capital de ', 'capital social ', 'capital social ', 'رأس المال '], ['Tél. : ', 'Tel.: ', 'Tel.: ', 'هاتف: '], ['Dénomination sociale : ', 'Razón social: ', 'Denominação social: ', 'الاسم التجاري: '], ['Régime : ', 'Régimen: ', 'Regime: ', 'النظام الضريبي: '],
    ["À l'attention de ", 'A la atención de ', 'Ao cuidado de ', 'عناية '], ['Autoliquidation', 'Inversión del sujeto pasivo', 'Autoliquidação', 'الاحتساب العكسي'], [' : la taxe est due par le preneur.', ': el impuesto lo debe el adquirente.', ': o imposto é devido pelo adquirente.', ': الضريبة مستحقة على المشتري.'],
    ['Client : ', 'Cliente: ', 'Cliente: ', 'العميل: '], ['Tél. ', 'Tel. ', 'Tel. ', 'هاتف '], ['N° ', 'N.º ', 'N.º ', 'رقم '], ['TOTAL TTC', 'TOTAL CON IVA', 'TOTAL COM IVA', 'المجموع شامل الضريبة'], ['TOTAL', 'TOTAL', 'TOTAL', 'المجموع'],
    ['PAYÉ', 'PAGADO', 'PAGO', 'مدفوع'], ['Paiement', 'Pago', 'Pagamento', 'الدفع'], ['Merci pour votre confiance.', 'Gracias por su confianza.', 'Obrigado pela sua confiança.', 'شكراً لثقتكم.'], ['Remise ', 'Descuento ', 'Desconto ', 'خصم '],
    ['Payée', 'Pagada', 'Paga', 'مدفوعة'], ['Payé', 'Pagado', 'Pago', 'مدفوع'], ['Annulée', 'Anulada', 'Anulada', 'ملغاة'], ['Annulé', 'Anulado', 'Anulado', 'ملغى'], ['Montants exprimés en ', 'Importes expresados en ', 'Montantes expressos em ', 'المبالغ بعملة '],
    [' HT', ' sin IVA', ' sem IVA', ' بدون ضريبة'], [' sur ', ' sobre ', ' sobre ', ' من '], [' n° ', ' n.º ', ' n.º ', ' رقم '], [' du ', ' del ', ' de ', ' بتاريخ '],
    ['#avoir', 'Nota de crédito', 'Nota de crédito', 'إشعار دائن'], ['#recu', 'Recibo de pago', 'Recibo de pagamento', 'إيصال دفع'],
  ];
  const T = { es: {}, pt: {}, ar: {} };
  R.forEach(r => { T.es[r[0]] = r[1]; T.pt[r[0]] = r[2]; T.ar[r[0]] = r[3]; });
  window.NF_DOC_TR = T;
  // Messages d'envoi et de relance (modèles intégrés)
  window.NF_DOC_MAIL = {
    es: { subject: '{type} n.º {numero} — {entreprise}', body: 'Buenos días {destinataire},\n\nLe adjuntamos {document} de fecha {date}, por un importe de {montant}.\n{echeance_phrase}\n\nUn cordial saludo,\n{entreprise}\n{telephone}',
      remindSubject: 'Recordatorio: {type} n.º {numero} — {entreprise}', remindBody: 'Buenos días {destinataire},\n\nSalvo error, {document} de fecha {date} presenta un saldo pendiente de {reste}{retard_phrase}.\nLe rogamos proceda al pago.\nSi ya lo ha realizado, no tenga en cuenta este mensaje.\n\nUn cordial saludo,\n{entreprise}\n{telephone}',
      due: 'Le rogamos efectúe el pago antes del ', valid: 'Esta oferta es válida hasta el ', deliv: 'Entrega prevista el ', late: (d, n) => ', vencida desde el ' + d + ' (' + n + ' día' + (n > 1 ? 's' : '') + ')', soon: d => ', a pagar antes del ' + d, art: 'n.º' },
    pt: { subject: '{type} n.º {numero} — {entreprise}', body: 'Bom dia {destinataire},\n\nSegue em anexo {document} de {date}, no valor de {montant}.\n{echeance_phrase}\n\nCom os melhores cumprimentos,\n{entreprise}\n{telephone}',
      remindSubject: 'Lembrete: {type} n.º {numero} — {entreprise}', remindBody: 'Bom dia {destinataire},\n\nSalvo erro, {document} de {date} apresenta um saldo em dívida de {reste}{retard_phrase}.\nAgradecemos que proceda ao pagamento.\nSe já o efetuou, queira ignorar esta mensagem.\n\nCom os melhores cumprimentos,\n{entreprise}\n{telephone}',
      due: 'Agradecemos o pagamento até ', valid: 'Esta proposta é válida até ', deliv: 'Entrega prevista em ', late: (d, n) => ', vencida desde ' + d + ' (' + n + ' dia' + (n > 1 ? 's' : '') + ')', soon: d => ', a pagar até ' + d, art: 'n.º' },
    ar: { subject: '{type} رقم {numero} — {entreprise}', body: 'مرحباً {destinataire}،\n\nنرفق لكم {document} بتاريخ {date} بمبلغ {montant}.\n{echeance_phrase}\n\nمع أطيب التحيات،\n{entreprise}\n{telephone}',
      remindSubject: 'تذكير: {type} رقم {numero} — {entreprise}', remindBody: 'مرحباً {destinataire}،\n\nإن لم نكن مخطئين، فإن {document} بتاريخ {date} يتبقى عليه مبلغ {reste}{retard_phrase}.\nنرجو التفضل بالسداد.\nإذا سبق لكم الدفع، يرجى تجاهل هذه الرسالة.\n\nمع أطيب التحيات،\n{entreprise}\n{telephone}',
      due: 'نرجو السداد قبل ', valid: 'هذا العرض صالح حتى ', deliv: 'التسليم المتوقع في ', late: (d, n) => '، متأخر منذ ' + d + ' (' + n + ' يوماً)', soon: d => '، يُدفع قبل ' + d, art: 'رقم' },
  };
})();
