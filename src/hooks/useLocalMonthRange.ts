import { useEffect, useState } from 'react';
import { localDateKey } from '../lib/localDate';

export function useLocalMonthRange() {
  const [today, setToday] = useState(() => localDateKey());
  const [customStart, setStartDate] = useState<string | null>(null);
  const [customEnd, setEndDate] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setToday(localDateKey());
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    refresh();
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return {
    startDate: customStart ?? `${today.slice(0, 7)}-01`,
    endDate: customEnd ?? today,
    setStartDate,
    setEndDate,
  };
}
