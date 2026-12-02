import googleIcon from '@/assets/google-icon.png';
import { Loader2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { safeParentNext } from '@/lib/parent-domain';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ParentAuth() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const next = safeParentNext(params.get('next'));
  const submitting = useRef(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [name, setName] = useState(''); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  if (user) return <Navigate to={next} replace />;
  const callback = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (submitting.current) return; submitting.current = true; setBusy(true); setError(''); setNotice('');
    try {
      if (register) {
        localStorage.setItem('auth_redirect_to', next);
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: callback, data: { full_name: name.trim(), role: 'parent' } } });
        if (error) throw error;
        if (!data.session) setNotice('Check your email to confirm your account, then sign in here.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.'); } finally { submitting.current = false; setBusy(false); }
  };
  const google = async () => {
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setGoogleBusy(true); setError(''); setNotice('');
    try {
      localStorage.setItem('auth_redirect_to', next);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: callback, skipBrowserRedirect: true },
      });
      if (error) throw error;
      if (!data.url) throw new Error('Google sign-in could not start. Please try again.');
      window.location.assign(data.url);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Google sign-in could not start. Please try again.');
      submitting.current = false; setBusy(false); setGoogleBusy(false);
      localStorage.removeItem('auth_redirect_to');
    }
  };
  return <div className="mx-auto max-w-md px-4 py-12">
    <Helmet><title>Parent sign in | APSCO</title><meta name="robots" content="noindex" /></Helmet>
    <div className="rounded-3xl border bg-white p-6 shadow-sm sm:p-8">
      <p className="mb-2 text-sm font-semibold text-primary">FOR PARENTS & STUDENTS</p>
      <h1 className="text-3xl font-bold">{register ? 'Create your account' : 'Welcome back'}</h1>
      <p className="mt-3 text-sm leading-6 text-slate-500">Use the same account as the APSCO app to keep your applications together.</p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        {register && <div className="space-y-2"><Label htmlFor="parent-name">Your name</Label><Input id="parent-name" required maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} disabled={busy} /></div>}
        <div className="space-y-2"><Label htmlFor="parent-email">Email</Label><Input id="parent-email" required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} /></div>
        <div className="space-y-2"><Label htmlFor="parent-password">Password</Label><Input id="parent-password" required type="password" minLength={register ? 8 : undefined} autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} />{register && <p className="text-xs text-slate-500">Use at least 8 characters.</p>}</div>
        {register && <label className="flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" required className="mt-1" /> <span>I agree to the <Link className="underline" to="/terms">Terms</Link> and <Link className="underline" to="/privacy">Privacy Policy</Link>.</span></label>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}{notice && <p role="status" className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">{notice}</p>}
        <Button type="submit" disabled={busy} className="h-12 w-full">{busy ? 'Please wait…' : register ? 'Create parent account' : 'Sign in'}</Button>
      </form>
      <Button type="button" onClick={google} variant="outline" disabled={busy} className="mt-3 h-12 w-full gap-3">{googleBusy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <img src={googleIcon} alt="" className="h-5 w-5 object-contain" />}<span>{googleBusy ? "Opening Google…" : "Continue with Google"}</span></Button>
      <button className="mt-6 w-full text-sm font-medium text-primary" disabled={busy} onClick={() => { setRegister(!register); setError(''); setNotice(''); }}>{register ? 'Already have an account? Sign in' : 'New to APSCO? Create an account'}</button>
    </div><Link to="/parents" className="mt-6 block text-center text-sm text-slate-500">Keep browsing schools</Link>
  </div>;
}
