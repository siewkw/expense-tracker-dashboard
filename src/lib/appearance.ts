export type Appearance = {
  theme: 'living' | 'classic';
  scene: 'auto' | 'dusk' | 'night';
  paused: boolean;
  nickname: string;
};

export function displayName(value: unknown) {
  if (typeof value !== 'string') return '';
  const name = value.trim();
  return /[^\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}]/u.test(name) && !name.includes('@') ? name : '';
}

export function appearanceKey(userId: string) {
  return 'savelah:appearance:' + userId;
}

export function parseAppearance(raw: string | null): Appearance {
  let saved: Partial<Appearance> | null;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = null;
  }
  return {
    theme: saved?.theme === 'classic' ? 'classic' : 'living',
    scene: saved?.scene === 'night' || saved?.scene === 'dusk' ? saved.scene : 'auto',
    paused: saved?.paused === true,
    nickname: displayName(saved?.nickname),
  };
}

export function greeting(hour: number) {
  if (hour < 5 || hour >= 18) return 'Good evening';
  return hour < 12 ? 'Good morning' : 'Good afternoon';
}

export function scenery(scene: Appearance['scene'], hour: number) {
  if (scene !== 'auto') return scene;
  return hour < 6 || hour >= 19 ? 'night' : 'dusk';
}

export function netSaved(income: number, spending: number) {
  return (Math.round(income * 100) - Math.round(spending * 100)) / 100;
}

export function peakSpending(days: { spending: number }[]) {
  return days.reduce<number | null>((peak, day) =>
    peak === null || day.spending > peak ? day.spending : peak, null);
}
