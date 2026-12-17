import { pathToFileURL } from 'node:url';
import { loadEnv } from 'vite';

const PLACEHOLDER_MARKERS = [
  '[sensitive]',
  'change-me',
  'change_me',
  'example',
  'paste-here',
  'paste_here',
  'placeholder',
  'replace-me',
  'replace_me',
  'your-anon-key',
  'your-project',
];

function containsPlaceholder(value) {
  const normalized = value.toLowerCase();
  return PLACEHOLDER_MARKERS.some((marker) => normalized.includes(marker));
}

function readLegacyJwtRole(value) {
  const parts = value.split('.');
  if (parts.length !== 3) return null;

  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role ?? null;
  } catch {
    return null;
  }
}

export function validateSupabaseEnvironment(environment) {
  const urlValue = environment.VITE_SUPABASE_URL?.trim();
  const keyValue = environment.VITE_SUPABASE_ANON_KEY?.trim();

  if (!urlValue || !keyValue) {
    throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are required.');
  }

  if (containsPlaceholder(urlValue) || containsPlaceholder(keyValue)) {
    throw new Error('Supabase configuration contains a placeholder or a redacted Vercel value.');
  }

  let url;
  try {
    url = new URL(urlValue);
  } catch {
    throw new Error('VITE_SUPABASE_URL must be a valid absolute URL.');
  }

  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('VITE_SUPABASE_URL must be a credential-free HTTPS URL.');
  }

  if (keyValue.startsWith('sb_secret_')) {
    throw new Error('VITE_SUPABASE_ANON_KEY must never contain a Supabase secret key.');
  }

  const legacyRole = readLegacyJwtRole(keyValue);
  const isPublishableKey = keyValue.startsWith('sb_publishable_') && keyValue.length >= 32;
  const isLegacyAnonKey = legacyRole === 'anon';

  if (!isPublishableKey && !isLegacyAnonKey) {
    throw new Error('VITE_SUPABASE_ANON_KEY must be a publishable key or a legacy anon key.');
  }

  return {
    anonKey: keyValue,
    keyType: isPublishableKey ? 'publishable' : 'legacy-anon',
    url: url.toString().replace(/\/$/, ''),
  };
}

export async function verifySupabaseReachability(configuration, fetchImplementation = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetchImplementation(`${configuration.url}/auth/v1/settings`, {
      headers: { apikey: configuration.anonKey },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Supabase rejected the configured URL/key pair with HTTP ${response.status}.`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  const mode = process.env.VERCEL_ENV === 'preview' ? 'development' : 'production';
  const fileEnvironment = loadEnv(mode, process.cwd(), '');
  const environment = { ...fileEnvironment, ...process.env };
  const configuration = validateSupabaseEnvironment(environment);

  if (process.env.VERCEL === '1' || process.argv.includes('--check-remote')) {
    await verifySupabaseReachability(configuration);
    console.log(`Environment check passed: ${configuration.keyType} key accepted by ${new URL(configuration.url).host}.`);
    return;
  }

  console.log(`Environment check passed: ${configuration.keyType} key configured for ${new URL(configuration.url).host}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Environment check failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
