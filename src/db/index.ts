import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { backupDirFor, dailyBackup } from "./backup";
import * as schema from "./schema";
import { seedCategories } from "./seed";

// BUDGET_DB_PATH points the app at a different database file, e.g. a throwaway
// one for testing, so the real data in data/budget.sqlite is never touched.
export const DB_PATH = process.env.BUDGET_DB_PATH
  ? path.resolve(process.env.BUDGET_DB_PATH)
  : path.join(process.cwd(), "data", "budget.sqlite");
const DATA_DIR = path.dirname(DB_PATH);
export const BACKUP_DIR = backupDirFor(DB_PATH);

const CREATE_SQL = `
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  institution TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  opening_balance_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  monthly_cap_cents INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS import_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER REFERENCES accounts(id),
  filename TEXT NOT NULL,
  mapped_columns TEXT NOT NULL,
  row_count INTEGER NOT NULL DEFAULT 0,
  imported_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  category_id INTEGER REFERENCES categories(id),
  date TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  payee TEXT NOT NULL DEFAULT '',
  raw_description TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  external_id TEXT,
  import_hash TEXT,
  is_transfer INTEGER NOT NULL DEFAULT 0,
  import_batch_id INTEGER REFERENCES import_batches(id)
);

CREATE TABLE IF NOT EXISTS category_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pattern TEXT NOT NULL,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS category_suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL UNIQUE REFERENCES transactions(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id),
  merchant_key TEXT NOT NULL,
  merchant_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  model TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transfer_dismissals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  out_transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  in_transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transfer_dismissals_pair
  ON transfer_dismissals(out_transaction_id, in_transaction_id);
CREATE INDEX IF NOT EXISTS idx_transfer_dismissals_in ON transfer_dismissals(in_transaction_id);
CREATE INDEX IF NOT EXISTS idx_suggestions_merchant ON category_suggestions(merchant_key);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_import_hash
  ON transactions(account_id, import_hash)
  WHERE import_hash IS NOT NULL;
`;

// Columns added after the first release; CREATE TABLE IF NOT EXISTS won't add
// them to a database that already exists.
const ADDED_COLUMNS = [
  { table: "accounts", column: "opening_balance_cents", definition: "INTEGER NOT NULL DEFAULT 0" },
  { table: "import_batches", column: "account_id", definition: "INTEGER REFERENCES accounts(id)" },
];

function addMissingColumns(sqlite: Database.Database) {
  for (const { table, column, definition } of ADDED_COLUMNS) {
    const existing = sqlite.pragma(`table_info(${table})`) as Array<{ name: string }>;
    if (!existing.some((info) => info.name === column)) {
      sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }
}

// Once a day, copy the database before anything else touches it, so a bad
// schema change or a mistake can be rolled back. A new, empty database isn't
// worth copying, and a failed copy must not stop the app from starting.
function backUpOnStart(sqlite: Database.Database) {
  try {
    const backup = dailyBackup(sqlite, BACKUP_DIR);
    if (backup) console.log(`Backed up the database to ${path.join(BACKUP_DIR, backup.name)}`);
  } catch (error) {
    console.error("Couldn't back up the database:", error);
  }
}

function createDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const isNew = !fs.existsSync(DB_PATH) || fs.statSync(DB_PATH).size === 0;
  const sqlite = new Database(DB_PATH);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  if (!isNew) backUpOnStart(sqlite);
  sqlite.exec(CREATE_SQL);
  addMissingColumns(sqlite);
  const db = drizzle(sqlite, { schema });
  seedCategories(db);
  return db;
}

const globalForDb = globalThis as unknown as {
  db?: ReturnType<typeof createDb>;
};

export const db = globalForDb.db ?? createDb();
if (process.env.NODE_ENV !== "production") {
  globalForDb.db = db;
}
