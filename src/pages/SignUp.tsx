import { FormEvent, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Button, Field, Input } from '../components/ui';
import { getSignupFeedback } from '../lib/signupFeedback';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/AuthProvider';

export function SignUp() {
  const { user } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<ReturnType<typeof getSignupFeedback>>(null);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const emailIssue = feedback?.kind === 'email';

  if (user) return <Navigate to="/" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setFeedback(null);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName.trim() } },
      });
      const next = getSignupFeedback(error, Boolean(data.session));
      setFeedback(next);
      if (!error) setPassword('');
    } catch {
      setFeedback(getSignupFeedback({}, false));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start tracking your spending. Your records stay private.">
      <form onSubmit={submit} className="space-y-4" aria-busy={saving}>
        <Field label="Full name">
          <Input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={saving} required />
        </Field>
        <div>
          <Field label="Email">
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailIssue) setFeedback(null);
              }}
              aria-invalid={emailIssue || undefined}
              aria-describedby={emailIssue ? 'signup-email-error' : undefined}
              disabled={saving}
              required
            />
          </Field>
          {emailIssue ? <p id="signup-email-error" role="alert" className="mt-2 text-sm text-red-700">{feedback.message}</p> : null}
        </div>
        <Field label="Password">
          <Input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} disabled={saving} required />
        </Field>
        {feedback?.kind === 'success' ? <p role="status" className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">{feedback.message}</p> : null}
        {feedback?.kind === 'error' ? <p role="alert" className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{feedback.message}</p> : null}
        <Button type="submit" disabled={saving} className="w-full">
          {saving ? 'Creating...' : 'Sign up'}
        </Button>
      </form>
      <p className="mt-5 text-sm text-slate-600">
        Already have an account? <Link className="font-medium text-brand-700" to="/login">Login</Link>
      </p>
    </AuthLayout>
  );
}
