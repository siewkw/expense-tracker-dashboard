import { supabase } from './supabase';
import type { LedgerEntry } from '../types/database';

const columns = 'id,user_id,occurred_on,amount,type,category,category_id,merchant,payment_method,notes,tags,recurring_income_id,recurring_expense_id,trip_id,original_amount,original_currency,exchange_rate,home_currency_amount,created_at,updated_at';

function ledgerQuery(userId: string, legacy: boolean, history: boolean) {
  const fields = legacy ? columns : columns + ',refund_of,purchase_date' + (history ? ',refunds' : '');
  const source = legacy ? supabase.from('transactions') : supabase.from('transaction_ledger');
  return source
    .select(fields).eq('user_id', userId);
}

// During a frontend-first rollout only a missing view permits gross-only reads.
// Permission and network errors must never silently drop known refunds.
export async function readLedger(
  userId: string,
  configure: (query: ReturnType<typeof ledgerQuery>) => ReturnType<typeof ledgerQuery>,
  history = false,
) {
  const run = (legacy: boolean) => configure(ledgerQuery(userId, legacy, history)).order('id').overrideTypes<LedgerEntry[], { merge: false }>();
  const result = await run(false);
  const error = result.error;
  if (error && ['42P01', 'PGRST205'].includes(error.code) && error.message.includes('transaction_ledger')) {
    return run(true);
  }
  return result;
}

export async function readAllLedger(userId: string, tripsOnly = false) {
  const rows: LedgerEntry[] = [];
  const size = 500;
  for (;;) {
    const { data, error } = await readLedger(userId, (query) => {
      if (tripsOnly) query = query.not('trip_id', 'is', null);
      return query.order('occurred_on', { ascending: false }).range(rows.length, rows.length + size - 1);
    });
    if (error) return { data: null, error };
    rows.push(...data);
    if (data.length < size) return { data: rows, error: null };
  }
}
