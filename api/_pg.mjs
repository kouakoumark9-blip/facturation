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

// Connexion Neon / PostgreSQL via « pg » (une connexion réutilisée tant que l'instance de la fonction vit)
let pool;
export async function neonDb(url) {
  if (!pool) {
    const { default: pg } = await import('pg');
    pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10000, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: true } });
  }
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
