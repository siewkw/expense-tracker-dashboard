import { useCallback, useEffect, useMemo, useState } from 'react';
import { localDateKey } from '../lib/localDate';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/AuthProvider';
import type { Asset, Budget, Category, Investment, Liability, MerchantRule, MonthlyBudget, Profile, Property, Transaction } from '../types/database';
import { currentMonthDate } from '../lib/format';
import { getEffectiveCategoryBudgets, getEffectiveMonthlyBudget } from '../lib/budgets';
import { getErrorMessage } from '../lib/errors';

type DailySummary = {
  day: string;
  income: number;
  spending: number;
};

type CategorySummary = {
  category: string;
  spending: number;
};

type FinanceData = {
  profile: Profile | null;
  categories: Category[];
  merchantRules: MerchantRule[];
  transactions: Transaction[];
  dailySummary: DailySummary[];
  categorySummary: CategorySummary[];
  budgetCategorySummary: CategorySummary[];
  monthlyBudgets: MonthlyBudget[];
  budgets: Budget[];
  investments: Investment[];
  assets: Asset[];
  liabilities: Liability[];
  properties: Property[];
};

type FinanceDataOptions = {
  startDate?: string;
  endDate?: string;
  budgetMonth?: string;
  recentTransactionLimit?: number;
  includeWealth?: boolean;
  applyDashboardExclusions?: boolean;
  includeTravelExpenses?: boolean;
};

const today = localDateKey;
const recurringAutomationRuns = new Map<string, Promise<string | null>>();
const excludedBudgetSpendingCategories = new Set(['income', 'credit card repayment']);

function isBudgetSpendingCategory(category: string) {
  return !excludedBudgetSpendingCategories.has(category.trim().toLowerCase());
}

function processRecurringTransactions(userId: string) {
  const key = `${userId}:${today()}`;
  const existing = recurringAutomationRuns.get(key);
  if (existing) return existing;

  const run = Promise.all([
    Promise.resolve(supabase.rpc('process_recurring_incomes', { p_as_of: today() })),
    Promise.resolve(supabase.rpc('process_recurring_expenses', { p_as_of: today() })),
  ]).then(
    (results) => results.find((result) => result.error)?.error?.message ?? null,
    (processingError) => getErrorMessage(processingError),
  );

  recurringAutomationRuns.set(key, run);
  run.then((processingError) => {
    if (processingError) recurringAutomationRuns.delete(key);
  });
  return run;
}

const emptyData: FinanceData = {
  profile: null,
  categories: [],
  merchantRules: [],
  transactions: [],
  dailySummary: [],
  categorySummary: [],
  budgetCategorySummary: [],
  monthlyBudgets: [],
  budgets: [],
  investments: [],
  assets: [],
  liabilities: [],
  properties: [],
};

