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
  NF.localTeamHtml = function () {
    const owner = NF.can('owner'), users = NF.localUsers();
    return '<div class="card"><h2>Profils sur cet appareil</h2><p class="muted small" style="margin-top:-6px">Plusieurs personnes peuvent utiliser la même société sur cet appareil, chacune avec son code PIN et ses droits. À l\'ouverture, l\'application demande « Qui êtes-vous ? ». <strong>Important :</strong> sans serveur, les données restent dans ce navigateur ; ces profils évitent les erreurs et les accès par curiosité, mais ne protègent pas contre une personne qui maîtrise l\'ordinateur. Pour un vrai contrôle des accès, utilisez le serveur.</p>' +
      (users.length ? '<table class="tbl"><thead><tr><th>Nom</th><th>Rôle</th><th></th></tr></thead><tbody>' + users.map(u => '<tr><td><strong>' + esc(u.name) + '</strong></td><td>' + (owner ? '<select data-lu-role="' + u.id + '" aria-label="Rôle de ' + esc(u.name) + '">' + ['viewer', 'editor', 'admin'].map(r => '<option value="' + r + '"' + (r === u.role ? ' selected' : '') + '>' + NF.ROLE_LABELS[r] + '</option>').join('') + '</select>' : esc(NF.ROLE_LABELS[u.role])) + '</td><td class="act">' + (owner ? '<button type="button" class="btn sm" data-lu-pin="' + u.id + '">Nouveau PIN</button> <button type="button" class="btn sm danger" data-lu-rm="' + u.id + '">Retirer</button>' : '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Aucun profil : l\'application s\'ouvre directement, comme maintenant.</p>') + '</div>' +
      (owner ? '<form class="card" id="lu-form" novalidate><h2>Ajouter un profil</h2><div class="grid g2">' + NF.input('lu-name', 'Nom', '', { req: true }) + NF.input('lu-pin', 'Code PIN (4 à 8 chiffres)', '', { attrs: 'inputmode="numeric" autocomplete="off"' }) +
        NF.select('lu-role', 'Rôle', [['viewer', 'Lecteur (consultation)'], ['editor', 'Éditeur (documents, contacts, produits, dépenses)'], ['admin', 'Administrateur (aussi les paramètres)']], 'editor') + '</div><p class="err" id="lu-err" role="alert"></p><div class="toolbar"><button class="btn pri" type="submit">' + icon('plus') + 'Ajouter</button></div></form>' : '<div class="card"><p class="muted">Seul le propriétaire gère les profils.</p></div>');
  };
  NF.localTeamBind = function () {
    const save = async fn => { if (!NF.profile) NF.setProfile({ id: 'owner', role: 'owner', name: 'Propriétaire' }); const s = NF.clone(NF.state.settings); s.localUsers = s.localUsers || []; fn(s.localUsers); await NF.data.saveSettings(s); NF.route(); };
    $('#lu-form')?.addEventListener('submit', async e => {
      e.preventDefault(); const v = NF.formValues(e.target), er = m => { $('#lu-err').textContent = m; };
      if (!v['lu-name'].trim()) return er('Indiquez le nom.');
      if (!/^\d{4,8}$/.test(v['lu-pin'])) return er('Le code PIN doit contenir 4 à 8 chiffres.');
      if (NF.localUsers().some(u => u.name.toLowerCase() === v['lu-name'].trim().toLowerCase())) return er('Ce nom existe déjà.');
      const salt = NF.makeSalt(), hash = await NF.pinHash(v['lu-pin'], salt);
      await save(l => l.push({ id: NF.uid(), name: v['lu-name'].trim(), role: v['lu-role'], salt, hash }));
      NF.toast('Profil ajouté. Il apparaîtra à la prochaine ouverture.', 'ok');
    });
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
