import assert from 'node:assert/strict';
import test from 'node:test';
import { getSignupFeedback } from '../src/lib/signupFeedback.ts';

test('explains a project email quota without telling users to change addresses', () => {
  const feedback = getSignupFeedback({ code: 'over_email_send_rate_limit', status: 429 }, false);
  assert.equal(feedback?.kind, 'error');
  assert.match(feedback?.message ?? '', /confirmation emails/);
  assert.deepEqual(getSignupFeedback({ message: 'email rate limit exceeded' }, false), feedback);
});

test('distinguishes other request throttling from the email quota', () => {
  assert.match(getSignupFeedback({ code: 'over_request_rate_limit', status: 429 }, false)?.message ?? '', /signup attempts/);
});

test('returns an inline email error without exposing the entered address', () => {
  for (const error of [{ code: 'email_address_invalid' }, { code: 'validation_failed', message: 'Email address "private@example.test" is invalid' }]) {
    assert.deepEqual(getSignupFeedback(error, false), { kind: 'email', message: 'Enter a valid email address.' });
  }
});

test('only shows confirmation instructions if signup succeeded without a session', () => {
  assert.equal(getSignupFeedback(null, true), null);
  assert.equal(getSignupFeedback(null, false)?.kind, 'success');
  assert.equal(getSignupFeedback({ message: 'Internal provider error' }, false)?.kind, 'error');
});
