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
      '<form id="pf-form" hidden novalidate style="margin-top:14px"><div class="field"><label for="pf-code" id="pf-label">Code PIN</label><input id="pf-code" type="password" inputmode="numeric" autocomplete="off"></div><p class="err" id="pf-err" role="alert"></p>' +
      '<div class="toolbar"><button class="btn pri" type="submit">Ouvrir</button><button type="button" class="btn" id="pf-back">Retour</button></div></form>' +
      '</div><div class="auth-foot"><button type="button" class="linklike" id="pf-logout">Se déconnecter</button></div></div></div>');
    let who = null;
    NF.root.addEventListener('click', e => {
      const b = e.target.closest('[data-pf]');
      if (b) {
        who = b.dataset.pf; $('#pf-form').hidden = false; $('#pf-err').textContent = ''; $('#pf-code').value = '';
        $('#pf-label').textContent = who === 'owner' ? 'Mot de passe du compte' : 'Code PIN de ' + users.find(u => u.id === who).name;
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
      if (!okc) { fail(who); return er(who === 'owner' ? 'Mot de passe incorrect.' : 'Code PIN incorrect.'); }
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
      '<p class="muted small" style="margin-top:0">Plusieurs personnes peuvent utiliser la même société sur cet appareil, chacune avec son code PIN et ses droits. À l\'ouverture, l\'application demande « Qui êtes-vous ? ». <strong>Important :</strong> sans serveur, les données restent dans ce navigateur ; ces profils évitent les erreurs et les accès par curiosité, mais ne protègent pas contre une personne qui maîtrise l\'ordinateur. Pour un vrai contrôle des accès, utilisez le serveur.</p>' +
      (users.length ? '<div class="scroll"><table class="tbl stack"><thead><tr><th>Nom</th><th>Rôle</th><th></th></tr></thead><tbody>' + users.map(u => '<tr><td><strong>' + esc(u.name) + '</strong></td><td>' + (owner ? '<select data-lu-role="' + u.id + '" aria-label="Rôle de ' + esc(u.name) + '">' + ROLE_OPTS(true).map(r => '<option value="' + r + '"' + (r === u.role ? ' selected' : '') + '>' + esc(NF.ROLE_LABELS[r]) + '</option>').join('') + '</select>' : esc(NF.ROLE_LABELS[u.role])) + '</td><td class="act">' +
        (owner ? '<button type="button" class="btn sm" data-lu-pin="' + u.id + '">Code PIN</button> <button type="button" class="btn sm danger" data-lu-rm="' + u.id + '">Retirer</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>'
        : '<p class="muted">Aucun profil : l\'application s\'ouvre directement, comme maintenant.</p>') + '</div>' + rolesCard();
  };
  const genPin = () => String(Math.floor(1000 + Math.random() * 9000));
  // Fenêtre « Inviter » : un ou plusieurs noms, un rôle ; un code PIN est généré pour chacun
  NF.inviteLocal = function (save) {
    NF.modal({
      title: 'Inviter', size: 'lg',
      body: '<form id="inv-form" novalidate>' +
        NF.textarea('inv-names', 'Nom(s) à inviter (à séparer par une virgule)', '', { rows: 2, ph: 'Ex. : Awa Koné, Ibrahim Traoré' }) +
        NF.select('inv-role', 'Rôle', [['editor', NF.ROLE_LABELS.editor], ['accountant', NF.ROLE_LABELS.accountant], ['viewer', NF.ROLE_LABELS.viewer], ['admin', NF.ROLE_LABELS.admin]], 'editor') +
        '<p class="muted small" id="inv-info" style="margin-top:6px"></p><p class="err" id="inv-err" role="alert"></p></form><div id="inv-out"></div>',
      foot: '<button class="btn" data-close>Fermer</button><button class="btn pri" id="inv-ok">Créer les profils</button>',
      onOpen: el => {
        const info = () => { el.querySelector('#inv-info').textContent = NF.ROLE_INFO[el.querySelector('#inv-role').value] || ''; };
        el.querySelector('#inv-role').addEventListener('change', info); info();
        const go = async () => {
          const er = m => { el.querySelector('#inv-err').textContent = m; };
          const names = el.querySelector('#inv-names').value.split(/[,;\n]/).map(x => x.trim()).filter(Boolean), role = el.querySelector('#inv-role').value;
          if (!names.length) return er('Indiquez au moins un nom.');
          const seen = new Set(NF.localUsers().map(u => u.name.toLowerCase())), made = [];
          for (const n of names) {
            if (seen.has(n.toLowerCase())) return er('« ' + n + ' » existe déjà.');
            seen.add(n.toLowerCase());
            const pin = genPin(), salt = NF.makeSalt(); made.push({ id: NF.uid(), name: n, role, salt, hash: await NF.pinHash(pin, salt), pin });
          }
          er('');
          await save(l => made.forEach(m => l.push({ id: m.id, name: m.name, role: m.role, salt: m.salt, hash: m.hash })), true);
          const txt = made.map(m => m.name + ' : code PIN ' + m.pin).join('\n');
          el.querySelector('#inv-form').hidden = true; el.querySelector('#inv-ok').hidden = true;
          el.querySelector('#inv-out').innerHTML = '<p><strong>' + made.length + ' profil' + (made.length > 1 ? 's créés' : ' créé') + '.</strong> Communiquez à chaque personne son code PIN (il peut être changé ensuite) :</p><div class="share-box">' + esc(txt) + '</div>' +
            '<p><button class="btn" id="inv-copy">' + icon('copy') + 'Copier</button> <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Générateur de facture — vos accès :\n' + txt) + '">' + icon('chat') + 'WhatsApp</a></p>';
          el.querySelector('#inv-copy').addEventListener('click', () => NF.copyText(txt));
        };
        el.querySelector('#inv-ok').addEventListener('click', go);
        el.querySelector('#inv-form').addEventListener('submit', e => { e.preventDefault(); go(); });
      },
      onClose: () => NF.route()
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
        NF.modal({ title: 'Nouveau code PIN', body: '<form id="np-form" novalidate>' + NF.input('np-pin', 'Code PIN (4 à 8 chiffres)', '', { attrs: 'inputmode="numeric" autocomplete="off"' }) + '<p class="err" id="np-err" role="alert"></p></form>',
          foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="np-ok">Enregistrer</button>',
          onOpen: el => {
            const go = async () => {
              const v = el.querySelector('#np-pin').value;
              if (!/^\d{4,8}$/.test(v)) { el.querySelector('#np-err').textContent = 'Le code PIN doit contenir 4 à 8 chiffres.'; return; }
              const salt = NF.makeSalt(), hash = await NF.pinHash(v, salt);
              NF.closeModal(); await save(l => { Object.assign(l.find(u => u.id === pin.dataset.luPin), { salt, hash }); }); NF.toast('Code PIN modifié.', 'ok');
            };
            el.querySelector('#np-ok').addEventListener('click', go); el.querySelector('#np-form').addEventListener('submit', e => { e.preventDefault(); go(); });
          } });
      }
    });
  };
}
