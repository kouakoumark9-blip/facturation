/* Point d'entrée Vercel : toutes les requêtes /api/* passent ici (voir vercel.json) et sont traitées par le même code que le Worker. */
import worker from '../worker/src/index.js';
import { neonDb, dbUrl } from './_pg.mjs';

export default {
  async fetch(request) {
    const url = dbUrl(process.env);
    if (!url) return new Response(JSON.stringify({ error: 'no_database', message: 'Base de données non configurée (DATABASE_URL ou POSTGRES_URL).' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    const env = { DB: await neonDb(url), ALLOW_SIGNUP: process.env.ALLOW_SIGNUP || '1', MAX_ACCOUNTS: process.env.MAX_ACCOUNTS || '0', RESEND_API_KEY: process.env.RESEND_API_KEY || '', MAIL_FROM: process.env.MAIL_FROM || '' };
    return worker.fetch(request, env);
  },
};
