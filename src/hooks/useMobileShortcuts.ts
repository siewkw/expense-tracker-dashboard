import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  appNavigationItems,
  DEFAULT_MOBILE_SHORTCUT_PATHS,
  MAX_MOBILE_SHORTCUTS,
} from '../lib/navigation';

const STORAGE_KEY = 'savelah-mobile-shortcuts';
const SHORTCUTS_UPDATED_EVENT = 'savelah-mobile-shortcuts-updated';
const validPaths = new Set(appNavigationItems.map((item) => item.to));

function storageKey(userId?: string) {
  return `${STORAGE_KEY}:${userId ?? 'current-user'}`;
}

function normalizeShortcutPaths(value: unknown) {
  if (!Array.isArray(value)) return [...DEFAULT_MOBILE_SHORTCUT_PATHS];

  const paths = [...new Set(value)]
    .filter((path): path is string => typeof path === 'string' && validPaths.has(path))
    .slice(0, MAX_MOBILE_SHORTCUTS);

  return paths.length > 0 ? paths : [...DEFAULT_MOBILE_SHORTCUT_PATHS];
}

function readShortcutPaths(userId?: string) {
  try {
    const stored = localStorage.getItem(storageKey(userId));
    return stored ? normalizeShortcutPaths(JSON.parse(stored)) : [...DEFAULT_MOBILE_SHORTCUT_PATHS];
  } catch {
    return [...DEFAULT_MOBILE_SHORTCUT_PATHS];
  }
}

export function useMobileShortcuts(userId?: string) {
  const [shortcutPaths, setShortcutPaths] = useState<string[]>(() => readShortcutPaths(userId));

  useEffect(() => {
    setShortcutPaths(readShortcutPaths(userId));

    function syncShortcuts(event: Event) {
      if (
        event.type === 'storage'
        && (event as unknown as { key: string | null }).key !== storageKey(userId)
      ) return;
      if (
        event.type === SHORTCUTS_UPDATED_EVENT
        && (event as { detail?: { userId?: string } }).detail?.userId !== userId
      ) return;
      setShortcutPaths(readShortcutPaths(userId));
    }

    window.addEventListener('storage', syncShortcuts);
    window.addEventListener(SHORTCUTS_UPDATED_EVENT, syncShortcuts);
    return () => {
      window.removeEventListener('storage', syncShortcuts);
      window.removeEventListener(SHORTCUTS_UPDATED_EVENT, syncShortcuts);
    };
  }, [userId]);

  const saveShortcutPaths = useCallback((paths: string[]) => {
    const normalized = normalizeShortcutPaths(paths);
    localStorage.setItem(storageKey(userId), JSON.stringify(normalized));
    setShortcutPaths(normalized);
    window.dispatchEvent(new window.CustomEvent(SHORTCUTS_UPDATED_EVENT, { detail: { userId } }));
  }, [userId]);

  const shortcuts = useMemo(
    () => shortcutPaths
      .map((path) => appNavigationItems.find((item) => item.to === path))
      .filter((item) => item !== undefined),
    [shortcutPaths],
  );

  return { shortcutPaths, shortcuts, saveShortcutPaths };
}
