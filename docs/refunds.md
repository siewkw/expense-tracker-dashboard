# Linked expense refunds

## Accounting and use

In Activity, open **Record refund** on the purchase. Enter a positive amount with up to two decimals, a date from the purchase day through today in Malaysia, and an optional note. **Use full balance** fills the exact outstanding amount. Select **View purchase** on any refund to open its original and history, even across pages. Remove a mistaken refund from that history with confirmation. The original becomes editable and deletable again once all refunds are removed.

A refund is a dated reduction of spending. Purchases retain their original amounts, dates and schedule links. The ledger displays a separate negative expense on the day of the refund, with the purchase's category, merchant, payment method and trip. Refunds do not produce income, a recurring charge, an additional subscription or a new purchase. Amounts use the recorded home units (MYR in the examples), including for foreign purchases. There is no second currency conversion. The app continues to use the account display currency. Income, transfers, card repayments and the reserved Income category are ineligible.

Cash flow and savings use signed spending. Category totals and remaining budgets can reflect credits beyond the month's spending. Negative percentages stay visible in labels. Progress indicators stop at zero, and pie shares use only positive categories. Home lists credits separately. Trips retain signed daily totals and net all dates against the trip, including later credits. Dashboard exclusions apply on Home, Reports and Budgets. The travel switch affects reporting, while the monthly budget stays travel-free. Automations retains its existing inclusion of hidden categories and excludes trips. Spending anomalies use net amounts with a zero floor on the historical average. Biggest individual purchases, subscription detection, last-used category and recurring generation still use original transactions.

Both exports append `transaction_id` and `refund_of`. Refund rows have type `refund`, negative amounts, refund dates and their own notes. Sum expense and refund rows together for net purchases, applying the same travel, category and repayment filters as the desired report. The existing all-transactions export includes hidden categories, transfers and travel. Excel export remains HTML in an .xls file.

## Database guarantees

The migration requires PostgreSQL 15+ for an invoker-security view. The table stores positive numeric credits with explicit scale/range checks and an owner-scoped unique request ID. RLS, a composite owner/purchase foreign key and column grants restrict access. The authenticated role can read, insert only the specified fields, and remove its own credits. It cannot rewrite refund rows. The view reads underlying tables with the caller's permissions.

The insert trigger locks the purchase before a separate sum. The default READ COMMITTED isolation gives that sum a fresh snapshot after waiting. A financial edit takes the same row lock and checks for linked refunds. Refund inserts and financial reclassification updates fail closed at other isolation levels. The foreign key blocks orphaning. No purchase amount, income record, historical timestamp or account preference needs a backfill.

## Staged release and recovery

1. Obtain release and database authorization. Compare the target schema with migrations through `20261204112816_recurring_expense_forward_catchup_and_review.sql`. Check backups, PostgreSQL version, RLS, grants, default isolation, API row limit (at least 500), available index build time and active clients. Test first in a disposable Supabase environment with fictitious users.
2. Ship the compatible frontend first. Before the schema is present, missing-view responses (PGRST205 or 42P01 naming transaction_ledger) fall back to transactions and hide refund controls. Other ledger errors surface. Existing clients still read gross lists and exports, so refresh installed PWAs before entering credits.
3. In a low-traffic window, apply only `20261220061025_linked_expense_refunds.sql` as one transaction using the reviewed migration runner. Creating the owner index can briefly block transaction writes. Refresh the PostgREST schema cache after commit. The existing six summary signatures and the anomaly signature are preserved. Do not rerun historical migrations.
4. Verify owner policies, anonymous denial, API visibility of the ledger, unchanged pre-refund totals and installed-client refresh. Verify writes only on the isolated test system. A preview connected to shared Supabase is unsuitable for write tests.
5. To suspend writes, revoke DELETE and the column-specific INSERT grant on public.expense_refunds from authenticated. Preserve SELECT, the view, triggers and net summaries. Re-enable the original grants after correcting the issue. With any accepted refunds, keep a ledger-aware frontend and roll forward. Never drop refund data or revert to gross reporting with live credits. With zero credits and writes disabled, a reviewed rollback can restore the seven prior RPC bodies from migration 012 using CREATE OR REPLACE before removing the new view, transaction trigger, empty table, trigger functions and owner index. Do this atomically after verifying the table is still empty.

## Repeatable local checks

