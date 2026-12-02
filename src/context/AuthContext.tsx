import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { authMessage, readInitialAuth } from '@/lib/auth-session';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  authError: string | null;
  signOut: () => Promise<void>;
}
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let revision = 0;
    const initialRevision = revision;
    const timeout = window.setTimeout(() => {
      if (!active) return;
      setAuthError('Sign-in is taking longer than expected. Please try again.');
      setIsLoading(false);
    }, 15000);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      revision += 1;
      setSession(nextSession);
      // INITIAL_SESSION must not hide a callback error before initialize resolves.
      if (event !== 'INITIAL_SESSION') {
        window.clearTimeout(timeout);
        setAuthError(null);
        setIsLoading(false);
      }
    });
    readInitialAuth(supabase.auth).then(nextSession => {
      if (!active) return;
      if (revision === initialRevision) setSession(nextSession);
      setAuthError(null);
    }).catch(error => {
      if (active) setAuthError(authMessage(error));
    }).finally(() => {
      window.clearTimeout(timeout);
      if (active) setIsLoading(false);
    });
    return () => { active = false; window.clearTimeout(timeout); subscription.unsubscribe(); };
  }, []);

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    window.location.assign('/auth/login');
  };
  const value = { user: session?.user ?? null, session, isLoading, authError, signOut };
  // The callback must mount while initialization runs so it can show failures.
  // Other routes retain their initial loading guard.
  return <AuthContext.Provider value={value}>
    {isLoading && window.location.pathname !== '/auth/callback' ? <div role="status" className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="mr-3 h-8 w-8 animate-spin text-primary" /><span>Loading…</span></div> : children}
  </AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
