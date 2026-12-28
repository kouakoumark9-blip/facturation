# Version Vercel + Neon (PostgreSQL)

- `api/index.mjs` : fonction Vercel qui traite `/api/*` avec le même code que le Worker (`worker/src/index.js`).
- `api/_pg.mjs` : adaptateur PostgreSQL → interface D1.
- `server/pg/schema.sql` : tables à créer dans la base Neon.
- Variable d'environnement requise sur Vercel : `DATABASE_URL` (chaîne de connexion Neon). Facultatif : `ALLOW_SIGNUP=0`, `MAX_ACCOUNTS=50`.
- Testé avec PostgreSQL en mémoire (PGlite) : tous les tests de l'API passent.
