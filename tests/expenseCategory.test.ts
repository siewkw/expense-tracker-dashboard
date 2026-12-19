import assert from 'node:assert/strict';
import test from 'node:test';
import { expenseCategoryPreferenceKey, resolveExpenseCategory } from '../src/lib/expenseCategory.ts';

const car = { id: 'car', name: 'Car' };
const shopping = { id: 'shopping', name: 'Shopping' };
const meals = { id: 'meals', name: 'Weekend Meals' };
const active = [car, shopping, meals];

test('a selection made in the form survives a late history response', () => {
  assert.equal(resolveExpenseCategory(active, shopping.id, car.id, meals), shopping);
});

test('reopening remembers the last selected category rather than the first or the last saved', () => {
  assert.equal(resolveExpenseCategory(active, null, shopping.id, meals), shopping);
});

test('a deleted or archived selection falls back to the most recent active category', () => {
  assert.equal(resolveExpenseCategory([car, meals], null, shopping.id, meals), meals);
});

test('with no selection or history the first active category remains the fallback', () => {
  assert.equal(resolveExpenseCategory(active, null, null, undefined), car);
  assert.equal(resolveExpenseCategory([], null, null, undefined), undefined);
});

test('remembered choices are scoped to the account', () => {
  assert.notEqual(expenseCategoryPreferenceKey('first'), expenseCategoryPreferenceKey('second'));
});
