/* Générateur de facture — Documentation : un guide pour chaque partie du site */
{
  const NF = window.NF, esc = NF.esc, icon = NF.icon;

  const tip = t => '<div class="d-tip"><strong>Astuce</strong> ' + t + '</div>';
  const go = (h, l) => '<a class="btn sm" href="' + h + '">' + esc(l) + '</a>';
  const steps = a => '<ol class="d-steps">' + a.map(x => '<li>' + x + '</li>').join('') + '</ol>';
  const ul = a => '<ul>' + a.map(x => '<li>' + x + '</li>').join('') + '</ul>';

  // [slug, groupe, titre, résumé, contenu, lien « ouvrir »]
  const DOCS = [
    ['demarrer', 'Démarrer', 'Premiers pas', 'Créer votre compte et faire votre première facture en 5 minutes.',
      '<p>Le Générateur de facture est fait pour les petites et moyennes entreprises africaines : devise, TVA, identifiants fiscaux et Mobile Money s\'adaptent à votre pays.</p>' +
      '<h2>1. Créer votre compte</h2>' + steps(['Choisissez le <strong>pays de l\'entreprise</strong> : il règle la devise, le taux de TVA et les libellés fiscaux (NCC, NIF, IFU, etc.).', 'Saisissez votre e-mail et un mot de passe d\'au moins 8 caractères.', 'Donnez un nom à votre compte (c\'est son identifiant).']) +
      '<h2>2. Renseigner votre entreprise</h2><p>Allez dans <strong>Mon compte → Mon entreprise</strong> : nom, adresse, téléphone, logo, identifiant fiscal. Ces informations s\'impriment sur chaque document.</p>' +
      '<h2>3. Faire une première facture</h2>' + steps(['Menu <strong>Ventes → Nouvelle facture</strong>.', 'Choisissez ou saisissez le client.', 'Ajoutez vos lignes : produit ou service, quantité, prix.', 'Cliquez sur <strong>Sauvegarder et afficher</strong>.']) +
      tip('Pour essayer sans rien saisir, chargez la démonstration : <em>Prise en main → Charger la démonstration</em>. Tout y est marqué « Démo » et se supprime en un clic.') +
      '<p>' + go('#prise-en-main', 'Ouvrir la Prise en main') + ' ' + go('#nouvelle-facture', 'Nouvelle facture') + '</p>', '#prise-en-main'],

    ['entreprise', 'Démarrer', 'Configurer mon entreprise', 'Coordonnées, logo, identifiants fiscaux, banque et Mobile Money.',
      '<p>Menu <strong>Mon compte → Mon entreprise</strong>.</p>' + ul(['<strong>Identité</strong> : nom, forme juridique, capital, adresse, téléphone, e-mail, site web.', '<strong>Identifiants fiscaux</strong> : leur nom change selon le pays (NCC en Côte d\'Ivoire, NINEA au Sénégal, IFU au Burkina Faso et au Bénin, etc.) ainsi que le registre de commerce (RCCM).', '<strong>Logo</strong> : image PNG ou JPG, affichée en haut des documents.', '<strong>Règlement</strong> : banque, IBAN et numéro Mobile Money, imprimés dans le bloc « Règlement ».']) +
      tip('Vous pouvez modifier le vendeur d\'un seul document (« Plus d\'options ») sans toucher à la fiche de l\'entreprise.') + '<p>' + go('#parametres-entreprise', 'Ouvrir Mon entreprise') + '</p>', '#parametres-entreprise'],

    ['factures', 'Ventes', 'Créer une facture', 'Saisir les lignes, remises, TVA, échéance et enregistrer.',
      steps(['<strong>Ventes → Nouvelle facture</strong>. Le numéro est proposé automatiquement.', 'Remplissez l\'<strong>acheteur</strong> : tapez le nom pour retrouver un contact, ou saisissez un nouveau client (il sera ajouté à vos contacts).', 'Dans <strong>Désignation</strong>, ajoutez des lignes. Le bouton « Produit » ajoute une ligne, « Ligne de texte » un commentaire sans montant, « Saut de page » découpe le PDF, « Sous-total » cumule les lignes précédentes.', '« Ajouter Réduction » affiche une colonne Remise % par ligne.', 'Réglez le <strong>mode de règlement</strong>, l\'<strong>échéance</strong> et l\'<strong>état</strong> (Créé, Envoyé, Payé…).', 'Cliquez sur <strong>Sauvegarder</strong> ou <strong>Sauvegarder et afficher</strong>.']) +
      '<h2>Bon à savoir</h2>' + ul(['Le <strong>montant en lettres</strong> est généré automatiquement dans la devise du compte.', 'Choisir un produit du catalogue remplit le prix, l\'unité et la référence.', '« Plus d\'options » permet de masquer la zone de signature, de modifier le vendeur ou d\'indiquer une autoliquidation.', 'Sur téléphone, chaque ligne s\'affiche sous forme de carte.']) +
      '<p>' + go('#nouvelle-facture', 'Nouvelle facture') + '</p>', '#nouvelle-facture'],

    ['types', 'Ventes', 'Les types de documents', 'Facture, devis, proforma, acompte, solde, avoir, bons et reçu : lequel choisir ?',
      '<table class="d-table"><thead><tr><th>Document</th><th>Quand l\'utiliser</th></tr></thead><tbody>' +
      [['Facture', 'Demande de paiement d\'une vente ou d\'une prestation.'], ['Devis', 'Offre de prix : le client peut l\'accepter ou la refuser. Un devis accepté se convertit en facture.'], ['Facture proforma', 'Justificatif avant paiement ou livraison (banque, douane, importation).'], ['Bon de commande', 'Confirme la commande d\'un client ou à un fournisseur.'], ['Facture d\'acompte', 'Facture une partie du montant à l\'avance, en pourcentage.'], ['Facture de solde', 'Facture le reste en déduisant les acomptes déjà facturés.'], ['Avoir (facture d\'avoir)', 'Corrige ou annule tout ou partie d\'une facture : remboursement, retour, remise.'], ['Bon de livraison', 'Accompagne la marchandise livrée, avec visas expéditeur et client. Les prix peuvent être masqués.'], ['Bon d\'intervention', 'Compte rendu d\'une prestation réalisée chez le client.'], ['Reçu de paiement', 'Preuve qu\'un paiement a été reçu (tampon PAYÉ).']].map(r => '<tr><td><strong>' + r[0] + '</strong></td><td>' + r[1] + '</td></tr>').join('') + '</tbody></table>' +
      tip('Chaque type peut être activé ou désactivé dans <em>Mon compte → Mon compte</em>. La facture est toujours active. Chaque type a ses propres libellés (Expéditeur / Destinataire, Prestataire / Client…) et ses cases de visa.') + '<p>' + go('#revenus', 'Voir tous mes documents') + '</p>', '#revenus'],

    ['conversion', 'Ventes', 'Transformer un document', 'Du devis à la facture, acompte, solde, avoir, reçu, bon de livraison.',
      '<p>Ouvrez un document puis le menu <strong>Créer / Plus</strong>. Le document d\'origine ne change jamais : un nouveau document est préparé, avec le même client et les mêmes lignes, et s\'ouvre dans l\'éditeur pour vérification.</p>' +
      ul(['<strong>Convertir en facture</strong> depuis un devis, une proforma ou un bon de commande.', '<strong>Créer une facture d\'acompte</strong> : l\'application demande le pourcentage à facturer.', '<strong>Créer une facture de solde</strong> : les acomptes déjà facturés sont déduits.', '<strong>Créer un avoir</strong> depuis une facture.', '<strong>Créer un reçu</strong> depuis une facture payée (montant = somme encaissée).', '<strong>Créer un bon de livraison</strong> ou un bon d\'intervention.', '<strong>Transformer en un autre type…</strong> : tous les types disponibles, en un seul menu.', '<strong>Dupliquer</strong> : copie le document pour le modifier.']) +
      tip('Les documents liés apparaissent dans « Historique » : vous retrouvez toujours l\'origine et les suites.'), '#devis'],

    ['tva', 'Ventes', 'TVA selon le pays', 'Taux par pays, activer ou non la TVA, taux par ligne.',
      '<p>La TVA dépend du <strong>pays choisi à l\'inscription</strong> (49 pays d\'Afrique pris en charge). Exemples de taux normaux : Côte d\'Ivoire 18 % (réduit 9 %), Sénégal 18 % (réduit 10 %), Cameroun 19,25 %, Nigeria 7,5 %, Maroc 20 % (réduits 14, 10 et 7 %). La Libye n\'a pas de TVA.</p>' +
      '<h2>Où régler la TVA</h2>' + ul(['<strong>Mon compte → Mon compte</strong> : taux par défaut et case « Appliquer la TVA aux nouveaux documents ».', '<strong>Dans un document</strong> : « Plus d\'options → Appliquer la TVA » active ou désactive la TVA pour ce document seulement.', '<strong>Sur chaque ligne</strong> : la colonne « TVA % » propose le taux normal, les taux réduits, 0 % (exonéré) ou un taux libre.']) +
      '<h2>Sur le document</h2><p>Quand la TVA est active, le document affiche le total HT, la TVA par taux, puis le total TTC. Le montant en lettres porte sur le TTC.</p>' +
      tip('Les taux sont indicatifs : vérifiez-les auprès de votre administration fiscale, surtout si des taxes additionnelles s\'appliquent. Pour une vente soumise à l\'autoliquidation, cochez « Autoliquidation ».'), '#parametres-compte'],

    ['paiements', 'Ventes', 'Encaisser et suivre les paiements', 'États, règlements partiels, Mobile Money, impayés et relances.',
      '<p>Dans une facture, le résumé affiche <strong>Total, Payé, Reste</strong>.</p>' + steps(['Ouvrez la facture puis cliquez sur <strong>Enregistrer un paiement</strong>.', 'Indiquez la date, le montant et le mode (Espèces, Orange Money, MTN MoMo, Moov Money, Wave, virement, chèque…).', 'La facture passe à « Partiellement payée » ou « Payée » automatiquement.']) +
      ul(['Le bouton d\'état (« Payée ▾ ») permet aussi de marquer une facture payée en un clic.', 'Menu <strong>Règlements et suivi → Règlements reçus</strong> liste tous les paiements.', '<strong>Impayés et relances</strong> montre les factures échues, avec un message de relance prêt à envoyer.', 'Les modèles de message de relance se règlent dans <em>Mon compte → Relances</em>.']) +
      '<p>' + go('#paiements', 'Règlements reçus') + ' ' + go('#rapports-impayes', 'Impayés et relances') + '</p>', '#rapports-impayes'],

    ['envoyer', 'Ventes', 'Envoyer, imprimer, exporter', 'WhatsApp, e-mail, PDF, HTML et tickets pour imprimante thermique.',
      '<p>Sur un document, la barre d\'outils propose :</p>' + ul(['<strong>Envoyer</strong> : par e-mail (avec le PDF en pièce jointe si l\'envoi serveur est configuré) ou par WhatsApp (message prérempli).', '<strong>Imprimer</strong> : impression du navigateur, ou « Imprimer en PDF ».', '<strong>Ticket thermique 80 mm / 58 mm</strong> : version compacte pour imprimante à reçus, en noir et blanc, à largeur de rouleau.', '<strong>Exporter</strong> : PDF ou fichier HTML autonome.']) +
      '<p>Depuis les listes, cochez plusieurs lignes pour <strong>exporter en CSV</strong> la sélection.</p>' +
      tip('Pour une imprimante thermique, vérifiez dans la fenêtre d\'impression que le papier est réglé sur la largeur du rouleau et que les marges sont à zéro.'), '#factures'],

    ['modeles', 'Ventes', 'Modèles et impression', '19 modèles, couleur, logo, mentions et zone de signature.',
      '<p><strong>Mon compte → Modèles et impression</strong> : choisissez le modèle par défaut parmi 19 (Prestige doré, Classique, Moderne, Compact…), la couleur principale et ce qui s\'affiche (montant en lettres, informations de règlement, zone de signature).</p>' +
      ul(['Un document peut utiliser un autre modèle que celui par défaut : « Format d\'impression » dans l\'éditeur.', 'L\'aperçu de chaque modèle s\'ouvre en grand avant de le choisir.', 'Le <strong>pied de page</strong>, les <strong>conditions</strong> et la note par défaut se règlent au même endroit.']) + '<p>' + go('#parametres-impression', 'Ouvrir Modèles et impression') + '</p>', '#parametres-impression'],

    ['recurrentes', 'Ventes', 'Factures récurrentes', 'Générer automatiquement une facture chaque mois, trimestre ou année.',
      steps(['Ouvrez une facture existante.', 'Menu <strong>Créer / Plus → Rendre récurrente</strong>.', 'Choisissez la fréquence, la date de la prochaine facture et, si besoin, une date de fin.']) +
      '<p>Les nouvelles factures sont créées avec les mêmes lignes à la date prévue. Vous pouvez modifier ou arrêter la récurrence depuis la facture d\'origine.</p>' + tip('Idéal pour un abonnement, un loyer ou un contrat de maintenance.'), '#factures'],

    ['contacts', 'Gestion', 'Clients et fournisseurs', 'Fiches contact, import CSV, relevé de compte.',
      ul(['<strong>Articles et tiers → Clients / Fournisseurs / Nouveau contact</strong>.', 'Une fiche regroupe coordonnées, identifiants fiscaux, banque, notes et étiquettes.', '<strong>Import CSV</strong> : menu engrenage de la page Contacts → « Importer des contacts (CSV) ». Le séparateur est reconnu automatiquement, les colonnes sont associées d\'après leurs titres (modifiable) et les doublons sont ignorés.', '<strong>Relevé de compte</strong> : depuis une fiche client, liste imprimable de ses factures, paiements et du solde dû.']) +
      '<p>' + go('#contacts', 'Mes contacts') + ' ' + go('#nouveau-contact', 'Nouveau contact') + '</p>', '#contacts'],

    ['produits', 'Gestion', 'Produits, services et stock', 'Catalogue, import CSV et suivi du stock.',
      ul(['<strong>Articles et tiers → Produits et stock</strong> : nom, référence, type (produit ou service), unité, prix.', 'Chaque produit peut suivre un <strong>stock</strong> : les ventes et les avoirs mettent le stock à jour, et vous pouvez saisir des mouvements.', '<strong>Import CSV</strong> via le bouton « Importer » (le prix « 1 500 » est lu correctement).', 'Dans une facture, taper le nom d\'un produit remplit la ligne.']) + '<p>' + go('#produits', 'Mes produits') + '</p>', '#produits'],

    ['depenses', 'Gestion', 'Dépenses', 'Enregistrer vos achats et charges.',
      '<p><strong>Règlements et suivi → Dépenses</strong> : date, fournisseur, catégorie (achats, loyer, salaires, transport, téléphone…), montant, montant et mode de paiement. Les dépenses alimentent le rapport « Revenus et dépenses » et le résultat.</p>' + '<p>' + go('#depenses', 'Mes dépenses') + '</p>', '#depenses'],

    ['rapports', 'Gestion', 'Rapports', 'Chiffre d\'affaires, clients, produits, impayés, résultat.',
      ul(['<strong>CA</strong> : ventes mensuelles de l\'année, nettes des avoirs, avec graphique.', '<strong>Par client</strong> et <strong>par produit</strong> : classements des meilleures ventes.', '<strong>Impayés</strong> : factures échues et montants à encaisser.', '<strong>Revenus et dépenses</strong> : résultat de la période.']) +
      '<p>Un sélecteur d\'année et un bouton « Exporter en CSV » sont disponibles en haut de la page. Les documents marqués « test » sont exclus des chiffres.</p>' + '<p>' + go('#rapports', 'Ouvrir les rapports') + '</p>', '#rapports'],

    ['listes', 'Gestion', 'Rechercher, filtrer, agir en groupe', 'Recherche, filtres de période et actions groupées sur les listes.',
      ul(['<strong>Recherche</strong> : la barre en haut cherche dans les documents, contacts, produits et dépenses (numéro, nom, e-mail, téléphone…).', '<strong>Filtres</strong> : à gauche des listes de documents (type, période, état).', '<strong>Actions groupées</strong> : cochez des lignes (la case d\'en-tête les coche toutes). Une barre apparaît en bas avec « Exporter en CSV », « Supprimer » (avec confirmation) et « Annuler ».', '<strong>Menu engrenage</strong> de chaque ligne : afficher, modifier, télécharger le PDF, supprimer.']), '#revenus'],

    ['sauvegarde', 'Compte', 'Sauvegarde et données', 'Exporter, restaurer et comprendre où sont stockées vos données.',
      '<p><strong>Mon compte → Sauvegarde</strong> permet de télécharger une copie complète de vos données (fichier JSON) et de la restaurer ailleurs.</p>' +
      ul(['Selon la version, les données sont enregistrées <strong>dans votre navigateur</strong>, sur un serveur ou dans un espace privé : le pied de page l\'indique.', 'Quand les données sont dans le navigateur, effacer les données du site les supprime : faites une sauvegarde régulière.', 'La démonstration se supprime séparément (« Supprimer la démonstration »).']) + '<p>' + go('#parametres-sauvegarde', 'Ouvrir la Sauvegarde') + '</p>', '#parametres-sauvegarde'],

    ['numerotation', 'Compte', 'Numérotation et formats', 'Préfixes, format du numéro et valeurs par défaut.',
      ul(['<strong>Numérotation des documents</strong> : préfixe par type (FA, DE, PF…) et format du numéro, par exemple FA-2026-0001.', '<strong>Options par défaut</strong> : délai de paiement, validité des devis, mode de règlement, notes.', '<strong>Formats des documents</strong> : formats d\'affichage des dates et nombres.']) + '<p>' + go('#parametres-numerotation', 'Numérotation') + ' ' + go('#parametres-options', 'Options par défaut') + '</p>', '#parametres-numerotation'],

    ['mobile', 'Compte', 'Utiliser sur téléphone', 'Installer l\'application et travailler sans connexion.',
      ul(['L\'interface s\'adapte aux petits écrans : menu déroulant, lignes de facture en cartes, tableaux défilants.', '<strong>Installer</strong> : dans le navigateur, menu « Ajouter à l\'écran d\'accueil » (ou « Installer l\'application »). Elle s\'ouvre ensuite comme une application.', 'Une fois chargée, l\'application peut s\'ouvrir <strong>hors connexion</strong> ; l\'envoi par e-mail et le chargement de nouvelles mises à jour demandent une connexion.']) +
      tip('Le bouton WhatsApp du menu « Envoyer » ouvre directement l\'application WhatsApp du téléphone avec le message prêt.'), '#aide'],
  ];
  const GROUPS = ['Démarrer', 'Ventes', 'Gestion', 'Compte'];
  NF.DOCS = DOCS;
  const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  NF.views.docs = function (slug) {
    const cur = DOCS.find(d => d[0] === slug);
    const side = '<aside class="d-side card"><a class="d-home' + (cur ? '' : ' on') + '" href="#documentation">' + icon('menu') + 'Sommaire</a>' +
      GROUPS.map(g => '<h3>' + esc(g) + '</h3>' + DOCS.filter(d => d[1] === g).map(d => '<a href="#documentation-' + d[0] + '"' + (cur && cur[0] === d[0] ? ' class="on"' : '') + '>' + esc(d[2]) + '</a>').join('')).join('') + '</aside>';
    if (!cur) {
      NF.render('<div class="page-head"><h1>Documentation</h1><div class="actions"><a class="btn" href="#aide">' + icon('chat') + 'Questions fréquentes</a><a class="btn pri" href="#prise-en-main">' + icon('check') + 'Prise en main</a></div></div>' +
        '<p class="muted d-lead">Un guide pour chaque partie du site. Cherchez un sujet ou parcourez les rubriques.</p>' +
        '<div class="d-search"><label class="sr" for="d-q">Rechercher dans la documentation</label>' + icon('search') + '<input id="d-q" type="search" placeholder="Rechercher : TVA, acompte, import, WhatsApp…" autocomplete="off"></div>' +
        '<p class="muted small" id="d-none" hidden>Aucun sujet ne correspond à votre recherche.</p>' +
        GROUPS.map(g => '<section class="d-group" data-g><h2>' + esc(g) + '</h2><div class="d-cards">' + DOCS.filter(d => d[1] === g).map(d =>
          '<a class="d-card card" href="#documentation-' + d[0] + '" data-t="' + esc((d[2] + ' ' + d[3] + ' ' + plain(d[4])).toLowerCase()) + '"><h3>' + esc(d[2]) + '</h3><p>' + esc(d[3]) + '</p></a>').join('') + '</div></section>').join(''), 'documentation');
      const q = NF.root.querySelector('#d-q');
      q.addEventListener('input', () => {
        const v = NF.norm ? NF.norm(q.value) : q.value.toLowerCase().trim(); let n = 0;
        NF.root.querySelectorAll('.d-card').forEach(c => { const ok = !v || (NF.norm ? NF.norm(c.dataset.t) : c.dataset.t).includes(v); c.hidden = !ok; if (ok) n++; });
        NF.root.querySelectorAll('[data-g]').forEach(s => { s.hidden = ![...s.querySelectorAll('.d-card')].some(c => !c.hidden); });
        NF.root.querySelector('#d-none').hidden = n > 0;
      });
      return;
    }
    const i = DOCS.indexOf(cur), prev = DOCS[i - 1], next = DOCS[i + 1];
    NF.render('<a class="crumb" href="#documentation">' + icon('back') + 'Documentation</a><div class="d-layout">' + side +
      '<article class="d-art card"><p class="d-kicker">' + esc(cur[1]) + '</p><h1>' + esc(cur[2]) + '</h1><p class="d-sum">' + esc(cur[3]) + '</p>' + cur[4] +
      '<div class="d-foot">' + (cur[5] ? '<a class="btn pri" href="' + cur[5] + '">Ouvrir dans l\'application</a>' : '') +
      '<div class="d-pn">' + (prev ? '<a href="#documentation-' + prev[0] + '">← ' + esc(prev[2]) + '</a>' : '<span></span>') + (next ? '<a href="#documentation-' + next[0] + '">' + esc(next[2]) + ' →</a>' : '') + '</div></div></article></div>', 'documentation');
  };
}
