import { useSyncExternalStore } from 'react';
import { parseRingPreference, ringPreferenceKey, type RingPreference } from '../lib/homeBudgetRings';

const changeEvent = 'savelah-home-budget-rings-changed';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function useHomeRingPreference(userId?: string) {
  const key = userId ? ringPreferenceKey(userId) : null;
  const raw = useSyncExternalStore(subscribe, () => {
    try {
      return key ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  });

  function savePreference(ids: RingPreference) {
    if (!key) return false;
    try {
      if (ids === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(ids));
    } catch {
      return false;
    }
    window.dispatchEvent(new window.Event(changeEvent));
    return true;
  }

  return { preference: parseRingPreference(raw), savePreference };
}
