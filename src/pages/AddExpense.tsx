import { nextMonthStart } from '../lib/month';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Field, Input, PageHeader, Select, TextArea } from '../components/ui';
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
  const { categories, profile } = useFinanceData({ includeWealth: false });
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
    const recurring = repeatMonthly && !selectedTrip;
    const nextMonth = recurring ? nextMonthStart(form.occurred_on.slice(0, 7)) : null;
    if (recurring && !nextMonth) {
      setMessage('Choose a complete expense date with a valid following month.');
      return;
    }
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

    if (nextMonth) {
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
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Add Expense"
        eyebrow="Quick add"
        action={<Link to="/income" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">Add income instead</Link>}
      />
      <form onSubmit={submit} className="expense-form">
        <div className="balance-panel">
          <Field label={selectedTrip ? `Amount in ${selectedTrip.destination_currency}` : 'Amount'}>
            <span className="amount-entry">
              <span aria-hidden="true">{selectedTrip?.destination_currency ?? (profile?.currency && profile.currency !== 'MYR' ? profile.currency : 'RM')}</span>
              <Input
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
            </span>
          </Field>
        </div>
        <div className="ledger field-group">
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

          <Field label="Category">
            <Select className="py-3 text-base" value={selectedCategory?.id ?? ''} onChange={(event) => selectCategory(event.target.value)}>
              {activeCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
          </Field>
        </div>
        {recentCategorySuggestions.length > 0 ? (
          <div>
            <p className="eyebrow">Recent category shortcuts</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Recent category shortcuts">
              {recentCategorySuggestions.map((category) => {
                const isSelected = selectedCategory?.id === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold shadow-sm transition ${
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
          </div>
        ) : null}
        <div className="ledger field-group">
          <Field label="Payment method">
            <Select className="py-3 text-base" value={form.payment_method} onChange={(event) => setForm({ ...form, payment_method: event.target.value })}>
              {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
            </Select>
          </Field>
          <Field label="Date">
            <Input className="py-3 text-base" type="date" value={form.occurred_on} onChange={(event) => setForm({ ...form, occurred_on: event.target.value })} required />
          </Field>
          <Field label="Notes">
            <TextArea className="text-base" rows={1} placeholder="Optional" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </Field>
          <div className="trip-fields">
            <TripTransactionFields
              trips={trips}
              value={tripFields}
              originalAmount={form.amount}
              onChange={(value) => {
                setTripFields(value);
                if (value.tripId) setRepeatMonthly(false);
              }}
            />
          </div>
          {!selectedTrip ? (
            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 text-sm">
              <span>Repeat this expense monthly</span>
              <input
                type="checkbox"
                className="repeat-switch"
                checked={repeatMonthly}
                onChange={(event) => setRepeatMonthly(event.target.checked)}
              />
            </label>
          ) : null}
          {!selectedTrip && repeatMonthly ? (
            <div className="pb-4 pt-3">
              <p className="mb-3 text-sm text-slate-500">Log this expense now, then add it automatically each month.</p>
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
              <p className="mt-2 text-xs text-slate-500">For shorter months, SaveX uses the final day of the month.</p>
            </div>
          ) : null}
        </div>
        {message ? <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</p> : null}
        <div className="expense-save">
          <Button className="min-h-12 w-full text-base" type="submit" disabled={saving || activeCategories.length === 0}>
            {saving ? 'Saving...' : 'Save expense'}
          </Button>
          {activeCategories.length === 0 ? <p className="mt-2 text-sm text-slate-600">Add an active category in Settings before saving expenses.</p> : null}
        </div>
      </form>
    </div>
  );
}
