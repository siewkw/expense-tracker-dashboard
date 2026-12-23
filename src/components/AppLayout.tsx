import type { User } from '@supabase/supabase-js';
import { useAccountAppearance } from '../hooks/useAppearance';
import { NamePrompt } from './AppearanceSettings';
import { Scenery } from './Scenery';
import { ChevronRight, Ellipsis, LogOut, Newspaper, Plus, X } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import { clsx } from 'clsx';
import { useRef } from 'react';
import { PwaInstallPrompt } from './PwaInstallPrompt';
import { BrandLogo } from './BrandLogo';
import { WhatsNewModal } from './WhatsNewModal';
import { useLanguage } from '../providers/LanguageProvider';
import { appNavigationItems } from '../lib/navigation';
import { useMobileShortcuts } from '../hooks/useMobileShortcuts';

const menuGroups = [
  { title: 'Manage your money', paths: ['/automations', '/trips', '/income', '/investments', '/reports'] },
  { title: 'App preferences', paths: ['/import-export', '/settings', '/changelog'] },
  { title: 'Shortcuts', paths: ['/', '/transactions', '/add-expense', '/budgets'] },
];

const menuItems = [...appNavigationItems, { to: '/changelog', label: 'What’s New', icon: Newspaper }];

export function AppLayout() {
  const { user } = useAuth();
  return user ? <AccountLayout key={user.id} user={user} /> : null;
}

function AccountLayout({ user }: { user: User }) {
  const { signOut } = useAuth();
  const appearance = useAccountAppearance(user);
  const living = appearance.preferences.theme === 'living';
  const location = useLocation();
  const menu = useRef<React.ElementRef<'dialog'>>(null);
  const { t } = useLanguage();
  const { shortcuts: mobileShortcuts } = useMobileShortcuts(user.id);

  const hasAdd = mobileShortcuts.some(({ to }) => to === '/add-expense');
  const moreActive = !mobileShortcuts.some(({ to }) => to === location.pathname);

  const background = living && <Scenery preferences={appearance.preferences} hour={appearance.hour} />;
  const shell = clsx('min-h-screen', living && 'living');
  if (!appearance.name) {
    return (
      <div className={shell}>
        {background}
        <NamePrompt appearance={appearance} />
      </div>
    );
  }

  return (
    <div className={shell}>
      {background}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 overflow-y-auto border-r border-slate-200/80 bg-slate-50/80 px-4 py-5 backdrop-blur-xl lg:flex lg:flex-col">
        <div className="mb-6 flex items-center gap-3 px-2">
          <BrandLogo showName={false} />
          <div>
            <p className="app-wordmark text-lg text-ink">SaveLah</p>
            <p className="max-w-40 truncate text-xs text-slate-400">{user.email}</p>
          </div>
        </div>
        <nav className="space-y-1">
          {menuItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                clsx(
                  'flex min-h-11 items-center gap-3 rounded-2xl px-3.5 py-2 text-sm font-medium transition duration-200',
                  isActive
                    ? 'bg-white text-brand-700 shadow-[0_8px_20px_rgba(15,23,42,0.06)]'
                    : 'text-slate-500 hover:bg-white/80 hover:text-ink',
                )
              }
            >
              <Icon size={18} />
              {t(label)}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={signOut}
          className="mt-auto flex min-h-11 items-center gap-3 rounded-2xl px-3.5 py-2 text-sm font-medium text-slate-500 transition hover:bg-white hover:text-ink"
        >
          <LogOut size={18} />
          {t('Logout')}
        </button>
      </aside>

      <div className="lg:pl-64">
        <dialog
          ref={menu}
          className="more-menu"
          aria-labelledby="menu-title"
          onClick={(event) => { if (event.target === event.currentTarget) menu.current?.close(); }}
        >
          <div className="p-5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="eyebrow">SaveLah</p>
                <h2 id="menu-title" className="text-3xl font-bold">{t('More')}</h2>
                <p className="truncate text-sm text-slate-500">{user.email}</p>
              </div>
              <button
                onClick={() => menu.current?.close()}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-white"
                aria-label={t('Close navigation menu')}
              >
                <X size={21} />
              </button>
            </div>
            <nav aria-label={t('More')}>
              {menuGroups.map(({ title, paths }) => (
                <section key={title}>
                  <h3 className="mb-2 mt-5 font-semibold">{t(title)}</h3>
                  <div className="ledger">
                    {paths.map((path) => {
                      const item = menuItems.find(({ to }) => to === path);
                      if (!item) return null;
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={path}
                          to={path}
                          onClick={() => menu.current?.close()}
                          className="flex min-h-14 items-center gap-3 text-sm font-semibold"
                        >
                          <span className="tile"><Icon size={18} /></span>
                          {t(item.label)}
                          <ChevronRight className="ml-auto" size={16} />
                        </NavLink>
                      );
                    })}
                  </div>
                </section>
              ))}
            </nav>
            <button onClick={signOut} className="mt-4 flex min-h-12 items-center gap-3 text-sm text-red-600">
              <LogOut size={18} />
              {t('Logout')}
            </button>
          </div>
        </dialog>

        <main className="app-content mx-auto w-full min-w-0 max-w-7xl px-4 py-6 pb-32 sm:px-7 sm:py-8 lg:px-10 lg:pb-10">
          <Outlet context={appearance} />
        </main>

        {!hasAdd && location.pathname !== '/add-expense' ? (
          <NavLink
            to="/add-expense"
            className="quick-add-button fixed z-30 grid h-14 w-14 place-items-center rounded-full primary-action shadow-lg transition hover:-translate-y-0.5 active:scale-95 lg:hidden"
            aria-label={t('Quick add expense')}
          >
            <Plus size={25} />
          </NavLink>
        ) : null}

        <nav
          className="mobile-tabs fixed inset-x-0 bottom-0 z-40 grid lg:hidden"
          style={{ gridTemplateColumns: `repeat(${mobileShortcuts.length + 1}, minmax(0, 1fr))` }}
          data-dense={mobileShortcuts.length === 5}
          aria-label={t('Customized Shortcuts')}
        >
          {mobileShortcuts.map(({ to, label, shortLabel, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={t(label)}
              end={to === '/'}
              className={({ isActive }) =>
                clsx(
                  'flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium',
                  isActive ? 'text-brand-600' : 'text-slate-400',
                )
              }
            >
              <span className={to === '/add-expense' ? 'add-tab' : ''}><Icon size={21} /></span>
              <span className="max-w-full truncate">{t(shortLabel ?? label)}</span>
            </NavLink>
          ))}
          <button
            onClick={() => menu.current?.showModal()}
            aria-haspopup="dialog"
            className={clsx('flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium', moreActive ? 'text-brand-600' : 'text-slate-400')}
          >
            <Ellipsis size={21} />
            <span>{t('More')}</span>
          </button>
        </nav>
        <PwaInstallPrompt />
        <WhatsNewModal />
      </div>
    </div>
  );
}
