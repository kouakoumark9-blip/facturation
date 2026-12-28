'use strict';
/* Générateur de facture — serveur multi-utilisateurs.
   Node 22.13+ uniquement : aucune dépendance à installer (http, crypto, sqlite sont fournis par Node).
   Il sert l'application (index.html, css/, js/, vendor/, img/) et l'API JSON sous /api. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { openDb } = require('./db');

const PORT = +process.env.PORT || 8787;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const ROOT = path.resolve(__dirname, '..');
const ALLOW_SIGNUP = process.env.ALLOW_SIGNUP !== '0';
const MAX_ACCOUNTS = +process.env.MAX_ACCOUNTS || 0;       // 0 = illimité
const TRUST_PROXY = process.env.TRUST_PROXY === '1';        // derrière Render, Nginx, Caddy…
const FORCE_SECURE = process.env.COOKIE_SECURE === '1';
const SESSION_DAYS = 30;
const COLLECTIONS = ['documents', 'contacts', 'products', 'expenses'];

const db = openDb(DATA_DIR);
const q = {
  accByEmail: db.prepare('SELECT * FROM accounts WHERE email = ?'),
  accByName: db.prepare('SELECT id FROM accounts WHERE name = ?'),
  accById: db.prepare('SELECT * FROM accounts WHERE id = ?'),
  accCount: db.prepare('SELECT COUNT(*) AS n FROM accounts'),
  accInsert: db.prepare('INSERT INTO accounts (id, email, name, pass, referral, created_at) VALUES (?,?,?,?,?,?)'),
  accUpdate: db.prepare('UPDATE accounts SET email = ?, name = ? WHERE id = ?'),
  accPass: db.prepare('UPDATE accounts SET pass = ? WHERE id = ?'),
  accDelete: db.prepare('DELETE FROM accounts WHERE id = ?'),
  accGroup: db.prepare('SELECT id, name, parent_id FROM accounts WHERE id = ? OR parent_id = ? ORDER BY created_at'),
  accChildInsert: db.prepare('INSERT INTO accounts (id, email, name, pass, referral, created_at, parent_id) VALUES (?,?,?,?,?,?,?)'),
  accDeleteChildren: db.prepare('DELETE FROM accounts WHERE parent_id = ?'),
  sesInsert: db.prepare('INSERT INTO sessions (token, account_id, expires_at, created_at, member_id) VALUES (?,?,?,?,?)'),
  memByEmail: db.prepare('SELECT * FROM members WHERE email = ?'),
  memById: db.prepare('SELECT * FROM members WHERE id = ?'),
  memList: db.prepare('SELECT id, email, name, role, created_at FROM members WHERE account_id = ? ORDER BY created_at'),
  memCount: db.prepare('SELECT COUNT(*) AS n FROM members WHERE account_id = ?'),
  memInsert: db.prepare('INSERT INTO members (id, account_id, email, name, pass, role, created_at) VALUES (?,?,?,?,?,?,?)'),
  memUpdate: db.prepare('UPDATE members SET name = ?, role = ? WHERE id = ?'),
  memPass: db.prepare('UPDATE members SET pass = ? WHERE id = ?'),
  memDelete: db.prepare('DELETE FROM members WHERE id = ?'),
  sesOfMember: db.prepare('DELETE FROM sessions WHERE member_id = ?'),
  sesOfMemberKeep: db.prepare('DELETE FROM sessions WHERE member_id = ? AND token <> ?'),
  sesGet: db.prepare('SELECT * FROM sessions WHERE token = ?'),
  sesDelete: db.prepare('DELETE FROM sessions WHERE token = ?'),
  sesPurge: db.prepare('DELETE FROM sessions WHERE expires_at < ?'),
  sesOfAcc: db.prepare('DELETE FROM sessions WHERE account_id = ? AND token <> ?'),
  setGet: db.prepare('SELECT json FROM settings WHERE account_id = ?'),
  setPut: db.prepare('INSERT INTO settings (account_id, json) VALUES (?,?) ON CONFLICT(account_id) DO UPDATE SET json = excluded.json'),
  recList: db.prepare('SELECT col, json FROM records WHERE account_id = ?'),
  recPut: db.prepare('INSERT INTO records (account_id, col, id, json, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(account_id, col, id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at'),
  recDel: db.prepare('DELETE FROM records WHERE account_id = ? AND col = ? AND id = ?'),
};
const tx = fn => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

/* ---------- Outils ---------- */
const uid = () => Date.now().toString(36) + crypto.randomBytes(5).toString('hex');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const { hashPassword, verifyPassword } = require('./passwords');
const { sendMail } = require('./mailer');
const SMTP = process.env.SMTP_HOST ? { host: process.env.SMTP_HOST, port: +process.env.SMTP_PORT || 587, secure: process.env.SMTP_SECURE === '1' || +process.env.SMTP_PORT === 465, user: process.env.SMTP_USER || '', pass: process.env.SMTP_PASS || '', from: process.env.SMTP_FROM || process.env.SMTP_USER || '', rejectUnauthorized: process.env.SMTP_INSECURE_TLS !== '1' } : null;
const validEmail = s => typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const validName = s => typeof s === 'string' && /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/.test(s);
const validId = s => typeof s === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(s);
const rootOf = a => (a.parent_id && q.accById.get(a.parent_id)) || a;
const publicAccount = (a, member) => ({ id: a.id, email: rootOf(a).email, parentId: a.parent_id || null, name: a.name, referral: a.referral, createdAt: a.created_at,
  role: member ? member.role : 'owner', ...(member ? { memberId: member.id, memberName: member.name, memberEmail: member.email } : {}) });
