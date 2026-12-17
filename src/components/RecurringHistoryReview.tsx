import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/AuthProvider';
import { Card } from './ui';

type Gap = { schedule_id: string; merchant: string; missing_month: string };
const formatMonth = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });

export function RecurringHistoryReview() {
  const { user } = useAuth();
  const userId = user?.id;
  const [result, setResult] = useState<{ owner: string; rows?: Gap[] } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('review_recurring_expense_gaps');
        if (active) setResult({ owner: userId, rows: error ? undefined : data ?? [] });
      } catch {
        if (active) setResult({ owner: userId });
      }
    })();
    return () => { active = false; };
  }, [userId]);

  if (!result || result.owner !== userId || result.rows?.length === 0) return null;
  return (
    <Card>
      <details>
        <summary className="cursor-pointer font-semibold">Review past recurring expenses</summary>
        <p className="mt-2 text-sm">
          No old expenses were added. Check these months against your transactions before adding anything.
          Some charges may have been logged manually, paused, or deleted.
        </p>
        {result.rows ? (
          <ul className="mt-2 max-h-64 space-y-1 overflow-auto text-sm">
            {result.rows.map((gap) => (
              <li key={`${gap.schedule_id}-${gap.missing_month}`}>
                {formatMonth.format(new Date(gap.missing_month))}: {gap.merchant}
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm">Could not check past months. Reopen Transactions to try again.</p>}
      </details>
    </Card>
  );
}
