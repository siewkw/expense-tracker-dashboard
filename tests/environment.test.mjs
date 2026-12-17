import assert from 'node:assert/strict';
import test from 'node:test';
import { validateSupabaseEnvironment, verifySupabaseReachability } from '../scripts/validate-env.mjs';

const validEnvironment = {
  VITE_SUPABASE_URL: 'https://project-ref.supabase.co',
  VITE_SUPABASE_ANON_KEY: `sb_publishable_${'a'.repeat(32)}`,
};

test('accepts a valid Supabase URL and publishable key', () => {
  const result = validateSupabaseEnvironment(validEnvironment);
  assert.equal(result.keyType, 'publishable');
  assert.equal(result.url, validEnvironment.VITE_SUPABASE_URL);
});

test('rejects Vercel-redacted sensitive values', () => {
  assert.throws(
    () => validateSupabaseEnvironment({ ...validEnvironment, VITE_SUPABASE_URL: '[SENSITIVE]' }),
    /placeholder or a redacted Vercel value/,
  );
});

test('rejects placeholder values', () => {
  assert.throws(
    () => validateSupabaseEnvironment({ ...validEnvironment, VITE_SUPABASE_URL: 'https://your-project.supabase.co' }),
    /placeholder or a redacted Vercel value/,
  );
});

test('rejects secret keys in browser configuration', () => {
  assert.throws(
    () => validateSupabaseEnvironment({ ...validEnvironment, VITE_SUPABASE_ANON_KEY: `sb_secret_${'a'.repeat(32)}` }),
    /must never contain a Supabase secret key/,
  );
});

test('rejects malformed and insecure URLs', () => {
  assert.throws(
    () => validateSupabaseEnvironment({ ...validEnvironment, VITE_SUPABASE_URL: 'not-a-url' }),
    /valid absolute URL/,
  );
  assert.throws(
    () => validateSupabaseEnvironment({ ...validEnvironment, VITE_SUPABASE_URL: 'http://project-ref.supabase.co' }),
    /credential-free HTTPS URL/,
  );
});

test('rejects a URL and key pair that Supabase does not accept', async () => {
  const configuration = validateSupabaseEnvironment(validEnvironment);
  await assert.rejects(
    verifySupabaseReachability(configuration, async () => ({ ok: false, status: 401 })),
    /HTTP 401/,
  );
});