export function useFinanceData(options: FinanceDataOptions = {}) {
  const { user } = useAuth();
  const startDate = options.startDate ?? currentMonthDate();
  const endDate = options.endDate ?? today();
  const budgetMonth = options.budgetMonth ?? currentMonthDate();
  const recentTransactionLimit = options.recentTransactionLimit ?? 8;
  const includeWealth = options.includeWealth ?? true;
  const applyDashboardExclusions = options.applyDashboardExclusions ?? false;
  const includeTravelExpenses = options.includeTravelExpenses ?? false;
  const [data, setData] = useState<FinanceData>(emptyData);
  const [periodSummary, setPeriodSummary] = useState({ income: 0, spending: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    setError(null);
    const recurringProcessingError = await processRecurringTransactions(user.id);

    let recentTransactionsQuery = supabase
      .from('transactions')
      .select('id,user_id,occurred_on,amount,type,category,category_id,merchant,payment_method,notes,tags,recurring_income_id,recurring_expense_id,trip_id,original_amount,original_currency,exchange_rate,home_currency_amount,created_at,updated_at')
      .eq('user_id', user.id)
      .gte('occurred_on', startDate)
      .lte('occurred_on', endDate)
      .order('occurred_on', { ascending: false })
      .limit(recentTransactionLimit);
    if (!includeTravelExpenses) {
      recentTransactionsQuery = recentTransactionsQuery.is('trip_id', null);
    }

    const summaryArgs = {
      p_start_date: startDate,
      p_end_date: endDate,
      p_include_travel: includeTravelExpenses,
    };

    const [
      profile,
      categories,
      merchantRules,
      transactions,
      periodSummaryResult,
      dailySummary,
      categorySummary,
      budgetCategorySummary,
      monthlyBudgets,
      budgets,
      investments,
      assets,
      liabilities,
      properties,
    ] = await Promise.all([
      supabase.from('profiles').select('id,user_id,full_name,currency,monthly_income_target,monthly_budget_target,created_at,updated_at').eq('user_id', user.id).maybeSingle(),
      supabase.from('categories').select('id,user_id,name,color,is_archived,exclude_from_dashboard,created_at,updated_at').eq('user_id', user.id).order('is_archived', { ascending: true }).order('name', { ascending: true }),
      supabase.from('merchant_rules').select('id,user_id,merchant_pattern,category,source,confidence,is_active,created_at,updated_at').or(`user_id.is.null,user_id.eq.${user.id}`).eq('is_active', true).order('source', { ascending: false }).order('merchant_pattern', { ascending: true }),
      recentTransactionsQuery,
      supabase.rpc(applyDashboardExclusions ? 'get_dashboard_period_summary' : 'get_transaction_period_summary', summaryArgs),
      supabase.rpc(applyDashboardExclusions ? 'get_dashboard_daily_summary' : 'get_transaction_daily_summary', summaryArgs),
      supabase.rpc(applyDashboardExclusions ? 'get_dashboard_category_summary' : 'get_transaction_category_summary', summaryArgs),
      supabase.rpc(applyDashboardExclusions ? 'get_dashboard_category_summary' : 'get_transaction_category_summary', {
        p_start_date: startDate,
        p_end_date: endDate,
        p_include_travel: false,
      }),
      supabase.from('monthly_budgets').select('id,user_id,month,amount,created_at,updated_at').eq('user_id', user.id).lte('month', budgetMonth).order('month', { ascending: false }),
      supabase.from('budgets').select('id,user_id,category,month,amount,created_at,updated_at').eq('user_id', user.id).lte('month', budgetMonth).order('month', { ascending: false }),
      includeWealth ? supabase.from('investments').select('id,user_id,name,account,quantity,cost_basis,current_value,as_of,created_at,updated_at').eq('user_id', user.id).order('current_value', { ascending: false }) : Promise.resolve({ data: [], error: null }),
      includeWealth ? supabase.from('assets').select('id,user_id,name,asset_type,value,as_of,created_at,updated_at').eq('user_id', user.id).order('value', { ascending: false }) : Promise.resolve({ data: [], error: null }),
      includeWealth ? supabase.from('liabilities').select('id,user_id,name,liability_type,balance,as_of,created_at,updated_at').eq('user_id', user.id).order('balance', { ascending: false }) : Promise.resolve({ data: [], error: null }),
      includeWealth ? supabase.from('properties').select('id,user_id,name,address,market_value,mortgage_balance,as_of,created_at,updated_at').eq('user_id', user.id).order('market_value', { ascending: false }) : Promise.resolve({ data: [], error: null }),
    ]);

    const results = [profile, categories, merchantRules, transactions, periodSummaryResult, dailySummary, categorySummary, budgetCategorySummary, monthlyBudgets, budgets, investments, assets, liabilities, properties];
    const failure = results.find((result) => result.error);
    if (failure?.error) {
      setError(failure.error.message);
      setLoading(false);
      return;
    }

    const period = periodSummaryResult.data?.[0] ?? { income: 0, spending: 0 };
    setPeriodSummary({ income: Number(period.income), spending: Number(period.spending) });
    const loadedCategories = (categories.data ?? []) as Category[];
    const excludedCategoryIds = new Set(loadedCategories.filter((item) => item.exclude_from_dashboard).map((item) => item.id));
    const excludedCategoryNames = new Set(loadedCategories.filter((item) => item.exclude_from_dashboard).map((item) => item.name.toLowerCase()));
    const loadedTransactions = (transactions.data ?? []) as Transaction[];
    const loadedCategorySummary = (categorySummary.data ?? []).map((item) => ({ category: item.category, spending: Number(item.spending) }));
    const loadedBudgetCategorySummary = (budgetCategorySummary.data ?? []).map((item) => ({ category: item.category, spending: Number(item.spending) }));
    const visibleTransactions = applyDashboardExclusions
      ? loadedTransactions.filter((transaction) => transaction.type !== 'expense' || !(
        (transaction.category_id && excludedCategoryIds.has(transaction.category_id))
        || (!transaction.category_id && excludedCategoryNames.has(transaction.category.toLowerCase()))
      ))
      : loadedTransactions;

    setData({
      profile: profile.data ?? null,
      categories: loadedCategories,
      merchantRules: (merchantRules.data ?? []) as MerchantRule[],
      transactions: visibleTransactions,
      dailySummary: (dailySummary.data ?? []).map((item) => ({ day: item.day, income: Number(item.income), spending: Number(item.spending) })),
      categorySummary: loadedCategorySummary,
      budgetCategorySummary: loadedBudgetCategorySummary,
      monthlyBudgets: (monthlyBudgets.data ?? []) as MonthlyBudget[],
      budgets: (budgets.data ?? []) as Budget[],
      investments: (investments.data ?? []) as Investment[],
      assets: (assets.data ?? []) as Asset[],
      liabilities: (liabilities.data ?? []) as Liability[],
      properties: (properties.data ?? []) as Property[],
    });
    setError(recurringProcessingError);
    setLoading(false);
  }, [applyDashboardExclusions, budgetMonth, endDate, includeTravelExpenses, includeWealth, recentTransactionLimit, startDate, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const summary = useMemo(() => {
    const monthStart = budgetMonth;
    const income = periodSummary.income;
    const spending = periodSummary.spending;
    const monthlyBudgetRecord = getEffectiveMonthlyBudget(data.monthlyBudgets, monthStart);
    const excludedCategoryNames = new Set(
      applyDashboardExclusions
        ? data.categories.filter((item) => item.exclude_from_dashboard).map((item) => item.name.toLowerCase())
        : [],
    );
    const includedBudgets = getEffectiveCategoryBudgets(data.budgets, monthStart)
      .filter((item) => !excludedCategoryNames.has(item.category.toLowerCase()));
    const categoryBudgetTotal = includedBudgets.reduce((sum, item) => sum + item.amount, 0);
    const budget = monthlyBudgetRecord?.amount ?? categoryBudgetTotal;
    const budgetCategorySummary = data.budgetCategorySummary.filter((item) => isBudgetSpendingCategory(item.category));
    const budgetSpending = budgetCategorySummary.reduce((sum, item) => sum + item.spending, 0);
    const budgetUsedPercent = budget > 0 ? budgetSpending / budget : 0;
    const budgetAlert = budgetUsedPercent >= 1 ? 'critical' : budgetUsedPercent >= 0.8 ? 'warning' : 'healthy';
    const spendingByCategory = new Map(budgetCategorySummary.map((item) => [item.category, item.spending]));
    const categoryBudgets = includedBudgets
      .map((budgetItem) => {
        const spent = spendingByCategory.get(budgetItem.category) ?? 0;
        const usedPercent = budgetItem.amount > 0 ? spent / budgetItem.amount : 0;
        return {
          ...budgetItem,
          spent,
          remaining: budgetItem.amount - spent,
          usedPercent,
          alert: usedPercent >= 1 ? 'critical' : usedPercent >= 0.8 ? 'warning' : 'healthy',
        };
      });
    const investmentValue = data.investments.reduce((sum, item) => sum + item.current_value, 0);
    const assetValue = data.assets.reduce((sum, item) => sum + item.value, 0);
    const propertyEquity = data.properties.reduce((sum, item) => sum + item.market_value - item.mortgage_balance, 0);
    const liabilities = data.liabilities.reduce((sum, item) => sum + item.balance, 0);
    const netWorth = assetValue + investmentValue + propertyEquity - liabilities;
    const savingsRate = income > 0 ? (income - spending) / income : 0;

    return {
      income,
      spending,
      budgetSpending,
      budget,
      monthlyBudget: monthlyBudgetRecord,
      categoryBudgetTotal,
      remainingBudget: Math.max(budget - budgetSpending, 0),
      budgetUsedPercent,
      budgetAlert,
      categoryBudgets,
      savingsRate,
      investmentValue,
      netWorth,
      monthTransactions: data.transactions,
    };
  }, [applyDashboardExclusions, budgetMonth, data, periodSummary]);

  return { ...data, summary, loading, error, refresh, range: { startDate, endDate } };
}