const ROLES = ['admin', 'accountant', 'editor', 'viewer'];
const emailUsed = email => !!(q.accByEmail.get(email) || q.memByEmail.get(email));

// Limitation des tentatives (mémoire du processus)
const hits = new Map();
const limited = (key, max, windowMs) => {
  const now = Date.now(), arr = (hits.get(key) || []).filter(t => now - t < windowMs);
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  return arr.length > max;
};
const clientIp = req => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';
const isHttps = req => FORCE_SECURE || (TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https');

class HttpError extends Error { constructor(status, code, message) { super(message || code); this.status = status; this.code = code; } }

const send = (res, status, body, headers = {}) => {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(data);
};
const readBody = (req, limit) => new Promise((resolve, reject) => {
  const chunks = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > limit) { reject(new HttpError(413, 'too_large', 'Contenu trop volumineux.')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => {
    if (!size) return resolve({});
    try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); resolve(v && typeof v === 'object' ? v : {}); }
    catch (e) { reject(new HttpError(400, 'bad_json', 'JSON invalide.')); }
  });
  req.on('error', reject);
});
const parseCookies = req => Object.fromEntries(String(req.headers.cookie || '').split(';').map(c => c.trim().split(/=(.*)/s).slice(0, 2)).filter(x => x[0]));

