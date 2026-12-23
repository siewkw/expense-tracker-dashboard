export type ChangeType = 'new' | 'improved' | 'fixed';

export type ChangeLogEntry = {
  version: string;
  date: string;
  title: string;
  summary: string;
  changes: Array<{
    type: ChangeType;
    text: string;
  }>;
};

export const CHANGELOG: ChangeLogEntry[] = [
  {
    version: '1.9.0',
    date: '2026-12-23',
    title: 'Meet SaveX',
    summary: 'Your accounts, records, and preferences stay the same.',
    changes: [
      { type: 'new', text: 'Look for the aqua wave icon and the SaveX name on Home.' },
      { type: 'improved', text: 'Both themes now use your device’s system font.' },
    ],
  },
  {
    version: '1.8.0',
    date: '2026-07-30',
    title: 'Your dashboard, your shortcuts',
    summary: 'Personalize your mobile navigation and enjoy clearer, more reliable dashboard details across every screen size.',
    changes: [
      { type: 'new', text: 'Added Customized Shortcuts in Settings so you can choose and order up to five side-panel tabs for the mobile bottom bar.' },
      { type: 'new', text: 'Added trip planning, foreign-currency expense conversion, dedicated trip budgets, and journey dashboards.' },
      { type: 'improved', text: 'Daily dashboards, reports, analytics, and budgets keep travel spending separate by default, with a toggle when you want a combined view.' },
      { type: 'improved', text: 'The spending trend now has a clearer tooltip with readable dates and formatted spending amounts.' },
      { type: 'fixed', text: 'Recent activity now stays tidy on narrow screens, with long transaction details and totals fitting without horizontal overflow.' },
      { type: 'fixed', text: 'The mobile quick-add button now respects device safe areas and remains correctly positioned above the bottom bar.' },
    ],
  },
  {
    version: '1.7.0',
    date: '2026-07-29',
    title: 'Travel spending, kept separate',
    summary: 'Plan trips, convert foreign-currency expenses manually, and review every journey without mixing it into daily budgets.',
    changes: [
      { type: 'new', text: 'Added trip planning with destinations, dates, statuses, dedicated budgets, and historical trip dashboards.' },
      { type: 'new', text: 'Added optional trip assignment and manual foreign-currency conversion to the existing expense flow.' },
      { type: 'new', text: 'Added category, daily, payment-method, recent-activity, and budget-versus-actual trip insights.' },
      { type: 'improved', text: 'Daily dashboards, reports, analytics, and monthly budgets now exclude travel by default, with an Include travel expenses reporting toggle.' },
    ],
  },
  {
    version: '1.6.0',
    date: '2026-07-03',
    title: 'Better budget planning',
    summary: 'Budgets now show your monthly plan, category allocations, and real spending side by side.',
    changes: [
      { type: 'new', text: 'Added monthly budget editing and category allocation inside the existing Budget section.' },
      { type: 'new', text: 'Added allocation charts, category percentages, remaining amounts, and budget status badges.' },
      { type: 'improved', text: 'Budget spending now excludes Income and Credit Card Repayment while still counting expense transfers.' },
    ],
  },
  {
    version: '1.5.3',
    date: '2026-06-23',
    title: 'Cleaner reports totals',
    summary: 'Reports now follow the same category exclusions as your main spending view.',
    changes: [
      { type: 'fixed', text: 'Excluded categories no longer appear in Reports spending totals, charts, or overspending checks.' },
    ],
  },
  {
    version: '1.5.2',
    date: '2026-06-23',
    title: 'Cleaner Expenses tab',
    summary: 'Expenses is now focused on reviewing and managing transactions.',
    changes: [
      { type: 'improved', text: 'Removed the duplicate Quick Add Expense section from the Expenses tab.' },
    ],
  },
  {
    version: '1.5.1',
    date: '2026-06-21',
    title: 'Simpler expense entry',
    summary: 'A small cleanup to keep expense logging focused.',
    changes: [
      { type: 'improved', text: 'Removed the Tags field from Add Expense for a faster, cleaner form.' },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-06-10',
    title: 'Cleaner spending insights',
    summary: 'A neater mobile dashboard and a permanent home for SaveX release notes.',
    changes: [
      { type: 'improved', text: 'Simplified the “Where it went” chart to show the five largest categories plus Others.' },
      { type: 'improved', text: 'Added a compact category list with amounts and percentages for easier mobile scanning.' },
      { type: 'new', text: 'Added this in-app change log so future updates are easy to follow.' },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-06-07',
    title: 'Recurring money, handled',
    summary: 'Income and subscription schedules can now take care of predictable monthly transactions.',
    changes: [
      { type: 'new', text: 'Added one-time income entry and monthly recurring income schedules.' },
      { type: 'new', text: 'Added automatic monthly subscription expenses from the Add Expense form.' },
      { type: 'new', text: 'Added pause, resume, and delete controls for recurring schedules.' },
      { type: 'improved', text: 'Added category exclusions for dashboard and budget spending totals.' },
      { type: 'fixed', text: 'Excluded categories no longer appear in Budget totals, breakdowns, or charts.' },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-06-05',
    title: 'The mobile redesign',
    summary: 'A complete mobile-first visual refresh with a clearer, friendlier fintech experience.',
    changes: [
      { type: 'improved', text: 'Redesigned navigation, dashboard cards, transactions, budgets, reports, and Settings.' },
      { type: 'new', text: 'Introduced a new wordmark, Sora typography, and a piggy-bank app icon.' },
      { type: 'new', text: 'Added installable PWA support for iPhone, Android, and desktop.' },
      { type: 'improved', text: 'Optimized mobile forms, touch targets, bottom navigation, and quick expense entry.' },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-06-04',
    title: 'Smarter automation and performance',
    summary: 'Faster dashboards, smarter categorization, and clearer financial guidance.',
    changes: [
      { type: 'new', text: 'Added subscription detection, spending anomalies, financial health, and budget risk insights.' },
      { type: 'new', text: 'Added merchant rules, user learning, and categorization suggestions.' },
      { type: 'improved', text: 'Added transaction pagination, summarized charts, loading states, and optimized queries.' },
      { type: 'improved', text: 'Improved CSV imports with mapping, previews, duplicate checks, and batch inserts.' },
    ],
  },
];

export const LATEST_CHANGELOG_ENTRY = CHANGELOG[0] ?? null;
