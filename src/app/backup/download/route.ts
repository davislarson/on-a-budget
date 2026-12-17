import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { connection } from "next/server";
import { db } from "@/db";
import { snapshotTo } from "@/db/backup";
import { todayIso } from "@/lib/dates";

// A fresh copy of the whole database, made now, as a download.
export async function GET() {
  await connection();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "budget-export-"));
  try {
    const file = path.join(dir, "budget.sqlite");
    snapshotTo(db.$client, file);
    const bytes = fs.readFileSync(file);
    return new Response(bytes, {
      headers: {
        "Content-Type": "application/vnd.sqlite3",
        "Content-Disposition": `attachment; filename="budget-${todayIso()}.sqlite"`,
        "Cache-Control": "no-store",
      },
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
