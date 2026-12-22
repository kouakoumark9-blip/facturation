/* Générateur de facture — inscription, nom du compte, connexion */
{
  const NF = window.NF;
  const { $, esc, icon } = NF;
  NF.views = NF.views || {};

  const logo = () => '<a class="auth-logo" href="#connexion" aria-label="Générateur de facture">' + NF.logoMark(56) + '<span class="wm">' + NF.wordmark() + '</span></a>';
  const storageNote = () => '<p class="storage-note">' + (
    NF.backend.mode === 'server' ? 'Votre compte et vos données sont enregistrés sur le serveur qui héberge ce serveur : vous les retrouvez depuis tous vos appareils.' :
    NF.backend.mode === 'cloud' ? 'Votre compte est rangé dans votre espace privé Claude : vous seul y avez accès, depuis tous vos appareils.' :
      NF.backend.mode === 'memory' ? 'Attention : ce navigateur bloque le stockage local. Vos données seront perdues à la fermeture de la page.' :
        'Vos données sont enregistrées dans ce navigateur, sur cet appareil. Exportez une sauvegarde régulièrement depuis les paramètres.') + '</p>';

  const eyeToggle = root => root.querySelectorAll('.pw button').forEach(b => b.addEventListener('click', () => {
    const inp = b.parentElement.querySelector('input');
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    b.innerHTML = icon(show ? 'eyeoff' : 'eye');
    b.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
  }));

  NF.legalModal = function (which) {
    const server = NF.backend.mode === 'server';
    const where = server ? 'sur le serveur qui héberge ce serveur' : NF.backend.mode === 'cloud' ? 'dans votre espace privé Claude, accessible uniquement depuis votre propre session' : 'dans le stockage local de votre navigateur, sur cet appareil';
    const txt = which === 'privacy' ? [
      'Les informations que vous saisissez (entreprise, clients, produits, documents, dépenses) servent uniquement à faire fonctionner le logiciel.',
      'Elles sont enregistrées ' + where + '.',
      "Votre mot de passe n'est jamais conservé en clair : seule une empreinte chiffrée (" + (server ? 'scrypt' : 'PBKDF2') + ' avec sel) est stockée.',
      ...(server ? ["La personne qui administre le serveur héberge la base de données : elle peut techniquement y accéder. Choisissez un serveur de confiance."] : []),
      'Vous pouvez exporter toutes vos données ou supprimer votre compte à tout moment depuis Paramètres.',
    ] : [
      'Ce logiciel de facturation est destiné aux entreprises, commerçants et indépendants.',
      "Vous restez responsable de l'exactitude des documents émis et du respect de vos obligations légales et fiscales : mentions obligatoires, numérotation continue des factures, déclarations fiscales.",
      'Le logiciel est fourni en l\'état. Exportez régulièrement une sauvegarde de vos données.',
    ];
    NF.modal({ title: which === 'privacy' ? 'Politique de confidentialité' : "Conditions générales d'utilisation", size: 'sm', body: txt.map(p => '<p>' + esc(p) + '</p>').join(''), foot: '<button class="btn pri" data-close>J\'ai compris</button>' });
  };
  const bindLegal = root => root.querySelectorAll('[data-legal]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); NF.legalModal(a.dataset.legal); }));

  /* ---------- Inscription ---------- */
  NF.views.signup = async function () {
    const accs = await NF.backend.accounts();
    if (NF.backend.mode === 'cloud' && accs.length) { location.hash = '#connexion'; return; }
    if (NF.backend.mode === 'server' && !NF.backend.canSignup) {
      NF.renderBare('<div class="auth">' + logo() + '<div class="auth-card"><div class="auth-body"><h1>INSCRIPTIONS FERMÉES</h1>' +
        '<p class="lead">Ce serveur n\'accepte pas de nouveaux comptes. Demandez à la personne qui l\'administre de vous en créer un, ou connectez-vous si vous en avez déjà un.</p></div>' +
        '<div class="auth-foot"><a class="btn pri" href="#connexion">SE CONNECTER</a></div></div></div>');
      return;
    }
    const p = NF.pendingSignup || {};
    NF.renderBare('<div class="auth">' + logo() +
      '<form class="auth-card" id="f-signup" novalidate><div class="auth-body">' +
      '<h1>Créer mon compte</h1><p class="lead">Indiquez votre adresse e-mail et choisissez un mot de passe.</p>' +
      NF.input('su-email', 'Adresse e-mail', p.email || '', { type: 'email', req: true, ph: 'Adresse e-mail', attrs: 'autocomplete="email"' }) +
      NF.input('su-email2', "Confirmer l'adresse e-mail", p.email || '', { type: 'email', req: true, ph: 'Adresse e-mail', attrs: 'autocomplete="email"' }) +
      '<div class="field"><label for="su-pass">Mot de passe <b>*</b></label><div class="pw"><input id="su-pass" type="password" placeholder="Mot de passe" autocomplete="new-password" required minlength="8"><button type="button" aria-label="Afficher le mot de passe">' + icon('eye') + '</button></div><small class="hint">8 caractères minimum</small></div>' +
      NF.select('su-market', "Pays de l'entreprise", NF.marketList(), p.market || NF.DEFAULT_MARKET) +
      '<small class="hint" id="su-mk-hint" style="margin-top:-8px"></small>' +
      '<div class="field" id="ref-field"' + (p.referral ? '' : ' hidden') + '><label for="su-ref">Code de parrainage</label><input id="su-ref" value="' + esc(p.referral || '') + '" autocomplete="off"></div>' +
      '<p class="legal">En utilisant ce logiciel, vous acceptez les <a href="#" data-legal="cgu">Conditions générales d\'utilisation</a> du Générateur de facture, dont la <a href="#" data-legal="privacy">Politique de confidentialité</a>, et autorisez le traitement de vos données à caractère personnel.</p>' +
      '<p class="err" id="su-err" role="alert"></p>' +
      '</div><div class="auth-foot"><button class="btn pri" type="submit">S\'INSCRIRE</button></div></form>' +
      '<p class="auth-links"><a href="#connexion">Se connecter</a> si vous avez déjà un compte · <button type="button" class="linklike" id="ref-toggle">J\'ai un code de parrainage</button></p>' +
      storageNote() +
      '<section class="auth-info"><h2>Inscription en ligne 100 % gratuite</h2>' +
      '<p>Créez votre compte en une minute et commencez à facturer : factures, devis, proformas, reçus et bons de livraison dans la devise de votre pays (Franc CFA, dirham, dinar, franc guinéen ou congolais…), avec le montant en lettres et le suivi des paiements en espèces, virement ou Mobile Money.</p>' +
      '<ul class="benefits"><li>Factures, devis et proformas en PDF</li><li>Montant en lettres et mentions légales (NCC, RCCM)</li><li>Mobile Money : Orange, MTN, Moov, Wave, Airtel, M-Pesa…</li><li>Envoi par WhatsApp ou e-mail</li><li>Suivi des impayés et relevés de compte</li><li>Plus de 18 modèles de facture</li></ul>' +
      '<p><strong>Une facturation claire, rapide et sans engagement.</strong></p></section></div>');

    const root = NF.root;
    eyeToggle(root); bindLegal(root);
    $('#ref-toggle').addEventListener('click', () => { const f = $('#ref-field'); f.hidden = false; $('#su-ref').focus(); });
    const mkHint = () => { const m = NF.market($('#su-market').value); $('#su-mk-hint').textContent = 'Devise : ' + NF.CURRENCIES[m.cur].label + ' · identifiant fiscal : ' + m.tax + ' · ' + m.money.join(', '); };
    $('#su-market').addEventListener('change', mkHint); mkHint();
    $('#f-signup').addEventListener('submit', async e => {
      e.preventDefault();
      const err = m => { $('#su-err').textContent = m; };
      const email = $('#su-email').value.trim(), email2 = $('#su-email2').value.trim(), pw = $('#su-pass').value;
      if (!NF.validEmail(email)) return err('Indiquez une adresse e-mail valide.');
      if (email.toLowerCase() !== email2.toLowerCase()) return err('Les deux adresses e-mail ne correspondent pas.');
      if (pw.length < 8) return err('Le mot de passe doit contenir au moins 8 caractères.');
      let taken; try { taken = await NF.auth.findByEmail(email); } catch (ex) { return err(ex.message); }
      if (taken) return err('Un compte existe déjà avec cette adresse : connectez-vous.');
      NF.pendingSignup = { email, password: pw, referral: $('#su-ref').value.trim(), market: $('#su-market').value };
      location.hash = '#nom-du-compte';
    });
  };

  /* ---------- Nom du compte ---------- */
  NF.views.accountName = function () {
    const p = NF.pendingSignup;
    if (!p) { location.hash = '#inscription'; return; }
    const suggestion = NF.slug(p.email.split('@')[0]) || 'mon-entreprise';
    NF.renderBare('<div class="auth">' + logo() +
      '<form class="auth-card wide" id="f-name" novalidate><div class="auth-body">' +
      '<label for="acc-name">Choisissez le nom du compte à créer</label>' +
      '<div class="subdomain"><input id="acc-name" value="' + esc(p.name || suggestion) + '" autocomplete="off" spellcheck="false" maxlength="30"><span>.' + esc(NF.APP_DOMAIN) + '</span></div>' +
      '<small class="hint">Lettres minuscules, chiffres et tirets (3 à 30 caractères). En général, le nom de votre entreprise.</small>' +
      '<p class="err" id="acc-err" role="alert"></p>' +
      '</div><div class="auth-foot"><button class="btn pri" type="submit" id="acc-go">CRÉER &nbsp;→</button></div></form>' +
      '<p class="auth-links"><a href="#inscription">← Revenir à l\'inscription</a></p></div>');
    const inp = $('#acc-name');
    inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
    inp.addEventListener('input', () => { const c = inp.selectionStart; inp.value = inp.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); inp.setSelectionRange(c, c); });
    $('#f-name').addEventListener('submit', async e => {
      e.preventDefault();
      const name = inp.value.trim();
      const err = m => { $('#acc-err').textContent = m; };
      if (!/^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/.test(name)) return err('Le nom doit faire 3 à 30 caractères : lettres minuscules, chiffres et tirets, sans tiret au début ni à la fin.');
      let taken; try { taken = await NF.auth.nameTaken(name); } catch (ex) { return err(ex.message); }
      if (taken) return err(NF.backend.mode === 'server' ? 'Ce nom de compte est déjà utilisé sur ce serveur.' : 'Ce nom de compte est déjà utilisé sur cet appareil.');
      const btn = $('#acc-go'); btn.disabled = true; btn.textContent = 'Création…';
      try {
        await NF.auth.signup({ ...p, name });
        NF.pendingSignup = null;
        NF.toast('Bienvenue ! Votre compte « ' + name + ' » est prêt.', 'ok');
        location.hash = '#tableau-de-bord';
      } catch (ex) {
        console.error(ex);
        err(ex.message === 'exists' ? 'Un compte existe déjà dans cet espace : connectez-vous.' : ex.code ? ex.message : 'La création du compte a échoué. Réessayez.');
        btn.disabled = false; btn.innerHTML = 'CRÉER &nbsp;→';
      }
    });
  };

  /* ---------- Connexion ---------- */
  NF.views.login = async function () {
    const accs = await NF.backend.accounts();
    if (!accs.length) { location.hash = '#inscription'; return; }
    const emails = [...new Set(accs.map(a => a.email))], known = emails.length === 1 ? emails[0] : '';
    NF.renderBare('<div class="auth">' + logo() +
      '<form class="auth-card" id="f-login" novalidate><div class="auth-body">' +
      '<h1>CONNEXION</h1><p class="lead">Accédez à votre compte</p>' +
      NF.input('li-email', 'Adresse e-mail', known, { type: 'email', req: true, ph: 'Adresse e-mail', attrs: 'autocomplete="username"' }) +
      '<div class="field"><label for="li-pass">Mot de passe <b>*</b></label><div class="pw"><input id="li-pass" type="password" placeholder="Mot de passe" autocomplete="current-password" required><button type="button" aria-label="Afficher le mot de passe">' + icon('eye') + '</button></div></div>' +
      '<label class="check"><input type="checkbox" id="li-remember" checked> Rester connecté sur cet appareil</label>' +
      '<p class="err" id="li-err" role="alert"></p>' +
      '</div><div class="auth-foot"><button class="btn pri" type="submit" id="li-go">SE CONNECTER</button></div></form>' +
      '<p class="auth-links"><button type="button" class="linklike" id="forgot">Mot de passe oublié ?</button>' + (NF.backend.mode !== 'cloud' && NF.backend.canSignup !== false ? ' | <a href="#inscription">Créer un compte</a>' : '') + '</p>' +
      storageNote() + '</div>');
    eyeToggle(NF.root);
    (known ? $('#li-pass') : $('#li-email')).focus();
    $('#f-login').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = $('#li-go'); btn.disabled = true;
      let failure = null;
      const ok = await NF.auth.login($('#li-email').value, $('#li-pass').value, $('#li-remember').checked).catch(ex => { failure = ex; return null; });
      btn.disabled = false;
      if (!ok) { $('#li-err').textContent = failure?.code ? failure.message : 'Adresse e-mail ou mot de passe incorrect.'; $('#li-pass').select(); return; }
      NF.runRecurring().catch(console.error);
      location.hash = '#tableau-de-bord';
    });
    $('#forgot').addEventListener('click', () => {
      if (NF.backend.mode === 'server') {
        NF.modal({
          title: 'Mot de passe oublié', size: 'sm',
          body: "<p>Ce serveur n'envoie pas d'e-mail de réinitialisation.</p><p>Contactez la personne qui administre ce serveur : elle peut vous attribuer un mot de passe temporaire. Connectez-vous ensuite avec celui-ci et choisissez le vôtre dans <strong>Paramètres › Votre compte</strong>.</p>",
          foot: '<button class="btn pri" data-close>J\'ai compris</button>',
        });
      } else if (NF.backend.mode === 'cloud') {
        NF.modal({
          title: 'Réinitialiser le mot de passe', size: 'sm',
          body: '<p>Votre identité est déjà vérifiée par votre session Claude : vous pouvez choisir un nouveau mot de passe.</p>' +
            '<div class="field"><label for="rs-pass">Nouveau mot de passe</label><input id="rs-pass" type="password" autocomplete="new-password" minlength="8"></div><p class="err" id="rs-err"></p>',
          foot: '<button class="btn" data-close>Annuler</button><button class="btn pri" id="rs-go">Enregistrer</button>',
          onOpen: el => el.querySelector('#rs-go').addEventListener('click', async () => {
            const pw = el.querySelector('#rs-pass').value;
            if (pw.length < 8) { el.querySelector('#rs-err').textContent = '8 caractères minimum.'; return; }
            const a = { ...accs[0], salt: NF.makeSalt() }; a.hash = await NF.hashPassword(pw, a.salt);
            await NF.backend.saveAccount(a);
            NF.closeModal(); NF.toast('Mot de passe modifié. Vous pouvez vous connecter.', 'ok');
          }),
        });
      } else {
        NF.modal({
          title: 'Mot de passe oublié', size: 'sm',
          body: '<p>Vos données sont enregistrées uniquement dans ce navigateur, sans serveur pour vous envoyer un e-mail de réinitialisation.</p><p>Si vous avez exporté une sauvegarde, vous pouvez créer un nouveau compte puis l\'importer depuis Paramètres → Sauvegarde.</p>',
          foot: '<button class="btn" data-close>Fermer</button><a class="btn pri" href="#inscription" data-close>Créer un nouveau compte</a>',
        });
      }
    });
  };
}
