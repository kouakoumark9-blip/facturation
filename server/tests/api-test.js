'use strict';
/* Test de l'API : lance un serveur temporaire (port libre, base vide dans un dossier temporaire),
   exécute les vérifications, puis l'arrête. Aucune donnée existante n'est touchée.
   Lancer :  npm test */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');

let BASE = '';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

class Client {
  constructor() { this.cookie = ''; }
  async req(method, url, body, extra = {}) {
    const h = { 'X-Requested-With': 'nosfacture', ...extra };
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (this.cookie) h.Cookie = this.cookie;
    const r = await fetch(BASE + url, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: 'manual' });
    const sc = r.headers.get('set-cookie');
    if (sc) this.cookie = sc.split(';')[0].endsWith('=') ? '' : sc.split(';')[0];
    let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) { }
    return { status: r.status, json: j, text: t, headers: r.headers, setCookie: sc };
  }
}

async function run() {
  const A = new Client(), B = new Client(), anon = new Client();
  const doc = (id, n) => ({ id, type: 'facture', number: n, lines: [], total: 1000 });

  // --- CSRF / entêtes
  let r = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  ok(r.status === 403, 'POST sans X-Requested-With refusé (403) → ' + r.status);
  r = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'nosfacture', Origin: 'https://evil.example' }, body: '{}' });
  ok(r.status === 403, 'Origin étranger refusé (403) → ' + r.status);
  r = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-Requested-With': 'nosfacture' }, body: '{"email":"a"}' });
  ok(r.status === 415, 'Content-Type non JSON refusé (415) → ' + r.status);

  // --- Inscription
  r = await A.req('POST', '/api/signup', { email: 'bad', password: 'motdepasse1', name: 'alpha' });
  ok(r.status === 400 && r.json.error === 'bad_email', 'e-mail invalide → 400');
  r = await A.req('POST', '/api/signup', { email: 'a@exemple.ci', password: 'court', name: 'alpha' });
  ok(r.status === 400 && r.json.error === 'bad_password', 'mot de passe court → 400');
  r = await A.req('POST', '/api/signup', { email: 'a@exemple.ci', password: 'motdepasse1', name: 'Al' });
  ok(r.status === 400 && r.json.error === 'bad_name', 'nom invalide → 400');
  r = await A.req('POST', '/api/signup', { email: 'A@Exemple.ci', password: 'motdepasse1', name: 'alpha', settings: { market: 'SN', currency: 'XOF', company: { name: 'Alpha' } } });
  ok(r.status === 200 && r.json.account.email === 'a@exemple.ci' && !('pass' in r.json.account) && !('hash' in r.json.account), 'inscription A ok, e-mail normalisé, pas de hash renvoyé');
  ok(/nf_session=/.test(r.setCookie) && /HttpOnly/.test(r.setCookie) && /SameSite=Lax/.test(r.setCookie), 'cookie HttpOnly SameSite=Lax : ' + r.setCookie.replace(/=[^;]+/, '=…'));
  r = await B.req('POST', '/api/signup', { email: 'a@exemple.ci', password: 'motdepasse1', name: 'beta' });
  ok(r.status === 409 && r.json.error === 'email_taken', 'e-mail déjà pris → 409');
  r = await B.req('POST', '/api/signup', { email: 'b@exemple.ci', password: 'motdepasse1', name: 'alpha' });
  ok(r.status === 409 && r.json.error === 'name_taken', 'nom déjà pris → 409');
  r = await B.req('POST', '/api/signup', { email: 'b@exemple.ci', password: 'motdepasse2', name: 'beta', settings: { market: 'MA', currency: 'MAD' } });
  ok(r.status === 200, 'inscription B ok');
  r = await anon.req('GET', '/api/available?email=a@exemple.ci&name=gamma');
  ok(r.json.emailTaken === true && r.json.nameTaken === false, 'available : e-mail pris, nom libre');
  r = await anon.req('GET', '/api/health');
  ok(r.json.empty === false, 'health.empty=false après inscription');

  // --- Données
  r = await anon.req('GET', '/api/data');
  ok(r.status === 401, 'données sans session → 401');
  r = await A.req('GET', '/api/data');
  ok(r.status === 200 && r.json.settings.market === 'SN' && Object.keys(r.json.documents).length === 0, 'A : paramètres Sénégal, aucun document');
  r = await A.req('PUT', '/api/c/documents/doc12345', doc('doc12345', 'FA-1'));
  ok(r.status === 200, 'A : PUT document');
  r = await A.req('PUT', '/api/c/documents/doc99999', doc('doc12345', 'FA-X'));
  ok(r.status === 400, 'identifiant incohérent refusé');
  r = await A.req('PUT', '/api/c/secrets/abcd1234', { id: 'abcd1234' });
  ok(r.status === 404, 'collection inconnue → 404');
  r = await A.req('POST', '/api/c/contacts', { items: [{ id: 'ct000001', name: 'Client 1' }, { id: 'ct000002', name: 'Client 2' }] });
  ok(r.status === 200, 'A : écriture groupée de 2 contacts');
  r = await A.req('PUT', '/api/settings', { market: 'SN', currency: 'XOF', company: { name: 'Alpha SARL' } });
  ok(r.status === 200, 'A : PUT settings');
  r = await B.req('PUT', '/api/c/documents/docBBBB1', doc('docBBBB1', 'FA-B1'));
  ok(r.status === 200, 'B : PUT document');
  r = await A.req('GET', '/api/data');
  ok(Object.keys(r.json.documents).join() === 'doc12345' && Object.keys(r.json.contacts).length === 2 && r.json.settings.company.name === 'Alpha SARL', 'A ne voit que ses données');
  r = await B.req('GET', '/api/data');
  ok(Object.keys(r.json.documents).join() === 'docBBBB1' && Object.keys(r.json.contacts).length === 0 && r.json.settings.market === 'MA', 'B ne voit que ses données (isolation)');
  r = await B.req('DELETE', '/api/c/documents/doc12345');
  r = await A.req('GET', '/api/data');
  ok(r.json.documents.doc12345, 'B ne peut pas supprimer le document de A');
  r = await A.req('POST', '/api/c/contacts/delete', { ids: ['ct000001'] });
  r = await A.req('GET', '/api/data');
  ok(Object.keys(r.json.contacts).join() === 'ct000002', 'suppression groupée ok');

  // --- Compte
  r = await A.req('PATCH', '/api/account', { name: 'beta' });
  ok(r.status === 409 && r.json.error === 'name_taken', 'PATCH nom pris → 409');
  r = await A.req('PATCH', '/api/account', { email: 'b@exemple.ci' });
  ok(r.status === 409 && r.json.error === 'email_taken', 'PATCH e-mail pris → 409');
  r = await A.req('PATCH', '/api/account', { name: 'alpha-sarl', email: 'alpha@exemple.ci' });
  ok(r.status === 200 && r.json.account.name === 'alpha-sarl', 'PATCH ok');
  r = await A.req('POST', '/api/check-password', { password: 'faux' });
  ok(r.json.ok === false, 'check-password faux');
  r = await A.req('POST', '/api/check-password', { password: 'motdepasse1' });
  ok(r.json.ok === true, 'check-password bon');
  const A2 = new Client();
  r = await A2.req('POST', '/api/login', { email: 'alpha@exemple.ci', password: 'motdepasse1', remember: true });
  ok(r.status === 200, 'A2 (2e appareil) connecté avec le nouvel e-mail');
  r = await A.req('POST', '/api/password', { old: 'faux', password: 'nouveaumdp1' });
  ok(r.status === 403, 'changement de mot de passe avec mauvais ancien → 403');
  r = await A.req('POST', '/api/password', { old: 'motdepasse1', password: 'nouveaumdp1' });
  ok(r.status === 200, 'changement de mot de passe ok');
  r = await A2.req('GET', '/api/session');
  ok(r.status === 200 && r.json.account === null, 'les autres appareils sont déconnectés après changement de mot de passe');
  r = await A.req('GET', '/api/session');
  ok(r.status === 200 && r.json.account?.name === 'alpha-sarl', "l'appareil courant reste connecté");

  // --- Connexion / déconnexion
  const C = new Client();
  r = await C.req('POST', '/api/login', { email: 'alpha@exemple.ci', password: 'motdepasse1' });
  ok(r.status === 401 && r.json.error === 'bad_credentials', 'ancien mot de passe refusé');
  r = await C.req('POST', '/api/login', { email: 'inconnu@exemple.ci', password: 'x' });
  ok(r.status === 401 && r.json.message === 'Adresse e-mail ou mot de passe incorrect.', 'compte inconnu : même message');
  r = await C.req('POST', '/api/login', { email: 'alpha@exemple.ci', password: 'nouveaumdp1', remember: false });
  ok(r.status === 200 && !/Max-Age/.test(r.setCookie), 'connexion sans « rester connecté » : cookie de session (sans Max-Age)');
  r = await C.req('POST', '/api/logout', {});
  ok(r.status === 200, 'déconnexion');
  r = await C.req('GET', '/api/session');
  ok(r.status === 200 && r.json.account === null, 'session invalide après déconnexion');
  r = await C.req('GET', '/api/data');
  ok(r.status === 401, 'données refusées après déconnexion');
  const stale = new Client(); stale.cookie = 'nf_session=abcdef';
  r = await stale.req('GET', '/api/data');
  ok(r.status === 401, 'faux cookie → 401');

  // --- Limitation des tentatives
  const L = new Client(); let last;
  for (let i = 0; i < 12; i++) last = await L.req('POST', '/api/login', { email: 'alpha@exemple.ci', password: 'faux' + i });
  ok(last.status === 429, 'limitation des tentatives de connexion (429) → ' + last.status);
  r = await C.req('POST', '/api/login', { email: 'alpha@exemple.ci', password: 'nouveaumdp1' });
  ok(r.status === 429, "même une bonne tentative est bloquée pendant la limitation (par IP + e-mail) → " + r.status);

  // --- Fichiers statiques
  for (const [p, want] of [['/', 200], ['/index.html', 200], ['/js/app.js', 200], ['/css/app.css', 200], ['/vendor/html2pdf.bundle.min.js', 200], ['/server/server.js', 404], ['/server/data/nosfacture.db', 404], ['/%2e%2e/etc/passwd', 404], ['/js/../server/server.js', 404], ['/js', 404], ['/nope.txt', 404]]) {
    const x = await fetch(BASE + p, { redirect: 'manual' });
    // Cloudflare redirige /index.html vers / (URL propre) : c'est normal
    ok(x.status === want || (process.env.TEST_BASE && p === '/index.html' && x.status === 307 && x.headers.get('location') === '/'), 'GET ' + p + ' → ' + x.status + ' (attendu ' + want + ')');
  }
  const home = await fetch(BASE + '/');
  ok(/Content-Security-Policy/i.test([...home.headers.keys()].join()) && home.headers.get('x-content-type-options') === 'nosniff', 'en-têtes de sécurité sur la page');
  r = await fetch(BASE + '/api/health', { method: 'POST', headers: { 'X-Requested-With': 'nosfacture' } });
  ok(r.status === 404, 'POST /api/health → 404');
  r = await fetch(BASE + '/index.html', { method: 'POST' });
  ok(r.status === 405, 'POST sur un fichier statique → 405');

  // --- Suppression du compte
  r = await B.req('DELETE', '/api/account');
  ok(r.status === 200, 'B supprime son compte');
  r = await B.req('GET', '/api/session');
  ok(r.status === 200 && r.json.account === null, 'B : session supprimée avec le compte');
  r = await anon.req('GET', '/api/available?email=b@exemple.ci');
  ok(r.json.emailTaken === false, 'e-mail de B de nouveau libre');

  // --- Équipe : propriétaire, administrateur, éditeur, lecteur
  const O = new Client(), AD = new Client(), ED = new Client(), VW = new Client(), ED2 = new Client();
  r = await O.req('POST', '/api/signup', { email: 'patron@exemple.ci', password: 'motdepasse1', name: 'equipe-co' });
  ok(r.status === 200 && r.json.account.role === 'owner', 'propriétaire : rôle owner');
  r = await O.req('POST', '/api/members', { name: 'Awa', email: 'awa@exemple.ci', password: 'motdepasse1', role: 'admin' });
  ok(r.status === 200 && r.json.member.role === 'admin', 'le propriétaire crée un administrateur');
  const admId = r.json.member.id;
  r = await O.req('POST', '/api/members', { name: 'Eric', email: 'eric@exemple.ci', password: 'motdepasse1', role: 'editor' });
  ok(r.status === 200, 'le propriétaire crée un éditeur'); const edId = r.json.member.id;
  r = await O.req('POST', '/api/members', { name: 'Luc', email: 'luc@exemple.ci', password: 'motdepasse1', role: 'viewer' });
  ok(r.status === 200, 'le propriétaire crée un lecteur'); const vwId = r.json.member.id;
  r = await O.req('POST', '/api/members', { name: 'Doublon', email: 'luc@exemple.ci', password: 'motdepasse1', role: 'viewer' });
  ok(r.status === 409, "e-mail d'un collaborateur déjà pris → " + r.status);
  r = await anon.req('POST', '/api/signup', { email: 'luc@exemple.ci', password: 'motdepasse1', name: 'luc-co' });
  ok(r.status === 409, "inscription refusée avec l'e-mail d'un collaborateur → " + r.status);
  r = await O.req('POST', '/api/members', { name: 'X', email: 'x@exemple.ci', password: 'court', role: 'viewer' });
  ok(r.status === 400, 'mot de passe trop court refusé');
  r = await O.req('POST', '/api/members', { name: 'X', email: 'x@exemple.ci', password: 'motdepasse1', role: 'root' });
  ok(r.status === 400, 'rôle inconnu refusé');
  r = await AD.req('POST', '/api/login', { email: 'awa@exemple.ci', password: 'motdepasse1' });
  ok(r.status === 200 && r.json.account.role === 'admin' && r.json.account.name === 'equipe-co', "l'administrateur se connecte sur le compte du propriétaire");
  r = await ED.req('POST', '/api/login', { email: 'eric@exemple.ci', password: 'motdepasse1' });
  ok(r.status === 200 && r.json.account.role === 'editor', "l'éditeur se connecte");
  r = await VW.req('POST', '/api/login', { email: 'luc@exemple.ci', password: 'motdepasse1' });
  ok(r.status === 200 && r.json.account.role === 'viewer', 'le lecteur se connecte');
  r = await VW.req('GET', '/api/session'); ok(r.json.account.role === 'viewer' && r.json.account.memberName === 'Luc', 'la session indique le rôle et le nom');
  // Écriture
  r = await ED.req('PUT', '/api/c/documents/doc-equipe-1', doc('doc-equipe-1', 'FA-1')); ok(r.status === 200, "l'éditeur crée un document");
  r = await VW.req('PUT', '/api/c/documents/doc-equipe-2', doc('doc-equipe-2', 'FA-2')); ok(r.status === 403, 'le lecteur ne peut pas écrire → ' + r.status);
  // Comptable : lit tout, gère les dépenses, ne touche ni aux documents ni aux contacts
  r = await O.req('POST', '/api/members', { name: 'Cora', email: 'cora@exemple.ci', password: 'motdepasse1', role: 'accountant' });
  ok(r.status === 200 && r.json.member.role === 'accountant', 'le propriétaire crée un comptable');
  const AC = new Client();
  {
    r = await AC.req('POST', '/api/login', { email: 'cora@exemple.ci', password: 'motdepasse1' }); ok(r.status === 200 && r.json.account.role === 'accountant', 'le comptable se connecte');
    r = await AC.req('PUT', '/api/c/expenses/dep-compta-1', { id: 'dep-compta-1', amount: 5000 }); ok(r.status === 200, 'le comptable enregistre une dépense → ' + r.status);
    r = await AC.req('PUT', '/api/c/documents/doc-compta-1', doc('doc-compta-1', 'FA-C')); ok(r.status === 403, 'le comptable ne peut pas écrire un document → ' + r.status);
    r = await AC.req('PUT', '/api/c/contacts/ctc-compta-1', { id: 'ctc-compta-1', name: 'X' }); ok(r.status === 403, 'le comptable ne peut pas écrire un contact → ' + r.status);
    r = await AC.req('GET', '/api/data'); ok(r.status === 200 && r.json.expenses['dep-compta-1'], 'le comptable lit les données et sa dépense');
    r = await AC.req('DELETE', '/api/c/expenses/dep-compta-1'); ok(r.status === 200, 'le comptable supprime une dépense');
    r = await AC.req('POST', '/api/c/documents/delete', { ids: ['doc-equipe-1'] }); ok(r.status === 403, 'le comptable ne supprime pas de documents → ' + r.status);
  }
  r = await VW.req('DELETE', '/api/c/documents/doc-equipe-1'); ok(r.status === 403, 'le lecteur ne peut pas supprimer');
  r = await VW.req('POST', '/api/c/documents/delete', { ids: ['doc-equipe-1'] }); ok(r.status === 403, 'le lecteur ne peut pas supprimer en groupe');
  r = await VW.req('POST', '/api/c/documents', { items: [doc('doc-equipe-3', 'FA-3')] }); ok(r.status === 403, "le lecteur ne peut pas écrire en groupe");
  r = await VW.req('GET', '/api/data'); ok(r.status === 200 && r.json.documents['doc-equipe-1'], 'le lecteur voit les documents du compte');
  r = await VW.req('POST', '/api/send-email', { to: 'a@b.ci', subject: 's', text: 't' }); ok(r.status === 403, "le lecteur ne peut pas envoyer d'e-mail");
  r = await ED.req('PUT', '/api/settings', { x: 1 }); ok(r.status === 403, "l'éditeur ne peut pas modifier les paramètres");
  r = await AD.req('PUT', '/api/settings', { company: { name: 'Equipe Co' } }); ok(r.status === 200, "l'administrateur modifie les paramètres");
  r = await ED.req('GET', '/api/members'); ok(r.status === 403, "l'éditeur ne voit pas l'équipe");
  r = await ED.req('PATCH', '/api/account', { name: 'pirate' }); ok(r.status === 403, "l'éditeur ne modifie pas le compte");
  r = await AD.req('PATCH', '/api/account', { name: 'pirate' }); ok(r.status === 403, "l'administrateur ne modifie pas le compte du propriétaire");
  r = await AD.req('DELETE', '/api/account'); ok(r.status === 403, "l'administrateur ne supprime pas le compte");
  // Gestion de l'équipe
  r = await AD.req('GET', '/api/members'); ok(r.status === 200 && r.json.members.length === 4, "l'administrateur voit les 4 collaborateurs (dont le comptable)");
  r = await AD.req('POST', '/api/members', { name: 'Autre', email: 'autre@exemple.ci', password: 'motdepasse1', role: 'admin' }); ok(r.status === 403, "l'administrateur ne nomme pas d'administrateur");
  r = await AD.req('PATCH', '/api/members/' + admId, { role: 'viewer' }); ok(r.status === 403, "l'administrateur ne modifie pas un administrateur");
  r = await AD.req('PATCH', '/api/members/' + vwId, { role: 'editor' }); ok(r.status === 200 && r.json.member.role === 'editor', "l'administrateur change un rôle");
  r = await VW.req('PUT', '/api/c/documents/doc-equipe-2', doc('doc-equipe-2', 'FA-2')); ok(r.status === 200, 'le droit du rôle suit immédiatement le changement');
  r = await AD.req('PATCH', '/api/members/' + vwId, { role: 'viewer' }); ok(r.status === 200, 'retour en lecteur');
  r = await B.req('GET', '/api/members'); ok(r.status === 403 || r.status === 401, "un autre compte n'a pas accès à l'équipe");
  const B2 = new Client(); await B2.req('POST', '/api/signup', { email: 'autre-patron@exemple.ci', password: 'motdepasse1', name: 'autre-co' });
  r = await B2.req('PATCH', '/api/members/' + edId, { role: 'viewer' }); ok(r.status === 404, "un autre propriétaire ne touche pas à mes collaborateurs → " + r.status);
  r = await B2.req('GET', '/api/data'); ok(!r.json.documents['doc-equipe-1'], "les données restent isolées entre comptes");
  // Mot de passe réinitialisé : l'ancienne session est coupée
  r = await O.req('PATCH', '/api/members/' + edId, { password: 'nouveaumdp99' }); ok(r.status === 200, 'le propriétaire réinitialise un mot de passe');
  r = await ED.req('GET', '/api/data'); ok(r.status === 401, "l'ancienne session du collaborateur est fermée → " + r.status);
  r = await ED2.req('POST', '/api/login', { email: 'eric@exemple.ci', password: 'motdepasse1' }); ok(r.status === 401, "l'ancien mot de passe ne marche plus");
  r = await ED2.req('POST', '/api/login', { email: 'eric@exemple.ci', password: 'nouveaumdp99' }); ok(r.status === 200, 'le nouveau mot de passe marche');
  // Un collaborateur change son propre mot de passe
  r = await ED2.req('POST', '/api/password', { old: 'nouveaumdp99', password: 'encoreunautre1' }); ok(r.status === 200, 'un collaborateur change son mot de passe');
  r = await anon.req('POST', '/api/login', { email: 'eric@exemple.ci', password: 'encoreunautre1' }); ok(r.status === 200, 'connexion avec le mot de passe modifié');
  // Retrait
  r = await O.req('DELETE', '/api/members/' + vwId); ok(r.status === 200, 'le propriétaire retire un collaborateur');
  r = await VW.req('GET', '/api/data'); ok(r.status === 401, 'sa session est coupée immédiatement');
  r = await new Client().req('POST', '/api/login', { email: 'luc@exemple.ci', password: 'motdepasse1' }); ok(r.status === 401, 'il ne peut plus se connecter');
  r = await O.req('GET', '/api/members'); ok(r.json.members.length === 3, "il reste 3 collaborateurs");

  // ---- Plusieurs sociétés sous un même compte
  const MC = new Client(); await MC.req('POST', '/api/signup', { email: 'multi@exemple.ci', password: 'motdepasse1', name: 'societe-un', settings: { market: 'CI', currency: 'XOF', company: { name: 'Société Un' } } });
  await MC.req('PUT', '/api/c/documents/doc-un', { id: 'doc-un', number: 'FA-1' });
  r = await MC.req('GET', '/api/companies'); ok(r.status === 200 && r.json.companies.length === 1 && r.json.companies[0].main, 'une seule société au départ');
  r = await MC.req('POST', '/api/companies', { name: 'societe-deux', settings: { market: 'CI', currency: 'XOF', company: { name: 'Société Deux' } } }); ok(r.status === 200, 'création de la société 2 → ' + r.status);
  const co2 = r.json.company.id;
  r = await MC.req('POST', '/api/companies', { name: 'societe-deux' }); ok(r.status === 409, 'nom déjà pris refusé');
  r = await MC.req('POST', '/api/companies', { name: 'Mauvais Nom!' }); ok(r.status === 400, 'nom invalide refusé');
  r = await MC.req('POST', '/api/companies/switch', { id: co2 }); ok(r.status === 200 && r.json.account.parentId, 'passage à la société 2');
  r = await MC.req('GET', '/api/data'); ok(!r.json.documents['doc-un'] && r.json.settings.company.name === 'Société Deux', 'société 2 : données séparées');
  await MC.req('PUT', '/api/c/documents/doc-deux', { id: 'doc-deux', number: 'FA-2' });
  r = await MC.req('GET', '/api/session'); ok(r.json.account.email === 'multi@exemple.ci', "la société 2 garde l'adresse e-mail du compte principal");
  r = await MC.req('GET', '/api/companies'); ok(r.json.companies.length === 2 && r.json.companies.find(c => c.current).id === co2, 'liste depuis la société 2');
  const main = r.json.companies.find(c => c.main).id;
  r = await MC.req('POST', '/api/companies/switch', { id: main }); ok(r.status === 200, 'retour à la société principale');
  r = await MC.req('GET', '/api/data'); ok(r.json.documents['doc-un'] && !r.json.documents['doc-deux'], 'société 1 : ses seules données');
  r = await B2.req('POST', '/api/companies/switch', { id: co2 }); ok(r.status === 404, "un autre compte ne peut pas ouvrir ma société → " + r.status);
  r = await MC.req('POST', '/api/password', { old: 'motdepasse1', password: 'nouveaumdp88' }); ok(r.status === 200, 'changement du mot de passe du compte');
  r = await new Client().req('POST', '/api/login', { email: 'multi@exemple.ci', password: 'nouveaumdp88' }); ok(r.status === 200 && !r.json.account.parentId, 'connexion = société principale');
  r = await MC.req('POST', '/api/companies/switch', { id: co2 }); r = await MC.req('POST', '/api/check-password', { password: 'nouveaumdp88' }); ok(r.json.ok === true, 'le mot de passe est vérifié sur le compte principal depuis une société');
  r = await MC.req('DELETE', '/api/account'); ok(r.status === 200, 'suppression de la société 2');
  r = await new Client().req('POST', '/api/login', { email: 'multi@exemple.ci', password: 'nouveaumdp88' }); ok(r.status === 200, 'le compte principal existe toujours');
  // Fichiers joints : un document de 2 Mo est accepté, au-delà de 3,2 Mo il est refusé
  const PJ = new Client(); await PJ.req('POST', '/api/signup', { email: 'pj@exemple.ci', password: 'motdepasse1', name: 'pj-test' });
  r = await PJ.req('PUT', '/api/c/documents/doc-pj', { id: 'doc-pj', number: 'PJ', attachments: [{ id: 'f1', name: 'a.pdf', data: 'x'.repeat(2e6) }] }); ok(r.status === 200, 'document avec 2 Mo de pièces jointes accepté → ' + r.status);
  let refused = false; try { r = await PJ.req('PUT', '/api/c/documents/doc-pj2', { id: 'doc-pj2', number: 'PJ', attachments: [{ id: 'f1', data: 'x'.repeat(3.5e6) }] }); refused = r.status === 413; } catch (e) { refused = true; } ok(refused, 'document de 3,5 Mo refusé');
  console.log(fails ? '\n' + fails + ' ÉCHEC(S)' : '\nTOUT EST OK');
}

// ---- lancement du serveur de test
const freePort = () => new Promise(res => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
async function main() {
  // TEST_BASE=http://127.0.0.1:8788 : teste un serveur déjà lancé (par ex. le Worker Cloudflare en local) au lieu du serveur Node
  if (process.env.TEST_BASE) {
    BASE = process.env.TEST_BASE;
    for (let i = 0; i < 100; i++) { try { if ((await fetch(BASE + '/api/health')).ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 200)); }
    await run(); process.exit(fails ? 1 : 0);
  }
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nosfacture-test-'));
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, ALLOW_SIGNUP: '1', MAX_ACCOUNTS: '0', TRUST_PROXY: '0' }, stdio: ['ignore', 'ignore', 'inherit'] });
  BASE = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + '/api/health')).ok) break; } catch (e) { } await new Promise(r => setTimeout(r, 100)); }
  try { await run(); } finally { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  process.exit(fails ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
