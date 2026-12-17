import {
  Banknote,
  Bot,
  CreditCard,
  FileInput,
  FileText,
  Gauge,
  PiggyBank,
  Plane,
  Plus,
  Settings,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';

export type AppNavigationItem = {
  to: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
};

export const appNavigationItems: AppNavigationItem[] = [
  { to: '/', label: 'Dashboard', icon: Gauge },
  { to: '/add-expense', label: 'Add', icon: Plus },
  { to: '/income', label: 'Income', icon: Banknote },
  { to: '/transactions', label: 'Transactions', shortLabel: 'Expenses', icon: CreditCard },
  { to: '/trips', label: 'Trips', icon: Plane },
  { to: '/import-export', label: 'Import', icon: FileInput },
  { to: '/budgets', label: 'Budgets', shortLabel: 'Budget', icon: PiggyBank },
  { to: '/automations', label: 'Automations', icon: Bot },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/investments', label: 'Investments', icon: TrendingUp },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const MAX_MOBILE_SHORTCUTS = 5;

export const DEFAULT_MOBILE_SHORTCUT_PATHS = [
  '/',
  '/transactions',
  '/budgets',
  '/reports',
  '/settings',
];
