type SignupError = { code?: string; status?: number; message?: string } | null;

type SignupFeedback = { kind: 'success' | 'error' | 'email'; message: string };

export function getSignupFeedback(error: SignupError, hasSession: boolean): SignupFeedback | null {
  if (!error) {
    return hasSession
      ? null
      : { kind: 'success', message: 'Check your inbox for a SaveLah confirmation link. Check spam if you don’t see it.' };
  }

  if (error.code === 'email_address_invalid' || error.code === 'validation_failed' && /email.*invalid/i.test(error.message ?? '')) {
    return { kind: 'email', message: 'Enter a valid email address.' };
  }

  if (error.code === 'over_email_send_rate_limit' || /email rate limit exceeded/i.test(error.message ?? '')) {
    return { kind: 'error', message: 'SaveLah can’t send more confirmation emails right now. Wait before trying again. If you already received a link, use that one.' };
  }

  if (error.code === 'over_request_rate_limit' || error.status === 429) {
    return { kind: 'error', message: 'Too many signup attempts. Wait a while and try again.' };
  }

  return { kind: 'error', message: 'We couldn’t finish signing you up. Please try again later.' };
}
