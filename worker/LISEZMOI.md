# Générateur de facture sur Cloudflare (Worker + D1)

Le Worker sert l'application (dossier `dist`, copié par `build-assets.js`) et l'API `/api/*`, avec une base **D1**.
Il remplace le serveur Node (`server/server.js`) : mêmes routes, mêmes droits (propriétaire, admin, éditeur, lecteur),
plusieurs sociétés, équipe, pièces jointes.

## Déploiement (sur votre ordinateur, dossier `worker/`)

```bash
npm install
npx wrangler login
npx wrangler d1 create facturation
```

Copiez le `database_id` affiché dans `wrangler.toml` (section `[[d1_databases]]`), puis :

```bash
npm run db:schema
npm run deploy
```

`npm run deploy` publie le Worker nommé **facturation**. S'il existe déjà sur votre compte, **son contenu est remplacé**.

## Tester sans rien déployer

```bash
npm test      # lance le Worker en local avec une D1 simulée et rejoue les tests de l'API (200+ vérifications)
npm run dev   # application sur http://localhost:8787
```

## Différences avec le serveur Node

| Sujet | Serveur Node | Worker D1 |
|---|---|---|
| Mots de passe | scrypt | PBKDF2-SHA256, 100 000 tours (maximum de Workers) |
| E-mails par SMTP | oui | **non** : l'application propose « mailto » et WhatsApp |
| Limite de tentatives | mémoire du serveur | table `hits` de D1 |
| Gros documents (pièces jointes) | une ligne | coupés en morceaux de 400 000 caractères (limite de 2 Mo par ligne de D1) |
| Variables | `ALLOW_SIGNUP`, `MAX_ACCOUNTS`… | `[vars]` de `wrangler.toml` : `ALLOW_SIGNUP`, `MAX_ACCOUNTS` |

Les comptes du serveur Node ne sont **pas** transférés (autre format de mot de passe) : la base D1 démarre vide.

## Limites à connaître

- Le plan gratuit de Cloudflare limite le nombre de requêtes D1 par appel : un import de très nombreux documents d'un coup peut demander le plan payant.
- Testé en local avec la D1 simulée de Wrangler ; pas encore sur votre compte Cloudflare.
