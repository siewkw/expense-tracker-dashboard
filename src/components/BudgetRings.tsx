import { automaticRing } from '../lib/homeBudgetRings';
import { formatPercent } from '../lib/format';
import type { useFinanceData } from '../hooks/useFinanceData';

type BudgetSummary = Pick<ReturnType<typeof useFinanceData>['summary'], 'budget' | 'budgetUsedPercent' | 'categoryBudgets'>;

const categoryColors = ['var(--amber)', '#a9bfff'];

function Ring({ radius, usage, color, width }: { radius: number; usage: number; color: string; width: number }) {
  // Cap only the drawn arc. The legend keeps the full over-budget percentage.
  const progress = Math.max(0, Math.min(usage, 1));
  return (
    <g fill="none" strokeWidth={width} transform="rotate(-90 50 50)">
      <circle cx="50" cy="50" r={radius} stroke="currentColor" opacity=".14" />
      {progress > 0 && (
        <circle cx="50" cy="50" r={radius} stroke={color} pathLength="1"
          strokeDasharray={`${progress} 1`} strokeLinecap="round" />
      )}
    </g>
  );
}

export function BudgetRings({ summary, categoryRings }: {
  summary: BudgetSummary;
  categoryRings?: BudgetSummary['categoryBudgets'];
}) {
  if (summary.budget <= 0) return <p className="mt-3 text-sm text-slate-500">No budget set</p>;

  const automatic = automaticRing(summary.categoryBudgets);
  const rings = categoryRings ?? (automatic ? [automatic] : []);
  const compact = rings.length === 2;
  const width = compact ? 7 : 9;
  const monthly = formatPercent(summary.budgetUsedPercent);
  return (
    <div className="budget-rings">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <Ring radius={44} width={width} usage={summary.budgetUsedPercent} color="var(--teal)" />
        {rings.map((budget, index) => (
          <Ring key={budget.id} radius={compact ? 34 - index * 10 : 30} width={width}
            usage={budget.usedPercent} color={categoryColors[index]} />
        ))}
        <text x="50" y="50" textAnchor="middle" dy=".35em" fontWeight="700" fill="currentColor"
          fontSize={Math.min(15, (compact ? 60 : 76) / monthly.length)}>{monthly}</text>
      </svg>
      <div className="min-w-0 space-y-2 text-sm">
        <p className="font-semibold"><span className="swatch" />Monthly limit · {monthly}</p>
        {rings.map((budget, index) => (
          <p key={budget.id} className="text-slate-600">
            <span className="swatch" style={{ backgroundColor: categoryColors[index] }} />
            {budget.category} · <span className="whitespace-nowrap">{formatPercent(budget.usedPercent)}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
