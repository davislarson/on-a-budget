import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";

export type ExportRow = {
  date: string;
  account: string;
  payee: string;
  description: string;
  category: string | null;
  amountCents: number;
  isTransfer: boolean;
  source: string;
};

export function listTransactionsForExport(): ExportRow[] {
  return db
    .select({
      date: transactions.date,
      account: accounts.name,
      payee: transactions.payee,
      description: transactions.rawDescription,
      category: categories.name,
      amountCents: transactions.amountCents,
      isTransfer: transactions.isTransfer,
      source: transactions.source,
    })
    .from(transactions)
    .innerJoin(accounts, eq(accounts.id, transactions.accountId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .orderBy(asc(transactions.date), asc(transactions.id))
    .all();
}

// Plain decimal dollars with no symbol or separators, e.g. -1234.50, built
// from integer cents so there's no floating-point rounding.
export function centsToDecimal(cents: number): string {
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rest = String(abs % 100).padStart(2, "0");
  return `${cents < 0 ? "-" : ""}${dollars}.${rest}`;
}

// Quotes a text cell when needed. Text that a spreadsheet would run as a
// formula (=, +, -, @ at the start) gets a leading apostrophe, since payees
// come from bank files.
function textCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const HEADER = ["Date", "Account", "Payee", "Description", "Category", "Amount", "Transfer", "Source"];

export function transactionsToCsv(rows: ExportRow[]): string {
  const lines = [HEADER.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.date,
        textCell(row.account),
        textCell(row.payee),
        textCell(row.description),
        textCell(row.category ?? ""),
        centsToDecimal(row.amountCents),
        row.isTransfer ? "yes" : "no",
        row.source,
      ].join(","),
    );
  }
  return lines.join("\r\n") + "\r\n";
}
