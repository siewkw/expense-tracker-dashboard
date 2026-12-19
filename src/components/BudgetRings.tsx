import { formatPercent } from '../lib/format';
import type { useFinanceData } from '../hooks/useFinanceData';

type BudgetSummary = Pick<ReturnType<typeof useFinanceData>['summary'], 'budget' | 'budgetUsedPercent' | 'categoryBudgets'>;

function Ring({ radius, usage, color }: { radius: number; usage: number; color: string }) {
  // Cap only the drawn arc. The legend keeps the full over-budget percentage.
  const progress = Math.max(0, Math.min(usage, 1));
  return (
    <g fill="none" strokeWidth="9" transform="rotate(-90 50 50)">
      <circle cx="50" cy="50" r={radius} stroke="currentColor" opacity=".14" />
      {progress > 0 && (
        <circle cx="50" cy="50" r={radius} stroke={color} pathLength="1"
          strokeDasharray={`${progress} 1`} strokeLinecap="round" />
      )}
    </g>
  );
}

export function BudgetRings({ summary }: { summary: BudgetSummary }) {
  const category = summary.categoryBudgets.find((item) => item.amount > 0);
  if (summary.budget <= 0) return <p className="mt-3 text-sm text-slate-500">No budget set</p>;

  const monthly = formatPercent(summary.budgetUsedPercent);
  return (
    <div className="budget-rings">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <Ring radius={44} usage={summary.budgetUsedPercent} color="var(--teal)" />
        {category && <Ring radius={30} usage={category.usedPercent} color="var(--amber)" />}
        <text x="50" y="50" textAnchor="middle" dy=".35em" fontWeight="700" fill="currentColor"
          fontSize={Math.min(15, 76 / monthly.length)}>{monthly}</text>
      </svg>
      <div className="min-w-0 space-y-2 text-sm">
        <p className="font-semibold"><span className="swatch" />Monthly limit · {monthly}</p>
        {category && (
          <p className="text-slate-600"><span className="swatch inner" />{category.category} · {formatPercent(category.usedPercent)}</p>
        )}
      </div>
    </div>
  );
}