Run `node --experimental-strip-types --test tests/*.ts tests/*.mjs` and `npm run build` with dummy frontend values. The PostgreSQL test is separate. Start a **disposable, empty** PostgreSQL 17 cluster with pgcrypto on loopback port 54931. Supply the Node `pg` driver (tested with 8.16.3) via NODE_PATH outside app dependencies and run `DISPOSABLE_REFUND_TEST=yes node tests/refunds.postgres.cjs`. It creates a timestamped database and fixture roles, stubs auth.users and auth.uid(), loads the repository migrations around pre-existing rows, then uses the authenticated and anonymous roles and two independent sessions. Discard the entire test cluster afterward.

## Synthetic verification matrix

Amounts in RM. **PG** used real PostgreSQL 17.12 with simulated Supabase identity. **UI** used the built React app in Chromium at 320, 390 and 1440 CSS pixels with standalone iPhone emulation on mobile, synthetic login and intercepted HTTP. The adapter submitted ledger reads, refund writes and summary SQL to isolated PostgreSQL. It simulated PostgREST transport and recurring processing. Tests used 3 February 2025 as the browser date.

| Check | Expected | Observed | Method |
| --- | --- | --- | --- |
| Original and same-day credit, 29 Jan | 100.01 − 10 = 90.01 | 90.01, original unchanged | PG, UI |
| Activity after loading older purchases | 10 + 30.01 refunded, 60 left | 40.01 refunded, 60 left | UI |
| Search, sort and ownership of the link | 4 Cash rows, 1 income row, 1 linked original with full history | 4, 1 and 1, including correct signed amount order | UI |
| Final balance on 3 Feb | 100.01 refunded, 0 left | 100.01 and 0, edit/delete hidden | PG, UI |
| February Books | 10 − 30.01 − 60 = −80.01 | −80.01, 180.01 remaining on 100 | PG, UI |
| Food on 2 Feb | 60 − 10 = 50 | 50, 5 left on 55, 90.9% | PG, UI |
| Daily signed totals, 2 and 3 Feb | 29.99 and −60 | 29.99 and −60 | PG |
| Home, travel off | −30.01 spent, 1,000 income, 103% saved | −30.01, 1,000, 103% | PG, UI |
| Monthly limit and ring labels | 230.01 left on 200, −15% monthly, −80% Books | 230.01, −15%, −80% | UI |
| Home mix and recent rows | Food 100%, Books credit 80.01, separate refund lines | 100%, 80.01, signed lines | UI |
| Reports and budget report | 1,030.01 cash flow, 230.01 remaining, 0 overspent | 1,030.01, 230.01, 0 | UI |
| Reporting with travel | 44.99 net, 230.01 budget remaining | 44.99, 230.01 | PG, UI |
| January and February together | 60 net, 1,000 income | 60, 1,000 | PG |
| 3 Feb only | −60 net, 260 left, no positive category | −60, 260, no net spending | UI |
| Unfiltered by dashboard exclusions | 4.99 without travel, 79.99 with travel | 4.99 and 79.99 including hidden net 35 | PG |
| Trips and trip detail | 100 home charge − 25 = 75, 225 left, 25%, 37.50 daily | 75, 225, 25%, 37.50 | PG, UI |
| Automations | weekly −60, monthly 4.99, income 1,000, forecast 46.57 | −60, 4.99, 1,000, 46.57 | UI |
| Food anomaly, monthly savings, health | 50, 99.5%, 100 | 50, 99.5%, 100 | PG, UI |
| CSV and Excel-compatible downloads | 536 rows, 6 refunds totaling −140.01, 3 linked to 100.01, 1 income of 1,000 | Both files matched all figures including rows beyond 500 | UI |
| Race and correction | 7 held on 10 blocks 5, accepts 3, rejects competing edit to 8 | observed lock, 5 and edit rejected, 0 left, removal restored 10 | PG |
| Access and validation | reject foreign link, negative, zero, sub-cent, oversized, duplicate, invalid dates, income, transfer, repayment | all rejected, other owner saw zero credits | PG |
| Legacy fallback / permission failure | existing list and edit available without view, genuine denial visible | controls hidden, gross trip 100 and CSV without credits, denial surfaced | UI |

Physical iOS, hosted PostgREST, real accounts, production migrations, and opening the downloaded files in desktop Excel were outside the test environment. Browser tests checked rendered figures, data behind the charts and downloads. They did not compare every plotted pixel or simulate live concurrent changes during a multi-page export.
