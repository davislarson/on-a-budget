# On a Budget — Roadmap

A local-first personal budgeting app. Next.js 16 (App Router) + Tailwind 4, with data in a
local SQLite file (`data/budget.sqlite`) accessed through Drizzle. Everything runs on your
own machine; no financial data leaves it or gets committed.

_Last updated: 2026-12-11_

---

## Where things stand

### Done

- **Data layer** — schema for accounts, categories, transactions, and import batches
  ([src/db/schema.ts](src/db/schema.ts)). The database creates itself on first run and seeds
  default categories with monthly caps ([src/db/seed.ts](src/db/seed.ts)).
- **Server actions** ([src/lib/actions.ts](src/lib/actions.ts)) — create/update/delete for
  accounts, categories, and transactions; transfer toggling; CSV import with duplicate
  detection.
- **Queries** ([src/lib/queries.ts](src/lib/queries.ts)) — filtered transaction list, monthly
  dashboard numbers, 12-month trends.
- **Dashboard (`/`)** — income, spending, left over, budgeted; over-budget and uncategorized
  alerts; per-category progress bars; income by category; recent transactions; onboarding
  screen when there are no accounts.
- **Transactions (`/transactions`)** — month picker, account/category filters (including
  "Uncategorized"), in/out totals, add form, inline category changes, mark as transfer,
  delete with confirmation; tick rows to set a category, mark transfers, or delete in bulk;
  suggested transfer pairs between your accounts.
- **Accounts (`/accounts`)** — add, edit, delete; per-account balances and net worth.
- **Budget (`/budget`)** — manage spending and income categories and their monthly caps.
- **Rules (`/rules`)** — automatic categorization by payee or description text.
- **Trends (`/trends`)** — income, spending, and per-category charts over 6–24 months.
- **Import (`/import`)** — CSV upload with column matching, preview, duplicate skipping,
  remembered mappings, and import history with undo; AI-suggested categories to review, using
  a local Ollama model.
- **Backup (`/backup`)** — a dated copy of the database on the first start each day (newest 10
  kept), "Back up now", download of the database or any saved copy, CSV export of all
  transactions, and restore steps.
- **Nav and layout** wired up; global CSS moved into layers so Tailwind utilities work.

### Not built yet

Every page in the nav now exists. What's left is in Phases 6–10 below.

### Merged

