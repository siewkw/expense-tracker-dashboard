import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { toCsv, toExcelHtml } from '../src/lib/csv.ts';

const sample = [{ merchant: 'Café, "A" & <B>', amount: '21.75', date: '2026-12-17' }];

test('CSV export preserves the exact amount and quotes the merchant correctly', () => {
  assert.equal(toCsv(sample), 'merchant,amount,date\n"Café, ""A"" & <B>",21.75,2026-12-17');
});

test('Excel-compatible export preserves column headers, amount and escaped text', () => {
  const html = toExcelHtml(sample);
  assert.match(html, /<th>merchant<\/th><th>amount<\/th><th>date<\/th>/);
  assert.match(html, /Café, "A" &amp; &lt;B&gt;/);
  assert.match(html, /<td>21\.75<\/td>/);
});

test('existing export shortcuts open a read-only export page without an upload form', () => {
  const page = readFileSync(new URL('../src/pages/ImportExport.tsx', import.meta.url), 'utf8');
  const navigation = readFileSync(new URL('../src/lib/navigation.ts', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(navigation, /to: '\/import-export', label: 'Export'/);
  assert.match(app, /path="\/import-export" element=\{<ExportTransactions \/>\}/);
  const reader = readFileSync(new URL('../src/lib/ledger.ts', import.meta.url), 'utf8');
  assert.match(page, /readAllLedger\(user\.id\)/);
  assert.match(reader, /readLedger\(userId,/);
  assert.match(reader, /\.eq\('user_id', userId\)/);
  assert.match(page, /finance-transactions\.csv/);
  assert.match(page, /finance-transactions\.xls/);
  assert.doesNotMatch(page + reader, /type="file"|\.insert\(|\.upsert\(|\.update\(|\.delete\(|useFinanceData/);
});
