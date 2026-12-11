import { connection } from "next/server";
import { todayIso } from "@/lib/dates";
import { listTransactionsForExport, transactionsToCsv } from "@/lib/export";

export async function GET() {
  await connection();
  const csv = transactionsToCsv(listTransactionsForExport());
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transactions-${todayIso()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
