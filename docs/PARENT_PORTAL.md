# Parent website

The homepage now has separate For Parents and For Schools entry points. Parents browse at `/parents`; school administration remains at `/dashboard`. Signed-in users can visit the public homepage without being forced into a school account setup.

## Parent journey

- `/parents`: verified school search by name/area, type filter, open admissions filter, optional nearest-first sorting.
- `/parents/discover`: interactive Leaflet map, real stored coordinates, selectable school markers and a matching list. Missing locations remain in the list.
- `/parents/schools/:schoolId`: fees, deadline, school information, directions, classes and application availability.
- `/parents/schools/:schoolId/apply/:classId`: sign-in, dynamic school questions, validation, review and submission.
- `/parents/applications`: submitted applications from web and app, status, submitted answers and unfinished payments.
- `/parents/auth`: email/password registration and login, or existing Google OAuth, returning to the selected class after login.

## Shared backend

Uses the existing Supabase project and the app's `schools`, `classes`, `admissions_settings`, `class_field_config`, `applicants` and `application_payment_requests` tables. No database migration was needed for this frontend feature. The parent flow never creates a school. All new application submissions call the existing `application-payments` Edge Function; the browser does not write applicant rows or mark payments as verified.

The app's default questions and both string/object question configurations are supported. Canonical field IDs and `_fieldLabels` are preserved so answers display in the school dashboard. Admissions are checked against the Kampala calendar date, class settings and the current fee before submission. The server remains authoritative for fees, admission availability, payment verification and idempotency. Request keys remain stable during retries. An existing pending application is shown with its saved applicant details before checkout.

Free applications use the server submission path without Flutterwave credentials. Paid applications depend on the existing Flutterwave secret, verified school subaccount and checkout return URL being configured. The return URL is controlled by the shared server; parents can also return to `/parents/applications` and use Check status. No payment is considered successful based only on a browser return URL. A real financial transaction was not performed during testing.

Auth uses the same Supabase users as the mobile app. The existing website OAuth callback must be allowed in Supabase Auth. Parent return paths are validated. Application drafts are kept in memory, not saved in browser storage; leaving or refreshing an unfinished form discards its answers. Saved server payment requests can be resumed from Applications. Logout removes cached parent applications.

## Map

Uses Leaflet 1.9.4 and OpenStreetMap tiles with visible attribution. Tiles load only when the map is opened. Location is requested only after Near me, used locally for distance sorting, and not saved to Supabase. `VITE_MAP_TILE_URL` and `VITE_MAP_ATTRIBUTION` can configure another map provider. Follow the provider's usage terms; default implementation follows the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/) and [Leaflet 1.9 guide](https://leafletjs.com/examples-v1/quick-start/).

## Verification

- `npm run test:parents`: date/deadline handling, missing coordinates, safe redirects, checkout URL checks, question normalization, snapshot labels and input validation.
- `npm run test:parents:ui`: local fixture server at port 8081. It replaces Supabase only in this test configuration. Use `parent@example.com` / `test-password`. All records are synthetic, and reload resets applications. Production builds never import the fixture.
- Browser smoke test: browse synthetic school, select class, sign in and return to form, reject missing fields, enter configured/custom answers, review, submit once, view status and saved answers, sign out and confirm Applications requires login.
- Live read-only checks: real school listing and maps rendered; anonymous applicant read returned no rows; anonymous payment request read and function calls were denied.
- Shared backend's existing 15 payment/authorization tests passed in the app worktree, including free submissions, no double submissions, fee changes, closed admissions and isolation of payment requests.
- TypeScript, changed-file ESLint, and production build passed. Existing large-main-chunk and outdated Browserslist warnings remain.

Deploy the frontend through the existing hosting workflow to make these routes public. This task did not publish the site, change admission decisions, create real parent accounts, or send real applications.

## Authentication follow-up (2026-12-02)

The website uses PKCE with automatic Supabase URL detection. AuthProvider waits for the SDK initialization result, subscribes to auth state changes, and surfaces callback errors without blocking the callback route. AuthCallback no longer exchanges a code that the SDK has already consumed. Parent Google buttons use the existing `src/assets/google-icon.png`, show progress, and prevent repeat clicks.

A real Google sign-in was completed in Chrome against the live Supabase project from the local website and returned to `/parents` with a signed-in session. The icon loaded at 20px. A cancelled callback showed an error immediately and preserved the parent Applications return path. `npm run test:auth` covers successful initialization, callback errors, missing sessions and network failures. Email/password login continues to use the same Supabase provider; no new real email/password account was created for this check.
