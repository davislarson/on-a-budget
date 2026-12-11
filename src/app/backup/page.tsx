import path from "node:path";
import { connection } from "next/server";
import { BackUpNowButton } from "@/components/backup-controls";
import { BACKUP_DIR, DB_PATH } from "@/db";
import { KEEP_BACKUPS, listBackups, type BackupFile } from "@/db/backup";

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatWhen(date: Date) {
  return date.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Paths are shown relative to the project folder when they're inside it.
function displayPath(file: string) {
  const relative = path.relative(process.cwd(), file);
  return relative.startsWith("..") ? file : relative;
}

export default async function BackupPage() {
  await connection();
  const backups = listBackups(BACKUP_DIR);
  const dbFile = displayPath(DB_PATH);
  const dbName = path.basename(DB_PATH);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Backup and export</h1>

      <section className="card flex flex-col gap-4 p-5">
        <div>
          <h2 className="font-semibold">Download your data</h2>
          <p className="mt-1 text-sm text-muted">
            Keep a copy somewhere other than this computer, like an external drive.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a className="btn btn-primary" href="/backup/download" download>
            Download the database
          </a>
          <a className="btn btn-secondary" href="/backup/transactions-csv" download>
            Export transactions to CSV
          </a>
        </div>
        <p className="text-sm text-muted">
          The database has everything: accounts, categories, rules, and transactions. The CSV has
          just the transactions, for a spreadsheet.
        </p>
      </section>

      <section className="card flex flex-col gap-4 p-5">
        <div>
          <h2 className="font-semibold">Backups on this computer</h2>
          <p className="mt-1 text-sm text-muted">
            A copy is saved automatically the first time the app starts each day, in{" "}
            <code className="font-mono text-xs">{displayPath(BACKUP_DIR)}</code>. The newest{" "}
            {KEEP_BACKUPS} automatic and {KEEP_BACKUPS} manual backups are kept.
          </p>
        </div>
        <BackUpNowButton />
        {backups.length === 0 ? (
          <p className="text-sm text-muted">No backups yet.</p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {backups.map((backup) => (
              <BackupRow key={backup.name} backup={backup} />
            ))}
          </ul>
        )}
      </section>

      <section className="card flex flex-col gap-2 p-5 text-sm">
        <h2 className="font-semibold">Restoring a backup</h2>
        <ol className="ml-5 list-decimal space-y-1 text-muted">
          <li>Stop the app.</li>
          <li>
            Delete <code className="font-mono text-xs">{dbName}-wal</code> and{" "}
            <code className="font-mono text-xs">{dbName}-shm</code> next to{" "}
            <code className="font-mono text-xs">{dbFile}</code>, if they exist. Leftover ones can
            damage the restored copy.
          </li>
          <li>
            Replace <code className="font-mono text-xs">{dbFile}</code> with the backup, renamed to{" "}
            <code className="font-mono text-xs">{dbName}</code>.
          </li>
          <li>Start the app again.</li>
        </ol>
      </section>
    </div>
  );
}

function BackupRow({ backup }: { backup: BackupFile }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <p className="text-sm font-medium">{formatWhen(backup.createdAt)}</p>
        <p className="text-xs text-muted">
          {backup.kind === "auto" ? "Automatic" : "Manual"} · {formatSize(backup.sizeBytes)}
        </p>
      </div>
      <a className="btn btn-secondary" href={`/backup/files/${backup.name}`} download>
        Download
      </a>
    </li>
  );
}
