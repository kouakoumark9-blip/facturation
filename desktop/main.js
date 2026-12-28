'use strict';
/* Générateur de facture — application de bureau (Electron). Le logiciel complet est dans le dossier www et fonctionne sans connexion. */
const { app, BrowserWindow, shell, Menu, dialog } = require('electron');
const path = require('node:path');

if (!app.requestSingleInstanceLock()) app.quit();

let win;
function create() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 600, backgroundColor: '#f2f5f0', title: 'Générateur de facture',
    icon: path.join(__dirname, 'www', 'img', 'logo-512.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Fichier', submenu: [{ role: 'reload', label: 'Actualiser' }, { type: 'separator' }, { role: 'quit', label: 'Quitter' }] },
    { label: 'Édition', submenu: [{ role: 'undo', label: 'Annuler' }, { role: 'redo', label: 'Rétablir' }, { type: 'separator' }, { role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' }, { role: 'paste', label: 'Coller' }, { role: 'selectAll', label: 'Tout sélectionner' }] },
    { label: 'Affichage', submenu: [{ role: 'resetZoom', label: 'Taille normale' }, { role: 'zoomIn', label: 'Agrandir' }, { role: 'zoomOut', label: 'Réduire' }, { role: 'togglefullscreen', label: 'Plein écran' }] }
  ]));
  win.loadFile(path.join(__dirname, 'www', 'index.html'));
  // Les liens externes (WhatsApp, e-mail, sites) s'ouvrent dans le navigateur ; l'impression et les PDF restent dans l'application
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto|tel):/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^(https?|mailto|tel):/.test(url)) shell.openExternal(url); } });
  // Téléchargements (PDF, CSV, sauvegardes) : boîte « Enregistrer sous »
  win.webContents.session.on('will-download', (e, item) => {
    item.once('done', (_e, state) => { if (state === 'completed') win.webContents.executeJavaScript("window.NF&&NF.toast&&NF.toast('Fichier enregistré.','ok')").catch(() => { }); });
  });
}
app.whenReady().then(create);
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
