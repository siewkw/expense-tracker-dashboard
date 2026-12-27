import { RefundDetails } from '../components/RefundDetails';
import { readLedger } from '../lib/ledger';
import { canRefund } from '../lib/refunds';
import { CategoryTile } from '../components/CategoryTile';
import { Fragment, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Save, Search, Trash2, X } from 'lucide-react';
import { Button, ErrorMessage, Field, Input, PageHeader, Select, Skeleton, TextArea } from '../components/ui';
import { EmptyState } from '../components/EmptyState';
import { PAYMENT_METHODS } from '../constants/finance';
import { formatCurrency } from '../lib/format';
import { localDateKey } from '../lib/localDate';
import { supabase } from '../lib/supabase';
import { useFinanceData } from '../hooks/useFinanceData';
import { useAuth } from '../providers/AuthProvider';
import type { LedgerEntry, TransactionType } from '../types/database';
import type { TripTransactionValue } from '../components/TripTransactionFields';
import { TripTransactionFields } from '../components/TripTransactionFields';
import { useTrips } from '../hooks/useTrips';
import { calculateCurrencyConversion } from '../lib/trips';
import { RecurringExpenseManager } from '../components/RecurringExpenseManager';

type ExpenseForm = {
  occurred_on: string;
  amount: string;
  type: TransactionType;
  category: string;
  merchant: string;
  payment_method: string;
  notes: string;
  trip: TripTransactionValue;
};

const today = localDateKey;

const emptyExpenseForm = (category = ''): ExpenseForm => ({
  occurred_on: today(),
  amount: '',
  type: 'expense',
  category,
  merchant: '',
  payment_method: 'Credit Card',
  notes: '',
  trip: { tripId: '', exchangeRate: '', actualHomeAmount: '' },
});

