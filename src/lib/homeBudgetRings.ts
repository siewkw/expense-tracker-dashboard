import type { Budget, Category } from '../types/database';

type RingBudget = Pick<Budget, 'category' | 'amount'>;
type RingCategory = Pick<Category, 'id' | 'name' | 'is_archived' | 'exclude_from_dashboard'>;

// Missing preference = automatic. An empty array explicitly hides all category rings.
export type RingPreference = string[] | null;

export function ringPreferenceKey(userId: string) {
  return `savelah:home-budget-rings:${userId}`;
}

export function parseRingPreference(raw: string | null): RingPreference {
  if (raw === null) return null;
  try {
    const ids: unknown = JSON.parse(raw);
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string' && id.length > 0)) return null;
    return [...new Set<string>(ids)].slice(0, 2);
  } catch {
    return null;
  }
}

export function automaticRing<T extends RingBudget>(budgets: readonly T[]) {
  return budgets.find((budget) => budget.amount > 0);
}

export function ringOptions<T extends RingBudget>(categories: readonly RingCategory[], budgets: readonly T[]) {
  // Budgets are keyed by category name. Store category IDs so a new month's
  // allocation can replace the budget row without changing the user's choice.
  const byName = new Map(budgets.map((budget) => [budget.category, budget]));
  return categories.flatMap(({ id, name, is_archived, exclude_from_dashboard }) => {
    const budget = byName.get(name);
    if (is_archived || exclude_from_dashboard || !budget || budget.amount <= 0) return [];
    return [{ id, budget }];
  });
}

export function selectedRings<T extends RingBudget>(options: { id: string; budget: T }[], ids: string[]) {
  const byId = new Map(options.map((option) => [option.id, option]));
  return [...new Set(ids)].flatMap((id) => byId.get(id) ?? []).slice(0, 2);
}