/* ---------- Sessions ---------- */
const startSession = (req, res, accountId, remember, memberId = null) => {
  const token = crypto.randomBytes(32).toString('base64url');
  const maxAge = SESSION_DAYS * 86400;
  q.sesInsert.run(sha(token), accountId, Date.now() + maxAge * 1000, Date.now(), memberId);
  const cookie = ['nf_session=' + token, 'Path=/', 'HttpOnly', 'SameSite=Lax', remember ? 'Max-Age=' + maxAge : '', isHttps(req) ? 'Secure' : ''].filter(Boolean).join('; ');
  res.setHeader('Set-Cookie', cookie);
};
const endCookie = (req, res) => res.setHeader('Set-Cookie', 'nf_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + (isHttps(req) ? '; Secure' : ''));
const currentSession = req => {
  const t = parseCookies(req).nf_session;
  if (!t) return null;
  const s = q.sesGet.get(sha(t));
  if (!s || s.expires_at < Date.now()) return null;
  const account = q.accById.get(s.account_id);
  if (!account) return null;
  let member = null;
  if (s.member_id) { member = q.memById.get(s.member_id); if (!member || member.account_id !== account.id) return null; }
  return { account, member, role: member ? member.role : 'owner', tokenHash: s.token };
};
setInterval(() => q.sesPurge.run(Date.now()), 3600 * 1000).unref();

/* ---------- API ---------- */
const needAuth = req => { const s = currentSession(req); if (!s) throw new HttpError(401, 'unauthorized', 'Session expirée : reconnectez-vous.'); return s; };
// Droits : propriétaire (tout) > admin (tout sauf le compte) > éditeur (documents, contacts, produits, dépenses) > lecteur (consultation)
const needRole = (req, ...roles) => {
  const s = needAuth(req);
  if (!roles.includes(s.role)) throw new HttpError(403, 'forbidden', s.role === 'viewer' ? 'Votre accès est en lecture seule : cette action n\'est pas autorisée.' : 'Votre rôle ne permet pas cette action.');
  return s;
};
const WRITERS = ['owner', 'admin', 'editor'], ADMINS = ['owner', 'admin'];
const writersFor = col => col === 'expenses' ? [...WRITERS, 'accountant'] : WRITERS;   // le comptable gère les dépenses

const routes = [];
const route = (method, pattern, fn) => routes.push([method, new RegExp('^' + pattern + '$'), fn]);

route('GET', '/api/health', async () => ({ app: 'nosfacture', mode: 'server', signup: ALLOW_SIGNUP && !(MAX_ACCOUNTS && q.accCount.get().n >= MAX_ACCOUNTS), empty: q.accCount.get().n === 0, mail: !!(SMTP && SMTP.from) }));

route('GET', '/api/available', async (req, res, m, url) => {
  if (limited('avail:' + clientIp(req), 300, 600000)) throw new HttpError(429, 'rate_limited', 'Trop de demandes : patientez quelques minutes.');
  const email = (url.searchParams.get('email') || '').trim().toLowerCase(), name = (url.searchParams.get('name') || '').trim().toLowerCase();
  return { emailTaken: !!email && emailUsed(email), nameTaken: !!name && !!q.accByName.get(name) };
});

route('POST', '/api/signup', async (req, res) => {
  if (!ALLOW_SIGNUP) throw new HttpError(403, 'signup_closed', 'Les inscriptions sont fermées sur ce serveur.');
  if (limited('signup:' + clientIp(req), 40, 3600000)) throw new HttpError(429, 'rate_limited', 'Trop d\'inscriptions depuis cette adresse : réessayez plus tard.');
  const b = await readBody(req, 3e6);
  const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().toLowerCase(), password = String(b.password || '');
  if (!validEmail(email)) throw new HttpError(400, 'bad_email', "L'adresse e-mail n'est pas valide.");
  if (!validName(name)) throw new HttpError(400, 'bad_name', 'Nom du compte : 3 à 30 caractères, lettres minuscules, chiffres et tirets.');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'bad_password', 'Le mot de passe doit contenir au moins 8 caractères.');
  if (MAX_ACCOUNTS && q.accCount.get().n >= MAX_ACCOUNTS) throw new HttpError(403, 'signup_closed', 'Ce serveur n\'accepte plus de nouveaux comptes.');
  if (emailUsed(email)) throw new HttpError(409, 'email_taken', 'Un compte existe déjà avec cette adresse : connectez-vous.');
  if (q.accByName.get(name)) throw new HttpError(409, 'name_taken', 'Ce nom de compte est déjà utilisé.');
  const id = uid(), pass = await hashPassword(password), now = Date.now();
  tx(() => {
    q.accInsert.run(id, email, name, pass, String(b.referral || '').slice(0, 40), now);
    if (b.settings && typeof b.settings === 'object') q.setPut.run(id, JSON.stringify(b.settings));
  });
  startSession(req, res, id, true);
  return { account: publicAccount(q.accById.get(id)) };
});

route('POST', '/api/login', async (req, res) => {
  const b = await readBody(req, 10000);
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '');
  // Beaucoup d'opérateurs mobiles partagent une même adresse IP entre de nombreux abonnés : la limite par IP est large,
  // la limite stricte porte sur le couple adresse IP + e-mail.
  if (limited('login:' + clientIp(req) + ':' + email, 10, 900000) || limited('loginip:' + clientIp(req), 300, 900000))
    throw new HttpError(429, 'rate_limited', 'Trop de tentatives : patientez 15 minutes.');
  const owner = q.accByEmail.get(email), mem = owner ? null : q.memByEmail.get(email), who = owner || mem;
  const ok = await verifyPassword(password.slice(0, 200), who?.pass);
  if (!who || !ok) throw new HttpError(401, 'bad_credentials', 'Adresse e-mail ou mot de passe incorrect.');
  hits.delete('login:' + clientIp(req) + ':' + email);
  const a = owner || q.accById.get(mem.account_id);
  startSession(req, res, a.id, b.remember !== false, mem ? mem.id : null);
  return { account: publicAccount(a, mem) };
});

