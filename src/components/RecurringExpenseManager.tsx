import { isCompleteMonth } from '../lib/month';
import type { ComponentProps } from 'react';
import { RecurringHistoryReview } from './RecurringHistoryReview';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { CalendarClock, Pencil, Save, Trash2, X } from 'lucide-react';
import { PAYMENT_METHODS } from '../constants/finance';
import { formatCurrency } from '../lib/format';
import { localDateKey } from '../lib/localDate';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/AuthProvider';
import type { Category, RecurringExpense } from '../types/database';
import { Button, Card, ErrorMessage, Field, Input, Select, Skeleton, TextArea } from './ui';

type RecurringExpenseForm = {
  merchant: string;
  amount: string;
  category: string;
  payment_method: string;
  day_of_month: string;
  start_month: string;
  notes: string;
};

const today = localDateKey;

function scheduleForm(schedule: RecurringExpense): RecurringExpenseForm {
  return {
    merchant: schedule.merchant,
    amount: String(schedule.amount),
    category: schedule.category,
    payment_method: schedule.payment_method,
    day_of_month: String(schedule.day_of_month),
    start_month: schedule.start_month.slice(0, 7),
    notes: schedule.notes ?? '',
  };
}

export function RecurringExpenseManager(props: ComponentProps<typeof RecurringExpenseManagerContent>) {
  return <><RecurringHistoryReview /><RecurringExpenseManagerContent {...props} /></>;
}

