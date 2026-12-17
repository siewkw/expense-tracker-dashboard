import type { Budget, MonthlyBudget } from '../types/database';

export function getEffectiveMonthlyBudget(budgets: MonthlyBudget[], month: string) {
  return budgets.reduce<MonthlyBudget | null>((effectiveBudget, budget) => {
    if (budget.month > month || (effectiveBudget && budget.month <= effectiveBudget.month)) {
      return effectiveBudget;
    }

    return budget;
  }, null);
}

export function getEffectiveCategoryBudgets(budgets: Budget[], month: string) {
  const effectiveBudgets = new Map<string, Budget>();

  budgets.forEach((budget) => {
    if (budget.month > month) return;

    const effectiveBudget = effectiveBudgets.get(budget.category);
    if (!effectiveBudget || budget.month > effectiveBudget.month) {
      effectiveBudgets.set(budget.category, budget);
    }
  });

  return [...effectiveBudgets.values()];
}
