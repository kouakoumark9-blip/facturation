'use strict';
/* Base de données : un fichier SQLite (nosfacture.db) dans DATA_DIR, créé avec ses tables si besoin. */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const openDb = dataDir => {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'nosfacture.db'));
  db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL UNIQUE,
    pass TEXT NOT NULL, referral TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pass TEXT NOT NULL, role TEXT NOT NULL, created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS settings (
    account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, json TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS records (
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    col TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, updated_at INTEGER NOT NULL,
    PRIMARY KEY (account_id, col, id)
  );
`);
  // Bases créées avant les membres d'équipe : ajoute la colonne member_id aux sessions
  if (!db.prepare('PRAGMA table_info(sessions)').all().some(c => c.name === 'member_id')) db.exec('ALTER TABLE sessions ADD COLUMN member_id TEXT');
  // Bases créées avant les sociétés multiples : colonne parent_id (société rattachée à un compte principal)
  if (!db.prepare('PRAGMA table_info(accounts)').all().some(c => c.name === 'parent_id')) db.exec('ALTER TABLE accounts ADD COLUMN parent_id TEXT');
  db.exec('PRAGMA busy_timeout = 5000');
  return db;
};

module.exports = { openDb };
