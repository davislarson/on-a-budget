import fs from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { BACKUP_DIR } from "@/db";
import { isBackupName } from "@/db/backup";

// Downloads one of the saved backups. Only names that look like a backup are
// served, so this can't be used to read other files.
export async function GET(_request: Request, ctx: RouteContext<"/backup/files/[name]">) {
  await connection();
  const { name } = await ctx.params;
  const file = path.join(BACKUP_DIR, name);
  if (!isBackupName(name) || !fs.existsSync(file)) {
    return new Response("That backup doesn't exist.", { status: 404 });
  }
  return new Response(fs.readFileSync(file), {
    headers: {
      "Content-Type": "application/vnd.sqlite3",
      "Content-Disposition": `attachment; filename="budget-${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
