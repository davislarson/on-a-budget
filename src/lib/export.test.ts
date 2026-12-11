import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Runs against a throwaway database, never the real one.
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "budget-export-test-"));
process.env.BUDGET_DB_PATH = path.join(directory, "test.sqlite");

const { db } = await import("@/db");
const { accounts, categories, transactions } = await import("@/db/schema");
const { centsToDecimal, listTransactionsForExport, transactionsToCsv } = await import("@/lib/export");
const { eq } = await import("drizzle-orm");

describe("centsToDecimal", () => {
  it("formats integer cents as plain dollars", () => {
    expect(centsToDecimal(0)).toBe("0.00");
    expect(centsToDecimal(5)).toBe("0.05");
    expect(centsToDecimal(-5)).toBe("-0.05");
    expect(centsToDecimal(123456)).toBe("1234.56");
    expect(centsToDecimal(-100)).toBe("-1.00");
  });
});

describe("transactionsToCsv", () => {
  const base = {
    date: "2026-12-01",
    account: "Checking",
    payee: "Coffee",
    description: "",
    category: null,
    amountCents: -450,
    isTransfer: false,
    source: "csv",
  };

  it("writes a header and one line per transaction", () => {
    expect(transactionsToCsv([base])).toBe(
      "Date,Account,Payee,Description,Category,Amount,Transfer,Source\r\n" +
        "2026-12-01,Checking,Coffee,,,-4.50,no,csv\r\n",
    );
  });

  it("quotes commas, quotes and line breaks", () => {
    const line = transactionsToCsv([{ ...base, payee: 'Joe\'s "Diner", Inc', description: "a\nb" }]).split("\r\n")[1];
    expect(line).toBe('2026-12-01,Checking,"Joe\'s ""Diner"", Inc","a\nb",,-4.50,no,csv');
  });

  it("stops spreadsheets from running payees as formulas, but leaves amounts alone", () => {
    const line = transactionsToCsv([{ ...base, payee: "=HYPERLINK(1)", description: "-x" }]).split("\r\n")[1];
    expect(line).toBe("2026-12-01,Checking,'=HYPERLINK(1),'-x,,-4.50,no,csv");
  });
});

describe("listTransactionsForExport", () => {
  it("includes account and category names, oldest first", () => {
    const accountId = db
      .insert(accounts)
      .values({ name: "Card", type: "credit", createdAt: new Date().toISOString() })
      .returning({ id: accounts.id })
      .get().id;
    const groceries = db.select().from(categories).where(eq(categories.name, "Groceries")).get()!.id;
    db.insert(transactions)
      .values([
        { accountId, date: "2026-12-05", amountCents: -2000, payee: "Market", categoryId: groceries },
        { accountId, date: "2026-12-01", amountCents: 5000, payee: "Payment", isTransfer: true },
      ])
      .run();

    expect(listTransactionsForExport()).toEqual([
      expect.objectContaining({ date: "2026-12-01", account: "Card", category: null, isTransfer: true }),
      expect.objectContaining({ date: "2026-12-05", account: "Card", category: "Groceries", amountCents: -2000 }),
    ]);
  });
});
