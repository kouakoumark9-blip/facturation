/* Générateur de facture — Cloudflare Worker + base D1.
   Même API /api que server/server.js (Node + SQLite), portée sur D1 et WebCrypto.
   Les fichiers de l'application sont servis par Cloudflare (binding ASSETS, dossier dist). */

const SESSION_DAYS = 30;
const COLLECTIONS = ['documents', 'contacts', 'products', 'expenses'];
const ROLES = ['admin', 'accountant', 'editor', 'viewer'];
const WRITERS = ['owner', 'admin', 'editor'], ADMINS = ['owner', 'admin'];
const writersFor = col => col === 'expenses' ? [...WRITERS, 'accountant'] : WRITERS;   // le comptable gère les dépenses
const MAX_COMPANIES = 10, MAX_MEMBERS = 20;
const PART = 400000;            // un enregistrement plus long est coupé en morceaux (limite de 2 Mo par ligne de D1)
const BATCH = 100;              // enregistrements par lot D1

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";
const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': CSP };

class HttpError extends Error { constructor(status, code, message) { super(message || code); this.status = status; this.code = code; } }

/* ---------- Outils (WebCrypto) ---------- */
const enc = new TextEncoder();
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
const unhex = s => Uint8Array.from((s.match(/../g) || []).map(h => parseInt(h, 16)));
const b64url = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const uid = () => Date.now().toString(36) + hex(rand(5));
const sha = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));

// Mots de passe : PBKDF2-SHA256, 100 000 tours (maximum accepté par Workers), sel aléatoire. Format : pbkdf2$<sel>$<empreinte>
const ITER = 100000;
const pbkdf2 = async (pw, salt) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']), 256));
const hashPassword = async pw => { const salt = rand(16); return 'pbkdf2$' + hex(salt) + '$' + hex(await pbkdf2(pw, salt)); };
let dummy; // même durée de calcul que le compte existe ou non
const verifyPassword = async (pw, stored) => {
  if (!stored) dummy = dummy || hashPassword('mot-de-passe-factice-pour-le-temps-de-reponse');
  const [kind, salt, hash] = String(stored || (await dummy)).split('$');
  if (kind !== 'pbkdf2' || !salt || !hash) return false;
  const k = await pbkdf2(pw, unhex(salt)), h = unhex(hash);
  let diff = h.length ^ k.length;
  for (let i = 0; i < k.length; i++) diff |= (h[i] ?? 0) ^ k[i];
  return diff === 0 && !!stored;
};

const validEmail = s => typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const validName = s => typeof s === 'string' && /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/.test(s);
const validId = s => typeof s === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(s);

/* ---------- Contexte d'une requête ---------- */
const makeCtx = (request, env) => {
  const url = new URL(request.url);
  const db = env.DB;
  const c = {
    request, env, url, db, cookies: [],
    ip: request.headers.get('CF-Connecting-IP') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || '?',
    https: url.protocol === 'https:',
    prep: (sql, ...p) => db.prepare(sql).bind(...p),
    first: (sql, ...p) => db.prepare(sql).bind(...p).first(),
    all: async (sql, ...p) => (await db.prepare(sql).bind(...p).all()).results,
    run: (sql, ...p) => db.prepare(sql).bind(...p).run(),
    batch: stmts => stmts.length ? db.batch(stmts) : Promise.resolve([]),
  };
  return c;
};

const cookieJar = req => Object.fromEntries(String(req.headers.get('cookie') || '').split(';').map(x => x.trim().split(/=(.*)/s).slice(0, 2)).filter(x => x[0]));

const readBody = async (c, limit) => {
  const len = Number(c.request.headers.get('content-length') || 0);
  if (len > limit) throw new HttpError(413, 'too_large', 'Contenu trop volumineux.');
  const buf = await c.request.arrayBuffer();
  if (buf.byteLength > limit) throw new HttpError(413, 'too_large', 'Contenu trop volumineux.');
  if (!buf.byteLength) return {};
  try { const v = JSON.parse(new TextDecoder().decode(buf)); return v && typeof v === 'object' ? v : {}; }
  catch (e) { throw new HttpError(400, 'bad_json', 'JSON invalide.'); }
};

