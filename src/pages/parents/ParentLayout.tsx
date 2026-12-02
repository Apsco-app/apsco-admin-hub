import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Search, Map, FileText, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import icon from '@/assets/apsco-icon.png';

export default function ParentLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const logout = async () => {
    setBusy(true); setError('');
    const { error } = await supabase.auth.signOut();
    if (error) { setError('Could not sign out. Please try again.'); setBusy(false); return; }
    cache.removeQueries({ queryKey: ['parent-applications'] });
    navigate('/parents'); setBusy(false);
  };
  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/parents" className="flex items-center gap-2 font-bold text-xl"><img src={icon} className="h-9 w-9" alt="" />APSCO<span className="hidden sm:inline border-l pl-3 text-sm font-medium text-slate-500">For parents</span></Link>
        <div className="flex items-center gap-2"><Button variant="ghost" size="sm" asChild><Link to="/auth/login">For schools</Link></Button>{user ? <Button variant="outline" size="sm" disabled={busy} onClick={logout}><LogOut className="mr-1 h-4 w-4" />Sign out</Button> : <Button size="sm" asChild><Link to="/parents/auth">Sign in</Link></Button>}</div>
      </div>
      <nav aria-label="Parent navigation" className="mx-auto flex max-w-7xl gap-1 px-2 sm:gap-2 sm:px-6">
        {[{ to: '/parents', label: 'Find schools', icon: Search, end: true }, { to: '/parents/discover', label: 'Map', icon: Map }, { to: '/parents/applications', label: 'Applications', icon: FileText }].map(item => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium ${isActive ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-900'}`}><item.icon className="h-4 w-4 shrink-0" />{item.label}</NavLink>)}
      </nav>
    </header>
    {error && <p role="alert" className="mx-auto max-w-7xl p-4 text-destructive">{error}</p>}
    <main key={user?.id || 'guest'}><Outlet /></main>
    <footer className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-6 py-10 text-sm text-slate-500"><Link to="/">APSCO home</Link><div className="flex gap-5"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></div></footer>
  </div>;
}
