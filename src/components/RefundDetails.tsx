import { useState, type FormEvent } from 'react';
import { formatCurrency } from '../lib/format';
import { refundBalance, refundCents, refundToday } from '../lib/refunds';
import { supabase } from '../lib/supabase';
import type { LedgerEntry } from '../types/database';
import { Button, ErrorMessage, Field, Input } from './ui';

export function RefundDetails({ expanded, entry, currency, reload }: {
  expanded: boolean;
  entry: LedgerEntry;
  currency: string;
  reload: () => Promise<boolean>;
}) {
  const { refunded, remaining } = refundBalance(entry);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(refundToday);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [requestId, setRequestId] = useState<string>();
  const money = (cents: number) => formatCurrency(cents / 100, currency);
  const today = refundToday();

  async function change(event: FormEvent | null, removeId?: string) {
    event?.preventDefault();
    if (busy) return;
    setMessage('');
    setError('');
    const cents = refundCents(amount);
    if (removeId) {
      if (!window.confirm('Remove this refund and restore the spending amount?')) return;
    } else if (!cents || cents > remaining) {
      setError('Enter a positive amount within the remaining balance, with up to two decimal places.');
      return;
    }
    const key = requestId ?? window.crypto.randomUUID();
    setRequestId(key);
    setBusy(true);
    try {
      const { error: failure } = removeId
        ? await supabase.from('expense_refunds').delete().eq('transaction_id', entry.id).eq('id', removeId)
        : await supabase.from('expense_refunds').insert({
          transaction_id: entry.id, amount: Number(cents) / 100, refunded_on: date,
          note: note.trim() || null, request_id: key,
        });

      if (failure) {
        setError(failure.code === '23514' ? 'Check the refund date and remaining balance.'
          : 'Check the refund history before retrying. Your changes could not be confirmed.');
        if (failure.code === '23505' || failure.code === '23514') {
          if (await reload()) setRequestId(undefined);
        }
        return;
      }
      setAmount('');
      setNote('');
      setDate(today);
      if (await reload()) {
        setRequestId(undefined);
        setMessage(removeId ? 'Refund removed.' : 'Refund recorded.');
      } else {
        setError('Change saved. Reload Activity to see the updated balance.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <details open={expanded || undefined} className="col-span-full min-w-0 border-t border-line text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-brand-600">
        {refunded ? remaining ? `Refunded ${money(refunded)} · ${money(remaining)} left` : 'Fully refunded' : 'Record refund'}
      </summary>
      <div className="space-y-3 pb-3">
        {!refunded || !remaining ? <p>Refunded {money(refunded)} · Refundable {money(remaining)}</p> : null}
        {entry.refunds?.map((refund) => (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2" key={refund.id}>
            <div className="min-w-0 break-words">
              <strong>{formatCurrency(refund.amount, currency)}</strong> · {refund.refunded_on}
              {refund.note && <p className="text-slate-600">{refund.note}</p>}
            </div>
            <button type="button" className="min-h-11 text-red-600" disabled={busy}
              aria-label={`Remove refund of ${formatCurrency(refund.amount, currency)} on ${refund.refunded_on}`}
              onClick={() => change(null, refund.id)}>Remove</button>
          </div>
        ))}
        {refunded > 0 && <p className="text-slate-500">Remove linked refunds before editing or deleting this expense.</p>}
        {remaining > 0 && (
          <form onSubmit={change} className="grid gap-3 sm:grid-cols-2">
            <div>
              <Field label={`Refund amount (${currency})`}>
                <Input inputMode="decimal" placeholder="0.00" required value={amount} onChange={(event) => setAmount(event.target.value)} />
              </Field>
              <button type="button" className="min-h-11 font-semibold text-brand-600"
                onClick={() => setAmount((remaining / 100).toFixed(2))}>Use full balance</button>
            </div>
            <Field label="Refund date">
              <Input type="date" required min={entry.occurred_on} max={today} value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Refund note (optional)">
                <Input maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
              </Field>
            </div>
            <p className="self-center text-slate-500">Reduces {entry.category} spending on the refund date. Income stays the same.</p>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save refund'}</Button>
          </form>
        )}
        {error && <div role="alert"><ErrorMessage message={error} /></div>}
        <p role="status" className="text-brand-600">{message}</p>
      </div>
    </details>
  );
}
