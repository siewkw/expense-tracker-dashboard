import { useEffect, useRef, useState } from 'react';
import { useAppearance, type useAccountAppearance } from '../hooks/useAppearance';
import { displayName, type Appearance } from '../lib/appearance';
import { useAuth } from '../providers/AuthProvider';
import { useLanguage } from '../providers/LanguageProvider';
import { Button, Card, Field, Input, Select } from './ui';

type AccountAppearance = ReturnType<typeof useAccountAppearance>;
const failure = 'Could not save. Allow site storage and try again.';
const scope = 'Saved for this account on this device.';

function NicknameForm({ initial, save, onboarding = false }: {
  initial: string; save: AccountAppearance['save']; onboarding?: boolean;
}) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const nickname = displayName(draft);

  return (
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      if (!nickname) return setError('Enter a nickname without an @ sign.');
      if (!save({ nickname })) return setError(failure);
      setError('');
      setDraft(nickname);
      setSaved(true);
    }}>
      <Field label="Nickname">
        <Input value={draft} type="text" autoComplete="nickname" maxLength={60} required
          aria-invalid={!!error && !nickname}
          onChange={(event) => { setDraft(event.target.value); setError(''); setSaved(false); }} />
      </Field>
      {error && <p role="alert" className="text-sm text-red-600">{t(error)}</p>}
      {saved && <p role="status" className="text-sm text-brand-600">{t('Nickname saved.')}</p>}
      <Button className="w-full" type="submit" disabled={onboarding && !draft.trim()}>
        {onboarding ? 'Continue' : 'Save nickname'}
      </Button>
    </form>
  );
}

export function NamePrompt({ appearance }: { appearance: AccountAppearance }) {
  const dialog = useRef<React.ElementRef<'dialog'>>(null);
  const { t } = useLanguage();
  const { signOut } = useAuth();
  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    modal.showModal();
    return () => modal.close();
  }, [appearance.name, appearance.lookupFailed]);

  if (appearance.name === null && !appearance.lookupFailed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p role="status">{t('Loading…')}</p>
        <button className="min-h-11 text-brand-600" onClick={signOut}>{t('Logout')}</button>
      </div>
    );
  }

  return (
    <dialog className="name-prompt" ref={dialog} aria-labelledby="name-title" onCancel={(event) => event.preventDefault()}>
      <p className="eyebrow">SaveLah</p>
      <h1 id="name-title" className="mb-3 text-2xl font-bold">{t('What should we call you?')}</h1>
      {appearance.lookupFailed ? (
        <>
          <p role="alert" className="mb-4">{t('Could not load your profile.')}</p>
          <Button onClick={appearance.retry}>{'Retry'}</Button>
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-500">{t(scope)}</p>
          <NicknameForm initial="" save={appearance.save} onboarding />
        </>
      )}
      <button className="mt-2 min-h-11 w-full text-sm text-brand-600" onClick={signOut}>{t('Logout')}</button>
    </dialog>
  );
}

export function AppearanceSettings() {
  const { preferences, save } = useAppearance();
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  function apply(changes: Partial<Appearance>) {
    setFailed(!save(changes));
  }

  return (
    <Card className="appearance-card space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{t('Appearance and greeting')}</h2>
        <p className="mt-1 text-sm text-slate-500">{t(scope)}</p>
      </div>
      <Field label="Theme">
        <Select value={preferences.theme} onChange={(e) => apply({ theme: e.target.value as Appearance['theme'] })}>
          <option value="living">Living Glass</option>
          <option value="classic">{t('Classic')}</option>
        </Select>
      </Field>
      {preferences.theme === 'living' && (
        <>
          <Field label="Scenery">
            <Select value={preferences.scene} onChange={(e) => apply({ scene: e.target.value as Appearance['scene'] })}>
              <option value="auto">{t('Automatic')}</option>
              <option value="dusk">{t('Dusk')}</option>
              <option value="night">{t('Night')}</option>
            </Select>
          </Field>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input className="size-5" type="checkbox" checked={preferences.paused}
              onChange={(e) => apply({ paused: e.target.checked })} />
            {t('Pause background motion')}
          </label>
        </>
      )}
      {failed && <p role="alert" className="text-sm text-red-600">{t(failure)}</p>}
      <NicknameForm initial={preferences.nickname} save={save} />
    </Card>
  );
}
