#!/usr/bin/env node
'use strict';
/* Générateur de facture — outils d'administration (à lancer sur la machine qui héberge le serveur)
 *
 *   node server/admin.js list                          comptes existants
 *   node server/admin.js create <e-mail> <nom> [--pays SN]   crée un compte (utile si les inscriptions sont fermées)
 *   node server/admin.js reset-password <e-mail>       génère un mot de passe temporaire
 *   node server/admin.js delete <e-mail> --yes         supprime un compte et toutes ses données
 *   node server/admin.js backup [fichier]              copie cohérente de la base (même serveur en marche)
 *
 * Utilise le même dossier de données que le serveur : définissez DATA_DIR si vous l'avez changé. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { openDb } = require('./db');
const { hashPassword } = require('./passwords');

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const file = path.join(DATA_DIR, 'nosfacture.db');
const [cmd, ...args] = process.argv.slice(2);
const die = m => { console.error(m); process.exit(1); };
const usage = () => die('Usage :\n  node server/admin.js list\n  node server/admin.js create <e-mail> <nom-du-compte> [--pays SN]\n  node server/admin.js reset-password <e-mail>\n  node server/admin.js delete <e-mail> --yes\n  node server/admin.js backup [fichier]');

if (!['list', 'create', 'reset-password', 'delete', 'backup'].includes(cmd)) usage();
// Seule « create » peut créer la base (premier compte, inscriptions fermées) ; les autres commandes exigent qu'elle existe
if (cmd !== 'create' && !fs.existsSync(file)) die('Base introuvable : ' + file + '\n(définissez DATA_DIR si les données sont ailleurs)');
const db = openDb(DATA_DIR);
const tempPassword = () => {
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sans caractères ambigus (0/O, 1/l/I)
  return Array.from(crypto.randomBytes(12), b => alphabet[b % alphabet.length]).join('');
};
// Codes pays reconnus : lus dans js/markets.js, la même source que l'application
const marketCodes = () => {
  const NF = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'markets.js'), 'utf8'), { window: { NF }, Intl });
  return Object.keys(NF.MARKETS);
};
const byEmail = e => db.prepare('SELECT * FROM accounts WHERE email = ?').get(String(e || '').trim().toLowerCase());

(async () => {
  if (cmd === 'list') {
    const rows = db.prepare(`SELECT a.email, a.name, a.created_at,
      (SELECT COUNT(*) FROM records r WHERE r.account_id = a.id AND r.col = 'documents') AS documents,
      (SELECT COUNT(*) FROM records r WHERE r.account_id = a.id AND r.col = 'contacts') AS contacts
      FROM accounts a ORDER BY a.created_at`).all();
    if (!rows.length) return console.log('Aucun compte.');
    console.log(rows.length + ' compte(s) :\n');
    for (const r of rows) console.log(r.email.padEnd(36), r.name.padEnd(24), new Date(r.created_at).toISOString().slice(0, 10), String(r.documents).padStart(5) + ' doc.', String(r.contacts).padStart(5) + ' contacts');
  }

  if (cmd === 'create') {
    const email = String(args[0] || '').trim().toLowerCase(), name = String(args[1] || '').trim().toLowerCase();
    const i = args.indexOf('--pays'), pays = i >= 0 ? String(args[i + 1] || '').toUpperCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) die("Adresse e-mail invalide.\nUsage : node server/admin.js create <e-mail> <nom-du-compte> [--pays SN]");
    if (!/^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/.test(name)) die('Nom du compte : 3 à 30 caractères, lettres minuscules, chiffres et tirets.');
    if (pays && !marketCodes().includes(pays)) die('Pays inconnu : ' + pays + '. Codes possibles : ' + marketCodes().join(', '));
    if (byEmail(email)) die('Un compte existe déjà avec cette adresse.');
    if (db.prepare('SELECT 1 FROM accounts WHERE name = ?').get(name)) die('Ce nom de compte est déjà utilisé.');
    const id = Date.now().toString(36) + crypto.randomBytes(5).toString('hex'), temp = tempPassword();
    db.prepare('INSERT INTO accounts (id, email, name, pass, referral, created_at) VALUES (?,?,?,?,?,?)').run(id, email, name, await hashPassword(temp), '', Date.now());
    if (pays) db.prepare('INSERT INTO settings (account_id, json) VALUES (?,?)').run(id, JSON.stringify({ market: pays }));
    console.log('Compte créé : ' + email + ' (' + name + (pays ? ', ' + pays : '') + ')\nMot de passe temporaire :\n\n    ' + temp + '\n\nTransmettez-le par un canal privé ; il peut être changé dans Paramètres › Votre compte.');
  }

  if (cmd === 'reset-password') {
    const a = byEmail(args[0]); if (!a) die('Aucun compte avec cette adresse : ' + (args[0] || '(vide)'));
    const temp = tempPassword();
    db.prepare('UPDATE accounts SET pass = ? WHERE id = ?').run(await hashPassword(temp), a.id);
    db.prepare('DELETE FROM sessions WHERE account_id = ?').run(a.id);
    console.log('Mot de passe temporaire pour ' + a.email + ' :\n\n    ' + temp + '\n\nTransmettez-le à la personne par un canal privé ; elle devra le remplacer dans Paramètres › Votre compte.');
    console.log('Toutes les sessions ouvertes de ce compte ont été fermées.');
  }

  if (cmd === 'delete') {
    const a = byEmail(args[0]); if (!a) die('Aucun compte avec cette adresse : ' + (args[0] || '(vide)'));
    if (!args.includes('--yes')) die('Cette commande supprime définitivement le compte « ' + a.name + ' » (' + a.email + ') et toutes ses données.\nRelancez avec --yes pour confirmer.');
    db.prepare('DELETE FROM accounts WHERE id = ?').run(a.id);
    console.log('Compte supprimé : ' + a.email);
  }

  if (cmd === 'backup') {
    const out = path.resolve(args[0] || path.join(DATA_DIR, 'sauvegarde-' + new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19) + '.db'));
    if (fs.existsSync(out)) die('Le fichier existe déjà : ' + out);
    db.exec('VACUUM INTO ' + "'" + out.replace(/'/g, "''") + "'");
    fs.chmodSync(out, 0o600);
    console.log('Sauvegarde créée : ' + out + ' (' + Math.round(fs.statSync(out).size / 1024) + ' Ko)');
  }
  db.close();
})().catch(e => die(e.message));
