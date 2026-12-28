'use strict';
/* Copie les fichiers publics de l'application dans worker/dist (servis par Cloudflare). Aucun fichier serveur n'y est copié. */
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'dist');
const TOP = ['index.html', 'sw.js', 'manifest.webmanifest', 'Generateur-de-facture.apk', 'css', 'js', 'vendor', 'img'];
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
let n = 0;
for (const t of TOP) {
  const src = path.join(ROOT, t);
  if (!fs.existsSync(src)) continue;
  fs.cpSync(src, path.join(OUT, t), { recursive: true, filter: f => { if (fs.statSync(f).isFile()) n++; return true; } });
}
console.log('dist : ' + n + ' fichiers copiés.');