route('POST', '/api/logout', async (req, res) => {
  const t = parseCookies(req).nf_session; if (t) q.sesDelete.run(sha(t));
  endCookie(req, res); return { ok: true };
});

// Pas de session : réponse normale (account: null), pour ne pas polluer la console des visiteurs non connectés
route('GET', '/api/session', async req => { const s = currentSession(req); return { account: s ? publicAccount(s.account, s.member) : null }; });

route('GET', '/api/data', async req => {
  const { account } = needAuth(req);
  const out = { settings: null }; COLLECTIONS.forEach(c => out[c] = {});
  const s = q.setGet.get(account.id); if (s) out.settings = JSON.parse(s.json);
  for (const r of q.recList.all(account.id)) if (out[r.col]) { const o = JSON.parse(r.json); out[r.col][o.id] = o; }
  return out;
});

route('POST', '/api/send-email', async req => {
  const { account } = needRole(req, ...WRITERS);
  if (!SMTP || !SMTP.from) throw new HttpError(501, 'mail_off', "L'envoi d'e-mails n'est pas configuré sur ce serveur.");
  if (limited('mail:' + account.id, 30, 3600 * 1000)) throw new HttpError(429, 'rate_limited', "Trop d'e-mails envoyés : réessayez dans une heure.");
  const b = await readBody(req, 14e6);
  const to = String(b.to || '').trim();
  if (!validEmail(to)) throw new HttpError(400, 'bad_email', "Adresse e-mail du destinataire invalide.");
  const subject = String(b.subject || '').slice(0, 200).trim();
  if (!subject) throw new HttpError(400, 'bad_subject', "Objet manquant.");
  const text = String(b.text || '').slice(0, 20000);
  const att = [];
  if (b.pdf) {
    const content = Buffer.from(String(b.pdf), 'base64');
    if (content.length > 8 * 1024 * 1024) throw new HttpError(413, 'too_large', 'Pièce jointe trop volumineuse (8 Mo maximum).');
    if (content.subarray(0, 4).toString() !== '%PDF') throw new HttpError(400, 'bad_pdf', 'Le fichier joint doit être un PDF.');
    att.push({ filename: String(b.filename || 'document.pdf').replace(/[^\w.\-àâäéèêëïîôöùûüç' ]+/gi, '_').slice(0, 100), type: 'application/pdf', content });
  }
  const replyTo = validEmail(String(b.replyTo || '').trim()) ? String(b.replyTo).trim() : account.email;
  try {
    await sendMail(SMTP, { from: SMTP.from, fromName: String(b.fromName || '').slice(0, 80), to, replyTo, subject, text, attachments: att });
  } catch (e) {
    console.error('Envoi e-mail impossible :', e.message);
    throw new HttpError(502, 'mail_failed', "L'e-mail n'a pas pu être envoyé. Vérifiez l'adresse du destinataire ou réessayez plus tard.");
  }
  return { ok: true };
});

route('PUT', '/api/settings', async req => {
  const { account } = needRole(req, ...ADMINS);
  const b = await readBody(req, 3e6);
  q.setPut.run(account.id, JSON.stringify(b)); return { ok: true };
});

const putRecord = (accountId, col, obj) => {
  if (!COLLECTIONS.includes(col)) throw new HttpError(404, 'bad_collection');
  if (!obj || typeof obj !== 'object' || !validId(obj.id)) throw new HttpError(400, 'bad_record', 'Enregistrement invalide.');
  q.recPut.run(accountId, col, obj.id, JSON.stringify(obj), Date.now());
};
route('PUT', '/api/c/([a-z]+)/([A-Za-z0-9_-]+)', async (req, res, m) => {
  const { account } = needRole(req, ...writersFor(m[1]));
  const b = await readBody(req, 3.2e6);
  if (b.id !== m[2]) throw new HttpError(400, 'bad_record', 'Identifiant incohérent.');
  putRecord(account.id, m[1], b); return { ok: true };
});
route('POST', '/api/c/([a-z]+)', async (req, res, m) => {       // écriture groupée
  const { account } = needRole(req, ...writersFor(m[1]));
  const b = await readBody(req, 8e6);
  if (!Array.isArray(b.items) || b.items.length > 2000) throw new HttpError(400, 'bad_batch');
  tx(() => b.items.forEach(o => putRecord(account.id, m[1], o))); return { ok: true };
});
route('DELETE', '/api/c/([a-z]+)/([A-Za-z0-9_-]+)', async (req, res, m) => {
  const { account } = needRole(req, ...writersFor(m[1]));
  if (!COLLECTIONS.includes(m[1])) throw new HttpError(404, 'bad_collection');
  q.recDel.run(account.id, m[1], m[2]); return { ok: true };
});
route('POST', '/api/c/([a-z]+)/delete', async (req, res, m) => {
  const { account } = needRole(req, ...writersFor(m[1]));
  const b = await readBody(req, 1e6);
  if (!COLLECTIONS.includes(m[1]) || !Array.isArray(b.ids)) throw new HttpError(400, 'bad_batch');
  tx(() => b.ids.filter(validId).forEach(id => q.recDel.run(account.id, m[1], id))); return { ok: true };
});

route('PATCH', '/api/account', async req => {
  const { account } = needRole(req, 'owner');
  const b = await readBody(req, 10000);
  // Une société rattachée garde l'adresse e-mail du compte principal
  const email = account.parent_id ? account.email : String(b.email ?? account.email).trim().toLowerCase(), name = String(b.name ?? account.name).trim().toLowerCase();
  if (!validEmail(email)) throw new HttpError(400, 'bad_email', "L'adresse e-mail n'est pas valide.");
  if (!validName(name)) throw new HttpError(400, 'bad_name', 'Nom du compte : 3 à 30 caractères, lettres minuscules, chiffres et tirets.');
  const e = q.accByEmail.get(email); if ((e && e.id !== account.id) || q.memByEmail.get(email)) throw new HttpError(409, 'email_taken', 'Cette adresse e-mail est déjà utilisée par un autre compte.');
  const n = q.accByName.get(name); if (n && n.id !== account.id) throw new HttpError(409, 'name_taken', 'Ce nom de compte est déjà utilisé.');
  q.accUpdate.run(email, name, account.id);
  return { account: publicAccount(q.accById.get(account.id)) };
});

route('POST', '/api/check-password', async req => {
  const { account, member } = needAuth(req);
  if (limited('chk:' + account.id, 10, 900000)) throw new HttpError(429, 'rate_limited', 'Trop de tentatives : patientez.');
  const b = await readBody(req, 5000);
  return { ok: await verifyPassword(String(b.password || '').slice(0, 200), (member || rootOf(account)).pass) };
});

route('POST', '/api/password', async req => {
  const s = needAuth(req);
  if (limited('pw:' + s.account.id, 10, 900000)) throw new HttpError(429, 'rate_limited', 'Trop de tentatives : patientez.');
  const b = await readBody(req, 5000);
  if (!(await verifyPassword(String(b.old || '').slice(0, 200), (s.member || rootOf(s.account)).pass))) throw new HttpError(403, 'bad_password', 'Le mot de passe actuel est incorrect.');
  const next = String(b.password || '');
  if (next.length < 8 || next.length > 200) throw new HttpError(400, 'bad_password', 'Le nouveau mot de passe doit contenir au moins 8 caractères.');
  if (s.member) { q.memPass.run(await hashPassword(next), s.member.id); q.sesOfMemberKeep.run(s.member.id, s.tokenHash); }
  else { const r = rootOf(s.account); q.accPass.run(await hashPassword(next), r.id); q.sesOfAcc.run(r.id, s.tokenHash); } // déconnecte les autres appareils
  return { ok: true };
});

route('DELETE', '/api/account', async (req, res) => {
  const { account } = needRole(req, 'owner');
  tx(() => { q.accDeleteChildren.run(account.id); q.accDelete.run(account.id); }); endCookie(req, res); return { ok: true };
});

/* ---------- Plusieurs sociétés sous un même compte ---------- */
const MAX_COMPANIES = 10;
const companyGroup = s => { if (s.role !== 'owner') throw new HttpError(403, 'forbidden', 'Seul le propriétaire gère les sociétés.'); const rid = s.account.parent_id || s.account.id; return { rid, list: q.accGroup.all(rid, rid) }; };
route('GET', '/api/companies', async req => { const s = needAuth(req); const { list } = companyGroup(s); return { companies: list.map(c => ({ id: c.id, name: c.name, main: !c.parent_id, current: c.id === s.account.id })) }; });
route('POST', '/api/companies', async req => {
  const s = needRole(req, 'owner'), { rid, list } = companyGroup(s);
  if (list.length >= MAX_COMPANIES) throw new HttpError(400, 'too_many', 'Maximum ' + MAX_COMPANIES + ' sociétés par compte.');
  const b = await readBody(req, 3e6), name = String(b.name || '').trim().toLowerCase();
  if (!validName(name)) throw new HttpError(400, 'bad_name', 'Nom de la société : 3 à 30 caractères, lettres minuscules, chiffres et tirets.');
  if (q.accByName.get(name)) throw new HttpError(409, 'name_taken', 'Ce nom est déjà utilisé.');
  const id = uid(), root = q.accById.get(rid);
  tx(() => {
    q.accChildInsert.run(id, 'societe-' + id.toLowerCase().replace(/[^a-z0-9]/g, '') + '@societes.invalid', name, root.pass, '', Date.now(), rid);
    if (b.settings && typeof b.settings === 'object') q.setPut.run(id, JSON.stringify(b.settings));
  });
  return { company: { id, name } };
});
route('POST', '/api/companies/switch', async (req, res) => {
  const s = needRole(req, 'owner'), { list } = companyGroup(s), b = await readBody(req, 2000);
  const target = list.find(c => c.id === b.id); if (!target) throw new HttpError(404, 'not_found', 'Société introuvable.');
  const t = parseCookies(req).nf_session; if (t) q.sesDelete.run(sha(t));
  startSession(req, res, target.id, true);
  return { account: publicAccount(q.accById.get(target.id)) };
});

/* ---------- Équipe : collaborateurs du compte ---------- */
const publicMember = m => ({ id: m.id, email: m.email, name: m.name, role: m.role, createdAt: m.created_at });
const MAX_MEMBERS = 20;
// Un administrateur gère les éditeurs et les lecteurs ; seul le propriétaire gère les administrateurs
const canTouch = (s, target) => s.role === 'owner' || target.role !== 'admin';
route('GET', '/api/members', async req => { const s = needRole(req, ...ADMINS); return { members: q.memList.all(s.account.id).map(publicMember) }; });
route('POST', '/api/members', async req => {
  const s = needRole(req, ...ADMINS);
  if (limited('mem:' + s.account.id, 30, 3600000)) throw new HttpError(429, 'rate_limited', 'Trop de créations : réessayez plus tard.');
  const b = await readBody(req, 10000);
  const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().slice(0, 60), role = String(b.role || ''), password = String(b.password || '');
  if (!validEmail(email)) throw new HttpError(400, 'bad_email', "L'adresse e-mail n'est pas valide.");
  if (!name) throw new HttpError(400, 'bad_name', 'Indiquez le nom du collaborateur.');
  if (!ROLES.includes(role)) throw new HttpError(400, 'bad_role', 'Rôle invalide.');
  if (role === 'admin' && s.role !== 'owner') throw new HttpError(403, 'forbidden', 'Seul le propriétaire peut nommer un administrateur.');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'bad_password', 'Le mot de passe doit contenir au moins 8 caractères.');
  if (emailUsed(email)) throw new HttpError(409, 'email_taken', 'Cette adresse e-mail est déjà utilisée.');
  if (q.memCount.get(s.account.id).n >= MAX_MEMBERS) throw new HttpError(403, 'too_many', 'Nombre maximal de collaborateurs atteint (' + MAX_MEMBERS + ').');
  const id = uid();
  q.memInsert.run(id, s.account.id, email, name, await hashPassword(password), role, Date.now());
  return { member: publicMember(q.memById.get(id)) };
});
const memberOf = (s, id) => { const m = validId(id) ? q.memById.get(id) : null; if (!m || m.account_id !== s.account.id) throw new HttpError(404, 'not_found', 'Collaborateur introuvable.'); return m; };
route('PATCH', '/api/members/([A-Za-z0-9_-]+)', async (req, res, m) => {
  const s = needRole(req, ...ADMINS), target = memberOf(s, m[1]);
  if (!canTouch(s, target)) throw new HttpError(403, 'forbidden', 'Seul le propriétaire peut modifier un administrateur.');
  const b = await readBody(req, 10000);
  const role = b.role === undefined ? target.role : String(b.role), name = b.name === undefined ? target.name : String(b.name).trim().slice(0, 60);
  if (!ROLES.includes(role)) throw new HttpError(400, 'bad_role', 'Rôle invalide.');
  if (!name) throw new HttpError(400, 'bad_name', 'Indiquez le nom du collaborateur.');
  if (role === 'admin' && s.role !== 'owner') throw new HttpError(403, 'forbidden', 'Seul le propriétaire peut nommer un administrateur.');
  q.memUpdate.run(name, role, target.id);
  if (b.password !== undefined && b.password !== '') {
    const pw = String(b.password); if (pw.length < 8 || pw.length > 200) throw new HttpError(400, 'bad_password', 'Le mot de passe doit contenir au moins 8 caractères.');
    q.memPass.run(await hashPassword(pw), target.id); q.sesOfMember.run(target.id);
  }
  return { member: publicMember(q.memById.get(target.id)) };
});
route('DELETE', '/api/members/([A-Za-z0-9_-]+)', async (req, res, m) => {
  const s = needRole(req, ...ADMINS), target = memberOf(s, m[1]);
  if (!canTouch(s, target)) throw new HttpError(403, 'forbidden', 'Seul le propriétaire peut retirer un administrateur.');
  tx(() => { q.sesOfMember.run(target.id); q.memDelete.run(target.id); });
  return { ok: true };
});

/* ---------- Fichiers de l'application ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.apk': 'application/vnd.android.package-archive', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };
const PUBLIC_TOP = new Set(['index.html', 'sw.js', 'manifest.webmanifest', 'Generateur-de-facture.apk', 'css', 'js', 'vendor', 'img']);
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";
const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': CSP };

const serveStatic = (req, res, pathname) => {
  const notFound = () => send(res, 404, 'Introuvable', { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY });
  let rel;
  try { rel = decodeURIComponent(pathname).replace(/^\/+/, '') || 'index.html'; } catch (e) { return notFound(); }   // encodage invalide
  if (rel.includes('\0')) return notFound();
  const top = rel.split('/')[0];
  const file = path.resolve(ROOT, rel);
  if (!PUBLIC_TOP.has(top) || !file.startsWith(ROOT + path.sep)) return notFound();
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound();
    const etag = '"' + st.size.toString(16) + '-' + Math.floor(st.mtimeMs).toString(16) + '"';
    const headers = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag, ...SECURITY };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    res.writeHead(200, { ...headers, 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
};

/* ---------- Serveur ---------- */
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method_not_allowed');
      return serveStatic(req, res, url.pathname);
    }
    // Protection CSRF : les écritures exigent un en-tête propre à l'application (impossible depuis un autre site) et du JSON
    if (req.method !== 'GET') {
      if (req.headers['x-requested-with'] !== 'nosfacture') throw new HttpError(403, 'csrf', 'Requête refusée.');
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'csrf', 'Requête refusée.');
      if (req.method !== 'DELETE' && !/^application\/json/.test(req.headers['content-type'] || '') && Number(req.headers['content-length'] || 0) > 0) throw new HttpError(415, 'bad_type');
    }
    for (const [method, re, fn] of routes) {
      if (method !== req.method) continue;
      const m = url.pathname.match(re); if (!m) continue;
      const out = await fn(req, res, m, url);
      return send(res, 200, out, SECURITY);
    }
    throw new HttpError(404, 'not_found', 'Introuvable.');
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    send(res, status, { error: e.code || 'server_error', message: status === 500 ? 'Erreur du serveur.' : e.message }, SECURITY);
  }
});
server.requestTimeout = 30000;
server.listen(PORT, HOST, () => console.log('Générateur de facture : http://' + (HOST === '0.0.0.0' ? 'localhost' : HOST) + ':' + PORT + '  (données : ' + DATA_DIR + ')'));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(() => { try { db.close(); } catch (e) { } process.exit(0); }); setTimeout(() => process.exit(0), 3000).unref(); });