/* Limitation des tentatives : table hits de D1 (partagée entre toutes les instances du Worker) */
const limited = async (c, key, max, windowMs) => {
  const now = Date.now();
  const r = await c.batch([c.prep('INSERT INTO hits (key, ts) VALUES (?,?)', key, now), c.prep('SELECT COUNT(*) AS n FROM hits WHERE key = ? AND ts > ?', key, now - windowMs)]);
  if (Math.random() < 0.02) c.run('DELETE FROM hits WHERE ts < ?', now - 3700000).catch(() => { });
  return (r[1].results[0]?.n || 0) > max;
};

/* ---------- Comptes et sessions ---------- */
const accByEmail = (c, e) => c.first('SELECT * FROM accounts WHERE email = ?', e);
const accById = (c, id) => c.first('SELECT * FROM accounts WHERE id = ?', id);
const accByName = (c, n) => c.first('SELECT id FROM accounts WHERE name = ?', n);
const memByEmail = (c, e) => c.first('SELECT * FROM members WHERE email = ?', e);
const memById = (c, id) => c.first('SELECT * FROM members WHERE id = ?', id);
const accCount = async c => (await c.first('SELECT COUNT(*) AS n FROM accounts')).n;
const rootOf = async (c, a) => (a.parent_id && await accById(c, a.parent_id)) || a;
const emailUsed = async (c, e) => !!(await accByEmail(c, e) || await memByEmail(c, e));
const publicAccount = async (c, a, member) => ({ id: a.id, email: (await rootOf(c, a)).email, parentId: a.parent_id || null, name: a.name, referral: a.referral, createdAt: a.created_at,
  role: member ? member.role : 'owner', ...(member ? { memberId: member.id, memberName: member.name, memberEmail: member.email } : {}) });

