import type { SupabaseClient } from '@supabase/supabase-js';

// Supabase owns URL detection and exchanges each code once. Calling
// exchangeCodeForSession again in a React effect consumes an already-used code.
export async function readInitialAuth(auth: Pick<SupabaseClient['auth'], 'initialize' | 'getSession'>) {
  const initialized = await auth.initialize();
  if (initialized.error) throw initialized.error;
  const { data, error } = await auth.getSession();
  if (error) throw error;
  return data.session;
}

export function authMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Sign-in could not finish. Please try again.';
}
