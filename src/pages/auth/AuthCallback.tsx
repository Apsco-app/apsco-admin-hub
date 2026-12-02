import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { safeAuthNext } from '@/lib/parent-domain';
import { Button } from '@/components/ui/button';

export default function AuthCallback() {
  const navigate = useNavigate();
  const { session, isLoading, authError } = useAuth();
  const destination = useRef(safeAuthNext(new URLSearchParams(window.location.search).get('next') || localStorage.getItem('auth_redirect_to')));
  const returnedError = useRef(new URLSearchParams(window.location.search).get('error_description') || new URLSearchParams(window.location.hash.slice(1)).get('error_description'));
  const error = returnedError.current || authError;

  useEffect(() => {
    if (isLoading || error || !session) return;
    localStorage.removeItem('auth_redirect_to');
    navigate(destination.current, { replace: true });
  }, [session, isLoading, error, navigate]);

  if (isLoading || (session && !error)) return <div role="status" className="flex min-h-screen flex-col items-center justify-center gap-4"><Loader2 className="h-10 w-10 animate-spin text-primary" /><p>Finishing sign-in…</p></div>;
  const backTo = destination.current.startsWith('/parents') ? `/parents/auth?next=${encodeURIComponent(destination.current)}` : '/auth/login';
  return <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4"><div className="w-full max-w-md rounded-2xl border bg-white p-8 text-center"><h1 className="text-2xl font-bold">Sign-in couldn’t finish</h1><p role="alert" className="my-5 text-sm text-slate-600">{error || 'This sign-in link has expired or is incomplete. Please sign in again.'}</p><Button asChild className="w-full"><Link to={backTo}>Back to sign in</Link></Button></div></div>;
}