const startSession = async (c, accountId, remember, memberId = null) => {
  const token = b64url(rand(32)), maxAge = SESSION_DAYS * 86400, now = Date.now();
  await c.run('INSERT INTO sessions (token, account_id, expires_at, created_at, member_id) VALUES (?,?,?,?,?)', await sha(token), accountId, now + maxAge * 1000, now, memberId);
  if (Math.random() < 0.05) c.run('DELETE FROM sessions WHERE expires_at < ?', now).catch(() => { });
  c.cookies.push(['nf_session=' + token, 'Path=/', 'HttpOnly', 'SameSite=Lax', remember ? 'Max-Age=' + maxAge : '', c.https ? 'Secure' : ''].filter(Boolean).join('; '));
};
const endCookie = c => c.cookies.push('nf_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + (c.https ? '; Secure' : ''));
const currentSession = async c => {
  const t = cookieJar(c.request).nf_session;
  if (!t) return null;
  const s = await c.first('SELECT * FROM sessions WHERE token = ?', await sha(t));
  if (!s || s.expires_at < Date.now()) return null;
  const account = await accById(c, s.account_id);
  if (!account) return null;
  let member = null;
  if (s.member_id) { member = await memById(c, s.member_id); if (!member || member.account_id !== account.id) return null; }
  return { account, member, role: member ? member.role : 'owner', tokenHash: s.token };
};
const needAuth = async c => { const s = await currentSession(c); if (!s) throw new HttpError(401, 'unauthorized', 'Session expirée : reconnectez-vous.'); return s; };
const needRole = async (c, ...roles) => {
  const s = await needAuth(c);
  if (!roles.includes(s.role)) throw new HttpError(403, 'forbidden', s.role === 'viewer' ? "Votre accès est en lecture seule : cette action n'est pas autorisée." : 'Votre rôle ne permet pas cette action.');
  return s;
};

/* ---------- Enregistrements (un enregistrement trop long est coupé en morceaux id, id#1, id#2…) ---------- */
const DELETE_REC = 'DELETE FROM records WHERE account_id = ? AND col = ? AND (id = ? OR (instr(id, \'#\') > 0 AND substr(id, 1, instr(id, \'#\') - 1) = ?))';
const recordStmts = (c, accountId, col, obj) => {
  if (!COLLECTIONS.includes(col)) throw new HttpError(404, 'bad_collection');
  if (!obj || typeof obj !== 'object' || !validId(obj.id)) throw new HttpError(400, 'bad_record', 'Enregistrement invalide.');
  const json = JSON.stringify(obj), now = Date.now(), parts = [];
  for (let i = 0; i < json.length; i += PART) parts.push(json.slice(i, i + PART));
  return [c.prep(DELETE_REC, accountId, col, obj.id, obj.id),
    ...parts.map((p, i) => c.prep('INSERT INTO records (account_id, col, id, json, updated_at) VALUES (?,?,?,?,?)', accountId, col, i ? obj.id + '#' + i : obj.id, p, now))];
};
const writeRecords = async (c, accountId, col, items) => {
  const all = items.map(o => recordStmts(c, accountId, col, o));      // valide tout avant d'écrire
  for (let i = 0; i < all.length; i += BATCH) await c.batch(all.slice(i, i + BATCH).flat());
};
const loadRecords = rows => {
  const groups = new Map();
  for (const r of rows) {
    const [base, idx] = r.id.split('#'), k = r.col + '|' + base;
    if (!groups.has(k)) groups.set(k, { col: r.col, parts: [] });
    groups.get(k).parts.push([+idx || 0, r.json]);
  }
  return [...groups.values()].map(g => ({ col: g.col, obj: JSON.parse(g.parts.sort((a, b) => a[0] - b[0]).map(p => p[1]).join('')) }));
};

/* ---------- Routes ---------- */
const routes = [];
const route = (method, pattern, fn) => routes.push([method, new RegExp('^' + pattern + '$'), fn]);
const signupOpen = async c => c.env.ALLOW_SIGNUP !== '0' && !(+c.env.MAX_ACCOUNTS && await accCount(c) >= +c.env.MAX_ACCOUNTS);

route('GET', '/api/health', async c => ({ app: 'nosfacture', mode: 'server', signup: await signupOpen(c), empty: (await accCount(c)) === 0, mail: mailOn(c.env) }));

route('GET', '/api/available', async c => {
  if (await limited(c, 'avail:' + c.ip, 300, 600000)) throw new HttpError(429, 'rate_limited', 'Trop de demandes : patientez quelques minutes.');
  const email = (c.url.searchParams.get('email') || '').trim().toLowerCase(), name = (c.url.searchParams.get('name') || '').trim().toLowerCase();
  return { emailTaken: !!email && await emailUsed(c, email), nameTaken: !!name && !!(await accByName(c, name)) };
});

route('POST', '/api/signup', async c => {
  if (c.env.ALLOW_SIGNUP === '0') throw new HttpError(403, 'signup_closed', 'Les inscriptions sont fermées sur ce serveur.');
  if (await limited(c, 'signup:' + c.ip, 40, 3600000)) throw new HttpError(429, 'rate_limited', "Trop d'inscriptions depuis cette adresse : réessayez plus tard.");
  const b = await readBody(c, 3e6);
  const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().toLowerCase(), password = String(b.password || '');
  if (!validEmail(email)) throw new HttpError(400, 'bad_email', "L'adresse e-mail n'est pas valide.");
  if (!validName(name)) throw new HttpError(400, 'bad_name', 'Nom du compte : 3 à 30 caractères, lettres minuscules, chiffres et tirets.');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'bad_password', 'Le mot de passe doit contenir au moins 8 caractères.');
  if (!(await signupOpen(c))) throw new HttpError(403, 'signup_closed', "Ce serveur n'accepte plus de nouveaux comptes.");
  if (await emailUsed(c, email)) throw new HttpError(409, 'email_taken', 'Un compte existe déjà avec cette adresse : connectez-vous.');
  if (await accByName(c, name)) throw new HttpError(409, 'name_taken', 'Ce nom de compte est déjà utilisé.');
  const id = uid(), pass = await hashPassword(password), now = Date.now();
  const st = [c.prep('INSERT INTO accounts (id, email, name, pass, referral, created_at) VALUES (?,?,?,?,?,?)', id, email, name, pass, String(b.referral || '').slice(0, 40), now)];
  if (b.settings && typeof b.settings === 'object') st.push(c.prep('INSERT INTO settings (account_id, json) VALUES (?,?) ON CONFLICT(account_id) DO UPDATE SET json = excluded.json', id, JSON.stringify(b.settings)));
  try { await c.batch(st); } catch (e) { throw new HttpError(409, 'email_taken', 'Ce compte existe déjà : connectez-vous.'); }
  await startSession(c, id, true);
  return { account: await publicAccount(c, await accById(c, id)) };
});

