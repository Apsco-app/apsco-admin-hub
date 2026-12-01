# School waitlist

The homepage header and opening section open the school waitlist form. It collects school name and email, without requiring an account.

## Database

Migration: `supabase/migrations/202612010002_school_waitlist.sql`.
Applied through the Supabase SQL editor to project `jlrkimhotnzdofzqwkwd` on 2026-12-01.

Entries appear in Supabase Table Editor under `public.school_waitlist`: `id`, `name` (school name), `email`, and `created_at`.

The browser calls `join_school_waitlist`. Email addresses are trimmed and lowercased; repeated addresses receive the same success response without creating another entry or changing the original name. Anonymous and signed-in visitors cannot read, update, delete, or directly insert table rows. RLS is enabled. A honeypot rejects simple automated submissions silently; this is not a rate limiter.

No confirmation or marketing email is sent automatically. Deploy the updated frontend through the project's usual hosting process to expose the form on the public website.

## Verification

Run `npm run test:waitlist` for database validation, duplicate, honeypot, and permission checks. Lint, TypeScript, and the production build passed. Desktop and mobile form placement, required fields, and return focus were checked in the browser. A live SQL transaction confirmed anonymous signup and duplicate handling and was rolled back, leaving no test entries.
