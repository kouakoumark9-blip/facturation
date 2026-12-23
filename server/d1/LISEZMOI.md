# Créer la base D1 « facturation »

Prérequis : Node 18+ et un compte Cloudflare. Depuis le dossier du projet :

```bash
npx wrangler login
npx wrangler d1 create facturation
npx wrangler d1 execute facturation --remote --file=server/d1/schema.sql
npx wrangler d1 execute facturation --remote --command "SELECT name FROM sqlite_master WHERE type='table'"
```

`wrangler d1 create` affiche un `database_id`. Copiez-le dans le `wrangler.toml` du Worker :

```toml
[[d1_databases]]
binding = "DB"
database_name = "facturation"
database_id = "<le database_id affiché>"
```

Le résultat attendu de la dernière commande : `accounts`, `sessions`, `members`, `settings`, `records`.

Important : cette base contient seulement les tables. Le serveur actuel (`server/server.js`) utilise `node:sqlite`
et ne tourne pas tel quel dans un Worker : il faut une couche d'accès D1 (`env.DB.prepare(...)`) pour que le Worker lise et écrive dedans.


**Mise à jour :** le Worker qui utilise cette base est prêt dans le dossier `worker/` (voir `worker/LISEZMOI.md`). Le schéma contient aussi la table `hits`.
