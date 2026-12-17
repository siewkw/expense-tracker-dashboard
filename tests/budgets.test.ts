import assert from 'node:assert/strict';
import test from 'node:test';
import { getEffectiveCategoryBudgets, getEffectiveMonthlyBudget } from '../src/lib/budgets.ts';
import type { Budget, MonthlyBudget } from '../src/types/database.ts';

function monthlyBudget(month: string, amount: number): MonthlyBudget {
  return {
    id: `monthly-${month}`,
    user_id: 'user-id',
    month,
    amount,
    created_at: `${month}T00:00:00Z`,
    updated_at: `${month}T00:00:00Z`,
  };
}

function categoryBudget(category: string, month: string, amount: number): Budget {
  return {
    id: `${category}-${month}`,
    user_id: 'user-id',
    category,
    month,
    amount,
    created_at: `${month}T00:00:00Z`,
    updated_at: `${month}T00:00:00Z`,
  };
}

test('monthly budget continues into following months until a newer amount is saved', () => {
  const budgets = [
    monthlyBudget('2026-07-01', 3_000),
    monthlyBudget('2026-04-01', 2_500),
  ];

  assert.equal(getEffectiveMonthlyBudget(budgets, '2026-06-01')?.amount, 2_500);
  assert.equal(getEffectiveMonthlyBudget(budgets, '2026-08-01')?.amount, 3_000);
  assert.equal(getEffectiveMonthlyBudget(budgets, '2026-03-01'), null);
});

test('each category allocation continues until that category receives a newer saved amount', () => {
  const budgets = [
    categoryBudget('Food', '2026-04-01', 600),
    categoryBudget('Transport', '2026-04-01', 300),
    categoryBudget('Food', '2026-07-01', 750),
    categoryBudget('Transport', '2026-07-01', 0),
    categoryBudget('Travel', '2026-09-01', 1_000),
  ];

  const effective = getEffectiveCategoryBudgets(budgets, '2026-08-01');
  const amounts = new Map(effective.map((budget) => [budget.category, budget.amount]));

  assert.deepEqual(Object.fromEntries(amounts), {
    Food: 750,
    Transport: 0,
  });
});
