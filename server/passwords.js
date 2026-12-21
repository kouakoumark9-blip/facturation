'use strict';
/* Mots de passe : scrypt (intégré à Node) avec un sel aléatoire par compte. Format : scrypt$<sel>$<empreinte> */
const crypto = require('node:crypto');

const scrypt = (pw, salt) => new Promise((res, rej) =>
  crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? rej(e) : res(k)));

const hashPassword = async pw => {
  const salt = crypto.randomBytes(16);
  return 'scrypt$' + salt.toString('hex') + '$' + (await scrypt(pw, salt)).toString('hex');
};

// Même durée de calcul que le compte existe ou non (pas de fuite par le temps de réponse)
const DUMMY = hashPassword('mot-de-passe-factice-pour-le-temps-de-reponse');
const verifyPassword = async (pw, stored) => {
  const [kind, salt, hash] = String(stored || (await DUMMY)).split('$');
  if (kind !== 'scrypt') return false;
  const k = await scrypt(pw, Buffer.from(salt, 'hex'));
  const h = Buffer.from(hash, 'hex');
  return h.length === k.length && crypto.timingSafeEqual(h, k) && !!stored;
};

module.exports = { hashPassword, verifyPassword };
