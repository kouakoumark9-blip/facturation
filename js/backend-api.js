/* Générateur de facture — moteur « serveur »
 *
 * Utilisé automatiquement quand l'application est servie par server/server.js :
 * les comptes et les données sont enregistrés dans la base du serveur (SQLite), la session
 * est un cookie HttpOnly. Si le serveur ne répond pas (fichier ouvert en local, hébergement
 * statique, artefact Claude), cette partie reste inactive et l'application garde son
 * stockage habituel.
 */
{
  const NF = window.NF;
  const fail = (status, code, message) => Object.assign(new Error(message), { status, code });

  let expiring = false;
  const onExpired = () => {
    if (expiring) return; expiring = true; setTimeout(() => { expiring = false; }, 1500);
    NF.state = null;
    NF.toast?.('Votre session a expiré : reconnectez-vous.', 'bad');
    location.hash = '#connexion';
  };

  async function http(method, url, body) {
    const opt = { method, headers: { 'X-Requested-With': 'nosfacture' }, credentials: 'same-origin', cache: 'no-store' };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    let r;
    try { r = await fetch(url, opt); }
    catch (e) { throw fail(0, 'network', 'Impossible de joindre le serveur. Vérifiez votre connexion.'); }
    let j = null; try { j = await r.json(); } catch (e) { }
    if (!r.ok) {
      const err = fail(r.status, j?.error || 'http_' + r.status, j?.message || 'Erreur du serveur (' + r.status + ').');
      if (r.status === 401 && err.code === 'unauthorized' && NF.state) onExpired();
      throw err;
    }
    return j || {};
  }

  // Lots de 200 enregistrements au plus, et d'environ 5 Mo au plus (les pièces jointes alourdissent les documents)
  const chunk = (arr, n) => { const out = []; let cur = [], size = 0; for (const x of arr) { const sz = JSON.stringify(x).length; if (cur.length && (cur.length >= n || size + sz > 5e6)) { out.push(cur); cur = []; size = 0; } cur.push(x); size += sz; } if (cur.length) out.push(cur); return out; };

  function make(health) {
    const queues = new Map();
    let pending = 0, lastWrite = 0, timer = null, visHandler = null, empty = !!health.empty;

    // Écritures : une à la fois pour un même enregistrement (l'ordre est conservé)
    const write = (key, fn) => {
      pending++;
      const prev = queues.get(key) || Promise.resolve();
      const next = prev.catch(() => { }).then(fn);
      queues.set(key, next);
      const done = () => { pending--; lastWrite = Date.now(); if (queues.get(key) === next) queues.delete(key); };
      return next.then(r => { done(); return r; }, e => {
        done();
        if (e.code !== 'unauthorized') NF.toast?.(e.code === 'network' ? "Enregistrement impossible : le serveur est injoignable. Vos dernières modifications ne sont pas sauvegardées." : e.code === 'too_large' ? 'Enregistrement refusé : contenu trop volumineux (logo ou pièce jointe).' : (e.message || "Échec de l'enregistrement."), 'bad');
        throw e;
      });
    };

    // Récupère les changements faits depuis un autre appareil
    const signature = map => Object.values(map || {}).map(o => o.id + ':' + (o.updatedAt || 0)).sort().join('|');
    const poll = async () => {
      if (!NF.state || document.visibilityState !== 'visible' || pending || Date.now() - lastWrite < 5000) return;
      try {
        const d = await http('GET', 'api/data');
        if (!NF.state || pending || Date.now() - lastWrite < 5000) return;
        NF.COLLECTIONS.forEach(c => { if (signature(d[c]) !== signature(NF.state[c])) NF.applyRemote(c, d[c] || {}); });
      } catch (e) { /* réessai au prochain passage */ }
    };
    const startSync = () => {
      stopSync();
      timer = setInterval(poll, 45000);
      visHandler = () => { if (document.visibilityState === 'visible') setTimeout(poll, 800); };
      document.addEventListener('visibilitychange', visHandler);
    };
    const stopSync = () => {
      if (timer) clearInterval(timer); timer = null;
      if (visHandler) document.removeEventListener('visibilitychange', visHandler); visHandler = null;
    };

    const backend = {
      mode: 'server',
      get canSignup() { return health.signup !== false; },
      get canMail() { return !!health.mail; },
      sendEmail: payload => http('POST', 'api/send-email', payload),
      // Avant la connexion : un seul « compte » factice, pour que la navigation mène à la page de connexion.
      // Sur un serveur encore vide, aucun compte : la navigation mène à l'inscription.
      async accounts() { return empty && backend.canSignup ? [] : [{ id: 'server', email: '', name: '' }]; },
      async deleteAccount() { await http('DELETE', 'api/account'); empty = true; },
      async open(account) {
        const d = await http('GET', 'api/data');
        // Compte créé en ligne de commande (server/admin.js create) : pas encore de paramètres enregistrés
        const data = { settings: d.settings || NF.defaultSettings(account.email, account.name) };
        NF.COLLECTIONS.forEach(c => data[c] = d[c] || {});
        startSync();
        return data;
      },
      put(col, obj) { return write(col + '/' + obj.id, () => http('PUT', 'api/c/' + col + '/' + encodeURIComponent(obj.id), obj)); },
      async putMany(col, objs) { for (const part of chunk(objs, 200)) await write(col + '/*', () => http('POST', 'api/c/' + col, { items: part })); },
      del(col, id) { return write(col + '/' + id, () => http('DELETE', 'api/c/' + col + '/' + encodeURIComponent(id))); },
      async delMany(col, ids) { for (const part of chunk(ids, 500)) await write(col + '/*', () => http('POST', 'api/c/' + col + '/delete', { ids: part })); },
      saveSettings(s) { return write('settings', () => http('PUT', 'api/settings', s)); },
      async saveAccount() { /* géré par NF.auth (PATCH /api/account, /api/password) */ },
      session: {
        get() { return null; },
        set() { /* la session est un cookie HttpOnly posé par le serveur */ },
        clear() { http('POST', 'api/logout', {}).catch(() => { }); },
      },
      close() { stopSync(); },

      // Sociétés rattachées au même compte
      companies: {
        async list() { return (await http('GET', 'api/companies')).companies || []; },
        async add(name, settings) { return (await http('POST', 'api/companies', { name, settings })).company; },
        async switch(id) { return (await http('POST', 'api/companies/switch', { id })).account; },
      },

      // Équipe : collaborateurs du compte (propriétaire et administrateurs)
      members: {
        async list() { return (await http('GET', 'api/members')).members || []; },
        async add(m) { return (await http('POST', 'api/members', m)).member; },
        async update(id, patch) { return (await http('PATCH', 'api/members/' + encodeURIComponent(id), patch)).member; },
        async remove(id) { await http('DELETE', 'api/members/' + encodeURIComponent(id)); },
      },

      // Comptes : tout passe par le serveur (mot de passe haché avec scrypt, jamais renvoyé)
      auth: {
        async available(q) {
          const p = new URLSearchParams(q);
          return http('GET', 'api/available?' + p.toString());
        },
        async findByEmail(email) { const r = await this.available({ email: String(email).trim() }); return r.emailTaken ? { email } : null; },
        async nameTaken(name) { return (await this.available({ name })).nameTaken; },
        async signup({ email, password, name, referral, market }) {
          const r = await http('POST', 'api/signup', { email, password, name, referral: referral || '', settings: NF.defaultSettings(email.trim().toLowerCase(), name, market) });
          empty = false;
          return r.account;
        },
        async check(account, password) { return (await http('POST', 'api/check-password', { password })).ok === true; },
        async login(email, password, remember) {
          try { return (await http('POST', 'api/login', { email, password, remember: !!remember })).account; }
          catch (e) { if (e.code === 'bad_credentials') return null; throw e; }
        },
        async restore() { return (await http('GET', 'api/session')).account || null; },
        async changePassword(next, old) { await http('POST', 'api/password', { old, password: next }); },
        async updateAccount(patch) { return (await http('PATCH', 'api/account', patch)).account; },
      },
    };
    return backend;
  }

  NF.ApiBackend = {
    // Renvoie le moteur serveur si l'application est servie par server/server.js, sinon null
    async detect() {
      if (!/^https?:$/.test(location.protocol)) return null;
      try {
        const ctl = typeof AbortController === 'function' ? new AbortController() : null;
        const t = setTimeout(() => ctl?.abort(), 2500);
        const r = await fetch('api/health', { cache: 'no-store', credentials: 'same-origin', signal: ctl?.signal });
        clearTimeout(t);
        if (!r.ok) return null;
        const j = await r.json();
        return j && j.app === 'nosfacture' && j.mode === 'server' ? make(j) : null;
      } catch (e) { return null; }
    },
  };
}
