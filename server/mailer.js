'use strict';
/* Envoi d'e-mails par SMTP, sans dépendance : connexion directe (port 465) ou STARTTLS (587), AUTH PLAIN/LOGIN,
   message MIME avec pièce jointe. Configuré par variables d'environnement (voir README). */
const net = require('node:net');
const tls = require('node:tls');
const os = require('node:os');
const crypto = require('node:crypto');

const clean = s => String(s == null ? '' : s).replace(/[\r\n\0]+/g, ' ').trim();
const encWord = s => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Buffer.from(s, 'utf8').toString('base64') + '?=';
const b64lines = buf => buf.toString('base64').replace(/.{76}/g, '$&\r\n');
const addr = s => { const a = clean(s).replace(/[<>"]/g, ''); if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(a)) throw new Error('adresse invalide'); return a; };

function buildMessage({ from, fromName, to, replyTo, subject, text, attachments = [], domain }) {
  const boundary = '=_nf_' + crypto.randomBytes(12).toString('hex');
  const h = [
    'From: ' + (fromName ? encWord(clean(fromName)).replace(/"/g, '') + ' <' + addr(from) + '>' : addr(from)),
    'To: ' + addr(to),
    ...(replyTo ? ['Reply-To: ' + addr(replyTo)] : []),
    'Subject: ' + encWord(clean(subject)),
    'Date: ' + new Date().toUTCString().replace('GMT', '+0000'),
    'Message-ID: <' + crypto.randomBytes(12).toString('hex') + '@' + (domain || 'nosfacture.local') + '>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="' + boundary + '"',
  ];
  let body = '--' + boundary + '\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + b64lines(Buffer.from(String(text || ''), 'utf8')) + '\r\n';
  for (const a of attachments) {
    const fn = encWord(clean(a.filename).replace(/"/g, ''));
    body += '--' + boundary + '\r\nContent-Type: ' + (a.type || 'application/octet-stream') + '; name="' + fn + '"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename="' + fn + '"\r\n\r\n' + b64lines(a.content) + '\r\n';
  }
  body += '--' + boundary + '--\r\n';
  return h.join('\r\n') + '\r\n\r\n' + body;
}

function sendMail(cfg, msg) {
  return new Promise((resolve, reject) => {
    const timeoutMs = cfg.timeout || 20000;
    let sock, buf = '', waiting = null, done = false;
    const fail = e => { if (done) return; done = true; try { sock && sock.destroy(); } catch (x) { } reject(e instanceof Error ? e : new Error(String(e))); };
    const timer = setTimeout(() => fail(new Error('délai dépassé')), timeoutMs);
    const finish = () => { if (done) return; done = true; clearTimeout(timer); try { sock.end(); } catch (x) { } resolve(); };

    const onData = d => {
      buf += d.toString('utf8');
      for (;;) {
        const lines = buf.split('\r\n');
        // réponse complète : dernière ligne « NNN texte » (sans tiret)
        let end = -1;
        for (let i = 0; i < lines.length - 1; i++) if (/^\d{3} /.test(lines[i]) || /^\d{3}$/.test(lines[i])) { end = i; break; }
        if (end < 0) return;
        const resp = lines.slice(0, end + 1);
        buf = lines.slice(end + 1).join('\r\n');
        const w = waiting; waiting = null;
        if (w) w({ code: +resp[end].slice(0, 3), lines: resp });
      }
    };
    const read = () => new Promise(r => { waiting = r; if (buf) onData(''); });
    const expect = async (codes, what) => {
      const r = await read();
      if (!codes.includes(r.code)) throw new Error(what + ' : ' + r.lines.join(' | ').slice(0, 200));
      return r;
    };
    const cmd = async (line, codes, what) => { sock.write(line + '\r\n'); return expect(codes, what || line.split(' ')[0]); };
    const attach = s => { sock = s; s.on('data', onData); s.on('error', fail); s.on('close', () => { if (!done) fail(new Error('connexion fermée')); }); };

    (async () => {
      const opts = { host: cfg.host, port: cfg.port };
      sock = cfg.secure
        ? tls.connect({ ...opts, servername: cfg.host, rejectUnauthorized: cfg.rejectUnauthorized !== false })
        : net.connect(opts);
      attach(sock);
      await expect([220], 'accueil');
      const me = cfg.clientName || os.hostname() || 'localhost';
      let r = await cmd('EHLO ' + me, [250], 'EHLO');
      if (!cfg.secure && /STARTTLS/i.test(r.lines.join('\n')) && cfg.starttls !== false) {
        await cmd('STARTTLS', [220], 'STARTTLS');
        sock.removeAllListeners('data'); sock.removeAllListeners('close'); sock.removeAllListeners('error');
        buf = '';
        const t = tls.connect({ socket: sock, servername: cfg.host, rejectUnauthorized: cfg.rejectUnauthorized !== false });
        await new Promise((res, rej) => { t.once('secureConnect', res); t.once('error', rej); });
        attach(t);
        r = await cmd('EHLO ' + me, [250], 'EHLO');
      }
      if (cfg.user) {
        const caps = r.lines.join('\n');
        if (/AUTH[^\n]*PLAIN/i.test(caps) || !/AUTH/i.test(caps)) {
          await cmd('AUTH PLAIN ' + Buffer.from('\0' + cfg.user + '\0' + cfg.pass).toString('base64'), [235], 'authentification');
        } else {
          await cmd('AUTH LOGIN', [334], 'AUTH');
          await cmd(Buffer.from(cfg.user).toString('base64'), [334], 'AUTH');
          await cmd(Buffer.from(cfg.pass).toString('base64'), [235], 'authentification');
        }
      }
      await cmd('MAIL FROM:<' + addr(msg.from) + '>', [250], 'MAIL FROM');
      await cmd('RCPT TO:<' + addr(msg.to) + '>', [250, 251], 'destinataire');
      await cmd('DATA', [354], 'DATA');
      const raw = buildMessage({ ...msg, domain: String(msg.from).split('@')[1] }).replace(/\r\n\./g, '\r\n..');
      sock.write((raw.startsWith('.') ? '.' : '') + raw + '\r\n.\r\n');
      await expect([250], 'envoi');
      try { sock.write('QUIT\r\n'); } catch (x) { }
      finish();
    })().catch(fail);
  });
}

module.exports = { sendMail, buildMessage };