route('POST', '/api/login', async c => {
  const b = await readBody(c, 10000);
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '');
  if (await limited(c, 'login:' + c.ip + ':' + email, 10, 900000) || await limited(c, 'loginip:' + c.ip, 300, 900000))
    throw new HttpError(429, 'rate_limited', 'Trop de tentatives : patientez 15 minutes.');
  const owner = await accByEmail(c, email), mem = owner ? null : await memByEmail(c, email), who = owner || mem;
  const ok = await verifyPassword(password.slice(0, 200), who?.pass);
  if (!who || !ok) throw new HttpError(401, 'bad_credentials', 'Adresse e-mail ou mot de passe incorrect.');
  await c.run('DELETE FROM hits WHERE key = ?', 'login:' + c.ip + ':' + email);
  const a = owner || await accById(c, mem.account_id);
  await startSession(c, a.id, b.remember !== false, mem ? mem.id : null);
  return { account: await publicAccount(c, a, mem) };
});

route('POST', '/api/logout', async c => {
  const t = cookieJar(c.request).nf_session; if (t) await c.run('DELETE FROM sessions WHERE token = ?', await sha(t));
  endCookie(c); return { ok: true };
});

route('GET', '/api/session', async c => { const s = await currentSession(c); return { account: s ? await publicAccount(c, s.account, s.member) : null }; });

route('GET', '/api/data', async c => {
  const { account } = await needAuth(c);
  const out = { settings: null }; COLLECTIONS.forEach(k => out[k] = {});
  const [s, rows] = await Promise.all([c.first('SELECT json FROM settings WHERE account_id = ?', account.id), c.all('SELECT col, id, json FROM records WHERE account_id = ?', account.id)]);
  if (s) out.settings = JSON.parse(s.json);
  for (const r of loadRecords(rows)) if (out[r.col]) out[r.col][r.obj.id] = r.obj;
  return out;
});

