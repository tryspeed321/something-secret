import { createClient } from '@supabase/supabase-js';

function initSupabase(rawUrl, key) {
  if (!rawUrl?.trim() || !key?.trim()) return null;

  try {
    const url = new URL(rawUrl.trim());
    const projectPath = /^\/(?:rest\/v1\/?)?$/;
    if (!['https:', 'http:'].includes(url.protocol) || !projectPath.test(url.pathname) ||
        url.username || url.password || url.search || url.hash) return null;

    return createClient(url.origin, key.trim());
  } catch {
    return null;
  }
}

export const supabase = initSupabase(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);

export const BUCKET = 'something-secrets-files';
