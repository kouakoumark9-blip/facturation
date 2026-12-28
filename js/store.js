/* Générateur de facture — stockage des données et comptes
 *
 * Deux moteurs, même interface :
 *  - LocalBackend : localStorage du navigateur (fichier ouvert en local, site déployé)
 *  - CloudBackend : base de données privée de l'utilisateur quand Générateur de facture est
 *    ouvert comme artefact Claude (chemin data/users/<id>/…, invisible des autres).
 */
{
  const NF = window.NF;
  NF.COLLECTIONS = ['documents', 'contacts', 'products', 'expenses'];

  NF.defaultSettings = (email = '', name = '', market = NF.DEFAULT_MARKET) => ({
    market: NF.MARKETS[market] ? market : NF.DEFAULT_MARKET,
    company: {
      name: name ? name.charAt(0).toUpperCase() + name.slice(1) : '', legalName: '', legalForm: '', capital: '',
      address: '', postal: '', city: NF.market(market).city, country: NF.market(market).name, phone: '', email, website: '',
      ncc: '', rccm: '', taxRegime: '', taxOffice: '', bank: '', iban: '', mobileMoney: '', logo: '',
    },
    currency: NF.market(market).cur, vatEnabled: NF.market(market).vat > 0, vatDefault: NF.market(market).vat, vatV2: true, paymentDays: 30, quoteDays: 30,
    numberFormat: '{P}-{AAAA}-{NUM}',
    prefixes: { facture: 'FA', devis: 'DE', proforma: 'PF', acompte: 'AC', avoir: 'AV', livraison: 'BL', recu: 'RE', commande: 'BC', solde: 'FS', intervention: 'BI' },
    docColor: '#0b6b8a', footer: '', terms: '', notes: 'Merci pour votre confiance.', showSignature: true,
    showWords: true, showPayInfo: true, template: 'prestige',
    timezone: NF.market(market).tz, fiscalStart: 1, defaultMethod: '',
    // Modules activés dans « Votre compte »
    modules: { devis: true, avoir: true, proforma: true, acompte: true, livraison: true, recu: true, commande: true, solde: true, intervention: true, expenses: true, payments: true },
    emailSubject: '{type} n° {numero} — {entreprise}',
    emailBody: 'Bonjour {destinataire},\n\nVeuillez trouver ci-joint {document} du {date}, d\'un montant de {montant}.\n{echeance_phrase}\n\nCordialement,\n{entreprise}\n{telephone}',
    emailBcc: false,
    remindAfter: 1,
    remindSubject: 'Relance : {type} n° {numero} — {entreprise}',
    remindBody: 'Bonjour {destinataire},\n\nSauf erreur de notre part, {document} du {date} présente un solde de {reste}{retard_phrase}.\nMerci de bien vouloir procéder au règlement{moyens_paiement}.\nSi le paiement a déjà été effectué, merci de ne pas tenir compte de ce message.\n\nCordialement,\n{entreprise}\n{telephone}',
    listColumns: { type: true, ht: true, ttc: true, client: true, date: true, paydate: true, product: true, due: true, rest: true, status: true, invoiced: true, method: false },
    dismissed: {},
  });

  /* ---------- Mot de passe : PBKDF2 (WebCrypto) ---------- */
  const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  NF.makeSalt = () => {
    const a = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256 | 0);
    return hex(a);
  };
  NF.hashPassword = async function (password, salt) {
    const enc = new TextEncoder();
    if (window.crypto?.subtle) {
      const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 150000, hash: 'SHA-256' }, key, 256);
      return 'pbkdf2:' + hex(bits);
    }
    // Contexte sans WebCrypto (rare) : empreinte FNV répétée, moins robuste.
    let h = 2166136261 >>> 0; const s = salt + ':' + password;
    for (let k = 0; k < 5000; k++) for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i) + k; h = Math.imul(h, 16777619) >>> 0; }
    return 'fnv:' + h.toString(16);
  };

  /* ---------- Moteur local (localStorage, ou mémoire si indisponible) ---------- */
  function makeLocalStorage() {
    try {
      const k = '__nf_test__'; localStorage.setItem(k, '1'); localStorage.removeItem(k);
      return { ok: true, get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v), del: k => localStorage.removeItem(k) };
    } catch (e) {
      const m = new Map();
      return { ok: false, get: k => m.has(k) ? m.get(k) : null, set: (k, v) => m.set(k, v), del: k => m.delete(k) };
    }
  }

  NF.LocalBackend = function () {
    const ls = makeLocalStorage();
    const K = 'nosfacture:';
    const read = (k, d) => { try { const v = ls.get(K + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
    const write = (k, v) => {
      try { ls.set(K + k, JSON.stringify(v)); }
      catch (e) { NF.toast("Espace de stockage du navigateur plein : exportez une sauvegarde puis supprimez d'anciennes données.", 'bad'); throw e; }
    };
    let acc = null;
    return {
      mode: ls.ok ? 'local' : 'memory',
      async accounts() { return read('accounts', []); },
      async createAccount(account, settings) {
        const list = read('accounts', []); list.push(account); write('accounts', list);
        write(account.id + ':settings', settings);
      },
      async saveAccount(account) {
        const list = read('accounts', []).map(a => a.id === account.id ? account : a); write('accounts', list);
      },
      async deleteAccount(account) {
        write('accounts', read('accounts', []).filter(a => a.id !== account.id));
        ['settings', ...NF.COLLECTIONS].forEach(c => ls.del(K + account.id + ':' + c));
      },
      async open(account) {
        acc = account;
        const data = { settings: read(account.id + ':settings', null) || NF.defaultSettings(account.email, account.name) };
        NF.COLLECTIONS.forEach(c => data[c] = read(account.id + ':' + c, {}));
        return data;
      },
      async peek(account) { return read(account.id + ':settings', {}) || {}; },
      async put(col, obj) { const m = read(acc.id + ':' + col, {}); m[obj.id] = obj; write(acc.id + ':' + col, m); },
      async putMany(col, objs) { const m = read(acc.id + ':' + col, {}); objs.forEach(o => m[o.id] = o); write(acc.id + ':' + col, m); },
      async del(col, id) { const m = read(acc.id + ':' + col, {}); delete m[id]; write(acc.id + ':' + col, m); },
      async delMany(col, ids) { const m = read(acc.id + ':' + col, {}); ids.forEach(id => delete m[id]); write(acc.id + ':' + col, m); },
      async saveSettings(s) { write(acc.id + ':settings', s); },
      session: {
        get() { return read('session', null); },
        set(id, remember) { write('session', { id, remember, at: Date.now() }); },
        clear() { ls.del(K + 'session'); },
      },
      close() { acc = null; },
    };
  };

  /* ---------- Moteur Claude (capacité db, espace privé de l'utilisateur) ---------- */
  NF.CloudBackend = {
    async connect() {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return null;
      const uid = await user.id();
      if (!uid) return null;
      const root = db.doc('data/users/' + uid + '/nosfacture');
      let rootData = null, rootFresh = false, rootErr = null;
      const waiters = [];
      // Un seul abonnement au document racine (compte + paramètres)
      root.onSnapshot(snap => {
        rootData = snap.exists ? NF.clone(snap.data()) : null;
        if (!snap.metadata.fromCache || snap.exists) { rootFresh = true; waiters.splice(0).forEach(w => w()); }
      }, err => { rootErr = err; waiters.splice(0).forEach(w => w()); });
      const ready = () => new Promise(r => (rootFresh || rootErr) ? r() : waiters.push(r));
      const slow = setTimeout(() => NF.loadingNote?.("La connexion à vos données est lente… Merci de patienter."), 10000);
      await ready();
      clearTimeout(slow);
      if (rootErr && !rootFresh) throw rootErr;
      return makeCloud(db, root, () => rootData, d => { rootData = d; });
    },
  };

  function makeCloud(db, root, getRoot, setRoot) {
    // File d'écriture par document : une écriture à la fois
    const queues = new Map();
    const enqueue = (key, fn) => {
      const prev = queues.get(key) || Promise.resolve();
      const next = prev.catch(() => { }).then(fn);
      queues.set(key, next);
      return next.catch(e => {
        const msg = e?.code === 'quota_exceeded' ? "L'espace de stockage est plein : supprimez d'anciens documents." :
          e?.code === 'invalid_argument' ? "Enregistrement refusé : vous n'avez pas les droits d'écriture sur cet espace." :
            "Échec de l'enregistrement. Vérifiez votre connexion.";
        NF.toast(msg, 'bad');
        throw e;
      });
    };
    const writeRoot = () => { const d = getRoot(); return enqueue('root', () => root.set(NF.clone(d))); };
    const subs = [];
    let acc = null;

    return {
      mode: 'cloud',
      async accounts() { const d = getRoot(); return d?.account ? [d.account] : []; },
      async createAccount(account, settings) {
        if (getRoot()?.account) throw new Error('exists');
        setRoot({ account, settings });
        await writeRoot();
      },
      async saveAccount(account) { setRoot({ ...getRoot(), account }); await writeRoot(); },
      async deleteAccount() {
        for (const c of NF.COLLECTIONS) {
          const snap = await root.collection(c).get();
          for (const d of snap.docs) await enqueue(c + '/' + d.id, () => root.collection(c).doc(d.id).delete());
        }
        setRoot(null);
        await enqueue('root', () => root.delete());
      },
      async open(account) {
        acc = account;
        const data = { settings: getRoot()?.settings || NF.defaultSettings(account.email, account.name) };
        NF.COLLECTIONS.forEach(c => data[c] = {});
        // Un abonnement par collection, gardé tant que la session est ouverte
        await Promise.all(NF.COLLECTIONS.map(c => new Promise(resolve => {
          let first = true;
          const t = setTimeout(() => { if (first) { first = false; NF.toast("Certaines données mettent du temps à arriver : l'affichage peut être incomplet.", 'bad'); resolve(); } }, 10000);
          const unsub = root.collection(c).onSnapshot(snap => {
            const map = {};
            snap.docs.forEach(d => { map[d.id] = NF.clone(d.data()); });
            if (first) {
              Object.assign(data[c], map);
              if (!snap.metadata.fromCache) { first = false; clearTimeout(t); resolve(); }
            } else {
              NF.applyRemote?.(c, map);
            }
          }, () => { if (first) { first = false; clearTimeout(t); resolve(); } });
          subs.push(unsub);
        })));
        return data;
      },
      put(col, obj) { return enqueue(col + '/' + obj.id, () => root.collection(col).doc(obj.id).set(NF.clone(obj))); },
      async putMany(col, objs) {
        // petites vagues pour ménager le débit autorisé
        for (let i = 0; i < objs.length; i += 5) await Promise.all(objs.slice(i, i + 5).map(o => this.put(col, o)));
      },
      del(col, id) { return enqueue(col + '/' + id, () => root.collection(col).doc(id).delete()); },
      async delMany(col, ids) { for (let i = 0; i < ids.length; i += 5) await Promise.all(ids.slice(i, i + 5).map(id => this.del(col, id))); },
      async saveSettings(s) { setRoot({ ...getRoot(), settings: s }); await writeRoot(); },
      session: (() => {
        const k = 'nosfacture:cloud-session';
        const st = () => { try { return window.sessionStorage; } catch (e) { return null; } };
        return {
          get() { try { const v = st()?.getItem(k) || localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
          set(id, remember) { try { (remember ? localStorage : st())?.setItem(k, JSON.stringify({ id, remember })); } catch (e) { } },
          clear() { try { st()?.removeItem(k); localStorage.removeItem(k); } catch (e) { } },
        };
      })(),
      close() { subs.splice(0).forEach(u => u()); acc = null; },
    };
  }

  /* ---------- Accès aux données de la session ouverte ---------- */
  NF.state = null; // { account, settings, documents, contacts, products, expenses }

  // Droits de la personne connectée (serveur : propriétaire, administrateur, éditeur, lecteur ; ailleurs : toujours propriétaire)
  NF.ROLE_LABELS = { owner: 'Propriétaire', admin: 'Administrateur', accountant: 'Comptable', editor: 'Utilisateur (éditeur)', viewer: 'Lecteur' };
  NF.ROLE_INFO = {
    admin: 'Tout sauf le compte lui-même : paramètres, équipe, données.',
    accountant: 'Consulte tout (documents, rapports, comptabilité) et gère les dépenses. Ne modifie ni factures ni clients.',
    editor: 'Crée, modifie et envoie documents, contacts, produits et dépenses. Pas de paramètres.',
    viewer: 'Consultation seulement : aucune modification.'
  };
  NF.role = () => NF.state?.account?.role || 'owner';
  NF.can = what => { const r = NF.role(); return what === 'write' ? r !== 'viewer' && r !== 'accountant' : what === 'expenses' ? r !== 'viewer' : what === 'settings' ? r === 'owner' || r === 'admin' : what === 'owner' ? r === 'owner' : true; };
  const need = what => {
    if (NF.can(what)) return;
    NF.toast(what === 'write' || what === 'expenses' ? 'Votre rôle ne permet pas de modifier ces données.' : 'Seuls le propriétaire et les administrateurs peuvent modifier les paramètres.', 'bad');
    throw Object.assign(new Error('forbidden'), { code: 'forbidden' });
  };
  NF.data = {
    list(col) { return Object.values(NF.state?.[col] || {}); },
    get(col, id) { return NF.state?.[col]?.[id] || null; },
    async put(col, obj) {
      need(col === 'expenses' ? 'expenses' : 'write');
      obj.updatedAt = Date.now();
      if (!obj.createdAt) obj.createdAt = obj.updatedAt;
      NF.state[col][obj.id] = obj;
      await NF.backend.put(col, obj);
      return obj;
    },
    async putMany(col, objs) {
      need(col === 'expenses' ? 'expenses' : 'write');
      const now = Date.now();
      objs.forEach(o => { o.updatedAt = now; o.createdAt = o.createdAt || now; NF.state[col][o.id] = o; });
      await NF.backend.putMany(col, objs);
    },
    async remove(col, id) { need(col === 'expenses' ? 'expenses' : 'write'); delete NF.state[col][id]; await NF.backend.del(col, id); },
    async removeMany(col, ids) { need(col === 'expenses' ? 'expenses' : 'write'); ids.forEach(id => delete NF.state[col][id]); await NF.backend.delMany(col, ids); },
    async saveSettings(s) { need('settings'); NF.state.settings = s; await NF.backend.saveSettings(s); },
  };

  // Modification reçue d'un autre appareil (mode Claude)
  NF.applyRemote = function (col, map) {
    if (!NF.state) return;
    const before = JSON.stringify(NF.state[col]);
    NF.state[col] = map;
    if (before !== JSON.stringify(map)) NF.onRemoteChange?.();
  };

  /* ---------- Comptes ---------- */
  // En mode « serveur », les comptes sont gérés par le serveur (NF.backend.auth) ; sinon, par le moteur local ou Claude.
  const srv = () => NF.backend.auth || null;

  /* ---------- Plusieurs sociétés sous un même compte ---------- */
  // Chaque société a ses propres documents, clients, produits, dépenses et paramètres ; elles partagent la connexion du compte principal.
  const slug = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/, '');
  NF.companies = {
    rootId: () => NF.state.account.parentId || NF.state.account.id,
    async list() {
      if (NF.backend.companies) return NF.backend.companies.list();
      const root = NF.companies.rootId();
      const accs = (await NF.backend.accounts()).filter(a => a.id === root || a.parentId === root);
      const out = [];
      for (const a of accs) { let n = a.name; try { n = (await NF.backend.peek(a)).company?.name || a.name; } catch (e) { } out.push({ id: a.id, name: n, main: a.id === root, current: a.id === NF.state.account.id }); }
      return out;
    },
    async add(label, market) {
      label = String(label || '').trim();
      if (label.length < 2) throw new Error('Indiquez le nom de la société.');
      const cur = NF.state.account, mk = market || NF.state.settings.market;
      const settings = NF.defaultSettings(cur.email, label, mk);
      settings.company = { ...settings.company, name: label };
      settings.currency = NF.state.settings.currency; settings.market = mk;
      if (NF.backend.companies) {
        let base = slug(label); if (base.length < 3) base = 'societe-' + base;
        for (let i = 0; i < 20; i++) {
          const name = i ? base.slice(0, 24) + '-' + (i + 1) : base;
          try { return await NF.backend.companies.add(name, settings); } catch (e) { if (e.code !== 'name_taken') throw e; }
        }
        throw new Error('Ce nom est déjà pris : choisissez-en un autre.');
      }
      const root = (await NF.backend.accounts()).find(a => a.id === NF.companies.rootId()) || cur;
      let name = slug(label) || 'societe'; const taken = new Set((await NF.backend.accounts()).map(a => a.name));
      for (let i = 2; taken.has(name); i++) name = slug(label) + '-' + i;
      const account = { id: NF.uid(), email: root.email, name, salt: root.salt, hash: root.hash, referral: '', parentId: root.id, createdAt: Date.now() };
      await NF.backend.createAccount(account, settings);
      return { id: account.id, name: label };
    },
    async switchTo(id) {
      if (id === NF.state.account.id) return;
      if (NF.backend.companies) { const account = await NF.backend.companies.switch(id); await NF.auth.openSession(account, true); }
      else { const account = (await NF.backend.accounts()).find(a => a.id === id); if (!account) throw new Error('Société introuvable.'); await NF.auth.openSession(account, true); }
      NF.runRecurring().catch(console.error);
      location.hash = '#tableau-de-bord'; NF.route();
    },
  };
  NF.auth = {
    async findByEmail(email) {
      if (srv()) return srv().findByEmail(email);
      const list = await NF.backend.accounts();
      return list.find(a => a.email.toLowerCase() === String(email).trim().toLowerCase()) || null;
    },
    async nameTaken(name) { return srv() ? srv().nameTaken(name) : (await NF.backend.accounts()).some(a => a.name === name); },
    async signup({ email, password, name, referral, market }) {
      if (srv()) { const account = await srv().signup({ email, password, name, referral, market }); await NF.auth.openSession(account, true); return account; }
      const salt = NF.makeSalt();
      const account = { id: NF.uid(), email: email.trim().toLowerCase(), name, salt, hash: await NF.hashPassword(password, salt), referral: referral || '', createdAt: Date.now() };
      await NF.backend.createAccount(account, NF.defaultSettings(account.email, name, market));
      await NF.auth.openSession(account, true);
      return account;
    },
    async check(account, password) { return srv() ? srv().check(account, password) : account && (await NF.hashPassword(password, account.salt)) === account.hash; },
    async login(email, password, remember) {
      if (srv()) { const account = await srv().login(email, password, remember); if (!account) return null; await NF.auth.openSession(account, remember); return account; }
      const account = await NF.auth.findByEmail(email);
      if (!account || !(await NF.auth.check(account, password))) return null;
      await NF.auth.openSession(account, remember);
      return account;
    },
    async openSession(account, remember) {
      NF.profile = null;
      const data = await NF.backend.open(account);
      // Compléter les paramètres avec les valeurs par défaut récentes
      const def = NF.defaultSettings(account.email, account.name, data.settings?.market);
      data.settings = { ...def, ...data.settings, company: { ...def.company, ...(data.settings.company || {}) }, prefixes: { ...def.prefixes, ...(data.settings.prefixes || {}) }, modules: { ...def.modules, ...(data.settings.modules || {}) }, listColumns: { ...def.listColumns, ...(data.settings.listColumns || {}) }, dismissed: data.settings.dismissed || {} };
      data.settings.modules = { ...data.settings.modules, commande: true, intervention: true, solde: true };
      // TVA selon le pays : les comptes créés avant cette version reprennent le taux de leur pays (les anciens documents restent sans TVA)
      if (!data.settings.vatV2) { const mk = NF.market(data.settings.market); Object.assign(data.settings, { vatV2: true, vatEnabled: mk.vat > 0, vatDefault: mk.vat }); }
      NF.state = { account, ...data };
      NF.backend.session.set(account.id, remember);
    },
    async restore() {
      if (srv()) { const account = await srv().restore(); if (!account) return false; await NF.auth.openSession(account, true); return true; }
      const s = NF.backend.session.get();
      if (!s) return false;
      const account = (await NF.backend.accounts()).find(a => a.id === s.id);
      if (!account) { NF.backend.session.clear(); return false; }
      await NF.auth.openSession(account, s.remember);
      return true;
    },
    async changePassword(newPassword, oldPassword) {
      if (srv()) return srv().changePassword(newPassword, oldPassword);
      const a = { ...NF.state.account, salt: NF.makeSalt() };
      a.hash = await NF.hashPassword(newPassword, a.salt);
      // Les sociétés rattachées reprennent le même mot de passe
      const root = NF.state.account.parentId || NF.state.account.id;
      for (const x of await NF.backend.accounts()) if (x.id !== a.id && (x.id === root || x.parentId === root)) await NF.backend.saveAccount({ ...x, salt: a.salt, hash: a.hash });
      await NF.backend.saveAccount(a);
      NF.state.account = a;
    },
    async updateAccount(patch) {
      if (srv()) { const account = await srv().updateAccount(patch); NF.state.account = { ...NF.state.account, ...account }; return; }
      const a = { ...NF.state.account, ...patch };
      await NF.backend.saveAccount(a);
      NF.state.account = a;
    },
    logout() {
      NF.profile = null; try { sessionStorage.removeItem('nosfacture:profile:' + (NF.state?.account?.id || '')); } catch (e) { }
      NF.backend.session.clear();
      NF.backend.close();
      NF.state = null;
      location.hash = '#connexion';
    },
  };
}
