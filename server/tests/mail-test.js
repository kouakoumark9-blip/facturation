'use strict';
/* Test de l'envoi d'e-mails : faux serveur SMTP local + serveur Générateur de facture temporaire. Lancer : npm test */
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const freePort = () => new Promise(res => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

function fakeSmtp(port, store) {
  return new Promise(res => {
    const srv = net.createServer(sock => {
      let buf = '', data = null; store.cmds = []; sock.write('220 fake ESMTP\r\n');
      sock.on('data', d => {
        buf += d.toString('utf8');
        for (;;) {
          if (data !== null) { const i = buf.indexOf('\r\n.\r\n'); if (i < 0) return; store.message = buf.slice(0, i); buf = buf.slice(i + 5); data = null; sock.write('250 queued\r\n'); continue; }
          const i = buf.indexOf('\r\n'); if (i < 0) return;
          const line = buf.slice(0, i); buf = buf.slice(i + 2); store.cmds.push(line);
          if (/^EHLO/.test(line)) sock.write('250-fake\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n');
          else if (/^AUTH PLAIN/.test(line)) sock.write(Buffer.from('\0user\0secret').toString('base64') === line.slice(11) ? '235 ok\r\n' : '535 bad\r\n');
          else if (/^MAIL FROM|^RCPT TO/.test(line)) sock.write('250 ok\r\n');
          else if (line === 'DATA') { data = ''; sock.write('354 go\r\n'); }
          else if (line === 'QUIT') { sock.end('221 bye\r\n'); }
        }
      });
    }).listen(port, '127.0.0.1', () => res(srv));
  });
}

async function main() {
  const smtpPort = await freePort(), port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nosfacture-mail-'));
  const store = {}; const smtp = await fakeSmtp(smtpPort, store);
  const env = { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtpPort), SMTP_USER: 'user', SMTP_PASS: 'secret', SMTP_FROM: 'factures@exemple.ci' };
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')], { env, stdio: 'ignore' });
  const BASE = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + '/api/health')).ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 100)); }
  let cookie = '';
  const req = async (method, url, body) => {
    const r = await fetch(BASE + url, { method, headers: { 'X-Requested-With': 'nosfacture', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    let j = null; try { j = await r.json(); } catch (e) { } return { status: r.status, json: j };
  };
  try {
    let r = await req('GET', '/api/health'); ok(r.json.mail === true, 'health.mail = true');
    r = await req('POST', '/api/send-email', { to: 'x@y.ci', subject: 's' }); ok(r.status === 401, 'envoi sans session refusé (401)');
    r = await req('POST', '/api/signup', { email: 'pme@exemple.ci', password: 'motdepasse1', name: 'pme', settings: { market: 'CI', currency: 'XOF', company: { name: 'PME' } } });
    ok(r.status === 200, 'inscription');
    r = await req('POST', '/api/send-email', { to: 'pas-un-mail', subject: 's', text: 't' }); ok(r.status === 400 && r.json.error === 'bad_email', 'destinataire invalide → 400');
    r = await req('POST', '/api/send-email', { to: 'client@exemple.ci', subject: 's', text: 't', pdf: Buffer.from('<html>').toString('base64') }); ok(r.status === 400 && r.json.error === 'bad_pdf', 'pièce jointe non PDF → 400');
    const pdf = Buffer.from('%PDF-1.4\n% facture é\n%%EOF\n');
    r = await req('POST', '/api/send-email', { to: 'client@exemple.ci', subject: 'Facture n° FA-1 — Société Éclair', text: 'Bonjour é\n.ligne avec point\nMerci', pdf: pdf.toString('base64'), filename: 'Facture FA-1.pdf', fromName: 'Éclair SARL\r\nBcc: evil@x.ci' });
    ok(r.status === 200 && r.json.ok, 'envoi → 200 (' + JSON.stringify(r.json) + ')');
    const m = store.message || '';
    ok(store.cmds.some(c => c === 'MAIL FROM:<factures@exemple.ci>') && store.cmds.some(c => c === 'RCPT TO:<client@exemple.ci>'), 'MAIL FROM / RCPT TO corrects');
    ok(/^Reply-To: pme@exemple.ci/m.test(m), 'Reply-To = e-mail du compte');
    ok(/^Subject: =\?UTF-8\?B\?/m.test(m) && Buffer.from(m.match(/^Subject: =\?UTF-8\?B\?([^?]+)/m)[1], 'base64').toString() === 'Facture n° FA-1 — Société Éclair', 'objet encodé UTF-8');
    ok(!/^Bcc:/mi.test(m), "pas d'injection d'en-tête via fromName");
    const att = m.split('Content-Disposition: attachment')[1] || '';
    const body = att.split('\r\n\r\n')[1] || '';
    const dec = Buffer.from(body.split('\r\n--')[0].replace(/\s+/g, ''), 'base64');
    ok(dec.equals(pdf), 'pièce jointe PDF identique octet pour octet');
    ok(/filename="Facture FA-1.pdf"/.test(m), 'nom de fichier de la pièce jointe');
    const txt = Buffer.from(m.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0].replace(/\s+/g, ''), 'base64').toString();
    ok(txt === 'Bonjour é\n.ligne avec point\nMerci', 'texte du message intact');
    for (let i = 0; i < 29; i++) await req('POST', '/api/send-email', { to: 'client@exemple.ci', subject: 's', text: 't' });
    r = await req('POST', '/api/send-email', { to: 'client@exemple.ci', subject: 's', text: 't' }); ok(r.status === 429, 'limite de 30 e-mails par heure (429)');
  } finally { child.kill(); smtp.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log(fails ? '\n' + fails + ' ÉCHEC(S)' : '\nMAIL : TOUT EST OK');
  process.exit(fails ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
