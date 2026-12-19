export function expenseCategoryPreferenceKey(userId: string) {
  return `savelah:last-expense-category:${userId}`;
}

export function resolveExpenseCategory<T extends { id: string }>(
  activeCategories: readonly T[],
  currentChoiceId: string | null | undefined,
  rememberedChoiceId: string | null,
  recentCategory: T | undefined,
) {
  return activeCategories.find((category) => category.id === currentChoiceId)
    ?? activeCategories.find((category) => category.id === rememberedChoiceId)
    ?? recentCategory
    ?? activeCategories[0];
}
