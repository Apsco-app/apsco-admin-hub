import { useRef, useState } from 'react';
import { CheckCircle2, Loader2, School } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/lib/supabase';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; returnFocus: HTMLElement | null };

export default function SchoolWaitlistDialog({ open, onOpenChange, returnFocus }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [pending, setPending] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    const schoolName = name.trim();
    const schoolEmail = email.trim().toLowerCase();
    if (schoolName.length < 2 || schoolName.length > 120) { setError('Enter your school’s name.'); return; }
    if (schoolEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolEmail)) { setError('Enter a valid email address.'); return; }
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      const { error: saveError } = await supabase.rpc('join_school_waitlist', {
        p_name: schoolName, p_email: schoolEmail, p_website: website,
      });
      if (saveError) throw saveError;
      setJoined(true);
      setName('');
      setEmail('');
      setWebsite('');
    } catch {
      setError('We couldn’t add you just now. Please try again.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  return <Dialog open={open} onOpenChange={next => { if (!pending) onOpenChange(next); }}>
    <DialogContent className="sm:max-w-md" onCloseAutoFocus={event => { event.preventDefault(); returnFocus?.focus(); }}>
      <DialogHeader>
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {joined ? <CheckCircle2 className="h-6 w-6" /> : <School className="h-6 w-6" />}
        </div>
        <DialogTitle className="text-2xl">{joined ? 'You’re on the list!' : 'Get your school ready for APSCO'}</DialogTitle>
        <DialogDescription>{joined ? 'Thank you for joining the school waitlist.' : 'Leave your school’s name and email to join the waitlist.'}</DialogDescription>
      </DialogHeader>
      {joined ? <div className="space-y-5 pt-2"><p role="status" className="text-sm text-muted-foreground">We’ll use your email to contact you about getting started.</p><Button className="w-full" onClick={() => onOpenChange(false)}>Done</Button></div>
        : <form className="space-y-5 pt-2" onSubmit={submit} aria-busy={pending}>
          <div className="space-y-2"><Label htmlFor="waitlist-school-name">School name</Label><Input id="waitlist-school-name" name="school-name" autoComplete="organization" placeholder="Your school’s name" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={120} required disabled={pending} /></div>
          <div className="space-y-2"><Label htmlFor="waitlist-email">Email address</Label><Input id="waitlist-email" name="email" autoComplete="email" type="email" placeholder="you@school.com" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} required disabled={pending} /></div>
          <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true"><label htmlFor="waitlist-website">Leave this empty</label><input id="waitlist-website" name="website" autoComplete="off" tabIndex={-1} value={website} onChange={event => setWebsite(event.target.value)} /></div>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          <Button type="submit" className="h-12 w-full text-base" disabled={pending}>{pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Joining…</> : 'Join the school waitlist'}</Button>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">Only updates about APSCO for your school. <a href="/privacy" className="underline underline-offset-2">Privacy policy</a></p>
        </form>}
    </DialogContent>
  </Dialog>;
}
