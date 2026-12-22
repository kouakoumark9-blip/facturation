# Générateur de facture

Logiciel de facturation pour les entreprises, commerçants et indépendants d'**Afrique francophone** :
factures, devis, proformas, reçus, bons de livraison, clients, produits, dépenses, paiements (espèces, virement,
Mobile Money) et rapports, en **Franc CFA** (XOF/XAF) ou dans la devise du pays (MAD, TND, DZD, GNF, CDF, MRU, MGA).

Le pays choisi à l'inscription règle la devise, la TVA indicative, le fuseau horaire, les libellés fiscaux
(NCC, NINEA, NIF, IFU, NIU, ICE…), le registre (RCCM, RC, RNE…) et les moyens de paiement Mobile Money
(Orange Money, MTN MoMo, Moov Money, Wave, Airtel Money, M-Pesa…). 21 pays sont prévus : voir `js/markets.js`.

L'application fonctionne de trois façons, sans rien changer au code :

| Mode | Quand | Où sont les données |
|---|---|---|
| **Serveur** | l'application est servie par `server/server.js` | base SQLite sur le serveur, comptes multiples |
| **Local** | `index.html` ouvert directement, ou hébergement de fichiers statiques | navigateur de l'utilisateur (`localStorage`) |
| **Claude** | ouverte comme artefact Claude | espace privé de l'utilisateur dans Claude |

Au démarrage, l'application interroge `api/health` : si c'est bien le serveur Générateur de facture qui répond, elle passe en mode serveur,
sinon elle garde son stockage habituel.

## Démarrer le serveur

Il faut **Node.js 22.13 ou plus récent**. Aucun paquet à installer.

```bash
npm start
```

Ouvrez ensuite http://localhost:8787 et créez un compte. Les données sont dans `server/data/nosfacture.db`.

### Réglages (variables d'environnement)

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `8787` | port d'écoute |
| `HOST` | `0.0.0.0` | adresse d'écoute (`127.0.0.1` si un proxy tourne sur la même machine) |
| `DATA_DIR` | `server/data` | dossier de la base de données |
| `ALLOW_SIGNUP` | `1` | `0` ferme les inscriptions ; les comptes se créent alors avec `admin.js create` |
| `SMTP_HOST` | — | Serveur SMTP pour l'envoi des factures par e-mail avec le PDF en pièce jointe (laisser vide pour désactiver ; l'application propose alors l'ouverture de la messagerie) |
| `SMTP_PORT` | `587` | `587` (STARTTLS) ou `465` (TLS direct) |
| `SMTP_USER`, `SMTP_PASS` | — | Identifiants SMTP (Brevo, Gmail avec mot de passe d'application, OVH, etc.) |
| `SMTP_FROM` | `SMTP_USER` | Adresse d'expédition (les réponses des clients vont à l'adresse e-mail du compte) |
| `SMTP_INSECURE_TLS` | `0` | `1` accepte un certificat SMTP non valide (déconseillé) |
| `MAX_ACCOUNTS` | `0` | nombre maximal de comptes (`0` = illimité) |
| `TRUST_PROXY` | `0` | `1` derrière un proxy HTTPS : lit `X-Forwarded-For` (limitation des tentatives) et `X-Forwarded-Proto` (cookie `Secure`) |
| `COOKIE_SECURE` | `0` | `1` impose le drapeau `Secure` sur le cookie de session |

## Administration des comptes

À lancer sur la machine qui héberge le serveur (avec le même `DATA_DIR`) :

```bash
npm run admin -- list
npm run admin -- create awa@exemple.sn boutique-awa --pays SN     # mot de passe temporaire affiché une fois
npm run admin -- reset-password awa@exemple.sn                     # « mot de passe oublié » : aucun e-mail n'est envoyé
npm run admin -- delete awa@exemple.sn --yes
npm run admin -- backup /chemin/sauvegarde.db                      # copie cohérente, serveur en marche
```

Le mot de passe oublié se traite ainsi : l'utilisateur contacte l'administrateur, qui lance `reset-password` et lui transmet le mot
de passe temporaire par un canal privé ; l'utilisateur le remplace dans Paramètres › Votre compte.

### Sauvegardes

Tout est dans `nosfacture.db` : sauvegardez-le **régulièrement et hors de la machine** (cron + `admin.js backup`, puis copie vers un autre
disque ou un stockage distant). Pour restaurer : arrêtez le serveur et remplacez le fichier.

## Mise en ligne

