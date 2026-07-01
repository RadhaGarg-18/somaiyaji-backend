// Uses Node's built-in SQLite (node:sqlite, stable since Node 22.5) so there is
// no native module to compile — works out of the box on Windows/Mac/Linux with
// nothing but a plain `npm install`.
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'somaiyaji.db');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Apply schema on boot (idempotent — uses IF NOT EXISTS everywhere)
const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

module.exports = db;
