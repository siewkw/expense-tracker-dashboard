import { AppearanceSettings } from '../components/AppearanceSettings';
import { useAppearance } from '../hooks/useAppearance';
import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, Check, Ellipsis, Eye, EyeOff, Pencil, RotateCcw, Save, Sparkles, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HomeRingSettings } from '../components/HomeRingSettings';
import { Button, Card, Field, Input, PageHeader, Select } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/AuthProvider';
import { useFinanceData } from '../hooks/useFinanceData';
import { useLanguage } from '../providers/LanguageProvider';
import { useMobileShortcuts } from '../hooks/useMobileShortcuts';
import {
  appNavigationItems,
  DEFAULT_MOBILE_SHORTCUT_PATHS,
  MAX_MOBILE_SHORTCUTS,
} from '../lib/navigation';

export function Settings() {
  const { profileSaved } = useAppearance();
  const { user } = useAuth();
  const { categories, merchantRules, profile, refresh, summary, loading } = useFinanceData({ includeWealth: false });
  const [fullName, setFullName] = useState('');
  const [currency, setCurrency] = useState('MYR');
  const [password, setPassword] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [categoryColor, setCategoryColor] = useState('#18a46f');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingColor, setEditingColor] = useState('#18a46f');
  const [ruleMerchant, setRuleMerchant] = useState('');
  const [ruleCategory, setRuleCategory] = useState('');
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingRuleMerchant, setEditingRuleMerchant] = useState('');
  const [editingRuleCategory, setEditingRuleCategory] = useState('');
  const [message, setMessage] = useState('');
  const { language, setLanguage, t } = useLanguage();
  const {
    shortcutPaths: savedShortcutPaths,
    saveShortcutPaths,
  } = useMobileShortcuts(user?.id);
  const [shortcutDraft, setShortcutDraft] = useState(savedShortcutPaths);
  const [shortcutFeedback, setShortcutFeedback] = useState('');

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setCurrency(profile?.currency ?? 'MYR');
  }, [profile]);

  useEffect(() => {
    setShortcutDraft(savedShortcutPaths);
  }, [savedShortcutPaths]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      user_id: user.id,
      full_name: fullName,
      currency,
    });
    if (!error) profileSaved(fullName);
    setMessage(error ? error.message : t('Settings saved.'));
    refresh();
  }

  async function updatePassword(event: FormEvent) {
    event.preventDefault();
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(error ? error.message : t('Password updated.'));
    if (!error) setPassword('');
  }

  async function addCategory(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    const { error } = await supabase.from('categories').insert({
      user_id: user.id,
      name: categoryName.trim(),
      color: categoryColor,
      is_archived: false,
    });
    setMessage(error ? error.message : t('Category added.'));
    if (!error) {
      setCategoryName('');
      setCategoryColor('#18a46f');
      refresh();
    }
  }

  function startEditing(category: { id: string; name: string; color: string }) {
    setEditingCategoryId(category.id);
    setEditingName(category.name);
    setEditingColor(category.color);
  }

  async function saveCategory(categoryId: string) {
    const { error } = await supabase
      .from('categories')
      .update({ name: editingName.trim(), color: editingColor })
      .eq('id', categoryId);
    setMessage(error ? error.message : t('Category updated.'));
    if (!error) {
      setEditingCategoryId(null);
      refresh();
    }
  }

  async function deleteCategory(categoryId: string, categoryName: string) {
    if (!window.confirm(`Delete the category "${categoryName}"? Existing transactions and budgets will remain.`)) return;

    const { error } = await supabase.from('categories').delete().eq('id', categoryId);
    setMessage(error ? error.message : t('Category deleted.'));
    if (!error) {
      if (editingCategoryId === categoryId) setEditingCategoryId(null);
      refresh();
    }
  }

  async function setCategoryDashboardExclusion(categoryId: string, excludeFromDashboard: boolean) {
    const { error } = await supabase
      .from('categories')
      .update({ exclude_from_dashboard: excludeFromDashboard })
      .eq('id', categoryId);
    setMessage(error ? error.message : excludeFromDashboard ? 'Category excluded from dashboard spending.' : 'Category included in dashboard spending.');
    if (!error) refresh();
  }

  const activeCategories = categories.filter((category) => !category.is_archived);
  const learnedRules = merchantRules.filter((rule) => rule.user_id === user?.id);

  async function addMerchantRule(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    const { error } = await supabase.from('merchant_rules').insert({
      user_id: user.id,
      merchant_pattern: ruleMerchant.trim(),
      category: ruleCategory || activeCategories[0]?.name || 'Others',
      source: 'user',
      confidence: 1,
      is_active: true,
    });
    setMessage(error ? error.message : 'Merchant rule added.');
    if (!error) {
      setRuleMerchant('');
      setRuleCategory('');
      refresh();
    }
  }

  function startEditingRule(rule: { id: string; merchant_pattern: string; category: string }) {
    setEditingRuleId(rule.id);
    setEditingRuleMerchant(rule.merchant_pattern);
    setEditingRuleCategory(rule.category);
  }

  async function saveMerchantRule(ruleId: string) {
    const { error } = await supabase
      .from('merchant_rules')
      .update({ merchant_pattern: editingRuleMerchant.trim(), category: editingRuleCategory, source: 'user', confidence: 1 })
      .eq('id', ruleId);
    setMessage(error ? error.message : 'Merchant rule updated.');
    if (!error) {
      setEditingRuleId(null);
      refresh();
    }
  }

  async function deleteMerchantRule(ruleId: string) {
    const { error } = await supabase.from('merchant_rules').delete().eq('id', ruleId);
    setMessage(error ? error.message : 'Merchant rule deleted.');
    if (!error) refresh();
  }

  function toggleShortcut(path: string) {
    setShortcutFeedback('');
    if (shortcutDraft.includes(path)) {
      if (shortcutDraft.length === 1) {
        setShortcutFeedback(t('Keep at least one shortcut in the bottom bar.'));
        return;
      }
      setShortcutDraft(shortcutDraft.filter((item) => item !== path));
      return;
    }

    if (shortcutDraft.length >= MAX_MOBILE_SHORTCUTS) {
      setShortcutFeedback(t('You can choose up to 5 shortcuts.'));
      return;
    }

    setShortcutDraft([...shortcutDraft, path]);
  }

  function saveShortcuts() {
    saveShortcutPaths(shortcutDraft);
    setShortcutFeedback(t('Customized shortcuts saved.'));
  }

  return (
    <>
      <PageHeader title="Settings" description="Manage profile preferences and user-owned categories." />
      {message ? <p className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-700">{message}</p> : null}

      <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-4">
          <AppearanceSettings />
          <Link
            to="/changelog"
            className="group flex items-center gap-4 rounded-[22px] border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-purple-50 p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-indigo-200"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-indigo-600 text-white shadow-[0_10px_24px_rgba(79,70,229,0.2)]">
              <Sparkles size={21} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-sora text-lg font-semibold text-ink">{t('What’s New')}</span>
              <span className="mt-1 block text-sm text-slate-500">See recent SaveLah features, improvements, and fixes.</span>
            </span>
            <ArrowRight className="shrink-0 text-indigo-400 transition group-hover:translate-x-1" size={20} />
          </Link>
          {user && (
            <HomeRingSettings key={user.id} userId={user.id} categories={categories}
              budgets={summary.categoryBudgets} loading={loading} />
          )}
          <Card>
            <h2 className="mb-1 font-sora text-lg font-semibold text-ink">{t('Language')}</h2>
            <p className="mb-5 text-sm text-slate-500">{t('Choose the language used throughout SaveLah.')}</p>
            <Field label="Language">
              <Select value={language} onChange={(event) => setLanguage(event.target.value as 'en' | 'zh-CN')}>
                <option value="en">English</option>
                <option value="zh-CN">简体中文</option>
              </Select>
            </Field>
          </Card>
          <Card>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-sora text-lg font-semibold text-ink">{t('Customized Shortcuts')}</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  {t('Choose up to 5 side-panel tabs for your mobile bottom bar.')}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                {shortcutDraft.length}/{MAX_MOBILE_SHORTCUTS}
              </span>
            </div>

            <div
              className="mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2"
              role="group"
              aria-label={t('Available shortcuts')}
            >
              {appNavigationItems.map(({ to, label, icon: Icon }) => {
                const selectedIndex = shortcutDraft.indexOf(to);
                const isSelected = selectedIndex >= 0;
                const isDisabled = !isSelected && shortcutDraft.length >= MAX_MOBILE_SHORTCUTS;
                return (
                  <button
                    key={to}
                    type="button"
                    onClick={() => toggleShortcut(to)}
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    className={`flex min-h-14 items-center gap-3 rounded-2xl border px-3.5 text-left text-sm font-semibold transition ${
                      isSelected
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-200 hover:bg-white'
                    } disabled:cursor-not-allowed disabled:opacity-45`}
                  >
                    <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${isSelected ? 'bg-white text-indigo-600 shadow-sm' : 'bg-white text-slate-500'}`}>
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{t(label)}</span>
                    <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs ${
                      isSelected ? 'bg-indigo-600 text-white' : 'border border-slate-300 text-transparent'
                    }`}>
                      {isSelected ? selectedIndex + 1 : <Check size={13} />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{t('Bottom bar preview')}</p>
              <div
                className="grid overflow-hidden rounded-xl border border-slate-200 bg-white"
                style={{ gridTemplateColumns: `repeat(${shortcutDraft.length + 1}, minmax(0, 1fr))` }}
              >
                {shortcutDraft.map((path) => {
                  const item = appNavigationItems.find((navigationItem) => navigationItem.to === path);
                  if (!item) return null;
                  const Icon = item.icon;
                  return (
                    <span key={path} className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium text-slate-500">
                      <Icon size={18} />
                      <span className="max-w-full truncate">{t(item.shortLabel ?? item.label)}</span>
                    </span>
                  );
                })}
                <span className="flex min-h-14 flex-col items-center justify-center gap-1 text-[10px] text-slate-500">
                  <Ellipsis size={18} />
                  {t('More')}
                </span>
              </div>
            </div>

            {shortcutFeedback ? (
              <p className="mt-3 text-sm font-medium text-indigo-700" role="status">{shortcutFeedback}</p>
            ) : null}

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                className="flex-1"
                onClick={saveShortcuts}
                disabled={shortcutDraft.join('|') === savedShortcutPaths.join('|')}
              >
                Save shortcuts
              </Button>
              <button
                type="button"
                onClick={() => {
                  setShortcutDraft([...DEFAULT_MOBILE_SHORTCUT_PATHS]);
                  setShortcutFeedback('');
                }}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <RotateCcw size={16} />
                {t('Restore default')}
              </button>
            </div>
          </Card>
          <Card>
            <h2 className="mb-1 font-sora text-lg font-semibold text-ink">{t('Profile')}</h2>
            <p className="mb-5 text-sm text-slate-500">{t('Your personal details and preferred currency.')}</p>
            <form onSubmit={submit} className="space-y-4">
              <Field label="Email"><Input value={user?.email ?? ''} disabled /></Field>
              <Field label="Full name"><Input value={fullName} onChange={(event) => setFullName(event.target.value)} /></Field>
              <Field label="Currency"><Input value={currency} maxLength={3} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></Field>
              <Button type="submit">Save settings</Button>
            </form>
          </Card>
          <Card>
            <h2 className="mb-1 font-sora text-lg font-semibold text-ink">{t('Password')}</h2>
            <p className="mb-5 text-sm text-slate-500">{t('Keep your SaveLah account protected.')}</p>
            <form onSubmit={updatePassword} className="space-y-4">
              <Field label="New password"><Input type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required /></Field>
              <Button type="submit">Update password</Button>
            </form>
          </Card>
        </div>

        <Card>
          <div className="mb-5">
            <h2 className="font-sora text-lg font-semibold text-ink">{t('Category Management')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('Active categories appear throughout SaveLah. Use the eye button to include or exclude a category from dashboard spending only.')}</p>
          </div>

          <form onSubmit={addCategory} className="mb-6 grid gap-4 sm:grid-cols-[1fr_120px_auto]">
            <Field label="Category name">
              <Input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required />
            </Field>
            <Field label="Color">
              <Input type="color" value={categoryColor} onChange={(event) => setCategoryColor(event.target.value)} />
            </Field>
            <div className="flex items-end">
              <Button type="submit" className="w-full">Add category</Button>
            </div>
          </form>

          <CategoryList
            title={t('Active categories')}
            categories={activeCategories}
            editingCategoryId={editingCategoryId}
            editingName={editingName}
            editingColor={editingColor}
            onEdit={startEditing}
            onNameChange={setEditingName}
            onColorChange={setEditingColor}
            onSave={saveCategory}
            onDelete={deleteCategory}
            onToggleDashboard={(id, excluded) => setCategoryDashboardExclusion(id, !excluded)}
          />
        </Card>

        <Card className="xl:col-span-2">
          <div className="mb-5">
            <h2 className="font-sora text-lg font-semibold text-ink">{t('Merchant Rules')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('Your merchant rules power future auto-categorization.')}</p>
          </div>

          <form onSubmit={addMerchantRule} className="mb-6 grid gap-4 sm:grid-cols-[1fr_180px_auto]">
            <Field label="Merchant contains">
              <Input value={ruleMerchant} onChange={(event) => setRuleMerchant(event.target.value)} required />
            </Field>
            <Field label="Category">
              <Select value={ruleCategory || activeCategories[0]?.name || ''} onChange={(event) => setRuleCategory(event.target.value)}>
                {activeCategories.map((category) => <option key={category.id}>{category.name}</option>)}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={activeCategories.length === 0}>Add rule</Button>
            </div>
          </form>

          <MerchantRuleList
            title={t('Learned merchant rules')}
            rules={learnedRules}
            activeCategories={activeCategories}
            editingRuleId={editingRuleId}
            editingRuleMerchant={editingRuleMerchant}
            editingRuleCategory={editingRuleCategory}
            onEdit={startEditingRule}
            onMerchantChange={setEditingRuleMerchant}
            onCategoryChange={setEditingRuleCategory}
            onSave={saveMerchantRule}
            onDelete={deleteMerchantRule}
          />
        </Card>
      </div>
    </>
  );
}

function CategoryList({
  title,
  categories,
  editingCategoryId,
  editingName,
  editingColor,
  onEdit,
  onNameChange,
  onColorChange,
  onSave,
  onDelete,
  onToggleDashboard,
}: {
  title: string;
  categories: Array<{ id: string; name: string; color: string; exclude_from_dashboard: boolean }>;
  editingCategoryId: string | null;
  editingName: string;
  editingColor: string;
  onEdit: (category: { id: string; name: string; color: string }) => void;
  onNameChange: (value: string) => void;
  onColorChange: (value: string) => void;
  onSave: (categoryId: string) => void;
  onDelete: (categoryId: string, categoryName: string) => void;
  onToggleDashboard?: (categoryId: string, currentlyExcluded: boolean) => void;
}) {
  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="space-y-2">
        {categories.length === 0 ? <p className="rounded-2xl bg-slate-50 px-4 py-4 text-sm text-slate-600">No categories here.</p> : null}
        {categories.map((category) => {
          const isEditing = editingCategoryId === category.id;
          return (
            <div key={category.id} className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: isEditing ? editingColor : category.color }} />
                {isEditing ? (
                  <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_88px]">
                    <Input value={editingName} onChange={(event) => onNameChange(event.target.value)} />
                    <Input type="color" value={editingColor} onChange={(event) => onColorChange(event.target.value)} />
                  </div>
                ) : (
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{category.name}</span>
                    {onToggleDashboard ? (
                      <span className={`mt-1 block text-xs ${category.exclude_from_dashboard ? 'text-amber-700' : 'text-slate-500'}`}>
                        {category.exclude_from_dashboard ? 'Excluded from dashboard spending' : 'Counted in dashboard spending'}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                {!isEditing && onToggleDashboard ? (
                  <Button
                    type="button"
                    className={category.exclude_from_dashboard ? 'bg-amber-600 px-3 hover:bg-amber-700' : 'bg-white px-3 text-slate-600 shadow-sm ring-1 ring-slate-200 hover:bg-slate-100'}
                    onClick={() => onToggleDashboard(category.id, category.exclude_from_dashboard)}
                    aria-label={category.exclude_from_dashboard ? 'Include category in dashboard spending' : 'Exclude category from dashboard spending'}
                    title={category.exclude_from_dashboard ? 'Include on dashboard' : 'Exclude from dashboard'}
                  >
                    {category.exclude_from_dashboard ? <EyeOff size={15} /> : <Eye size={15} />}
                  </Button>
                ) : null}
                {isEditing ? (
                  <Button type="button" className="px-3" onClick={() => onSave(category.id)} aria-label="Save category">
                    <Save size={15} />
                  </Button>
                ) : (
                  <Button type="button" className="bg-slate-700 px-3 hover:bg-slate-800" onClick={() => onEdit(category)} aria-label="Edit category">
                    <Pencil size={15} />
                  </Button>
                )}
                <Button type="button" className="bg-red-600 px-3 hover:bg-red-700" onClick={() => onDelete(category.id, category.name)} aria-label={`Delete ${category.name} category`}>
                  <Trash2 size={15} />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function MerchantRuleList({
  title,
  rules,
  activeCategories,
  editingRuleId,
  editingRuleMerchant,
  editingRuleCategory,
  onEdit,
  onMerchantChange,
  onCategoryChange,
  onSave,
  onDelete,
}: {
  title: string;
  rules: Array<{ id: string; merchant_pattern: string; category: string; source: string; confidence: number }>;
  activeCategories: Array<{ id: string; name: string }>;
  editingRuleId: string | null;
  editingRuleMerchant: string;
  editingRuleCategory: string;
  onEdit: (rule: { id: string; merchant_pattern: string; category: string }) => void;
  onMerchantChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onSave: (ruleId: string) => void;
  onDelete: (ruleId: string) => void;
}) {
  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="space-y-2">
        {rules.length === 0 ? <p className="rounded-2xl bg-slate-50 px-4 py-4 text-sm text-slate-600">No learned rules yet. Edit a transaction category or confirm an import suggestion to teach the system.</p> : null}
        {rules.map((rule) => {
          const isEditing = editingRuleId === rule.id;
          return (
            <div key={rule.id} className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 xl:flex-row xl:items-center xl:justify-between">
              {isEditing ? (
                <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_180px]">
                  <Input value={editingRuleMerchant} onChange={(event) => onMerchantChange(event.target.value)} />
                  <Select value={editingRuleCategory} onChange={(event) => onCategoryChange(event.target.value)}>
                    {activeCategories.map((category) => <option key={category.id}>{category.name}</option>)}
                  </Select>
                </div>
              ) : (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    <span>{rule.merchant_pattern}</span>
                    <span>{' -> '}</span>
                    <span>{rule.category}</span>
                  </p>
                  <p className="text-xs text-slate-500">{rule.source} · {Math.round(rule.confidence * 100)}% confidence</p>
                </div>
              )}
              <div className="flex gap-2">
                {isEditing ? (
                  <Button type="button" className="px-3" onClick={() => onSave(rule.id)} aria-label="Save merchant rule">
                    <Save size={15} />
                  </Button>
                ) : (
                  <Button type="button" className="bg-slate-700 px-3 hover:bg-slate-800" onClick={() => onEdit(rule)} aria-label="Edit merchant rule">
                    <Pencil size={15} />
                  </Button>
                )}
                <Button type="button" className="bg-red-600 px-3 hover:bg-red-700" onClick={() => onDelete(rule.id)} aria-label="Delete merchant rule">
                  <Trash2 size={15} />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
