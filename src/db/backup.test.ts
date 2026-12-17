import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backupDirFor,
  createBackup,
  dailyBackup,
  isBackupName,
  KEEP_BACKUPS,
  listBackups,
} from "./backup";

// Every test uses a throwaway database in a temporary folder.
let directory: string;
let sqlite: Database.Database;
let backupDir: string;

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "budget-backup-test-"));
  const dbPath = path.join(directory, "budget.sqlite");
  sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.exec("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)");
  sqlite.prepare("INSERT INTO notes (text) VALUES (?)").run("first");
  backupDir = backupDirFor(dbPath);
});

afterEach(() => {
  sqlite.close();
  fs.rmSync(directory, { recursive: true, force: true });
});

function at(day: number, hour = 9, minute = 0, second = 0) {
  return new Date(2026, 11, day, hour, minute, second);
}

function readNotes(file: string) {
  const copy = new Database(file, { readonly: true });
  try {
    return copy.prepare("SELECT text FROM notes ORDER BY id").pluck().all();
  } finally {
    copy.close();
  }
}

describe("backupDirFor", () => {
  it("puts backups in a folder named after the database, next to it", () => {
    expect(backupDirFor("/x/data/test-budget.sqlite")).toBe("/x/data/backups/test-budget");
  });
});

describe("isBackupName", () => {
  it("accepts backup names and refuses anything else", () => {
    expect(isBackupName("auto-2026-12-11_093012.sqlite")).toBe(true);
    expect(isBackupName("manual-2026-12-11_093012.sqlite")).toBe(true);
    expect(isBackupName("../budget.sqlite")).toBe(false);
    expect(isBackupName("auto-2026-12-11_093012.sqlite.123.partial")).toBe(false);
    expect(isBackupName("auto-2026-12-11_093012.sqlite/../../x")).toBe(false);
  });
});

describe("createBackup", () => {
  it("writes a readable copy that includes changes still in the WAL file", () => {
    sqlite.prepare("INSERT INTO notes (text) VALUES (?)").run("second");
    const backup = createBackup(sqlite, backupDir, "manual", at(11, 9, 30, 12));
    expect(backup.name).toBe("manual-2026-12-11_093012.sqlite");
    expect(readNotes(path.join(backupDir, backup.name))).toEqual(["first", "second"]);
  });

  it("reuses a backup made in the same second instead of failing", () => {
    createBackup(sqlite, backupDir, "manual", at(11));
    createBackup(sqlite, backupDir, "manual", at(11));
    expect(listBackups(backupDir)).toHaveLength(1);
  });

  it("keeps only the newest of each kind, without touching the other kind", () => {
    createBackup(sqlite, backupDir, "manual", at(1));
    for (let day = 2; day <= KEEP_BACKUPS + 3; day++) {
      createBackup(sqlite, backupDir, "auto", at(day));
    }
    const backups = listBackups(backupDir);
    const autos = backups.filter((file) => file.kind === "auto");
    expect(autos).toHaveLength(KEEP_BACKUPS);
    expect(autos[0].createdAt).toEqual(at(KEEP_BACKUPS + 3));
    expect(autos.at(-1)!.createdAt).toEqual(at(4));
    expect(backups.filter((file) => file.kind === "manual")).toHaveLength(1);
  });

  it("leaves no partial file behind when the copy fails", () => {
    sqlite.close();
    expect(() => createBackup(sqlite, backupDir, "manual", at(11))).toThrow();
    expect(fs.readdirSync(backupDir)).toEqual([]);
    sqlite = new Database(":memory:"); // so afterEach can close it
  });
});

describe("dailyBackup", () => {
  it("makes one automatic backup a day", () => {
    expect(dailyBackup(sqlite, backupDir, at(11, 8))).not.toBeNull();
    expect(dailyBackup(sqlite, backupDir, at(11, 20))).toBeNull();
    expect(dailyBackup(sqlite, backupDir, at(12, 7))).not.toBeNull();
    expect(listBackups(backupDir).map((file) => file.name)).toEqual([
      "auto-2026-12-12_070000.sqlite",
      "auto-2026-12-11_080000.sqlite",
    ]);
  });

  it("isn't satisfied by a manual backup from the same day", () => {
    createBackup(sqlite, backupDir, "manual", at(11, 8));
    expect(dailyBackup(sqlite, backupDir, at(11, 9))).not.toBeNull();
  });
});

describe("listBackups", () => {
  it("is empty when the folder doesn't exist", () => {
    expect(listBackups(path.join(directory, "missing"))).toEqual([]);
  });

  it("ignores files that aren't backups", () => {
    fs.mkdirSync(backupDir, { recursive: true });
    fs.writeFileSync(path.join(backupDir, "notes.txt"), "hi");
    createBackup(sqlite, backupDir, "auto", at(11));
    expect(listBackups(backupDir).map((file) => file.name)).toEqual(["auto-2026-12-11_090000.sqlite"]);
  });
});