export function Transactions() {
  const { user } = useAuth();
  const { categories, merchantRules, profile, refresh } = useFinanceData({ recentTransactionLimit: 0, includeWealth: false });
  const { trips } = useTrips({ includeTransactions: false });
  const currency = profile?.currency ?? 'MYR';
  const activeCategories = categories.filter((category) => !category.is_archived);
  const [transactions, setTransactions] = useState<LedgerEntry[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [hasMore, setHasMore] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingForm, setEditingForm] = useState<ExpenseForm>(emptyExpenseForm());
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [sortBy, setSortBy] = useState('date_desc');
  const [purchaseId, setPurchaseId] = useState<string | null>(null);
  const pendingRead = useRef(0);
  const pageSize = 50;

  function showPurchase(id: string | null) {
    setPurchaseId(id);
    setEditingId(null);
    setTransactions([]);
    window.scrollTo(0, 0);
  }

  const filteredTransactions = transactions;

  const loadTransactions = useCallback(async (offset = 0, reloadCount = 0) => {
    if (!user) return false;
    const read = ++pendingRead.current;
    setListLoading(true);
    setListError('');
    let processingErrorMessage = '';
    if (offset === 0 && !reloadCount && !purchaseId) {
      const [recurringIncomeResult, recurringExpenseResult] = await Promise.all([
        supabase.rpc('process_recurring_incomes', { p_as_of: today() }),
        supabase.rpc('process_recurring_expenses', { p_as_of: today() }),
      ]);
      const processingError = [recurringIncomeResult, recurringExpenseResult].find((result) => result.error)?.error;
      if (processingError) {
        processingErrorMessage = `Recurring transactions could not be processed: ${processingError.message}. Existing history is shown below.`;
      }
    }
    // A new credit may sort ahead of a purchase on a previously loaded page.
    const count = reloadCount || pageSize;
    const nextRows: LedgerEntry[] = [];
    while (nextRows.length < count) {
      const from = offset + nextRows.length;
      const size = Math.min(count - nextRows.length, 500);
      const { data, error } = await readLedger(user.id, (query) => {
        if (purchaseId) return query.eq('id', purchaseId).limit(1);
        if (categoryFilter !== 'all') query = query.eq('category', categoryFilter);
        if (paymentFilter !== 'all') query = query.eq('payment_method', paymentFilter);
        if (typeFilter !== 'all') query = query.eq('type', typeFilter);
        if (search.trim()) {
          const term = `%${search.trim()}%`;
          query = query.or(`merchant.ilike.${term},category.ilike.${term},payment_method.ilike.${term},notes.ilike.${term}`);
        }

        if (sortBy === 'date_asc') query = query.order('occurred_on', { ascending: true });
        else if (sortBy === 'amount_desc') query = query.order('amount', { ascending: false });
        else if (sortBy === 'amount_asc') query = query.order('amount', { ascending: true });
        else if (sortBy === 'merchant_asc') query = query.order('merchant', { ascending: true });
        else query = query.order('occurred_on', { ascending: false });
        return query.range(from, from + size - 1);
      }, true);
      if (read !== pendingRead.current) return false;
      if (error) {
        setListLoading(false);
        setListError(`We could not load transactions: ${error.message}`);
        return false;
      }
      nextRows.push(...data);
      if (data.length < size) break;
    }
    setListLoading(false);
    setTransactions((current) => (offset > 0 ? [...current, ...nextRows] : nextRows));
    setHasMore(nextRows.length === count);
    setListError(processingErrorMessage);
    return true;
  }, [categoryFilter, paymentFilter, purchaseId, search, sortBy, typeFilter, user]);

  useEffect(() => {
    loadTransactions(0);
  }, [categoryFilter, loadTransactions, paymentFilter, search, sortBy, typeFilter]);

  function startEditing(transaction: LedgerEntry) {
    setEditingId(transaction.id);
    setEditingForm({
      occurred_on: transaction.occurred_on,
      amount: String(transaction.original_amount ?? transaction.amount),
      type: transaction.type,
      category: transaction.category,
      merchant: transaction.merchant ?? '',
      payment_method: transaction.payment_method ?? 'Credit Card',
      notes: transaction.notes ?? '',
      trip: {
        tripId: transaction.trip_id ?? '',
        exchangeRate: transaction.exchange_rate ? String(transaction.exchange_rate) : '',
        actualHomeAmount: transaction.home_currency_amount ? String(transaction.home_currency_amount) : '',
      },
    });
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editingId) return;
    const original = transactions.find((transaction) => transaction.id === editingId);
    const selectedTrip = trips.find((trip) => trip.id === editingForm.trip.tripId) ?? null;
    const originalAmount = Number(editingForm.amount);
    const rate = Number(editingForm.trip.exchangeRate);
    if (!Number.isFinite(originalAmount) || originalAmount <= 0) {
      setListError('Amount must be greater than zero.');
      return;
    }
    if (selectedTrip && (!Number.isFinite(rate) || rate <= 0)) {
      setListError('Exchange rate must be greater than zero.');
      return;
    }
    const actualHomeAmount = editingForm.trip.actualHomeAmount ? Number(editingForm.trip.actualHomeAmount) : null;
    const conversion = selectedTrip ? calculateCurrencyConversion(originalAmount, rate, actualHomeAmount) : null;
    const { error: updateError } = await supabase
      .from('transactions')
      .update({
        occurred_on: editingForm.occurred_on,
        amount: conversion?.homeAmount ?? originalAmount,
        type: editingForm.type,
        category: editingForm.category,
        category_id: activeCategories.find((category) => category.name === editingForm.category)?.id ?? null,
        merchant: editingForm.merchant || null,
        payment_method: editingForm.payment_method,
        notes: editingForm.notes || null,
        trip_id: selectedTrip?.id ?? null,
        original_amount: selectedTrip ? originalAmount : null,
        original_currency: selectedTrip?.destination_currency ?? null,
        exchange_rate: conversion?.exchangeRate ?? null,
        home_currency_amount: conversion?.homeAmount ?? null,
      })
      .eq('id', editingId)
      .eq('user_id', user?.id ?? '');

    if (updateError) {
      setListError(updateError.message);
      return;
    }

    const learnedMerchant = editingForm.merchant || original?.merchant || '';
    if (user && learnedMerchant && original?.category !== editingForm.category) {
      await saveLearnedMerchantRule(user.id, learnedMerchant, editingForm.category);
    }

    setEditingId(null);
    loadTransactions(0);
    refresh();
  }

  async function saveLearnedMerchantRule(userId: string, merchant: string, category: string) {
    const existing = merchantRules.find(
      (rule) => rule.user_id === userId && rule.merchant_pattern.trim().toLowerCase() === merchant.trim().toLowerCase(),
    );

    if (existing) {
      await supabase.from('merchant_rules').update({ category, source: 'user', confidence: 1, is_active: true }).eq('id', existing.id);
      return;
    }

    await supabase.from('merchant_rules').insert({
      user_id: userId,
      merchant_pattern: merchant.trim(),
      category,
      source: 'user',
      confidence: 1,
      is_active: true,
    });
  }

  async function remove(id: string) {
    const confirmed = window.confirm('Delete this transaction?');
    if (!confirmed) return;
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) {
      setListError(error.code === '23503' ? 'Remove linked refunds before deleting this expense.' : error.message);
      return;
    }
    loadTransactions(0);
    refresh();
  }

  // Only annotate adjacent rows. Never regroup or reorder the server's results.
  const currentDate = today();
  const headingKey = (date: string) => date > currentDate ? 'Upcoming' : date;
  const dateSorted = sortBy === 'date_desc' || sortBy === 'date_asc';

  return (
    <>
      <PageHeader title="Transactions" eyebrow="Activity" />
      {purchaseId && (
        <button type="button" className="min-h-11 font-semibold text-brand-600" onClick={() => showPurchase(null)}>
          ← Back to Activity
        </button>
      )}
      <div hidden={Boolean(purchaseId)}>
      <div className="activity-filters">
        <Field label="Search">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <Input className="py-3 pl-10 text-base" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Merchant, category, notes" type="search" />
          </div>
        </Field>
        <Field label="Category">
          <Select className="py-3 text-base" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
            <option value="all">All categories</option>
            {categories.map((category) => <option key={category.id}>{category.name}</option>)}
          </Select>
        </Field>
        <Field label="Payment">
          <Select className="py-3 text-base" value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)}>
            <option value="all">All payments</option>
            {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
          </Select>
        </Field>
        <Field label="Type">
          <Select className="py-3 text-base" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as 'all' | TransactionType)}>
            <option value="all">All</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </Select>
        </Field>
        <Field label="Sort">
          <Select className="py-3 text-base" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value="date_desc">Newest first</option>
            <option value="date_asc">Oldest first</option>
            <option value="amount_desc">Highest amount</option>
            <option value="amount_asc">Lowest amount</option>
            <option value="merchant_asc">Merchant A-Z</option>
          </Select>
        </Field>
      </div>
      <details className="mt-1">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-brand-600">Recurring expenses</summary>
        <RecurringExpenseManager
          categories={categories}
          currency={currency}
          onChanged={() => {
            loadTransactions(0);
            refresh();
          }}
        />
      </details>
      </div>

      <section>
        {listError ? <ErrorMessage message={listError} /> : null}
        {listLoading && transactions.length === 0 ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-16" />)}
          </div>
        ) : null}
        {!listLoading && transactions.length === 0 ? <EmptyState title={purchaseId ? 'Expense unavailable' : 'No transactions yet'} description={purchaseId ? 'Return to Activity to refresh the list.' : 'Add expenses to populate your dashboard.'} /> : null}
        {transactions.length > 0 && filteredTransactions.length === 0 ? <EmptyState title="No matching transactions" description="Try a different search, filter, or sort option." /> : null}
        <div className="activity-list">
          {filteredTransactions.map((transaction, index) => (
            <Fragment key={transaction.id}>
              {dateSorted && (index === 0 || headingKey(filteredTransactions[index - 1].occurred_on) !== headingKey(transaction.occurred_on)) && (
                <h2 className="text-lg font-semibold">
                  {transaction.occurred_on > currentDate ? <span className="upcoming">Upcoming</span> : (
                    <time dateTime={transaction.occurred_on}>
                      {new Date(`${transaction.occurred_on}T00:00:00`).toLocaleDateString('en-MY', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </time>
                  )}
                </h2>
              )}
              <MobileTransactionCard
                upcoming={transaction.occurred_on > currentDate}
                showDate={!dateSorted}
                onViewPurchase={showPurchase}
                viewingPurchase={Boolean(purchaseId)}
                reload={() => loadTransactions(0, transactions.length + 1)}
                transaction={transaction}
                currency={currency}
                isEditing={editingId === transaction.id}
                editingForm={editingForm}
                activeCategories={activeCategories}
                trips={trips}
                setEditingForm={setEditingForm}
                onEdit={() => startEditing(transaction)}
                onDelete={() => remove(transaction.id)}
                onCancel={() => setEditingId(null)}
                onSave={saveEdit}
              />
            </Fragment>
          ))}
        </div>
        {hasMore ? (
          <div className="mt-4 flex justify-center">
            <Button type="button" className="min-h-11" onClick={() => loadTransactions(transactions.length)} disabled={listLoading}>
              {listLoading ? 'Loading...' : 'Load more'}
            </Button>
          </div>
        ) : null}
      </section>
    </>
  );
}

