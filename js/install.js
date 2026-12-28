/* Générateur de facture — installation de l'application (Android, iPhone/iPad, ordinateur). */
(function () {
  const NF = window.NF;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (!/^https?:$/.test(location.protocol) || window.AndroidApp || NF.IN_ARTIFACT) { NF.install = null; return; }
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; draw(); });
  window.addEventListener('appinstalled', () => { deferred = null; localStorage.setItem('nosfacture:installed', '1'); document.getElementById('inst-bar')?.remove(); });

  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  const apk = new URL('Generateur-de-facture.apk', location.href).href;

  NF.install = function () {
    const sec = (t, b) => '<div class="card" style="margin:0 0 12px"><h3 style="margin:0 0 6px">' + t + '</h3>' + b + '</div>';
    NF.modal({
      title: "Installer l'application", size: 'lg',
      body:
        (deferred ? '<p><button class="btn pri" id="inst-go">Installer maintenant</button></p>' : '') +
        sec('Android', '<p>Dans Chrome : menu <strong>⋮</strong> → <strong>Installer l\'application</strong> (ou « Ajouter à l\'écran d\'accueil »).</p><p>Ou téléchargez le fichier : <a class="btn sm" href="' + NF.esc(apk) + '" download>Télécharger l\'APK</a> puis ouvrez-le (autorisez l\'installation d\'applications inconnues si Android le demande).</p>') +
        sec('iPhone et iPad', '<p>Ouvrez ce site dans <strong>Safari</strong>, touchez le bouton <strong>Partager</strong> (carré avec une flèche), puis <strong>Sur l\'écran d\'accueil</strong>. Il n\'existe pas de fichier APK pour iOS.</p>') +
        sec('Ordinateur (Windows, Mac, Linux)', '<p>Dans <strong>Chrome</strong> ou <strong>Edge</strong> : icône d\'installation à droite de la barre d\'adresse, ou menu → <strong>Installer Générateur de facture</strong>. L\'application s\'ouvre alors dans sa propre fenêtre.</p>') +
        '<p class="small muted">Une fois installée, l\'application fonctionne aussi sans connexion. Les données restent sur l\'appareil, sauf si vous utilisez un serveur.</p>',
      foot: '<button class="btn" data-close>Fermer</button>',
      onOpen: el => el.querySelector('#inst-go')?.addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => { }); deferred = null; NF.closeModal && NF.closeModal(); })
    });
  };

  function go() {
    if (deferred) { const d = deferred; deferred = null; d.prompt(); d.userChoice.catch(() => { }); return; }
    if (android) {                      // téléchargement direct du fichier APK
      const a = document.createElement('a'); a.href = apk; a.download = 'Generateur-de-facture.apk'; document.body.appendChild(a); a.click(); a.remove();
      NF.toast("Téléchargement lancé. Ouvrez ensuite le fichier « Generateur-de-facture.apk ».", 'ok'); return;
    }
    NF.install();                       // iPhone, ordinateur : guide pas à pas
  }

  function draw() {
    if (standalone() || localStorage.getItem('nosfacture:installed') || sessionStorage.getItem('nosfacture:inst-hide') || document.getElementById('inst-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'inst-bar'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', "Télécharger l'application");
    const where = ios ? 'iPhone et iPad' : android ? 'Android' : 'ordinateur';
    bar.innerHTML = '<button class="x" id="inst-x" aria-label="Masquer">✕</button>' +
      '<div class="hd"><img src="img/logo-64.png" alt="" width="44" height="44"><div><div class="t">Générateur de facture</div><div class="s">Application gratuite pour ' + where + '</div></div></div>' +
      '<ul><li>Fonctionne sans connexion</li><li>Ouverture en un clic depuis l\'écran d\'accueil</li><li>Vos données restent sur votre appareil</li></ul>' +
      '<button class="go" id="inst-open"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 20h16"/></svg>Cliquez ici pour télécharger</button>' +
      '<button class="later" id="inst-later">Plus tard</button>';
    document.body.appendChild(bar);
    bar.querySelector('#inst-open').addEventListener('click', go);
    const hide = () => { sessionStorage.setItem('nosfacture:inst-hide', '1'); bar.remove(); };
    bar.querySelector('#inst-x').addEventListener('click', hide); bar.querySelector('#inst-later').addEventListener('click', hide);
  }
  window.addEventListener('load', () => setTimeout(draw, 700));
})();
