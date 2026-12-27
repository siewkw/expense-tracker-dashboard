import { useLocalMonthRange } from '../hooks/useLocalMonthRange';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, ErrorMessage, PageHeader, Skeleton, StatCard } from '../components/ui';
import { formatChartDay, formatCurrency, formatPercent } from '../lib/format';
import { useFinanceData } from '../hooks/useFinanceData';
import { PeriodPicker } from '../components/PeriodPicker';
import { useTravelReportingPreference } from '../hooks/useTravelReportingPreference';

export function Reports() {
  const { startDate, endDate, setStartDate, setEndDate } = useLocalMonthRange();
  const { includeTravelExpenses, setIncludeTravelExpenses } = useTravelReportingPreference();
  const { dailySummary, categorySummary, summary, profile, loading, error } = useFinanceData({
    startDate,
    endDate,
    recentTransactionLimit: 0,
    includeWealth: false,
    applyDashboardExclusions: true,
    includeTravelExpenses,
  });
  const currency = profile?.currency ?? 'MYR';
  const byCategory = categorySummary.map((item) => ({ category: item.category, amount: item.spending })).sort((a, b) => b.amount - a.amount);
  const largest = byCategory.find((item) => item.amount > 0);
  const positiveTotal = byCategory.reduce((total, item) => total + Math.max(0, item.amount), 0);
  const overspending = summary.categoryBudgets.filter((budget) => budget.spent > budget.amount).sort((a, b) => b.usedPercent - a.usedPercent);

  return (
    <>
      <PageHeader
        title="Reports"
        eyebrow="Selected period"
        action={
          <PeriodPicker
            startDate={startDate}
            endDate={endDate}
            setStartDate={setStartDate}
            setEndDate={setEndDate}
            includeTravelExpenses={includeTravelExpenses}
            setIncludeTravelExpenses={setIncludeTravelExpenses}
          />
        }
      />
      {error ? <ErrorMessage message={`We could not load reports. ${error}`} /> : null}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-28" />)}
        </div>
      ) : null}

      <div className={loading ? 'hidden' : 'mb-5 grid items-start gap-5 lg:grid-cols-2'}>
        <section className="balance-panel">
          <p className="eyebrow">{includeTravelExpenses ? 'Spending including travel' : 'Spending'}</p>
          <p className="balance-amount">{formatCurrency(summary.spending, currency)}</p>
          {dailySummary.length > 0 && (
            <div className="mt-4 h-40">
              <ResponsiveContainer>
                <AreaChart data={dailySummary} margin={{ left: 12, right: 12, top: 8 }}>
                  <defs>
                    <linearGradient id="daily-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6cddc9" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#6cddc9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="day" tickFormatter={formatChartDay} minTickGap={32} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip labelFormatter={formatChartDay} formatter={(value) => [formatCurrency(Number(value), currency), 'Spending']} />
                  <Area dataKey="spending" type="monotone" stroke="#6cddc9" strokeWidth={3} fill="url(#daily-fill)" dot={dailySummary.length === 1} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
        <div>
          <h2 className="mb-2 text-lg font-semibold">Spending mix</h2>
          <Card className="space-y-4">
            {byCategory.map((item) => (
              <div key={item.category}>
                <div className="mb-2 flex justify-between gap-3 text-sm">
                  <span className="font-semibold">{item.category}</span>
                  <span className="text-slate-500">{formatCurrency(item.amount, currency)}</span>
                </div>
                {item.amount < 0 ? <p className="text-sm text-brand-600">Net credit</p> :
                  <progress className="mix-bar" aria-label={item.category} value={item.amount} max={positiveTotal || 1} />}
              </div>
            ))}
            {!byCategory.length && <p className="text-sm text-slate-500">No spending categories for this period.</p>}
          </Card>
        </div>
      </div>

      <div className={loading ? 'hidden' : '-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 xl:grid-cols-4'}>
        <div className="w-[72vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none"><StatCard label="Cash flow" value={formatCurrency(summary.income - summary.spending, currency)} /></div>
        <div className="w-[72vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none"><StatCard label="Savings rate" value={formatPercent(summary.savingsRate)} /></div>
        <div className="w-[72vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none"><StatCard label="Budget used" value={formatPercent(summary.budgetUsedPercent)} detail={`${formatCurrency(summary.budgetSpending, currency)} of ${formatCurrency(summary.budget, currency)}`} /></div>
        <div className="w-[72vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none"><StatCard label="Largest category" value={largest?.category ?? 'No net spending'} detail={largest ? formatCurrency(largest.amount, currency) : undefined} /></div>
      </div>

      <Card className={loading ? 'hidden' : 'mt-6'}>
        <h2 className="font-sora text-lg font-semibold text-ink">Monthly Budget Report</h2>
        <p className="mb-5 mt-1 text-sm text-slate-500">A simple pulse check on your plan and remaining room.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-slate-500">
              <tr>
                <th className="py-2">Metric</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Usage</th>
                <th className="text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-100">
                <td className="py-3 font-medium">Budget</td>
                <td className="text-right">{formatCurrency(summary.budget, currency)}</td>
                <td className="text-right">{formatPercent(summary.budgetUsedPercent)}</td>
                <td className="text-right capitalize">{summary.budgetAlert}</td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="py-3 font-medium">Spending</td>
                <td className="text-right">{formatCurrency(summary.budgetSpending, currency)}</td>
                <td className="text-right">-</td>
                <td className="text-right">Tracked</td>
              </tr>
              <tr>
                <td className="py-3 font-medium">Remaining budget</td>
                <td className="text-right">{formatCurrency(summary.remainingBudget, currency)}</td>
                <td className="text-right">-</td>
                <td className="text-right">{summary.remainingBudget > 0 ? 'Available' : 'Used up'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card className={loading ? 'hidden' : 'mt-6'}>
        <h2 className="font-sora text-lg font-semibold text-ink">Spending by category</h2>
        <p className="mb-5 mt-1 text-sm text-slate-500">See where your money gathered during this period.</p>
        <div className="overflow-x-auto pb-2">
          <div className="h-72 min-w-[560px] sm:h-96 sm:min-w-0">
            <ResponsiveContainer>
              <BarChart data={byCategory}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => formatCurrency(Number(value), currency)} />
                <Bar dataKey="amount" fill="#6cddc9" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Card>

      <Card className={loading ? 'hidden' : 'mt-6'}>
        <h2 className="font-sora text-lg font-semibold text-ink">Overspending Report</h2>
        <p className="mb-5 mt-1 text-sm text-slate-500">Categories that moved beyond their planned limit.</p>
        {overspending.length === 0 ? (
          <p className="text-sm text-slate-600">No categories are over budget for the selected period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line text-slate-500">
                <tr>
                  <th className="py-2">Category</th>
                  <th className="text-right">Budget</th>
                  <th className="text-right">Spent</th>
                  <th className="text-right">Over by</th>
                  <th className="text-right">Usage</th>
                </tr>
              </thead>
              <tbody>
                {overspending.map((budget) => (
                  <tr key={budget.id} className="border-b border-slate-100">
                    <td className="py-3 font-medium">{budget.category}</td>
                    <td className="text-right">{formatCurrency(budget.amount, currency)}</td>
                    <td className="text-right">{formatCurrency(budget.spent, currency)}</td>
                    <td className="text-right text-red-700">{formatCurrency(budget.spent - budget.amount, currency)}</td>
                    <td className="text-right">{formatPercent(budget.usedPercent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
