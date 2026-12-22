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
      tip('Pour essayer sans rien saisir, chargez la démonstration : <em>Prise en main → Charger la démonstration</em>. Tout y est marqué « Démo » et se supprime en un clic.'), [["inscription", "Page d'inscription : choisissez le pays de l'entreprise, saisissez votre e-mail et un mot de passe."], ["compte-nom", "Deuxième étape : donnez un nom à votre compte."], ["tableau", "Le tableau de bord, point de départ de toute l'application : chaque tuile ouvre une partie du site."]]],

    ['entreprise', 'Démarrer', 'Configurer mon entreprise', 'Coordonnées, logo, identifiants fiscaux, banque et Mobile Money.',
      '<p>Menu <strong>Mon compte → Mon entreprise</strong>.</p>' + ul(['<strong>Identité</strong> : nom, forme juridique, capital, adresse, téléphone, e-mail, site web.', '<strong>Identifiants fiscaux</strong> : leur nom change selon le pays (NCC en Côte d\'Ivoire, NINEA au Sénégal, IFU au Burkina Faso et au Bénin, etc.) ainsi que le registre de commerce (RCCM).', '<strong>Logo</strong> : image PNG ou JPG, affichée en haut des documents.', '<strong>Règlement</strong> : banque, IBAN et numéro Mobile Money, imprimés dans le bloc « Règlement ».']) +
      tip('Vous pouvez modifier le vendeur d\'un seul document (« Plus d\'options ») sans toucher à la fiche de l\'entreprise.'), [["entreprise", "Mon compte → Mon entreprise : coordonnées, identifiants fiscaux, logo, banque et Mobile Money."]]],

    ['factures', 'Ventes', 'Créer une facture', 'Saisir les lignes, remises, TVA, échéance et enregistrer.',
      steps(['<strong>Ventes → Nouvelle facture</strong>. Le numéro est proposé automatiquement.', 'Remplissez l\'<strong>acheteur</strong> : tapez le nom pour retrouver un contact, ou saisissez un nouveau client (il sera ajouté à vos contacts).', 'Dans <strong>Désignation</strong>, ajoutez des lignes. Le bouton « Produit » ajoute une ligne, « Ligne de texte » un commentaire sans montant, « Saut de page » découpe le PDF, « Sous-total » cumule les lignes précédentes.', '« Ajouter Réduction » affiche une colonne Remise % par ligne.', 'Réglez le <strong>mode de règlement</strong>, l\'<strong>échéance</strong> et l\'<strong>état</strong> (Créé, Envoyé, Payé…).', 'Cliquez sur <strong>Sauvegarder</strong> ou <strong>Sauvegarder et afficher</strong>.']) +
      '<h2>Bon à savoir</h2>' + ul(['Le <strong>montant en lettres</strong> est généré automatiquement dans la devise du compte.', 'Choisir un produit du catalogue remplit le prix, l\'unité et la référence.', '« Plus d\'options » permet de masquer la zone de signature, de modifier le vendeur ou d\'indiquer une autoliquidation.', 'Sur téléphone, chaque ligne s\'affiche sous forme de carte.']), [["editeur-haut", "En haut de l'éditeur : type, numéro, dates, puis le vendeur et l'acheteur."], ["editeur-lignes", "Les lignes de la facture avec la colonne TVA, et le bloc des totaux (HT, TVA, TTC) avec le montant en lettres."], ["editeur-options", "« Plus d'options » : TVA du document, autoliquidation, zone de signature, mise à jour de la fiche entreprise."], ["document", "Une facture enregistrée : aperçu du document, résumé des paiements, client et historique."]]],

    ['types', 'Ventes', 'Les types de documents', 'Facture, devis, proforma, acompte, solde, avoir, bons et reçu : lequel choisir ?',
      '<table class="d-table"><thead><tr><th>Document</th><th>Quand l\'utiliser</th></tr></thead><tbody>' +
      [['Facture', 'Demande de paiement d\'une vente ou d\'une prestation.'], ['Devis', 'Offre de prix : le client peut l\'accepter ou la refuser. Un devis accepté se convertit en facture.'], ['Facture proforma', 'Justificatif avant paiement ou livraison (banque, douane, importation).'], ['Bon de commande', 'Confirme la commande d\'un client ou à un fournisseur.'], ['Facture d\'acompte', 'Facture une partie du montant à l\'avance, en pourcentage.'], ['Facture de solde', 'Facture le reste en déduisant les acomptes déjà facturés.'], ['Avoir (facture d\'avoir)', 'Corrige ou annule tout ou partie d\'une facture : remboursement, retour, remise.'], ['Bon de livraison', 'Accompagne la marchandise livrée, avec visas expéditeur et client. Les prix peuvent être masqués.'], ['Bon d\'intervention', 'Compte rendu d\'une prestation réalisée chez le client.'], ['Reçu de paiement', 'Preuve qu\'un paiement a été reçu (tampon PAYÉ).']].map(r => '<tr><td><strong>' + r[0] + '</strong></td><td>' + r[1] + '</td></tr>').join('') + '</tbody></table>' +
      tip('Chaque type peut être activé ou désactivé dans <em>Mon compte → Mon compte</em>. La facture est toujours active. Chaque type a ses propres libellés (Expéditeur / Destinataire, Prestataire / Client…) et ses cases de visa.'), [["menu-ventes", "Le menu Ventes : un lien « Nouveau… » pour chaque type de document activé et des listes pour les retrouver."]]],

    ['conversion', 'Ventes', 'Transformer un document', 'Du devis à la facture, acompte, solde, avoir, reçu, bon de livraison.',
      '<p>Ouvrez un document puis le menu <strong>Créer / Plus</strong>. Le document d\'origine ne change jamais : un nouveau document est préparé, avec le même client et les mêmes lignes, et s\'ouvre dans l\'éditeur pour vérification.</p>' +
      ul(['<strong>Convertir en facture</strong> depuis un devis, une proforma ou un bon de commande.', '<strong>Créer une facture d\'acompte</strong> : l\'application demande le pourcentage à facturer.', '<strong>Créer une facture de solde</strong> : les acomptes déjà facturés sont déduits.', '<strong>Créer un avoir</strong> depuis une facture.', '<strong>Créer un reçu</strong> depuis une facture payée (montant = somme encaissée).', '<strong>Créer un bon de livraison</strong> ou un bon d\'intervention.', '<strong>Transformer en un autre type…</strong> : tous les types disponibles, en un seul menu.', '<strong>Dupliquer</strong> : copie le document pour le modifier.']) +
      tip('Les documents liés apparaissent dans « Historique » : vous retrouvez toujours l\'origine et les suites.'), [["menu-creer", "Le menu « Créer / Plus » d'une facture."], ["transformer", "« Transformer en un autre type… » : choisissez le type du nouveau document."]]],

    ['tva', 'Ventes', 'TVA selon le pays', 'Taux par pays, activer ou non la TVA, taux par ligne.',
      '<p>La TVA dépend du <strong>pays choisi à l\'inscription</strong> (49 pays d\'Afrique pris en charge). Exemples de taux normaux : Côte d\'Ivoire 18 % (réduit 9 %), Sénégal 18 % (réduit 10 %), Cameroun 19,25 %, Nigeria 7,5 %, Maroc 20 % (réduits 14, 10 et 7 %). La Libye n\'a pas de TVA.</p>' +
      '<h2>Où régler la TVA</h2>' + ul(['<strong>Mon compte → Mon compte</strong> : taux par défaut et case « Appliquer la TVA aux nouveaux documents ».', '<strong>Dans un document</strong> : « Plus d\'options → Appliquer la TVA » active ou désactive la TVA pour ce document seulement.', '<strong>Sur chaque ligne</strong> : la colonne « TVA % » propose le taux normal, les taux réduits, 0 % (exonéré) ou un taux libre.']) +
      '<h2>Sur le document</h2><p>Quand la TVA est active, le document affiche le total HT, la TVA par taux, puis le total TTC. Le montant en lettres porte sur le TTC.</p>' +
      tip('Les taux sont indicatifs : vérifiez-les auprès de votre administration fiscale, surtout si des taxes additionnelles s\'appliquent. Pour une vente soumise à l\'autoliquidation, cochez « Autoliquidation ».'), [["tva-reglage", "Mon compte : taux de TVA par défaut du pays et case « Appliquer la TVA aux nouveaux documents »."]]],

    ['paiements', 'Ventes', 'Encaisser et suivre les paiements', 'États, règlements partiels, Mobile Money, impayés et relances.',
      '<p>Dans une facture, le résumé affiche <strong>Total, Payé, Reste</strong>.</p>' + steps(['Ouvrez la facture puis cliquez sur <strong>Enregistrer un paiement</strong>.', 'Indiquez la date, le montant et le mode (Espèces, Orange Money, MTN MoMo, Moov Money, Wave, virement, chèque…).', 'La facture passe à « Partiellement payée » ou « Payée » automatiquement.']) +
      ul(['Le bouton d\'état (« Payée ▾ ») permet aussi de marquer une facture payée en un clic.', 'Menu <strong>Règlements et suivi → Règlements reçus</strong> liste tous les paiements.', '<strong>Impayés et relances</strong> montre les factures échues, avec un message de relance prêt à envoyer.', 'Les modèles de message de relance se règlent dans <em>Mon compte → Relances</em>.']), [["paiement", "Enregistrer un paiement : montant reçu, date, mode de règlement et référence."], ["reglements", "La liste de tous les règlements reçus."], ["impayes", "Impayés et relances : les factures échues à relancer."]]],

    ['envoyer', 'Ventes', 'Envoyer, imprimer, exporter', 'WhatsApp, e-mail, PDF, HTML et tickets pour imprimante thermique.',
      '<p>Sur un document, la barre d\'outils propose :</p>' + ul(['<strong>Envoyer</strong> : par e-mail (avec le PDF en pièce jointe si l\'envoi serveur est configuré) ou par WhatsApp (message prérempli).', '<strong>Imprimer</strong> : impression du navigateur, ou « Imprimer en PDF ».', '<strong>Ticket thermique 80 mm / 58 mm</strong> : version compacte pour imprimante à reçus, en noir et blanc, à largeur de rouleau.', '<strong>Exporter</strong> : PDF ou fichier HTML autonome.']) +
      '<p>Depuis les listes, cochez plusieurs lignes pour <strong>exporter en CSV</strong> la sélection.</p>' +
      tip('Pour une imprimante thermique, vérifiez dans la fenêtre d\'impression que le papier est réglé sur la largeur du rouleau et que les marges sont à zéro.'), [["envoyer", "La fenêtre « Envoyer » : e-mail, numéro WhatsApp et message prérempli."], ["menu-imprimer", "Le menu Imprimer : impression, PDF et tickets pour imprimante thermique."], ["ticket", "Exemple de ticket 80 mm."]]],

    ['modeles', 'Ventes', 'Modèles et impression', '19 modèles, couleur, logo, mentions et zone de signature.',
      '<p><strong>Mon compte → Modèles et impression</strong> : choisissez le modèle par défaut parmi 19 (Prestige doré, Classique, Moderne, Compact…), la couleur principale et ce qui s\'affiche (montant en lettres, informations de règlement, zone de signature).</p>' +
      ul(['Un document peut utiliser un autre modèle que celui par défaut : « Format d\'impression » dans l\'éditeur.', 'L\'aperçu de chaque modèle s\'ouvre en grand avant de le choisir.', 'Le <strong>pied de page</strong>, les <strong>conditions</strong> et la note par défaut se règlent au même endroit.']), [["modeles", "Modèles et impression : aperçu des modèles, couleur et options d'affichage."]]],

    ['recurrentes', 'Ventes', 'Factures récurrentes', 'Générer automatiquement une facture chaque mois, trimestre ou année.',
      steps(['Ouvrez une facture existante.', 'Menu <strong>Créer / Plus → Rendre récurrente</strong>.', 'Choisissez la fréquence, la date de la prochaine facture et, si besoin, une date de fin.']) +
      '<p>Les nouvelles factures sont créées automatiquement à chaque échéance, à l\'ouverture de l\'application, avec les mêmes lignes. Vous pouvez modifier ou arrêter la récurrence depuis la facture d\'origine.</p>' + tip('Idéal pour un abonnement, un loyer ou un contrat de maintenance.'), [["recurrente", "Rendre une facture récurrente : fréquence, prochaine date et date de fin."]]],

    ['contacts', 'Gestion', 'Clients et fournisseurs', 'Fiches contact, import CSV, relevé de compte.',
      ul(['<strong>Articles et tiers → Clients / Fournisseurs / Nouveau contact</strong>.', 'Une fiche regroupe coordonnées, identifiants fiscaux, banque, notes et étiquettes.', '<strong>Import CSV</strong> : menu engrenage de la page Contacts → « Importer des contacts (CSV) ». Le séparateur est reconnu automatiquement, les colonnes sont associées d\'après leurs titres (modifiable) et les doublons sont ignorés.', '<strong>Relevé de compte</strong> : depuis une fiche client, liste imprimable de ses factures, paiements et du solde dû.']), [["contacts", "La liste des contacts, avec recherche et menu par ligne."], ["import", "Importer des contacts depuis un fichier CSV : association des colonnes et aperçu du nombre de lignes."], ["releve", "Le relevé de compte d'un client."]]],

    ['produits', 'Gestion', 'Produits, services et stock', 'Catalogue, import CSV et suivi du stock.',
      ul(['<strong>Articles et tiers → Produits et stock</strong> : nom, référence, type (produit ou service), unité, prix.', 'Chaque produit peut suivre un <strong>stock</strong> : les ventes et les avoirs mettent le stock à jour, et vous pouvez saisir des mouvements.', '<strong>Import CSV</strong> via le bouton « Importer » (le prix « 1 500 » est lu correctement).', 'Dans une facture, taper le nom d\'un produit remplit la ligne.']), [["produits", "Produits et services : prix, unité, quantités vendues et stock."]]],

    ['depenses', 'Gestion', 'Dépenses', 'Enregistrer vos achats et charges.',
      '<p><strong>Règlements et suivi → Dépenses</strong> : date, fournisseur, catégorie (achats, loyer, salaires, transport, téléphone…), montant, montant et mode de paiement. Les dépenses alimentent le rapport « Revenus et dépenses » et le résultat.</p>', [["depenses", "La liste des dépenses."]]],

    ['rapports', 'Gestion', 'Rapports', 'Chiffre d\'affaires, clients, produits, impayés, résultat.',
      ul(['<strong>CA</strong> : ventes mensuelles de l\'année, nettes des avoirs, avec graphique.', '<strong>Par client</strong> et <strong>par produit</strong> : classements des meilleures ventes.', '<strong>Impayés</strong> : factures échues et montants à encaisser.', '<strong>Revenus et dépenses</strong> : résultat de la période.']) +
      '<p>Un sélecteur d\'année et un bouton « Exporter en CSV » sont disponibles en haut de la page. Les documents marqués « test » sont exclus des chiffres.</p>', [["rapports", "Rapport de chiffre d'affaires : graphique mensuel et tableau."]]],

    ['listes', 'Gestion', 'Rechercher, filtrer, agir en groupe', 'Recherche, filtres de période et actions groupées sur les listes.',
      ul(['<strong>Recherche</strong> : la barre en haut cherche dans les documents, contacts, produits et dépenses (numéro, nom, e-mail, téléphone…).', '<strong>Filtres</strong> : à gauche des listes de documents (type, période, état).', '<strong>Actions groupées</strong> : cochez des lignes (la case d\'en-tête les coche toutes). Une barre apparaît en bas avec « Exporter en CSV », « Supprimer » (avec confirmation) et « Annuler ».', '<strong>Menu engrenage</strong> de chaque ligne : afficher, modifier, télécharger le PDF, supprimer.']), [["recherche", "Résultats de la recherche : documents, contacts, produits et dépenses."], ["actions-groupees", "Actions groupées : la barre apparaît dès que des lignes sont cochées."]]],

    ['langues', 'Ventes', 'Documents en anglais', "Choisir la langue d'un document ou de tous vos nouveaux documents.",
      '<p>Chaque facture, devis ou autre document peut être émis <strong>en français</strong> ou <strong>en anglais</strong>, par exemple pour un client étranger.</p>' +
      '<h2>Pour un document</h2><ol class="d-steps"><li>Ouvrez le document en modification.</li><li>Dans « Plus d\'options », choisissez <strong>Langue du document</strong> : English.</li><li>Enregistrez : le titre (Invoice, Quote…), les en-têtes du tableau, les totaux et les mentions passent en anglais.</li></ol>' +
      '<h2>Pour tous les nouveaux documents</h2><p>Mon compte → Options par défaut → <strong>Langue des documents</strong>.</p>' +
      '<div class="d-tip"><strong>À savoir</strong> Seuls les libellés fixes sont traduits. Ce que vous saisissez (noms de produits, descriptions, notes) reste tel quel. Le « montant en lettres » est en français : il est masqué sur les documents en anglais.</div>', []],
    ['organisation', 'Gestion', 'Services et entrepôts', "Plusieurs boutiques ou agences, plusieurs lieux de stockage.",
      '<h2>Services émetteurs</h2><p>Mon compte → <strong>Services et entrepôts</strong> → Ajouter un service. Chaque service a son nom, son adresse, son téléphone et son e-mail. Dans un document, « Plus d\'options » → <strong>Service émetteur</strong> remplace les coordonnées de l\'entreprise ; les identifiants fiscaux, la banque et le logo restent ceux de l\'entreprise.</p>' +
      '<h2>Entrepôts</h2><ul><li>Ajoutez vos entrepôts au même endroit. Le <strong>premier</strong> reçoit le stock déjà saisi.</li><li>Dans une facture (ou acompte, solde, avoir), « Plus d\'options » → <strong>Entrepôt</strong> choisit d\'où sort la marchandise.</li><li>Dans la fiche d\'un produit suivi, choisissez l\'entrepôt pour une entrée ou un ajustement, ou faites un <strong>transfert</strong> d\'un entrepôt à l\'autre.</li><li>La liste des produits affiche le total et le détail par entrepôt.</li></ul>' +
      '<div class="d-tip"><strong>Astuce</strong> Si vous supprimez un entrepôt, son stock est rattaché au premier entrepôt restant.</div>', []],
    ['equipe', 'Compte', 'Équipe et droits', "Inviter des collaborateurs avec un rôle (serveur uniquement).",
      '<p>Plusieurs personnes peuvent travailler sur le même compte, chacune avec son adresse e-mail et son mot de passe. Cette fonction demande le <strong>serveur</strong> de l\'application ; avec le fichier seul ou l\'artifact, les données ne sont accessibles qu\'à vous.</p>' +
      '<h2>Ajouter un collaborateur</h2><ol class="d-steps"><li>Mon compte → <strong>Équipe et droits</strong>.</li><li>Saisissez son nom, son e-mail, un mot de passe provisoire (8 caractères minimum) et son rôle.</li><li>Transmettez-lui ces informations : il change son mot de passe depuis « Mon accès ».</li></ol>' +
      '<table class="d-table"><thead><tr><th>Rôle</th><th>Droits</th></tr></thead><tbody><tr><td>Propriétaire</td><td>Tout, y compris le compte lui-même.</td></tr><tr><td>Administrateur</td><td>Tout sauf le compte : paramètres et équipe (éditeurs et lecteurs).</td></tr><tr><td>Éditeur</td><td>Créer, modifier, supprimer et envoyer documents, contacts, produits, dépenses.</td></tr><tr><td>Lecteur</td><td>Consulter seulement.</td></tr></tbody></table>' +
      '<div class="d-tip"><strong>Sécurité</strong> Les droits sont contrôlés par le serveur, pas seulement par l\'écran. Retirer un collaborateur ou changer son mot de passe ferme aussitôt ses connexions.</div>', []],
    ['remise', 'Ventes', 'Remise globale, note interne et états', "Remise sur tout le document, mémo privé, menu d'état.",
      '<h2>Remise globale</h2><p>Dans « Plus d\'options », saisissez <strong>Remise globale (%)</strong>. Elle s\'applique à tout le document, après les remises de ligne : le document affiche le sous-total, la remise puis le total, et la TVA de chaque taux est réduite dans la même proportion.</p>' +
      '<h2>Note interne</h2><p>Un mémo pour vous et votre équipe (« client à relancer par téléphone »…). Elle apparaît sur la page du document dans l\'application, <strong>jamais</strong> sur le PDF, l\'impression ni les envois.</p>' +
      '<h2>Menu d\'état</h2><p>Sur la page d\'une facture, la pastille d\'état propose Créé, Payé, Payé en partie, Envoyé et Annulé. « Payé » et « Payé en partie » ouvrent la fenêtre de paiement : l\'état suit toujours les paiements réellement enregistrés.</p>', []],
    ['tva-rapport', 'Gestion', 'Rapport de TVA et échéancier', "TVA à reverser, et ce que vous allez encaisser.",
      '<h2>Rapport de TVA</h2><p>Rapports → <strong>TVA</strong> : la TVA collectée sur vos factures (moins les avoirs) par mois et par taux, la TVA récupérable de vos dépenses, et la TVA à reverser (ou le crédit de TVA) pour l\'exercice choisi. Pour que les dépenses comptent, indiquez le taux de TVA récupérable dans chaque dépense.</p>' +
      '<div class="d-tip"><strong>À savoir</strong> Le rapport compte la TVA à la date de chaque document. Il est indicatif : confirmez la méthode et les taux avec votre administration fiscale ou votre comptable.</div>' +
      '<h2>Échéancier</h2><p>Rapports → <strong>Échéancier</strong> : les factures non réglées classées par date d\'échéance (en retard, cette semaine, 8 à 14 jours, jusqu\'à plus de 60 jours), les dépenses à payer et le solde prévisionnel. Chaque facture est un lien vers son document.</p>', []],
    ['sauvegarde', 'Compte', 'Sauvegarde et données', 'Exporter, restaurer et comprendre où sont stockées vos données.',
      '<p><strong>Mon compte → Sauvegarde</strong> permet de télécharger une copie complète de vos données (fichier JSON) et de la restaurer ailleurs.</p>' +
      ul(['Selon la version, les données sont enregistrées <strong>dans votre navigateur</strong>, sur un serveur ou dans un espace privé : le pied de page l\'indique.', 'Quand les données sont dans le navigateur, effacer les données du site les supprime : faites une sauvegarde régulière.', 'La démonstration se supprime séparément (« Supprimer la démonstration »).']), [["sauvegarde", "Sauvegarde : télécharger ou restaurer une copie de vos données."]]],

    ['numerotation', 'Compte', 'Numérotation et formats', 'Préfixes, format du numéro et valeurs par défaut.',
      ul(['<strong>Numérotation des documents</strong> : préfixe par type (FA, DE, PF…) et format du numéro, par exemple FA-2026-0001.', '<strong>Options par défaut</strong> : délai de paiement, validité des devis, mode de règlement, notes.', '<strong>Formats des documents</strong> : formats d\'affichage des dates et nombres.']), [["numerotation", "Numérotation des documents : préfixes et format du numéro."]]],

    ['mobile', 'Compte', 'Utiliser sur téléphone', 'Installer l\'application et travailler sans connexion.',
      ul(['L\'interface s\'adapte aux petits écrans : menu déroulant, lignes de facture en cartes, tableaux défilants.', '<strong>Installer</strong> : dans le navigateur, menu « Ajouter à l\'écran d\'accueil » (ou « Installer l\'application »). Elle s\'ouvre ensuite comme une application.', 'Une fois chargée, l\'application peut s\'ouvrir <strong>hors connexion</strong> ; l\'envoi par e-mail et le chargement de nouvelles mises à jour demandent une connexion.']) +
      tip('Le bouton WhatsApp du menu « Envoyer » ouvre directement l\'application WhatsApp du téléphone avec le message prêt.'), [["mobile", "Sur téléphone, chaque ligne de facture devient une carte."]]],
  ];
  const IMGDATA = {/*IMGDATA*/};
  const imgSrc = f => IMGDATA[f] || 'img/doc/' + f + '.png';
  const GROUPS = ['Démarrer', 'Ventes', 'Gestion', 'Compte'];
  NF.DOCS = DOCS;

  // Un seul manuel : tous les chapitres à la suite, avec leurs illustrations
  NF.views.docs = function (slug) {
    let n = 0;
    const toc = GROUPS.map(g => '<h3>' + esc(g) + '</h3>' + DOCS.filter(d => d[1] === g).map(d => { n++; return '<a href="#documentation-' + d[0] + '" data-go="' + d[0] + '"><span>' + n + '</span>' + esc(d[2]) + '</a>'; }).join('')).join('');
    n = 0;
    const chapters = GROUPS.map(g => DOCS.filter(d => d[1] === g).map(d => { n++;
      return '<section class="d-chap" id="doc-' + d[0] + '"><p class="d-kicker">' + esc(g) + ' · Chapitre ' + n + '</p><h2 class="d-h">' + esc(d[2]) + '</h2><p class="d-sum">' + esc(d[3]) + '</p>' + d[4] +
        d[5].map(([f, cap]) => '<figure class="d-fig"><img src="' + imgSrc(f) + '" alt="' + esc(cap) + '" loading="lazy"><figcaption>' + esc(cap) + '</figcaption></figure>').join('') + '</section>'; }).join('')).join('');
    NF.render('<div class="page-head"><h1>Documentation</h1></div><div class="d-layout"><aside class="d-side card" id="d-toc"><strong class="d-toc-t">Sommaire</strong>' + toc + '</aside>' +
      '<article class="d-art card"><details class="d-mtoc"><summary>Sommaire</summary><div class="d-mlist" id="d-mtoc">' + toc + '</div></details><p class="d-intro">Ce manuel explique, pas à pas, comment utiliser chaque partie du Générateur de facture : créer vos factures et autres documents, calculer la TVA de votre pays, suivre les paiements, gérer clients, produits et dépenses, puis sauvegarder vos données. Chaque chapitre est illustré avec des captures de l\'application.</p>' +
      '<figure class="d-fig"><img src="' + imgSrc('menu-doc') + '" alt="Le menu Documentation" loading="lazy"><figcaption>Le menu « Documentation » de la barre du haut mène directement au chapitre voulu. Tout le manuel est sur cette page : faites défiler pour le lire d\'un bout à l\'autre.</figcaption></figure>' +
      chapters + '</article></div>', 'documentation');
    const root = NF.root, jump = id => { const el = root.querySelector('#doc-' + id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    root.addEventListener('click', e => { const a = e.target.closest('#d-toc [data-go], #d-mtoc [data-go]'); if (!a) return; e.preventDefault(); const m = a.closest('details'); if (m) m.open = false; jump(a.dataset.go); });
    if (slug) setTimeout(() => { const el = root.querySelector('#doc-' + slug); if (el) el.scrollIntoView({ block: 'start' }); }, 60);
    // Le chapitre lu est surligné dans le sommaire
    if ('IntersectionObserver' in window) {
      const links = [...root.querySelectorAll('#d-toc [data-go]')];
      const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { const id = en.target.id.slice(4); links.forEach(l => l.classList.toggle('on', l.dataset.go === id)); } }), { rootMargin: '-20% 0px -70% 0px' });
      root.querySelectorAll('.d-chap').forEach(c => io.observe(c));
    }
  };
}