Pour de vrais utilisateurs, mettez le serveur **derrière HTTPS** (sans HTTPS, mots de passe et sessions circulent en clair).

- **Un seul processus** : la base est un fichier SQLite et les limitations de tentatives sont en mémoire. Ne lancez pas plusieurs instances.
- **Disque persistant obligatoire** : sur un hébergeur, `DATA_DIR` doit pointer vers un volume qui survit aux redéploiements. Une offre
  sans disque persistant perd les données à chaque redémarrage.
- Machine virtuelle (VPS) avec Caddy, qui obtient le certificat HTTPS tout seul. `Caddyfile` :

  ```
  facture.mondomaine.com {
    reverse_proxy 127.0.0.1:8787
  }
  ```

  puis lancer le serveur avec `HOST=127.0.0.1 TRUST_PROXY=1 npm start` (ou un service systemd). Ne mettez `TRUST_PROXY=1` que si le
  serveur n'est joignable qu'à travers le proxy : sinon n'importe qui peut falsifier `X-Forwarded-For` et contourner les limitations.
- **Docker** : `docker build -t nosfacture .` puis
  `docker run -d -p 8787:8787 -v nosfacture-data:/data -e TRUST_PROXY=1 nosfacture`.
  *(Dockerfile écrit mais non testé : aucun démon Docker n'était disponible dans l'environnement de développement.)*

## Sécurité : ce qui est fait

- Mots de passe hachés avec **scrypt** et un sel par compte ; jamais renvoyés au navigateur.
- Session par **cookie `HttpOnly`, `SameSite=Lax`** (`Secure` en HTTPS), valable 30 jours ; seule l'empreinte du jeton est stockée.
  Changer de mot de passe ferme les autres sessions.
- Protection **CSRF** : toute écriture exige l'en-tête `X-Requested-With: nosfacture`, un contenu JSON et une origine identique.
- Limitation des tentatives (connexion, inscription, vérifications), tailles de requêtes bornées, calcul du mot de passe effectué même si le compte n'existe pas (pas de fuite par le temps de réponse).
- En-têtes `Content-Security-Policy` (scripts uniquement depuis le site), `X-Frame-Options`, `nosniff`.
  Seuls `index.html`, `css/`, `js/` et `vendor/` sont servis : la base et le code du serveur ne sont pas accessibles par le web.
- Chaque compte ne lit et n'écrit que ses propres données (testé : `npm test`).

## Limites à connaître

- **Pas d'envoi d'e-mails** : ni confirmation d'adresse, ni réinitialisation de mot de passe automatique (voir l'administration ci-dessus).
  Les boutons d'envoi de factures ouvrent le logiciel de messagerie de l'utilisateur.
- Pas de double authentification, pas de chiffrement des données dans la base : **l'administrateur du serveur peut lire les données**
  (le texte de confidentialité de l'application le dit aux utilisateurs).
- Pas de mode hors ligne en mode serveur : sans connexion, l'enregistrement échoue avec un message. Si un même enregistrement est modifié
  sur deux appareils, la dernière écriture l'emporte. Les autres appareils se mettent à jour toutes les 45 secondes environ.
- Les **taux de TVA et libellés fiscaux sont indicatifs** : vérifiez-les auprès de l'administration fiscale de votre pays.
- Certains pays imposent une **facturation électronique certifiée** (par exemple la facture normalisée en Côte d'Ivoire) : Générateur de facture ne
  la gère pas. Vérifiez vos obligations avant d'émettre des factures officielles.
- Interface en français uniquement.

## Passer du mode local au serveur

Dans l'ancienne version : Paramètres › Sauvegarde et import › exporter. Sur le serveur, créez un compte puis, au même endroit, importez le fichier.

## Vérifications

```bash
npm test      # 61 contrôles de l'API sur un serveur temporaire (comptes, isolation, CSRF, limitation, fichiers servis…)
```

## Organisation du dossier

```
index.html, css/, js/, vendor/   l'application (aucune étape de compilation)
server/server.js                 serveur HTTP + API + fichiers de l'application
server/admin.js                  administration des comptes et sauvegardes
server/passwords.js              hachage des mots de passe
server/tests/api-test.js         tests de l'API
js/backend-api.js                moteur « serveur » côté navigateur
js/markets.js                    pays, devises, TVA, libellés fiscaux, Mobile Money
```

`vendor/` contient html2pdf.js (licence MIT, fichier de licence inclus) pour la génération des PDF.
