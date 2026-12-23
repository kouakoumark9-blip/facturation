'use strict';
/* Lance le Worker en local (D1 simulée dans un dossier temporaire) et exécute le test de l'API du serveur Node dessus.
   Lancer :  cd worker && npm install && npm test */
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const W = __dirname, wrangler = path.join(W, 'node_modules', '.bin', 'wrangler');
const freePort = () => new Promise(res => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
(async () => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'facturation-d1-')), port = await freePort();
  const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' };
  spawnSync(process.execPath, [path.join(W, 'build-assets.js')], { stdio: 'inherit' });
  let r = spawnSync(wrangler, ['d1', 'execute', 'facturation', '--local', '--persist-to', state, '--file', path.join(W, '..', 'server', 'd1', 'schema.sql')], { cwd: W, env, encoding: 'utf8' });
  if (r.status) { console.error(r.stdout, r.stderr); process.exit(2); }
  const dev = spawn(wrangler, ['dev', '--local', '--port', String(port), '--ip', '127.0.0.1', '--persist-to', state], { cwd: W, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; dev.stdout.on('data', d => log += d); dev.stderr.on('data', d => log += d);
  const t = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(W, '..', 'server', 'tests', 'api-test.js')], { env: { ...env, TEST_BASE: 'http://127.0.0.1:' + port }, stdio: 'inherit' });
  dev.kill(); setTimeout(() => { fs.rmSync(state, { recursive: true, force: true }); process.exit(t.status || 0); }, 500);
  if (t.status) console.error('--- journal wrangler ---\n' + log.slice(-3000));
})();
