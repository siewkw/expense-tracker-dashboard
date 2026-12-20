import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useHomeRingPreference } from '../hooks/useHomeRingPreference';
import { ringOptions, selectedRings, type RingPreference } from '../lib/homeBudgetRings';
import { useLanguage } from '../providers/LanguageProvider';
import type { Budget, Category } from '../types/database';
import { Card, Field, Select } from './ui';

type Props = {
  userId: string;
  categories: Category[];
  budgets: Budget[];
  loading: boolean;
};

export function HomeRingSettings({ userId, categories, budgets, loading }: Props) {
  const { t } = useLanguage();
  const { preference, savePreference } = useHomeRingPreference(userId);
  const [feedback, setFeedback] = useState('');
  const options = ringOptions(categories, budgets);
  const selected = selectedRings(options, preference ?? []);
  const [first, second] = selected.map(({ id }) => id);
  const unavailable = preference !== null && preference.length > selected.length;

  function save(ids: RingPreference) {
    setFeedback(savePreference(ids) ? 'Ring settings saved.' : 'Could not save ring settings in this browser.');
  }

  function changeFirst(value: string) {
    if (value === 'auto') save(null);
    else if (!value) save([]);
    else if (value === second) save([second, first]);
    else save(second ? [value, second] : [value]);
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">{t('Spent this month')}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-500">
        {t('Home always shows your monthly limit when set. Add up to two category rings.')}
      </p>
      <div className="mt-4 space-y-3">
        <Field label="First category">
          <Select disabled={loading} value={preference === null ? 'auto' : first ?? (unavailable ? 'missing' : '')} onChange={(event) => changeFirst(event.target.value)}>
            {!first && unavailable && <option value="missing" disabled>{t('Unavailable')}</option>}
            <option value="auto">{t('Automatic')}</option>
            <option value="">{t('Monthly limit only')}</option>
            {options.map(({ id, budget }) => <option key={id} value={id}>{budget.category}</option>)}
          </Select>
        </Field>
        {first && (
          <Field label="Second category">
            <Select disabled={loading} value={second ?? ''} onChange={(event) => save(event.target.value ? [first, event.target.value] : [first])}>
              <option value="">{t('None')}</option>
              {options.filter(({ id }) => id !== first).map(({ id, budget }) => (
                <option key={id} value={id}>{budget.category}</option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      <p className="mt-3 text-sm leading-5 text-slate-500">
        {t('Automatic shows the first positive category budget on Home. You can pick active categories included on Home with a budget above zero.')}
      </p>
      {!loading && options.length === 0 && (
        <Link to="/budgets" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">
          {t('Set a category budget')}
        </Link>
      )}
      {!loading && unavailable && (
        <p className="mt-2 text-sm text-amber-700">{t('Unavailable choices are hidden until eligible again. Pick new categories to replace them.')}</p>
      )}
      <p className="mt-3 text-xs text-slate-500">{t('Saved automatically for this account in this browser.')}</p>
      <p role="status" className="mt-1 text-sm text-brand-600">{t(feedback)}</p>
    </Card>
  );
}
