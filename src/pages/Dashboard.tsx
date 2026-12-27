import { greeting, netSaved, peakSpending } from '../lib/appearance';
import { useAppearance } from '../hooks/useAppearance';
import { useLanguage } from '../providers/LanguageProvider';
import { useState } from 'react';
import { CategoryTile } from '../components/CategoryTile';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { BudgetRings } from '../components/BudgetRings';
import { localDateKey } from '../lib/localDate';
import { useLocalMonthRange } from '../hooks/useLocalMonthRange';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Percent, PiggyBank, ReceiptText, WalletCards } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, ErrorMessage, Skeleton } from '../components/ui';
import { CHART_COLORS } from '../constants/finance';
import { currentMonthDate, formatChartDay, formatCurrency, formatPercent } from '../lib/format';
import { useAuth } from '../providers/AuthProvider';
import { useHomeRingPreference } from '../hooks/useHomeRingPreference';
import { ringOptions, selectedRings } from '../lib/homeBudgetRings';
import { useFinanceData } from '../hooks/useFinanceData';
import { PeriodPicker } from '../components/PeriodPicker';
import { useTravelReportingPreference } from '../hooks/useTravelReportingPreference';

export function Dashboard() {
  const { name, hour, preferences } = useAppearance();
  const { t } = useLanguage();
  const living = preferences.theme === 'living';
  const { user } = useAuth();
  const { preference } = useHomeRingPreference(user?.id);
  const [showMoreBudgets, setShowMoreBudgets] = useState(false);
  const { startDate, endDate, setStartDate, setEndDate } = useLocalMonthRange();
  const { includeTravelExpenses, setIncludeTravelExpenses } = useTravelReportingPreference();
  const { transactions, dailySummary, categorySummary, summary, profile, categories, loading, error } = useFinanceData({
    startDate,
    endDate,
    recentTransactionLimit: 8,
    applyDashboardExclusions: true,
    includeTravelExpenses,
  });
  const currency = profile?.currency ?? 'MYR';
  const excludedCategoryCount = categories.filter((category) => category.exclude_from_dashboard).length;
  const trend = dailySummary.map((item) => ({ date: formatChartDay(item.day), spending: item.spending, income: item.income }));
  const peak = peakSpending(trend);
  const saved = netSaved(summary.income, summary.spending);
  const budgetStatus = summary.budgetAlert === 'critical' ? 'Critical' : summary.budgetAlert === 'warning' ? 'Keep an eye on this' : 'Looking good';
  const credits = categorySummary.filter((item) => item.spending < 0);
  const rankedCategories = categorySummary.filter((item) => item.spending > 0)
    .map((item) => ({ name: item.category, value: item.spending }))
    .sort((a, b) => b.value - a.value);
  const categoryTotal = rankedCategories.reduce((sum, item) => sum + item.value, 0);
  const categoryChart = rankedCategories.length > 5
    ? [
        ...rankedCategories.slice(0, 5),
        {
          name: 'Others',
          value: rankedCategories.slice(5).reduce((sum, item) => sum + item.value, 0),
        },
      ]
    : rankedCategories;

  const categoryRings = preference === null
    ? undefined
    : selectedRings(ringOptions(categories, summary.categoryBudgets), preference).map(({ budget }) => budget);

  const budgetsBySpending = [...summary.categoryBudgets].sort(
    (a, b) => b.spent - a.spent || a.category.localeCompare(b.category, 'en-MY'),
  );

  const thisMonth = startDate === currentMonthDate() && endDate === localDateKey();

  return (
    <>
      <header className="home-header mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-7">
        <div className="min-w-0">
          <BrandLogo size="sm" className="mb-3" />
          <p className="eyebrow">{t(greeting(hour))}</p>
          <h1 translate="no" dir="auto" className="text-3xl font-bold sm:text-4xl">{name}</h1>
        </div>
        <PeriodPicker
          startDate={startDate}
          endDate={endDate}
          setStartDate={setStartDate}
          setEndDate={setEndDate}
          includeTravelExpenses={includeTravelExpenses}
          setIncludeTravelExpenses={setIncludeTravelExpenses}
        />
      </header>
      {error ? <ErrorMessage message={`We could not load your dashboard data. ${error}`} /> : null}
      {excludedCategoryCount > 0 ? (
        <p className="mb-5 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">
          {excludedCategoryCount} {excludedCategoryCount === 1 ? 'category is' : 'categories are'} excluded from dashboard spending.
        </p>
      ) : null}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-28" />)}
        </div>
      ) : null}

      <div className={loading ? 'hidden' : 'home-grid mb-5'}>
        <section className="balance-panel">
          <p className="eyebrow">{includeTravelExpenses ? 'Spending including travel' : thisMonth ? 'Spent this month' : 'Spending'}</p>
          <p className="balance-amount">{formatCurrency(summary.spending, currency)}</p>
          <BudgetRings summary={summary} categoryRings={categoryRings} separate={living} wholePercent />
          {summary.budget > 0 && (
            <p className="mt-2 text-sm text-slate-600">{formatCurrency(summary.remainingBudget, currency)} left to spend</p>
          )}
        </section>
        <section className="trend-panel min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className={living ? 'trend-title' : 'eyebrow'}>{thisMonth ? 'Monthly trend' : 'Selected period'}</h2>
            {peak !== null && <p className="trend-peak text-sm text-brand-600">{t('Peak')} {formatCurrency(peak, currency)}</p>}
          </div>
          <div className="h-44">
            <ResponsiveContainer>
              {living ? (
                <AreaChart data={trend} margin={{ top: 10, bottom: 0, left: 8, right: 8 }}>
                  <defs>
                    <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop stopColor="#85e9d7" stopOpacity=".36" />
                      <stop offset="1" stopColor="#85e9d7" stopOpacity=".04" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="4 5" />
                  <XAxis dataKey="date" tick={{ fontSize: 13 }} axisLine={false} tickLine={false} minTickGap={15} />
                  <YAxis hide domain={[(min: number) => Math.min(min, 0), (max: number) => Math.max(max, 0)]} />
                  <Tooltip formatter={(value) => [formatCurrency(Number(value), currency), t('Spending')]} />
                  <Area baseValue={0} type="monotone" dataKey="spending" stroke="#97f1df" strokeWidth={3} dot={trend.length === 1}
                    fill="url(#trend-fill)" isAnimationActive={false} />
                </AreaChart>
              ) : (
                <LineChart data={trend} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <XAxis dataKey="date" tick={{ fill: '#b8cbd3', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#b8cbd3', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value), currency), 'Spending']}
                    labelFormatter={(label) => `Date ${label}`}
                    wrapperStyle={{ outline: 'none', zIndex: 10 }}
                  />
                  <Line type="monotone" dataKey="spending" stroke="#6cddc9" strokeWidth={3} dot={trend.length === 1} />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </section>
        <section className="recent-activity-card">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recent activity</h2>
            <Link className="flex min-h-11 items-center text-sm font-semibold text-brand-600" to="/transactions">
              View all <ChevronRight size={16} />
            </Link>
          </div>
          <div className="ledger">
            {transactions.length === 0 && <p className="py-5 text-sm text-slate-500">No transactions yet</p>}
            {transactions.map((transaction) => (
              <article key={transaction.id} className="flex items-center gap-3 py-4">
                <CategoryTile category={transaction.category} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{transaction.refund_of && 'Refund · '}{transaction.merchant ?? transaction.category}</p>
                  <p className="recent-activity-details text-xs text-slate-500">
                    {transaction.category}
                    <span className="block sm:inline"><span className="hidden sm:inline"> · </span>{transaction.occurred_on} · {transaction.payment_method ?? '-'}</span>
                  </p>
                </div>
                <p className="max-w-[46%] text-right text-sm font-bold tabular-nums">{formatCurrency(transaction.amount, currency)}</p>
              </article>
            ))}
          </div>
        </section>
      </div>

      <div className={loading ? 'hidden' : living ? 'home-metrics grid grid-cols-2 gap-3 xl:grid-cols-4' : '-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 xl:grid-cols-4'}>
        <KpiCard icon={ArrowUpRight} label="Income" value={formatCurrency(summary.income, currency)} tone="success" />
        <KpiCard icon={PiggyBank} label={thisMonth ? 'Saved this month' : 'Saved this period'}
          value={formatCurrency(saved, currency)} tone={saved < 0 ? 'danger' : 'success'} detail="Income minus net spending" />
        <KpiCard icon={ArrowDownRight} label="Expenses" value={formatCurrency(summary.spending, currency)} tone="danger" />
        <KpiCard icon={Percent} label="Savings" value={formatPercent(summary.savingsRate)} tone="purple" />
      </div>

      <div className={loading ? 'hidden' : 'home-stats mt-5 grid gap-4 sm:grid-cols-2'}>
        <KpiCard icon={ReceiptText} label="Budget used" value={formatPercent(summary.budgetUsedPercent)} tone="indigo" detail={`${formatCurrency(summary.budgetSpending, currency)} of ${formatCurrency(summary.budget, currency)} · ${t(budgetStatus)}`} compact />
        <KpiCard icon={WalletCards} label="Investments" value={formatCurrency(summary.investmentValue, currency)} tone="success" compact />
      </div>

      <div className={loading ? 'hidden' : 'mt-7 grid gap-5 xl:grid-cols-[0.9fr_1.1fr]'}>
        <Card>
          <SectionHeading title="Budget pulse" description="How this month's spending compares with your plan." />
          <div className="h-60 sm:h-72">
            <ResponsiveContainer>
              <BarChart stackOffset="sign" data={[{ name: 'Budget', spent: summary.budgetSpending, remaining: summary.remainingBudget }]}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => formatCurrency(Number(value), currency)} />
                <Legend />
                <Bar dataKey="spent" stackId="budget" fill={summary.budgetAlert === 'critical' ? '#ff9393' : summary.budgetAlert === 'warning' ? '#ffbc77' : '#6cddc9'} radius={[10, 10, 0, 0]} />
                <Bar dataKey="remaining" stackId="budget" fill="#7598a3" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <SectionHeading title="Category budgets" description="Your most important spending limits at a glance." />
          <div id="home-category-budgets" className="space-y-5">
            {budgetsBySpending.slice(0, showMoreBudgets ? 8 : 4).map((budget) => (
              <div key={budget.id}>
                <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                  <span className="font-medium text-ink">{budget.category}</span>
                  <span className="text-slate-600">{formatPercent(budget.usedPercent)}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100">
                  <div
                    className={budget.alert === 'critical' ? 'h-2.5 rounded-full bg-red-500' : budget.alert === 'warning' ? 'h-2.5 rounded-full bg-amber-500' : 'h-2.5 rounded-full bg-brand-500'}
                    style={{ width: `${Math.max(0, Math.min(budget.usedPercent * 100, 100))}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {formatCurrency(budget.spent, currency)} spent · {formatCurrency(budget.remaining, currency)} remaining
                </p>
              </div>
            ))}
            {summary.categoryBudgets.length === 0 ? <p className="text-sm text-slate-600">No category budgets set for this month.</p> : null}
          </div>
          {budgetsBySpending.length > 4 && (
            <button
              type="button"
              aria-expanded={showMoreBudgets}
              aria-controls="home-category-budgets"
              className="mt-2 min-h-11 w-full rounded-xl text-sm font-semibold text-brand-600 hover:underline"
              onClick={() => setShowMoreBudgets((expanded) => !expanded)}
            >
              {showMoreBudgets ? 'See less' : 'See more'}
            </button>
          )}
        </Card>
      </div>

      <div className={loading ? 'hidden' : 'mt-5 grid gap-5 xl:grid-cols-[1.4fr_0.8fr]'}>
        <Card>
          <SectionHeading title="Cash flow rhythm" description="Income and spending movement across the selected period." />
          <div className="h-60 sm:h-72">
            <ResponsiveContainer>
              <LineChart data={trend}>
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip labelFormatter={(label) => `Date ${label}`} formatter={(value) => formatCurrency(Number(value), currency)} />
                <Legend />
                <Line type="monotone" dataKey="spending" stroke="#6cddc9" strokeWidth={3} dot={trend.length === 1} />
                <Line type="monotone" dataKey="income" stroke="#ffbc77" strokeWidth={3} dot={trend.length === 1} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <SectionHeading title="Where it went" description={credits.length ? "Shares of positive net spending. Category credits are listed separately." : "Your spending mix by category."} />
          {categoryChart.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:items-center">
              <div className="h-52 sm:h-64">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={categoryChart} dataKey="value" nameKey="name" innerRadius="53%" outerRadius="78%" paddingAngle={3} cornerRadius={5}>
                      {categoryChart.map((entry, index) => (
                        <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(Number(value), currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid gap-2">
                {categoryChart.map((entry, index) => (
                  <div key={entry.name} className="flex min-w-0 items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">{entry.name}</span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-semibold text-ink">{formatCurrency(entry.value, currency)}</span>
                      <span className="block text-xs text-slate-400">{formatPercent(categoryTotal > 0 ? entry.value / categoryTotal : 0)}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No positive spending for this period.</p>
          )}
          {credits.map((item) => (
            <p className="mt-2 text-sm text-brand-600" key={item.category}>
              {item.category} · Net credit {formatCurrency(-item.spending, currency)}
            </p>
          ))}
        </Card>
      </div>

    </>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  tone,
  detail,
  compact = false,
}: {
  icon: typeof ArrowUpRight;
  label: string;
  value: string;
  tone: 'success' | 'danger' | 'purple' | 'indigo';
  detail?: string;
  compact?: boolean;
}) {
  const toneClass = {
    success: 'bg-emerald-50 text-emerald-600',
    danger: 'bg-red-50 text-red-500',
    purple: 'bg-purple-50 text-purple-600',
    indigo: 'bg-indigo-50 text-indigo-600',
  }[tone];

  return (
    <Card className={compact ? '' : 'w-[76vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none'}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</p>
          <p className={compact ? 'mt-2 text-xl font-bold text-ink' : 'mt-3 text-2xl font-bold text-ink'}>{value}</p>
          {detail ? <p className="mt-2 text-xs text-slate-500">{detail}</p> : null}
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${toneClass}`}>
          <Icon size={18} />
        </span>
      </div>
    </Card>
  );
}

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}