// Envoi d'e-mails : API HTTP Resend (clé RESEND_API_KEY + expéditeur MAIL_FROM). Sans ces variables, l'application propose « mailto » et WhatsApp.
const mailOn = env => !!(env.RESEND_API_KEY && env.MAIL_FROM);
route('POST', '/api/send-email', async c => {
  const { account } = await needRole(c, ...WRITERS);
  if (!mailOn(c.env)) throw new HttpError(501, 'mail_off', "L'envoi d'e-mails n'est pas configuré sur ce serveur.");
  if (await limited(c, 'mail:' + account.id, 30, 3600000)) throw new HttpError(429, 'rate_limited', "Trop d'e-mails envoyés : réessayez dans une heure.");
  const b = await readBody(c, 14e6);
  const to = String(b.to || '').trim();
  if (!validEmail(to)) throw new HttpError(400, 'bad_email', "Adresse e-mail du destinataire invalide.");
  const subject = String(b.subject || '').slice(0, 200).trim();
  if (!subject) throw new HttpError(400, 'bad_subject', 'Objet manquant.');
  const msg = { to: [to], subject, text: String(b.text || '').slice(0, 20000) };
  const fromName = String(b.fromName || '').replace(/[<>"\r\n]/g, '').slice(0, 80).trim();
  const addr = c.env.MAIL_FROM.replace(/^.*<([^>]+)>.*$/, '$1');
  msg.from = fromName ? `${fromName} <${addr}>` : c.env.MAIL_FROM;
  const rt = String(b.replyTo || '').trim();
  msg.reply_to = validEmail(rt) ? rt : (validEmail(account.email) ? account.email : undefined);
  if (b.pdf) {
    const pdf = String(b.pdf);
    if (pdf.length > 11.2e6) throw new HttpError(413, 'too_large', 'Pièce jointe trop volumineuse (8 Mo maximum).');
    if (atob(pdf.slice(0, 8)).slice(0, 4) !== '%PDF') throw new HttpError(400, 'bad_pdf', 'Le fichier joint doit être un PDF.');
    msg.attachments = [{ filename: String(b.filename || 'document.pdf').replace(/[^\w.\-àâäéèêëïîôöùûüç' ]+/gi, '_').slice(0, 100), content: pdf }];
  }
  let r;
  try { r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + c.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(msg) }); }
  catch (e) { throw new HttpError(502, 'mail_failed', "L'e-mail n'a pas pu être envoyé. Réessayez plus tard."); }
  if (!r.ok) { console.error('Resend', r.status, (await r.text()).slice(0, 300)); throw new HttpError(502, 'mail_failed', "L'e-mail n'a pas pu être envoyé. Vérifiez l'adresse du destinataire ou réessayez plus tard."); }
  return { ok: true };
});

route('PUT', '/api/settings', async c => {
  const { account } = await needRole(c, ...ADMINS);
  const b = await readBody(c, 3e6);
  await c.run('INSERT INTO settings (account_id, json) VALUES (?,?) ON CONFLICT(account_id) DO UPDATE SET json = excluded.json', account.id, JSON.stringify(b)); return { ok: true };
});

route('PUT', '/api/c/([a-z]+)/([A-Za-z0-9_-]+)', async (c, m) => {
  const { account } = await needRole(c, ...writersFor(m[1]));
  const b = await readBody(c, 3.2e6);
  if (b.id !== m[2]) throw new HttpError(400, 'bad_record', 'Identifiant incohérent.');
  await writeRecords(c, account.id, m[1], [b]); return { ok: true };
});
route('POST', '/api/c/([a-z]+)', async (c, m) => {
  const { account } = await needRole(c, ...writersFor(m[1]));
  const b = await readBody(c, 8e6);
  if (!Array.isArray(b.items) || b.items.length > 2000) throw new HttpError(400, 'bad_batch');
  await writeRecords(c, account.id, m[1], b.items); return { ok: true };
});
route('DELETE', '/api/c/([a-z]+)/([A-Za-z0-9_-]+)', async (c, m) => {
  const { account } = await needRole(c, ...writersFor(m[1]));
  if (!COLLECTIONS.includes(m[1])) throw new HttpError(404, 'bad_collection');
  await c.run(DELETE_REC, account.id, m[1], m[2], m[2]); return { ok: true };
});
route('POST', '/api/c/([a-z]+)/delete', async (c, m) => {
  const { account } = await needRole(c, ...writersFor(m[1]));
  const b = await readBody(c, 1e6);
  if (!COLLECTIONS.includes(m[1]) || !Array.isArray(b.ids)) throw new HttpError(400, 'bad_batch');
  const ids = b.ids.filter(validId);
  for (let i = 0; i < ids.length; i += 200) await c.batch(ids.slice(i, i + 200).map(id => c.prep(DELETE_REC, account.id, m[1], id, id)));
  return { ok: true };
});

route('PATCH', '/api/account', async c => {
  const { account } = await needRole(c, 'owner');
  const b = await readBody(c, 10000);
  const email = account.parent_id ? account.email : String(b.email ?? account.email).trim().toLowerCase(), name = String(b.name ?? account.name).trim().toLowerCase();
  if (!validEmail(email)) throw new HttpError(400, 'bad_email', "L'adresse e-mail n'est pas valide.");
  if (!validName(name)) throw new HttpError(400, 'bad_name', 'Nom du compte : 3 à 30 caractères, lettres minuscules, chiffres et tirets.');
  const e = await accByEmail(c, email); if ((e && e.id !== account.id) || await memByEmail(c, email)) throw new HttpError(409, 'email_taken', 'Cette adresse e-mail est déjà utilisée par un autre compte.');
  const n = await accByName(c, name); if (n && n.id !== account.id) throw new HttpError(409, 'name_taken', 'Ce nom de compte est déjà utilisé.');
  await c.run('UPDATE accounts SET email = ?, name = ? WHERE id = ?', email, name, account.id);
  return { account: await publicAccount(c, await accById(c, account.id)) };
});

route('POST', '/api/check-password', async c => {
  const { account, member } = await needAuth(c);
  if (await limited(c, 'chk:' + account.id, 10, 900000)) throw new HttpError(429, 'rate_limited', 'Trop de tentatives : patientez.');
  const b = await readBody(c, 5000);
  return { ok: await verifyPassword(String(b.password || '').slice(0, 200), (member || await rootOf(c, account)).pass) };
});

route('POST', '/api/password', async c => {
  const s = await needAuth(c);
  if (await limited(c, 'pw:' + s.account.id, 10, 900000)) throw new HttpError(429, 'rate_limited', 'Trop de tentatives : patientez.');
  const b = await readBody(c, 5000);
  if (!(await verifyPassword(String(b.old || '').slice(0, 200), (s.member || await rootOf(c, s.account)).pass))) throw new HttpError(403, 'bad_password', 'Le mot de passe actuel est incorrect.');
  const next = String(b.password || '');
  if (next.length < 8 || next.length > 200) throw new HttpError(400, 'bad_password', 'Le nouveau mot de passe doit contenir au moins 8 caractères.');
  const h = await hashPassword(next);
  if (s.member) await c.batch([c.prep('UPDATE members SET pass = ? WHERE id = ?', h, s.member.id), c.prep('DELETE FROM sessions WHERE member_id = ? AND token <> ?', s.member.id, s.tokenHash)]);
  else { const r = await rootOf(c, s.account); await c.batch([c.prep('UPDATE accounts SET pass = ? WHERE id = ?', h, r.id), c.prep('DELETE FROM sessions WHERE account_id = ? AND token <> ?', r.id, s.tokenHash)]); }
  return { ok: true };
});

route('DELETE', '/api/account', async c => {
  const { account } = await needRole(c, 'owner');
  await c.batch([c.prep('DELETE FROM accounts WHERE parent_id = ?', account.id), c.prep('DELETE FROM accounts WHERE id = ?', account.id)]);
  endCookie(c); return { ok: true };
});

/* ---------- Plusieurs sociétés sous un même compte ---------- */
const companyGroup = async (c, s) => { if (s.role !== 'owner') throw new HttpError(403, 'forbidden', 'Seul le propriétaire gère les sociétés.'); const rid = s.account.parent_id || s.account.id; return { rid, list: await c.all('SELECT id, name, parent_id FROM accounts WHERE id = ? OR parent_id = ? ORDER BY created_at', rid, rid) }; };
route('GET', '/api/companies', async c => { const s = await needAuth(c); const { list } = await companyGroup(c, s); return { companies: list.map(x => ({ id: x.id, name: x.name, main: !x.parent_id, current: x.id === s.account.id })) }; });
route('POST', '/api/companies', async c => {
  const s = await needRole(c, 'owner'), { rid, list } = await companyGroup(c, s);
  if (list.length >= MAX_COMPANIES) throw new HttpError(400, 'too_many', 'Maximum ' + MAX_COMPANIES + ' sociétés par compte.');
  const b = await readBody(c, 3e6), name = String(b.name || '').trim().toLowerCase();
  if (!validName(name)) throw new HttpError(400, 'bad_name', 'Nom de la société : 3 à 30 caractères, lettres minuscules, chiffres et tirets.');
  if (await accByName(c, name)) throw new HttpError(409, 'name_taken', 'Ce nom est déjà utilisé.');
  const id = uid(), root = await accById(c, rid);
  const st = [c.prep('INSERT INTO accounts (id, email, name, pass, referral, created_at, parent_id) VALUES (?,?,?,?,?,?,?)', id, 'societe-' + id.toLowerCase().replace(/[^a-z0-9]/g, '') + '@societes.invalid', name, root.pass, '', Date.now(), rid)];
  if (b.settings && typeof b.settings === 'object') st.push(c.prep('INSERT INTO settings (account_id, json) VALUES (?,?) ON CONFLICT(account_id) DO UPDATE SET json = excluded.json', id, JSON.stringify(b.settings)));
  await c.batch(st);
  return { company: { id, name } };
});
route('POST', '/api/companies/switch', async c => {
  const s = await needRole(c, 'owner'), { list } = await companyGroup(c, s), b = await readBody(c, 2000);
  const target = list.find(x => x.id === b.id); if (!target) throw new HttpError(404, 'not_found', 'Société introuvable.');
  const t = cookieJar(c.request).nf_session; if (t) await c.run('DELETE FROM sessions WHERE token = ?', await sha(t));
  await startSession(c, target.id, true);
  return { account: await publicAccount(c, await accById(c, target.id)) };
});

/* ---------- Équipe ---------- */
const publicMember = m => ({ id: m.id, email: m.email, name: m.name, role: m.role, createdAt: m.created_at });
const canTouch = (s, target) => s.role === 'owner' || target.role !== 'admin';
route('GET', '/api/members', async c => { const s = await needRole(c, ...ADMINS); return { members: (await c.all('SELECT id, email, name, role, created_at FROM members WHERE account_id = ? ORDER BY created_at', s.account.id)).map(publicMember) }; });
route('POST', '/api/members', async c => {
  const s = await needRole(c, ...ADMINS);
  if (await limited(c, 'mem:' + s.account.id, 30, 3600000)) throw new HttpError(429, 'rate_limited', 'Trop de créations : réessayez plus tard.');
  const b = await readBody(c, 10000);
  const email = String(b.email || '').trim().toLowerCase(), name = String(b.name || '').trim().slice(0, 60), role = String(b.role || ''), password = String(b.password || '');
  if (!validEmail(email)) throw new HttpError(400, 'bad_email', "L'adresse e-mail n'est pas valide.");
  if (!name) throw new HttpError(400, 'bad_name', 'Indiquez le nom du collaborateur.');
  if (!ROLES.includes(role)) throw new HttpError(400, 'bad_role', 'Rôle invalide.');
  if (role === 'admin' && s.role !== 'owner') throw new HttpError(403, 'forbidden', 'Seul le propriétaire peut nommer un administrateur.');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'bad_password', 'Le mot de passe doit contenir au moins 8 caractères.');
  if (await emailUsed(c, email)) throw new HttpError(409, 'email_taken', 'Cette adresse e-mail est déjà utilisée.');
  if ((await c.first('SELECT COUNT(*) AS n FROM members WHERE account_id = ?', s.account.id)).n >= MAX_MEMBERS) throw new HttpError(403, 'too_many', 'Nombre maximal de collaborateurs atteint (' + MAX_MEMBERS + ').');
  const id = uid();
  await c.run('INSERT INTO members (id, account_id, email, name, pass, role, created_at) VALUES (?,?,?,?,?,?,?)', id, s.account.id, email, name, await hashPassword(password), role, Date.now());
  return { member: publicMember(await memById(c, id)) };
});
const memberOf = async (c, s, id) => { const m = validId(id) ? await memById(c, id) : null; if (!m || m.account_id !== s.account.id) throw new HttpError(404, 'not_found', 'Collaborateur introuvable.'); return m; };
route('PATCH', '/api/members/([A-Za-z0-9_-]+)', async (c, m) => {
  const s = await needRole(c, ...ADMINS), target = await memberOf(c, s, m[1]);
  if (!canTouch(s, target)) throw new HttpError(403, 'forbidden', 'Seul le propriétaire peut modifier un administrateur.');
  const b = await readBody(c, 10000);
  const role = b.role === undefined ? target.role : String(b.role), name = b.name === undefined ? target.name : String(b.name).trim().slice(0, 60);
  if (!ROLES.includes(role)) throw new HttpError(400, 'bad_role', 'Rôle invalide.');
  if (!name) throw new HttpError(400, 'bad_name', 'Indiquez le nom du collaborateur.');
  if (role === 'admin' && s.role !== 'owner') throw new HttpError(403, 'forbidden', 'Seul le propriétaire peut nommer un administrateur.');
  await c.run('UPDATE members SET name = ?, role = ? WHERE id = ?', name, role, target.id);
  if (b.password !== undefined && b.password !== '') {
    const pw = String(b.password); if (pw.length < 8 || pw.length > 200) throw new HttpError(400, 'bad_password', 'Le mot de passe doit contenir au moins 8 caractères.');
    await c.batch([c.prep('UPDATE members SET pass = ? WHERE id = ?', await hashPassword(pw), target.id), c.prep('DELETE FROM sessions WHERE member_id = ?', target.id)]);
  }
  return { member: publicMember(await memById(c, target.id)) };
});
route('DELETE', '/api/members/([A-Za-z0-9_-]+)', async (c, m) => {
  const s = await needRole(c, ...ADMINS), target = await memberOf(c, s, m[1]);
  if (!canTouch(s, target)) throw new HttpError(403, 'forbidden', 'Seul le propriétaire peut retirer un administrateur.');
  await c.batch([c.prep('DELETE FROM sessions WHERE member_id = ?', target.id), c.prep('DELETE FROM members WHERE id = ?', target.id)]);
  return { ok: true };
});

/* ---------- Point d'entrée ---------- */
const json = (c, status, body) => {
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY });
  for (const k of c.cookies) h.append('Set-Cookie', k);
  return new Response(JSON.stringify(body), { status, headers: h });
};

export default {
  async fetch(request, env) {
    const c = makeCtx(request, env);
    try {
      if (!c.url.pathname.startsWith('/api/')) {
        if (request.method !== 'GET' && request.method !== 'HEAD') throw new HttpError(405, 'method_not_allowed');
        const r = await env.ASSETS.fetch(request);
        const out = new Response(r.body, r);
        for (const [k, v] of Object.entries(SECURITY)) out.headers.set(k, v);
        if (!out.headers.has('Cache-Control')) out.headers.set('Cache-Control', 'no-cache');
        return out;
      }
      if (request.method !== 'GET') {
        if (request.headers.get('x-requested-with') !== 'nosfacture') throw new HttpError(403, 'csrf', 'Requête refusée.');
        const origin = request.headers.get('origin');
        if (origin && new URL(origin).host !== c.url.host) throw new HttpError(403, 'csrf', 'Requête refusée.');
        if (request.method !== 'DELETE' && !/^application\/json/.test(request.headers.get('content-type') || '') && Number(request.headers.get('content-length') || 0) > 0) throw new HttpError(415, 'bad_type');
      }
      for (const [method, re, fn] of routes) {
        if (method !== request.method) continue;
        const m = c.url.pathname.match(re); if (!m) continue;
        return json(c, 200, await fn(c, m));
      }
      throw new HttpError(404, 'not_found', 'Introuvable.');
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e && e.stack || e);
      return json(c, status, { error: e.code || 'server_error', message: status === 500 ? 'Erreur du serveur.' : e.message });
    }
  },
};