function EditExpenseForm({
  form,
  activeCategories,
  trips,
  setForm,
  onCancel,
  onSave,
}: {
  form: ExpenseForm;
  activeCategories: Array<{ id: string; name: string }>;
  trips: ReturnType<typeof useTrips>['trips'];
  setForm: (form: ExpenseForm) => void;
  onCancel: () => void;
  onSave: (event: FormEvent) => void;
}) {
  function updateTrip(trip: TripTransactionValue) {
    let amount = form.amount;
    if (form.trip.tripId && !trip.tripId) {
      const originalAmount = Number(form.amount);
      const rate = Number(form.trip.exchangeRate);
      const actualHomeAmount = form.trip.actualHomeAmount ? Number(form.trip.actualHomeAmount) : null;
      if (originalAmount > 0 && rate > 0) {
        amount = String(calculateCurrencyConversion(originalAmount, rate, actualHomeAmount).homeAmount);
      }
    }
    setForm({ ...form, amount, trip });
  }

  return (
    <form onSubmit={onSave} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <Input type="date" aria-label="Date" value={form.occurred_on} onChange={(event) => setForm({ ...form, occurred_on: event.target.value })} required />
      <Input type="number" aria-label="Amount" min="0.01" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required />
      <Select value={form.type} aria-label="Type" onChange={(event) => {
        const type = event.target.value as TransactionType;
        setForm({ ...form, type, trip: type === 'expense' ? form.trip : { tripId: '', exchangeRate: '', actualHomeAmount: '' } });
      }}>
        <option value="expense">Expense</option>
        <option value="income">Income</option>
      </Select>
      <Input value={form.merchant} aria-label="Merchant" onChange={(event) => setForm({ ...form, merchant: event.target.value })} placeholder="Merchant" />
      <Select value={form.category} aria-label="Category" onChange={(event) => setForm({ ...form, category: event.target.value })}>
        {activeCategories.map((category) => <option key={category.id}>{category.name}</option>)}
      </Select>
      <Select value={form.payment_method} aria-label="Payment method" onChange={(event) => setForm({ ...form, payment_method: event.target.value })}>
        {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
      </Select>
      <div className="flex gap-2">
        <Button type="submit" className="px-3" aria-label="Save transaction"><Save size={15} /></Button>
        <Button type="button" className="bg-slate-500 px-3 hover:bg-slate-600" onClick={onCancel} aria-label="Cancel edit"><X size={15} /></Button>
      </div>
      <div className="md:col-span-2 xl:col-span-3">
        <TextArea rows={2} aria-label="Notes" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Notes" />
      </div>
      <div className="contents xl:[&>*]:col-span-3">
        <TripTransactionFields
          trips={trips}
          value={form.trip}
          originalAmount={form.amount}
          disabled={form.type !== 'expense'}
          onChange={updateTrip}
        />
      </div>
    </form>
  );
}

function MobileTransactionCard({
  upcoming,
  showDate,
  onViewPurchase,
  viewingPurchase,
  reload,
  transaction,
  currency,
  isEditing,
  editingForm,
  activeCategories,
  trips,
  setEditingForm,
  onEdit,
  onDelete,
  onCancel,
  onSave,
}: {
  upcoming: boolean;
  showDate: boolean;
  onViewPurchase: (id: string | null) => void;
  viewingPurchase: boolean;
  reload: () => Promise<boolean>;
  transaction: LedgerEntry;
  currency: string;
  isEditing: boolean;
  editingForm: ExpenseForm;
  activeCategories: Array<{ id: string; name: string }>;
  trips: ReturnType<typeof useTrips>['trips'];
  setEditingForm: (form: ExpenseForm) => void;
  onEdit: () => void;
  onDelete: () => void;
  onCancel: () => void;
  onSave: (event: FormEvent) => void;
}) {
  if (isEditing) {
    return (
      <div className="rounded-[20px] border border-indigo-100 bg-indigo-50/60 p-4">
        <EditExpenseForm form={editingForm} activeCategories={activeCategories} trips={trips} setForm={setEditingForm} onCancel={onCancel} onSave={onSave} />
      </div>
    );
  }

  return (
    <article className="activity-row">
      <CategoryTile category={transaction.category} />
      <div className="min-w-0">
        <p className="font-semibold">{transaction.merchant ?? transaction.category}</p>
        {upcoming && <span className="upcoming">Upcoming</span>}
        {(showDate || upcoming) && <time className="block text-xs" dateTime={transaction.occurred_on}>{transaction.occurred_on}</time>}
        <p className="activity-meta mt-1 text-xs text-slate-500">
          <span>{transaction.category}</span>
          <span>{transaction.payment_method ?? '-'}</span>
          <span className="capitalize">{transaction.refund_of ? 'Refund' : transaction.type}</span>
        </p>
        {transaction.refund_of && (
          <button type="button" className="min-h-11 text-left text-sm font-semibold text-brand-600"
            onClick={() => onViewPurchase(transaction.refund_of ?? null)}>
            View purchase · {transaction.purchase_date}
          </button>
        )}
        {transaction.recurring_expense_id && <p className="text-xs text-brand-600">Recurring expense</p>}
        {transaction.trip_id && <p className="text-xs text-purple-700">Travel expense</p>}
        {transaction.notes && <p className="mt-2 text-sm text-slate-600">{transaction.notes}</p>}
      </div>
      <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-5">
        <p className={`font-bold tabular-nums ${transaction.type === 'income' ? 'text-emerald-600' : 'text-ink'}`}>
          {formatCurrency(transaction.amount, currency)}
        </p>
        {!transaction.refund_of && !transaction.refunds?.length && (
          <div className="flex gap-2">
            <button type="button" className="grid size-11 place-items-center rounded-xl border border-teal-300/40 bg-teal-400/15 text-brand-600 hover:bg-teal-400/25" onClick={onEdit} aria-label="Edit">
              <Pencil size={20} />
            </button>
            <button type="button" className="grid size-11 place-items-center rounded-xl border border-red-300/50 bg-red-500/20 text-red-600 hover:bg-red-500/30" onClick={onDelete} aria-label="Delete">
              <Trash2 size={20} />
            </button>
          </div>
        )}
      </div>
      {canRefund(transaction) && <RefundDetails expanded={viewingPurchase} entry={transaction} currency={currency} reload={reload} />}
    </article>
  );
}
