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

  function draw() {
    if (standalone() || localStorage.getItem('nosfacture:installed') || sessionStorage.getItem('nosfacture:inst-hide') || document.getElementById('inst-bar')) return;
    if (!document.getElementById('root') && !document.body) return;
    const bar = document.createElement('div');
    bar.id = 'inst-bar';
    bar.innerHTML = '<span>📲 Installez l\'application sur ' + (ios ? 'votre iPhone' : android ? 'votre téléphone' : 'votre ordinateur') + '</span><button class="btn sm pri" id="inst-open">Installer</button><button class="btn sm" id="inst-x" aria-label="Masquer">✕</button>';
    document.body.appendChild(bar);
    bar.querySelector('#inst-open').addEventListener('click', () => NF.install());
    bar.querySelector('#inst-x').addEventListener('click', () => { sessionStorage.setItem('nosfacture:inst-hide', '1'); bar.remove(); });
  }
  window.addEventListener('load', () => setTimeout(draw, 2500));
})();
