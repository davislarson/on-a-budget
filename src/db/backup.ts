import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";

// Copies of the database live next to it, in backups/<database name>/, e.g.
// data/backups/budget/auto-2026-12-11_093012.sqlite. Automatic copies are made
// once a day when the app starts; manual ones when you ask. The newest
// KEEP_BACKUPS of each kind are kept.

export const KEEP_BACKUPS = 10;

export type BackupKind = "auto" | "manual";

export type BackupFile = {
  name: string;
  kind: BackupKind;
  createdAt: Date;
  sizeBytes: number;
};

const NAME_PATTERN = /^(auto|manual)-(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})\.sqlite$/;

export function backupDirFor(dbPath: string): string {
  const base = path.basename(dbPath, path.extname(dbPath));
  return path.join(path.dirname(dbPath), "backups", base);
}

export function isBackupName(name: string): boolean {
  return NAME_PATTERN.test(name);
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

// Local time, so the names match the clock on the wall.
function localDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function backupName(kind: BackupKind, now: Date) {
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${kind}-${localDate(now)}_${time}.sqlite`;
}

function parseName(name: string): { kind: BackupKind; createdAt: Date } | null {
  const match = NAME_PATTERN.exec(name);
  if (!match) return null;
  const [, kind, year, month, day, hours, minutes, seconds] = match;
  return {
    kind: kind as BackupKind,
    createdAt: new Date(+year, +month - 1, +day, +hours, +minutes, +seconds),
  };
}

// Newest first.
export function listBackups(dir: string): BackupFile[] {
  if (!fs.existsSync(dir)) return [];
  const files: BackupFile[] = [];
  for (const name of fs.readdirSync(dir)) {
    const parsed = parseName(name);
    if (!parsed) continue;
    files.push({ name, ...parsed, sizeBytes: fs.statSync(path.join(dir, name)).size });
  }
  return files.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.name.localeCompare(a.name));
}

// Writes a consistent, compacted copy of the open database to `dest`, which
// must not exist yet. VACUUM INTO includes changes still in the WAL file.
export function snapshotTo(sqlite: Database.Database, dest: string) {
  sqlite.prepare("VACUUM INTO ?").run(dest);
}

export function createBackup(
  sqlite: Database.Database,
  dir: string,
  kind: BackupKind,
  now = new Date(),
): BackupFile {
  fs.mkdirSync(dir, { recursive: true });
  const name = backupName(kind, now);
  const dest = path.join(dir, name);
  if (!fs.existsSync(dest)) {
    // Write under a temporary name first so a half-written copy is never listed.
    const partial = `${dest}.${process.pid}.partial`;
    fs.rmSync(partial, { force: true });
    try {
      snapshotTo(sqlite, partial);
      fs.renameSync(partial, dest);
    } catch (error) {
      fs.rmSync(partial, { force: true });
      throw error;
    }
  }
  pruneBackups(dir, kind);
  return { name, kind, createdAt: parseName(name)!.createdAt, sizeBytes: fs.statSync(dest).size };
}

export function pruneBackups(dir: string, kind: BackupKind, keep = KEEP_BACKUPS) {
  const old = listBackups(dir)
    .filter((file) => file.kind === kind)
    .slice(keep);
  for (const file of old) fs.rmSync(path.join(dir, file.name), { force: true });
}

// Makes the day's automatic copy if there isn't one yet. Returns the new
// backup, or null when today's already exists.
export function dailyBackup(sqlite: Database.Database, dir: string, now = new Date()): BackupFile | null {
  const today = localDate(now);
  const hasToday = listBackups(dir).some(
    (file) => file.kind === "auto" && localDate(file.createdAt) === today,
  );
  if (hasToday) return null;
  return createBackup(sqlite, dir, "auto", now);
}
