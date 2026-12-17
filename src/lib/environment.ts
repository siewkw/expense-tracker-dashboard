type SupabaseEnvironment =
  | { ok: true; url: string; anonKey: string }
  | { ok: false; error: string };

export function getSupabaseEnvironment(): SupabaseEnvironment {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  const normalizedUrl = url?.toLowerCase() ?? '';
  const normalizedKey = anonKey?.toLowerCase() ?? '';

  if (!url || !anonKey) {
    return {
      ok: false,
      error: 'The app connection settings are missing.',
    };
  }

  if (
    normalizedUrl.includes('[sensitive]') ||
    normalizedKey.includes('[sensitive]') ||
    normalizedUrl.includes('placeholder') ||
    normalizedKey.includes('placeholder') ||
    normalizedUrl.includes('your-project') ||
    normalizedKey.includes('your-anon-key')
  ) {
    return {
      ok: false,
      error: 'The app connection settings contain placeholder values.',
    };
  }

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
      throw new Error('Unsupported protocol');
    }
  } catch {
    return {
      ok: false,
      error: 'The app connection URL is invalid.',
    };
  }

  if (anonKey.startsWith('sb_secret_')) {
    return {
      ok: false,
      error: 'A secret Supabase key cannot be used in the browser.',
    };
  }

  const looksLikePublishableKey = anonKey.startsWith('sb_publishable_') && anonKey.length >= 32;
  const looksLikeLegacyJwt = anonKey.length >= 100 && anonKey.split('.').length === 3;

  if (!looksLikePublishableKey && !looksLikeLegacyJwt) {
    return {
      ok: false,
      error: 'The app connection key is invalid.',
    };
  }

  return { ok: true, url, anonKey };
}
