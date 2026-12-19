import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, Save } from 'lucide-react';
import { Button, Card, Field, Input, PageHeader, Select, TextArea } from '../components/ui';
import { PAYMENT_METHODS } from '../constants/finance';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/AuthProvider';
import { useFinanceData } from '../hooks/useFinanceData';
import { useTrips } from '../hooks/useTrips';
import { TripTransactionFields, type TripTransactionValue } from '../components/TripTransactionFields';
import { calculateCurrencyConversion } from '../lib/trips';
import { localDateKey } from '../lib/localDate';
import { expenseCategoryPreferenceKey, resolveExpenseCategory } from '../lib/expenseCategory';

type RecentCategorySelection = {
  category: string;
  category_id: string | null;
};

export function AddExpense() {
  const { user } = useAuth();
  const { categories } = useFinanceData({ includeWealth: false });
  const { trips } = useTrips({ includeTransactions: false });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userId = user?.id;
  const categoryPreferenceKey = userId ? expenseCategoryPreferenceKey(userId) : null;
  const rememberedCategoryId = useMemo(() => {
    try {
      return categoryPreferenceKey ? window.localStorage.getItem(categoryPreferenceKey) : null;
    } catch {
      return null;
    }
  }, [categoryPreferenceKey]);
  const [categoryChoice, setCategoryChoice] = useState<{ userId: string; categoryId: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [recentCategorySelections, setRecentCategorySelections] = useState<RecentCategorySelection[]>([]);
  const [repeatMonthly, setRepeatMonthly] = useState(false);
  const [recurringDay, setRecurringDay] = useState(String(new Date().getDate()));
  const [tripFields, setTripFields] = useState<TripTransactionValue>({
    tripId: '',
    exchangeRate: '',
    actualHomeAmount: '',
  });
  const [form, setForm] = useState({
    occurred_on: localDateKey(),
    amount: '',
    merchant: '',
    payment_method: 'Credit Card',
    notes: '',
  });
  const activeCategories = useMemo(() => categories.filter((category) => !category.is_archived), [categories]);
  const selectedTrip = trips.find((trip) => trip.id === tripFields.tripId) ?? null;
  const recentCategorySuggestions = useMemo(() => {
    const activeById = new Map(activeCategories.map((category) => [category.id, category]));
    const activeByName = new Map(activeCategories.map((category) => [category.name.trim().toLowerCase(), category]));
    const seen = new Set<string>();
    const suggestions: typeof activeCategories = [];

    for (const selection of recentCategorySelections) {
      const category = (selection.category_id ? activeById.get(selection.category_id) : undefined)
        ?? activeByName.get(selection.category.trim().toLowerCase());
      if (!category || seen.has(category.id)) continue;
      seen.add(category.id);
      suggestions.push(category);
      if (suggestions.length === 4) break;
    }

    return suggestions;
  }, [activeCategories, recentCategorySelections]);

  useEffect(() => {
    if (!userId) {
      setRecentCategorySelections([]);
      return;
    }

    const accountId = userId;
    let cancelled = false;
    async function loadRecentCategorySelections() {
      const { data } = await supabase
        .from('transactions')
        .select('category,category_id')
        .eq('user_id', accountId)
        .eq('type', 'expense')
        .order('created_at', { ascending: false })
        .limit(100);

      if (!cancelled) setRecentCategorySelections((data ?? []) as RecentCategorySelection[]);
    }

    loadRecentCategorySelections();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const selectedCategory = resolveExpenseCategory(
    activeCategories,
    categoryChoice && categoryChoice.userId === userId ? categoryChoice.categoryId : null,
    rememberedCategoryId,
    recentCategorySuggestions[0],
  );
  const selectedCategoryName = selectedCategory?.name ?? '';

  function selectCategory(categoryId: string) {
    if (!userId || !categoryPreferenceKey) return;
    setCategoryChoice({ userId, categoryId });
    try {
      window.localStorage.setItem(categoryPreferenceKey, categoryId);
    } catch {
      // The current selection still works if this browser blocks storage.
    }
  }

  useEffect(() => {
    const requestedTripId = searchParams.get('trip');
    const requestedTrip = trips.find((trip) => trip.id === requestedTripId);
    if (requestedTrip && !tripFields.tripId) {
      setTripFields({
        tripId: requestedTrip.id,
        exchangeRate: String(requestedTrip.default_exchange_rate),
        actualHomeAmount: '',
      });
      setRepeatMonthly(false);
    }
  }, [searchParams, tripFields.tripId, trips]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setSaving(true);
    setMessage('');

    const originalAmount = Number(form.amount);
    const rate = Number(tripFields.exchangeRate);
    const actualHomeAmount = tripFields.actualHomeAmount ? Number(tripFields.actualHomeAmount) : null;
    if (!Number.isFinite(originalAmount) || originalAmount <= 0) {
      setSaving(false);
      setMessage('Amount must be greater than zero.');
      return;
    }
    if (selectedTrip && (!Number.isFinite(rate) || rate <= 0)) {
      setSaving(false);
      setMessage('Exchange rate must be greater than zero.');
      return;
    }
    const conversion = selectedTrip
      ? calculateCurrencyConversion(originalAmount, rate, actualHomeAmount)
      : null;
    const { error } = await supabase.from('transactions').insert({
      user_id: user.id,
      occurred_on: form.occurred_on,
      amount: conversion?.homeAmount ?? originalAmount,
      type: 'expense',
      category: selectedCategoryName,
      category_id: selectedCategory?.id ?? null,
      merchant: form.merchant || null,
      payment_method: form.payment_method,
      notes: form.notes || null,
      tags: [],
      recurring_income_id: null,
      recurring_expense_id: null,
      trip_id: selectedTrip?.id ?? null,
      original_amount: selectedTrip ? originalAmount : null,
      original_currency: selectedTrip?.destination_currency ?? null,
      exchange_rate: conversion?.exchangeRate ?? null,
      home_currency_amount: conversion?.homeAmount ?? null,
    });

    if (error) {
      setSaving(false);
      setMessage(error.message);
      return;
    }

    if (repeatMonthly && !selectedTrip) {
      const [year, month] = form.occurred_on.split('-').map(Number);
      const nextMonth = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
      const { error: scheduleError } = await supabase.from('recurring_expenses').insert({
        user_id: user.id,
        merchant: form.merchant.trim() || selectedCategoryName,
        amount: Number(form.amount),
        category: selectedCategoryName,
        category_id: selectedCategory?.id ?? null,
        day_of_month: Number(recurringDay),
        start_month: nextMonth,
        payment_method: form.payment_method,
        notes: form.notes.trim() || null,
        tags: [],
        is_active: true,
      });

      if (scheduleError) {
        setSaving(false);
        setMessage(`Expense saved, but the monthly schedule could not be created: ${scheduleError.message}`);
        return;
      }
    }

    setSaving(false);
    navigate(selectedTrip ? `/trips/${selectedTrip.id}` : '/transactions');
  }

  return (
    <>
      <PageHeader
        title="Add Expense"
        description="Amount, merchant, category, save."
        action={<Link to="/income" className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 px-4 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100">Add income instead</Link>}
      />
      <Card className="mx-auto max-w-3xl">
        <form onSubmit={submit} className="grid gap-4 pb-20 sm:grid-cols-2 sm:pb-0">
          <TripTransactionFields
            trips={trips}
            value={tripFields}
            originalAmount={form.amount}
            onChange={(value) => {
              setTripFields(value);
              if (value.tripId) setRepeatMonthly(false);
            }}
          />
          <div className="order-1 sm:order-none">
            <Field label={selectedTrip ? `Amount in ${selectedTrip.destination_currency}` : 'Amount'}>
              <Input
                className="py-3 text-lg font-semibold"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                enterKeyHint="next"
                autoFocus
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
                placeholder="0.00"
                required
              />
            </Field>
          </div>
          <div className="order-2 sm:order-none">
            <Field label="Merchant">
              <Input
                className="py-3 text-base"
                enterKeyHint="next"
                autoComplete="organization"
                value={form.merchant}
                onChange={(event) => setForm({ ...form, merchant: event.target.value })}
                placeholder="Where did you spend?"
              />
            </Field>
          </div>
          <div className="order-3 sm:order-none">
            <Field label="Category">
              <Select className="py-3 text-base" value={selectedCategory?.id ?? ''} onChange={(event) => selectCategory(event.target.value)}>
                {activeCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </Select>
            </Field>
            {recentCategorySuggestions.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-2" aria-label="Recent category shortcuts">
                {recentCategorySuggestions.map((category) => {
                  const isSelected = selectedCategory?.id === category.id;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold shadow-sm transition ${
                        isSelected
                          ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-indigo-700'
                      }`}
                      onClick={() => selectCategory(category.id)}
                      aria-pressed={isSelected}
                    >
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: category.color }} />
                      {category.name}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
          <div className="order-4 sm:order-none">
            <Field label="Payment method">
              <Select className="py-3 text-base" value={form.payment_method} onChange={(event) => setForm({ ...form, payment_method: event.target.value })}>
                {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
              </Select>
            </Field>
          </div>
          <div className="order-5 sm:order-none">
            <Field label="Date">
              <Input className="py-3 text-base" type="date" value={form.occurred_on} onChange={(event) => setForm({ ...form, occurred_on: event.target.value })} required />
            </Field>
          </div>
          <div className="order-6 sm:order-none sm:col-span-2">
            <Field label="Notes">
              <TextArea className="text-base" rows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </Field>
          </div>
          {!selectedTrip ? <div className="order-7 rounded-[20px] border border-indigo-100 bg-indigo-50/70 p-4 sm:order-none sm:col-span-2">
            <label className="flex cursor-pointer items-start justify-between gap-4">
              <span className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm">
                  <CalendarClock size={19} />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-ink">Repeat this expense monthly</span>
                  <span className="mt-1 block text-sm text-slate-500">Log this expense now, then add it automatically each month.</span>
                </span>
              </span>
              <input
                type="checkbox"
                className="mt-2 h-5 w-5 accent-indigo-600"
                checked={repeatMonthly}
                onChange={(event) => setRepeatMonthly(event.target.checked)}
              />
            </label>
            {repeatMonthly ? (
              <div className="mt-4 max-w-xs">
                <Field label="Repeat on day">
                  <Input
                    type="number"
                    min="1"
                    max="31"
                    value={recurringDay}
                    onChange={(event) => setRecurringDay(event.target.value)}
                    required
                  />
                </Field>
                <p className="mt-2 text-xs text-slate-500">For shorter months, SaveLah uses the final day of the month.</p>
              </div>
            ) : null}
          </div> : null}
          {message ? <p className="order-8 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700 sm:order-none sm:col-span-2">{message}</p> : null}
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-white/95 p-3 backdrop-blur sm:static sm:order-none sm:col-span-2 sm:border-0 sm:bg-transparent sm:p-0">
            <Button className="min-h-12 w-full text-base sm:w-auto" type="submit" disabled={saving || activeCategories.length === 0}>
              <Save size={16} />
              {saving ? 'Saving...' : 'Save expense'}
            </Button>
            {activeCategories.length === 0 ? <p className="mt-2 text-sm text-slate-600">Add an active category in Settings before saving expenses.</p> : null}
          </div>
        </form>
      </Card>
    </>
  );
}