[#1](https://github.com/davislarson/on-a-budget/pull/1) — everything above.

---

## Phase 0 — Housekeeping ✅

- [x] Sign in the GitHub CLI (`gh auth login`) so PRs and CI can be managed from Claude Code.
- [x] Give PR #1 a real title/description and merge it into `main`.
- [ ] Work on short-lived branches per phase from here on (e.g. `feature/accounts-page`).

## Phase 1 — Fix known bugs in existing code ✅

- [x] **CSV import crashed on identical rows in one file.** Two separate transactions with
  the same date, amount, and description (e.g. two $5.00 coffees on one day) got the same
  `importHash` and tripped the unique index. Repeats within a file are now numbered, so both
  are kept and re-importing the same file still de-duplicates.
- [x] **Large imports.** Rows are inserted in chunks (a few thousand rows in one statement
  exceeded SQLite's limits), the batch record and its rows are saved atomically, and files
  over 50,000 rows are rejected with a message.
- [x] **Couldn't remove a category's cap.** Clearing the cap now saves "no cap" rather than
  $0.00.
- [x] **Errors crashed the page.** Actions that can fail on user input return
  `{ error, values }` and forms show the message inline via `useActionState`
  (see [transaction-form.tsx](src/components/transaction-form.tsx) for the pattern);
  [error.tsx](src/app/error.tsx) catches anything unexpected.
- [x] **Input validation.** IDs, dates, amounts, and enum values are checked; amounts like
  `12abc` are rejected instead of being read as 12; a category must match the transaction
  type; duplicate category names are refused.

## Phase 2 — Accounts page (`/accounts`) ✅

- [x] List accounts with type, bank, transaction count, and current balance.
- [x] Add-account form with inline errors.
- [x] Inline edit of name, type, bank, and starting balance.
- [x] Delete (with confirmation); refused with a message while the account still has
  transactions.
- [x] **Balances.** Accounts have a starting balance (`opening_balance_cents`); current
  balance = starting balance + all of the account's transactions. The page shows net worth,
  total held, and total owed.
- [ ] Starting balance "as of" a date, for accounts where older transactions get imported
  later. Today the starting balance must be the balance before the *earliest* transaction.
- [ ] Move or bulk-delete an account's transactions so a used account can be removed.

## Phase 3 — Import page (`/import`) ✅

- [x] Pick an account and upload a bank CSV; it's parsed in the browser with Papaparse.
- [x] Column mapping with defaults guessed from header names; one signed amount column or
  separate money-out / money-in columns.
- [x] "Flip the signs" option for banks that export spending as positive numbers, with a
  warning when most rows look positive.
- [x] Preview of the first 20 rows; unreadable rows are flagged and counted.
- [x] Result summary: added / already imported / unreadable, with a link to categorize.
- [x] The column mapping is remembered per account and reused when the next file has the
  same columns.
- [x] Import history with **undo import**.
- [ ] CSV files without a header row (the first row is currently always treated as headers).
- [ ] Duplicate detection against manually entered transactions (only earlier imports are
  checked today).
- [ ] Other formats banks offer: OFX / QFX / QIF.

## Phase 4 — Budget page (`/budget`) ✅

- [x] Spending categories with their monthly caps and recent average spending; edit name
  and cap inline; clear a cap to remove it.
- [x] Income categories.
- [x] Add, rename, reorder (↑ / ↓), archive, and restore categories.
- [x] Totals: budgeted per month, typical income (average of the last complete months with
  activity), and how much is left unbudgeted or over-budgeted.
- [ ] Transactions in an archived category: the dashboard counts them in total spending but
  shows no row for them, and the transactions table's category dropdown shows them as
  "Uncategorized". Show archived categories that still have activity.
- [ ] Permanently delete a category that has no transactions.
- [ ] Drag-and-drop reordering.

## Phase 5 — Trends page (`/trends`) ✅

- [x] Income vs. spending by month (grouped bars).
- [x] Left over each month, with overspent months shown below zero.
- [x] Spending by category over time, one small chart per category with its cap line.
- [x] Summary: average monthly income, spending, left over, and savings rate over complete
  months.
- [x] Range of 6 / 12 / 24 months and a choice of ending month.
- [x] Clicking a bar opens that month's (or that month-and-category's) transactions.
- [x] "View as a table" with the same numbers.
- [ ] Uncategorized spending and archived categories don't get a category chart.
- [ ] Net worth over time (needs balances by month).
- [ ] Dark mode palette for the charts, when the app gets dark mode.

## Phase 6 — Make categorizing fast

- [x] **Auto-categorization rules** (`/rules`): "payee or description contains `trader joe`
  → Groceries". Applied on every import and on demand; only ever fills in uncategorized
  transactions. The longest matching text wins; a spending rule only applies to money out
  and an income rule to money in.
- [x] "Make rule" shortcut next to a categorized transaction, which also categorizes other
  uncategorized transactions from the same payee.
- [ ] Preview what a rule would match before saving it, and an option to re-categorize
  transactions that already have a category.
- [ ] Rules for transfers ("contains `payment thank you` → mark as transfer").
- [ ] Clean up ugly bank payee strings (`SQ *COFFEE SHOP 1234 CITY ST`) into readable names.
- [x] **Transfer detection**: the transactions page suggests pairs where the same amount
  leaves one account and arrives in another within 3 days (e.g. checking → credit card
  payment); mark a pair as transfers in one click, mark all shown, or say "Not a transfer"
  so it isn't suggested again (stored in `transfer_dismissals`). Pairs where both sides
  already have a category aren't suggested. The dashboard links to them.
- [x] Bulk actions on the transactions table: tick rows (or all on screen) → set category /
  mark transfer / not transfer / delete. Setting a category skips transfers.
- [ ] Transfer pairs within one account are never suggested, and neither are transfers to an
  account you don't track (e.g. Venmo); use bulk "Mark transfer" or a transfer rule for those.
- [ ] Split a transaction across categories (e.g. a Target run that's part groceries, part
  household).

## Phase 6A — AI-suggested categories on import

Every CSV import asks an LLM to suggest categories for whatever the rules didn't categorize,
and you review the suggestions before they apply.

**Decisions**

- **Review, never auto-apply.** Suggestions are stored apart from transactions and change
  nothing until accepted. Local models made confident mistakes in an early test (Panda
  Express → "Fun").
- **Local only, with Ollama** (`qwen2.5:14b` so far). No hosted AI, so nothing leaves your
  machine.
- **The import always saves first**, so an AI failure can't lose one.
- **Rules stay, and they run first.** Use them for anything you already know the category of.
  The AI only sees what's still uncategorized and never overwrites a category.
- **Answers are checked**: only one of your active categories for that direction, or "unsure",
  is accepted. "Unsure" stays uncategorized, and so do refunds, matching how rules treat them.

**Steps**

- [x] Merge the rules work ([#7](https://github.com/davislarson/on-a-budget/pull/7)).
- [x] **Measure accuracy first.** A script compares each model's picks with transactions you've
  already categorized. The target was 85%+ correct on merchants it doesn't mark "unsure"; 84% was
  accepted because every suggestion gets reviewed. Retest as more transactions are imported.
  Run with `npm run eval:ai -- <model>`.
  First run (2026-11-02, 29 merchants, no examples in the prompt): `phi4-mini:3.8b` 12/29 (41%);
  `mistral:7b` 19/26 (73%), with a batch of 3 timing out twice. With category descriptions:
  `phi4-mini:3.8b` 9/29 (31%); `qwen2.5:14b` 17/25 (68%), 4 unsure. Best setup so far: `qwen2.5:14b --details` (description and
  typical amount in the prompt) at 21/25 (84%), 4 unsure, about 1 minute. Reasons and 15 examples
  didn't beat it, though 29 merchants is too few to rule them out.
  The score is sensitive: removing a stray `#` from merchant names dropped batches of 25 to 19/25
  (76%), while batches of 10 stayed at 21/25 (84%), so the app uses 10. Treat it as roughly 76-84%.
- [x] **AI layer** ([src/lib/ai/](src/lib/ai/)): Ollama client, merchant grouping, the prompt, and
  answer checking, with Vitest tests (`npm test`; starts part of Phase 10). Not connected to the
  app yet. `OLLAMA_MODEL` and `OLLAMA_URL` override the defaults.
- [x] **Storage:** a `category_suggestions` table, defined in both
  [schema.ts](src/db/schema.ts) and [src/db/index.ts](src/db/index.ts). Undoing an import or
  deleting a transaction also removes its suggestions.
- [x] **Import page:** suggestions start after each import, with progress, a stop button, a review
  list grouped by merchant (accept all, fix, or dismiss), and a retry message if Ollama isn't
  running.
- [x] **Rule offer:** "Make a rule" when accepting, so that merchant skips the AI from then on.
- [ ] **Examples from your history in the prompt.** Not turned on: 15 examples scored lower
  (19/25, 76%) than none (21/25, 84%). Retest with `--examples` as more transactions are imported.

## Phase 7 — Transactions page polish

- [ ] Search by payee/description.
- [ ] Edit a transaction's date, amount, payee, and account (currently only category and
  transfer status are editable).
- [ ] "All time" / date-range view in addition to single months.
- [ ] Pagination or virtual scrolling for large months.
- [ ] Compact card layout on phones instead of a sideways-scrolling table.
- [ ] Notes field shown and editable (stored in `raw_description` today).

## Phase 8 — Budgeting features

- [ ] **Rollover**: unspent (or overspent) amounts carry into next month's cap, per category.
- [ ] **Per-month caps**: override a cap for one month (e.g. higher "Fun" in December)
  without changing the default.
- [ ] **Savings goals**: target amount + date, progress tracked from a savings account.
- [ ] **Recurring bills**: detect or declare subscriptions and fixed bills; show what's
  still due this month.
- [ ] Income categories that aren't budget-counted (e.g. reimbursements).

## Phase 9 — Data safety and quality

- [x] **Backups** ([src/db/backup.ts](src/db/backup.ts)): on the first start each day, before
  any schema changes run, the database is copied with `VACUUM INTO` to
  `data/backups/<database name>/auto-<date>_<time>.sqlite`. "Back up now" on `/backup` saves
  a manual copy; the newest 10 of each kind are kept. A new, empty database isn't copied, and
  a failed copy is logged without stopping the app.
- [x] One-click download of the whole database (a fresh copy made at that moment) and of each
  saved backup.
- [x] Export all transactions to CSV (date, account, payee, description, category, amount,
  transfer, source). Text a spreadsheet would run as a formula gets a leading `'`.
- [ ] Restore a backup from the page. Today it's manual: stop the app, delete the `-wal` and
  `-shm` files, and replace the database file (the page lists the steps).
- [ ] Back up automatically before risky actions (undo import, bulk delete).
- [ ] **One source of truth for the schema.** Tables are defined twice — in
  [schema.ts](src/db/schema.ts) and in raw SQL in [src/db/index.ts](src/db/index.ts) — and
  will drift. Switch to Drizzle migrations (`drizzle.config.ts` is already set up; the
  `./drizzle` folder doesn't exist yet) and run them on startup.
- [x] `BUDGET_DB_PATH` points the app at a different database file, so testing never touches
  real data.
- [ ] Sample-data script (`npm run seed:sample`) and a reset script, instead of hand-written
  SQL.

## Phase 10 — Tests and tooling

- [ ] Unit tests (Vitest) for the logic that handles money:
  `dollarsToCents` / `formatCents`, `parseFlexibleDate`, `monthBounds`, `importHash`.
- [ ] Tests for `monthDashboard` and `importCsvRows` against a temporary SQLite database —
  especially duplicate handling and transfer exclusion.
- [ ] A few end-to-end checks (Playwright): add account → import CSV → categorize → see
  dashboard update.
- [ ] GitHub Actions CI: typecheck, lint, tests on every PR.
- [ ] Replace the placeholder files in `public/` (Next/Vercel logos) and add a real favicon.

## Later / maybe

- [ ] **Automatic bank sync** via Plaid or similar — the schema already anticipates it
  (`source: "plaid"`, `external_id`). Needs API keys, token storage, and a real threat model.
- [ ] Multiple currencies.
- [ ] Dark mode (colors are already CSS variables, so this is mostly a second palette).
- [ ] Installable as a desktop/PWA app.

---

## Things to keep in mind

- **Keep it local.** The app has no login. It's safe on your own machine, but must not be
  deployed to a public server as-is. (The default README's "Deploy on Vercel" advice doesn't
  apply — Vercel also can't persist a SQLite file.) If remote access is ever wanted, add
  authentication first.
- **Never commit real data.** `.gitignore` already excludes `data/*.sqlite*`, `/uploads/`,
  and `*.csv`. Keep test CSVs out of the repo, or add obviously fake ones under an explicit
  exception.
- **Money is stored in integer cents.** Keep it that way; never use floats for amounts.
- **Next.js 16 differs from older versions** — check `node_modules/next/dist/docs/` before
  using an unfamiliar API (see [AGENTS.md](AGENTS.md)).

## Suggested order

1. ~~Phase 0 + Phase 1 (bugs)~~ — done.
2. ~~Phase 2 Accounts → Phase 3 Import~~ — done; the app is usable with real bank data.
3. ~~Phase 4 Budget → Phase 5 Trends~~ — done; every nav link works.
4. ~~Phase 6A — AI-suggested categories on import~~ — done, apart from examples.
5. ~~Phase 6 — rules, transfer detection, bulk actions~~ — done; rule previews, transfer
   rules, payee clean-up, and splits remain.
6. Phases 9–10 (backups, tests, CI) — before trusting it with years of history. Backups
   and CSV export are done; one schema source, tests, and CI remain.
7. Phases 7–8 and "Later" as wanted.
