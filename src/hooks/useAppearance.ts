import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { appearanceKey, displayName, parseAppearance, type Appearance } from '../lib/appearance';
import { supabase } from '../lib/supabase';

function readAppearance(key: string) {
  try {
    return parseAppearance(localStorage.getItem(key));
  } catch {
    return parseAppearance(null);
  }
}

// The layout remounts on account change. Never carry a nickname across users.
export function useAccountAppearance(user: User) {
  const key = appearanceKey(user.id);
  const [preferences, setPreferences] = useState(() => readAppearance(key));
  const [profileName, setProfileName] = useState<string | null>(null);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [hour, setHour] = useState(() => new Date().getHours());
  const metadataName = displayName(user.user_metadata?.full_name) || displayName(user.user_metadata?.name);

  useEffect(() => {
    if (preferences.nickname) return;
    const controller = new window.AbortController();
    async function lookup() {
      const { data, error } = await supabase.from('profiles').select('full_name')
        .eq('user_id', user.id).abortSignal(controller.signal).maybeSingle();
      if (controller.signal.aborted) return;
      if (error && !metadataName) setLookupFailed(true);
      else setProfileName(displayName(data?.full_name) || metadataName);
    }
    void lookup();
    return () => controller.abort();
  }, [user.id, preferences.nickname, metadataName, attempt]);

  useEffect(() => {
    let timer: number;
    function update() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = new Date();
      setHour(now.getHours());
      timer = window.setTimeout(update, now.setMinutes(60, 0, 0) - Date.now() + 50);
    }
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  function save(changes: Partial<Appearance>) {
    const next = { ...preferences, ...changes };
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setPreferences(next);
      return true;
    } catch {
      return false;
    }
  }

  return {
    preferences, save, hour, lookupFailed,
    name: preferences.nickname || profileName,
    profileSaved: (value: string) => setProfileName(displayName(value) || metadataName),
    retry: () => { setLookupFailed(false); setAttempt((n) => n + 1); },
  };
}

export function useAppearance() {
  return useOutletContext<ReturnType<typeof useAccountAppearance>>();
}
