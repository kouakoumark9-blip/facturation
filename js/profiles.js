/* Générateur de facture — profils locaux (plusieurs personnes sur le même appareil, sans serveur)
   Chaque personne a un code PIN et un rôle (administrateur, éditeur, lecteur). Le propriétaire garde le mot de passe du compte.
   ATTENTION : en mode local, les données sont dans le navigateur ; les profils organisent le travail et évitent les erreurs,
   mais ne protègent pas contre quelqu'un qui maîtrise l'ordinateur. Pour une vraie sécurité, utilisez le serveur. */
{
  const NF = window.NF;
  const { $, esc, icon } = NF;
  const isLocal = () => NF.backend && NF.backend.mode !== 'server' && NF.backend.mode !== 'cloud';
  const KEY = () => 'nosfacture:profile:' + (NF.state?.account?.id || '');
  const store = () => { try { return window.sessionStorage; } catch (e) { return null; } };

  NF.profile = null;
  NF.localUsers = () => (isLocal() && NF.state?.settings?.localUsers) || [];
  NF.profilesOn = () => NF.localUsers().length > 0;
  NF.role = () => NF.profile?.role || NF.state?.account?.role || 'owner';

  // Faut-il afficher l'écran « Qui êtes-vous ? »
  NF.profileGate = () => {
    if (!NF.state || !NF.profilesOn()) { NF.profile = null; return false; }
    if (NF.profile) return false;
    const id = store()?.getItem(KEY());
    if (id === 'owner') { NF.profile = { id: 'owner', role: 'owner', name: 'Propriétaire' }; return false; }
    const u = NF.localUsers().find(x => x.id === id);
    if (u) { NF.profile = { id: u.id, role: u.role, name: u.name }; return false; }
    return true;
  };
  NF.setProfile = p => { NF.profile = p; try { store()?.setItem(KEY(), p.id); } catch (e) { } };
  NF.leaveProfile = () => { NF.profile = null; try { store()?.removeItem(KEY()); } catch (e) { } NF.route(); };
  NF.pinHash = (pin, salt) => NF.hashPassword(String(pin), salt);

  const tries = {};
  const locked = id => (tries[id]?.until || 0) > Date.now();
  const fail = id => { const t = tries[id] = tries[id] || { n: 0, until: 0 }; if (++t.n >= 5) { t.n = 0; t.until = Date.now() + 30000; } };

  NF.views.profile = function () {
    const users = NF.localUsers();
    NF.renderBare('<div class="auth"><div class="auth-card" id="pf"><div class="auth-body"><h1>QUI ÊTES-VOUS ?</h1><p class="lead">Choisissez votre profil pour ouvrir « ' + esc(NF.state.settings.company?.name || NF.state.account.name) + ' ».</p>' +
      '<div class="stack-gap">' +
      users.map(u => '<button type="button" class="btn" style="width:100%;justify-content:space-between;margin-bottom:8px" data-pf="' + u.id + '"><strong>' + esc(u.name) + '</strong><span class="badge">' + esc(NF.ROLE_LABELS[u.role]) + '</span></button>').join('') +
      '<button type="button" class="btn pri" style="width:100%;justify-content:space-between" data-pf="owner"><strong>Propriétaire</strong><span class="badge">Mot de passe du compte</span></button></div>' +
      '<form id="pf-form" hidden novalidate style="margin-top:14px"><div class="field"><label for="pf-code" id="pf-label">Mot de passe</label><input id="pf-code" type="password" autocomplete="off"></div><p class="err" id="pf-err" role="alert"></p>' +
      '<div class="toolbar"><button class="btn pri" type="submit">Ouvrir</button><button type="button" class="btn" id="pf-back">Retour</button></div></form>' +
      '</div><div class="auth-foot"><button type="button" class="linklike" id="pf-logout">Se déconnecter</button></div></div></div>');
    let who = null;
    NF.root.addEventListener('click', e => {
      const b = e.target.closest('[data-pf]');
      if (b) {
        who = b.dataset.pf; $('#pf-form').hidden = false; $('#pf-err').textContent = ''; $('#pf-code').value = '';
        $('#pf-label').textContent = who === 'owner' ? 'Mot de passe du compte' : 'Mot de passe de ' + users.find(u => u.id === who).name;
        $('#pf-code').type = 'password'; $('#pf-code').inputMode = who === 'owner' ? 'text' : 'numeric'; $('#pf-code').focus(); return;
      }
      if (e.target.closest('#pf-back')) { who = null; $('#pf-form').hidden = true; }
      if (e.target.closest('#pf-logout')) NF.auth.logout();
    });
    $('#pf-form').addEventListener('submit', async e => {
      e.preventDefault(); if (!who) return;
      const er = m => { $('#pf-err').textContent = m; }, code = $('#pf-code').value;
      if (locked(who)) return er('Trop d\'essais : patientez 30 secondes.');
      let okc = false, p;
      if (who === 'owner') { okc = await NF.auth.check(NF.state.account, code).catch(() => false); p = { id: 'owner', role: 'owner', name: 'Propriétaire' }; }
      else { const u = users.find(x => x.id === who); okc = (await NF.pinHash(code, u.salt)) === u.hash; p = { id: u.id, role: u.role, name: u.name }; }
      if (!okc) { fail(who); return er('Mot de passe incorrect.'); }
      NF.setProfile(p); location.hash = '#tableau-de-bord'; NF.route();
    });
  };

  // Réglages : liste des profils (réservé au propriétaire)
  const ROLE_OPTS = owner => ['viewer', 'editor', 'accountant', ...(owner ? ['admin'] : [])];
  const rolesCard = () => '<div class="card"><h2>Les rôles</h2><table class="tbl stack"><thead><tr><th>Rôle</th><th>Peut faire</th></tr></thead><tbody>' +
    '<tr><td><strong>Propriétaire</strong></td><td>Tout, y compris le mot de passe du compte et sa suppression.</td></tr>' +
    ['admin', 'accountant', 'editor', 'viewer'].map(r => '<tr><td><strong>' + esc(NF.ROLE_LABELS[r]) + '</strong></td><td>' + esc(NF.ROLE_INFO[r]) + '</td></tr>').join('') + '</tbody></table></div>';
  NF.rolesCard = rolesCard;

  NF.localTeamHtml = function () {
    const owner = NF.can('owner'), users = NF.localUsers();
    return '<div class="card"><div class="card-head"><h2>Profils sur cet appareil</h2>' + (owner ? '<button class="btn pri" id="lu-invite">' + icon('plus') + 'Inviter</button>' : '') + '</div>' +
      (users.length ? '<div class="scroll"><table class="tbl stack"><thead><tr><th>Nom</th><th>Rôle</th><th></th></tr></thead><tbody>' + users.map(u => '<tr><td><strong>' + esc(u.name) + '</strong></td><td>' + (owner ? '<select data-lu-role="' + u.id + '" aria-label="Rôle de ' + esc(u.name) + '">' + ROLE_OPTS(true).map(r => '<option value="' + r + '"' + (r === u.role ? ' selected' : '') + '>' + esc(NF.ROLE_LABELS[r]) + '</option>').join('') + '</select>' : esc(NF.ROLE_LABELS[u.role])) + '</td><td class="act">' +
        (owner ? '<button type="button" class="btn sm" data-lu-pin="' + u.id + '">Mot de passe</button> <button type="button" class="btn sm danger" data-lu-rm="' + u.id + '">Retirer</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>'
        : '<p class="muted">Aucun profil : l\'application s\'ouvre directement, comme maintenant.</p>') + '</div>';
  };
  const genPin = () => String(Math.floor(1000 + Math.random() * 9000));
  // Fenêtre « Inviter » : un ou plusieurs noms, un rôle ; un code PIN est généré pour chacun
  NF.inviteLocal = function (save) {
    NF.modal({
      title: 'Inviter',
      body: '<form id="inv-form" novalidate>' + NF.input('inv-email', 'E-mail', '', { type: 'email', req: true, attrs: 'autocomplete="off"' }) +
        NF.input('inv-pass', 'Mot de passe', '', { type: 'text', req: true, attrs: 'autocomplete="off"' }) +
        NF.select('inv-role', 'Rôle', [['editor', NF.ROLE_LABELS.editor], ['accountant', NF.ROLE_LABELS.accountant], ['viewer', NF.ROLE_LABELS.viewer], ['admin', NF.ROLE_LABELS.admin]], 'editor') +
        '<p class="err" id="inv-err" role="alert"></p></form>',
      foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="inv-ok">Inviter</button>',
      onOpen: el => {
        const go = async () => {
          const er = m => { el.querySelector('#inv-err').textContent = m; };
          const email = el.querySelector('#inv-email').value.trim(), pass = el.querySelector('#inv-pass').value, role = el.querySelector('#inv-role').value;
          if (!NF.validEmail(email)) return er("L'adresse e-mail n'est pas valide.");
          if (pass.length < 4) return er('Le mot de passe doit contenir au moins 4 caractères.');
          if (NF.localUsers().some(u => u.name.toLowerCase() === email.toLowerCase())) return er('Cette adresse existe déjà.');
          const salt = NF.makeSalt(), hash = await NF.pinHash(pass, salt);
          await save(l => l.push({ id: NF.uid(), name: email, role, salt, hash }), true);
          NF.closeModal(); NF.toast('Collaborateur ajouté.', 'ok'); NF.route();
        };
        el.querySelector('#inv-ok').addEventListener('click', go);
        el.querySelector('#inv-form').addEventListener('submit', e => { e.preventDefault(); go(); });
      }
    });
  };
  NF.localTeamBind = function () {
    const save = async (fn, quiet) => { if (!NF.profile) NF.setProfile({ id: 'owner', role: 'owner', name: 'Propriétaire' }); const s = NF.clone(NF.state.settings); s.localUsers = s.localUsers || []; fn(s.localUsers); await NF.data.saveSettings(s); if (!quiet) NF.route(); };
    $('#lu-invite')?.addEventListener('click', () => NF.inviteLocal(save));
    NF.root.addEventListener('change', async e => { const sel = e.target.closest('[data-lu-role]'); if (sel) await save(l => { l.find(u => u.id === sel.dataset.luRole).role = sel.value; }); });
    NF.root.addEventListener('click', async e => {
      const rm = e.target.closest('[data-lu-rm]'), pin = e.target.closest('[data-lu-pin]');
      if (rm) { if (await NF.confirm('Retirer ce profil', 'Cette personne ne pourra plus ouvrir la société ; ses documents restent.', { ok: 'Retirer', danger: true })) await save(l => { l.splice(l.findIndex(u => u.id === rm.dataset.luRm), 1); }); }
      if (pin) {
        NF.modal({ title: 'Nouveau mot de passe', body: '<form id="np-form" novalidate>' + NF.input('np-pin', 'Nouveau mot de passe', '', { attrs: ' autocomplete="off"' }) + '<p class="err" id="np-err" role="alert"></p></form>',
          foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="np-ok">Enregistrer</button>',
          onOpen: el => {
            const go = async () => {
              const v = el.querySelector('#np-pin').value;
              if (v.length < 4) { el.querySelector('#np-err').textContent = 'Le mot de passe doit contenir au moins 4 caractères.'; return; }
              const salt = NF.makeSalt(), hash = await NF.pinHash(v, salt);
              NF.closeModal(); await save(l => { Object.assign(l.find(u => u.id === pin.dataset.luPin), { salt, hash }); }); NF.toast('Mot de passe modifié.', 'ok');
            };
            el.querySelector('#np-ok').addEventListener('click', go); el.querySelector('#np-form').addEventListener('submit', e => { e.preventDefault(); go(); });
          } });
      }
    });
  };
}
