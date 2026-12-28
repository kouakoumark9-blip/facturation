/* Adaptateur : expose une base PostgreSQL (Neon) avec l'interface de Cloudflare D1 (prepare / bind / first / all / run / batch),
   pour que le code de worker/src/index.js fonctionne tel quel sur Vercel. */
const NUM = new Set(['created_at', 'updated_at', 'expires_at', 'ts', 'n']);   // colonnes BIGINT / COUNT renvoyées en texte par PostgreSQL
const fix = row => { if (row) for (const k of NUM) if (typeof row[k] === 'string' && /^-?\d+$/.test(row[k])) row[k] = Number(row[k]); return row; };
const translate = sql => {
  let n = 0;
  return sql.replace(/\?/g, () => '$' + (++n)).replace(/instr\(id, '#'\)/g, "position('#' in id)");
};

// run(sql, params) -> { rows }, tx(fn) : exécute fn(run) dans une transaction
export function d1Over(exec) {
  const stmt = (sql, params = []) => ({
    sql: translate(sql), params,
    bind(...p) { return stmt(sql, p); },
    async first() { return fix((await exec.query(this.sql, params)).rows[0]) || null; },
    async all() { return { results: (await exec.query(this.sql, params)).rows.map(fix) }; },
    async run() { await exec.query(this.sql, params); return { success: true }; },
  });
  return {
    prepare: sql => stmt(sql),
    async batch(list) { return exec.transaction(async q => { const out = []; for (const s of list) out.push({ results: (await q(s.sql, s.params)).rows.map(fix) }); return out; }); },
  };
}

export const SCHEMA = `-- Schéma de la base « facturation » pour PostgreSQL (Neon). Mêmes tables que SQLite / D1 ; les dates sont en millisecondes (BIGINT).
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL UNIQUE,
  pass TEXT NOT NULL, referral TEXT NOT NULL DEFAULT '', created_at BIGINT NOT NULL,
  parent_id TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL, created_at BIGINT NOT NULL, member_id TEXT
);
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pass TEXT NOT NULL, role TEXT NOT NULL, created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS records (
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  col TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, updated_at BIGINT NOT NULL,
  PRIMARY KEY (account_id, col, id)
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);
CREATE INDEX IF NOT EXISTS idx_members_account ON members(account_id);
CREATE INDEX IF NOT EXISTS idx_accounts_parent ON accounts(parent_id);
CREATE TABLE IF NOT EXISTS hits (key TEXT NOT NULL, ts BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_hits_key ON hits(key, ts);
-- Sécurité Supabase : lignes inaccessibles via l'API publique (clé anon). L'application se connecte directement avec le rôle propriétaire, qui n'est pas concerné.
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE records ENABLE ROW LEVEL SECURITY;
ALTER TABLE hits ENABLE ROW LEVEL SECURITY;
`;

// Chaîne de connexion : DATABASE_URL, sinon celles que l'intégration Supabase de Vercel ajoute (POSTGRES_URL = pooler)
export const dbUrl = env => env.DATABASE_URL || env.POSTGRES_URL || env.POSTGRES_PRISMA_URL || env.POSTGRES_URL_NON_POOLING || '';

// Connexion PostgreSQL (Supabase, Neon…) via « pg » : une connexion réutilisée tant que l'instance de la fonction vit ; les tables sont créées au premier appel
let pool, ready;
export async function neonDb(rawUrl) {
  if (!pool) {
    const { default: pg } = await import('pg');
    const u = new URL(rawUrl), local = /^(localhost|127\.0\.0\.1)$/.test(u.hostname);
    ['sslmode', 'supa', 'pgbouncer', 'options'].forEach(k => u.searchParams.delete(k));
    // Supabase signe ses certificats avec sa propre autorité : la connexion est chiffrée, mais l'autorité n'est pas vérifiée
    pool = new pg.Pool({ connectionString: u.toString(), max: 3, idleTimeoutMillis: 10000, ssl: local ? false : { rejectUnauthorized: !/supabase\.(co|com)$/.test(u.hostname) } });
  }
  ready = ready || pool.query(SCHEMA).catch(e => { ready = null; throw e; });
  await ready;
  return d1Over({
    query: (sql, p) => pool.query(sql, p),
    async transaction(fn) {
      const client = await pool.connect();
      try { await client.query('BEGIN'); const r = await fn((sql, p) => client.query(sql, p)); await client.query('COMMIT'); return r; }
      catch (e) { try { await client.query('ROLLBACK'); } catch (_) { } throw e; }
      finally { client.release(); }
    },
  });
}