function RecurringExpenseManagerContent({
  categories,
  currency,
  onChanged,
}: {
  categories: Category[];
  currency: string;
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const [schedules, setSchedules] = useState<RecurringExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RecurringExpenseForm | null>(null);

  const loadSchedules = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    const { data, error: loadError } = await supabase
      .from('recurring_expenses')
      .select('id,user_id,merchant,amount,category,category_id,day_of_month,start_month,payment_method,notes,tags,is_active,last_generated_month,created_at,updated_at')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('day_of_month', { ascending: true })
      .order('merchant', { ascending: true });

    setLoading(false);
    if (loadError) {
      setError(loadError.message);
      return;
    }

    setSchedules((data ?? []).map((schedule) => ({
      ...schedule,
      amount: Number(schedule.amount),
      day_of_month: Number(schedule.day_of_month),
    })) as RecurringExpense[]);
  }, [user]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  function startEditing(schedule: RecurringExpense) {
    setEditingId(schedule.id);
    setForm(scheduleForm(schedule));
    setError('');
    setMessage('');
  }

  async function saveSchedule(event: FormEvent) {
    event.preventDefault();
    if (!user || !editingId || !form) return;

    const amount = Number(form.amount);
    const dayOfMonth = Number(form.day_of_month);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
      setError('Monthly charge day must be between 1 and 31.');
      return;
    }

    const category = categories.find((item) => item.name === form.category);
    setSaving(true);
    setError('');
    setMessage('');
    const { error: updateError } = await supabase
      .from('recurring_expenses')
      .update({
        merchant: form.merchant.trim() || form.category,
        amount,
        category: form.category,
        category_id: category?.id ?? null,
        payment_method: form.payment_method,
        day_of_month: dayOfMonth,
        start_month: `${form.start_month}-01`,
        notes: form.notes.trim() || null,
      })
      .eq('id', editingId)
      .eq('user_id', user.id);

    if (updateError) {
      setSaving(false);
      setError(updateError.message);
      return;
    }

    const { error: processingError } = await supabase.rpc('process_recurring_expenses', { p_as_of: today() });
    setSaving(false);
    setEditingId(null);
    setForm(null);
    await loadSchedules();
    onChanged();

    if (processingError) {
      setError(`Schedule saved, but today's due transactions could not be checked: ${processingError.message}`);
      return;
    }
    setMessage('Recurring expense updated. Future entries will use these details.');
  }

  async function removeSchedule(schedule: RecurringExpense) {
    if (!user || !window.confirm(`Remove the recurring expense "${schedule.merchant}"? Transactions already recorded will remain in your history.`)) return;

    setError('');
    setMessage('');
    const { error: deleteError } = await supabase
      .from('recurring_expenses')
      .delete()
      .eq('id', schedule.id)
      .eq('user_id', user.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setSchedules((current) => current.filter((item) => item.id !== schedule.id));
    if (editingId === schedule.id) {
      setEditingId(null);
      setForm(null);
    }
    setMessage('Recurring expense removed. Existing transactions were kept.');
    onChanged();
  }

  return (
    <Card className="mb-4 border-indigo-100 bg-indigo-50/35">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm ring-1 ring-indigo-100">
            <CalendarClock size={20} />
          </span>
          <div>
            <h2 className="font-sora text-lg font-semibold text-ink">Active recurring expenses</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
              Due charges become transactions when you open SaveX on or after their monthly date, then flow into Budget, Dashboard, history, and charts.
            </p>
          </div>
        </div>
        <span className="w-fit rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm ring-1 ring-indigo-100">
          {schedules.length} active
        </span>
      </div>

      {error ? <div className="mb-4"><ErrorMessage message={error} /></div> : null}
      {message ? <p className="mb-4 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p> : null}

      {loading ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => <Skeleton key={index} className="h-36" />)}
        </div>
      ) : null}

      {!loading && schedules.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-5 text-sm text-slate-600 shadow-sm ring-1 ring-slate-100">
          No active recurring expenses. Create one by switching on “Repeat this expense monthly” when adding an expense.
        </p>
      ) : null}

      {!loading && schedules.length > 0 ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {schedules.map((schedule) => (
            <article key={schedule.id} className="rounded-[20px] border border-slate-200/80 bg-white p-4 shadow-sm">
              {editingId === schedule.id && form ? (
                <form onSubmit={saveSchedule} className="grid gap-3 sm:grid-cols-2">
                  <Field label="Merchant">
                    <Input value={form.merchant} onChange={(event) => setForm({ ...form, merchant: event.target.value })} required />
                  </Field>
                  <Field label="Amount">
                    <Input type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required />
                  </Field>
                  <Field label="Category">
                    <Select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} required>
                      {!categories.some((category) => category.name === form.category) ? <option value={form.category}>{form.category}</option> : null}
                      {categories.map((category) => <option key={category.id} value={category.name}>{category.name}{category.is_archived ? ' (archived)' : ''}</option>)}
                    </Select>
                  </Field>
                  <Field label="Payment method">
                    <Select value={form.payment_method} onChange={(event) => setForm({ ...form, payment_method: event.target.value })} required>
                      {!PAYMENT_METHODS.some((method) => method === form.payment_method) ? <option value={form.payment_method}>{form.payment_method}</option> : null}
                      {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
                    </Select>
                  </Field>
                  <Field label="Monthly charge day">
                    <Input type="number" min="1" max="31" value={form.day_of_month} onChange={(event) => setForm({ ...form, day_of_month: event.target.value })} required />
                  </Field>
                  <Field label="Starts from">
                    <Input
                      type="month" value={form.start_month} required
                      onChange={(event) => {
                        const month = event.target.value;
                        if (isCompleteMonth(month)) setForm({ ...form, start_month: month });
                      }}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Notes">
                      <TextArea rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
                    </Field>
                  </div>
                  <p className="text-xs leading-5 text-slate-500 sm:col-span-2">Changes apply to future entries. Transactions already recorded remain editable in the history below.</p>
                  <div className="grid grid-cols-2 gap-2 sm:col-span-2">
                    <Button type="submit" className="min-h-11" disabled={saving}>
                      <Save size={16} />
                      {saving ? 'Saving...' : 'Save changes'}
                    </Button>
                    <Button type="button" className="min-h-11 bg-slate-600 hover:bg-slate-700" onClick={() => { setEditingId(null); setForm(null); }} disabled={saving}>
                      <X size={16} />
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-sora font-semibold text-ink">{schedule.merchant}</p>
                      <p className="mt-1 text-sm text-slate-500">{schedule.category} · day {schedule.day_of_month} each month</p>
                      <p className="mt-1 text-xs text-slate-400">Starts {schedule.start_month.slice(0, 7)} · {schedule.payment_method}</p>
                    </div>
                    <p className="shrink-0 font-sora font-semibold text-ink">{formatCurrency(schedule.amount, currency)}</p>
                  </div>
                  {schedule.notes ? <p className="mt-3 text-sm text-slate-600">{schedule.notes}</p> : null}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button type="button" className="min-h-11 bg-slate-700 hover:bg-slate-800" onClick={() => startEditing(schedule)}>
                      <Pencil size={16} />
                      Edit
                    </Button>
                    <Button type="button" className="min-h-11 bg-red-600 hover:bg-red-700" onClick={() => removeSchedule(schedule)}>
                      <Trash2 size={16} />
                      Remove
                    </Button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
