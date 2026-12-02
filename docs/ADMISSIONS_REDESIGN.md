# APSCO admissions redesign

Implemented on 2 December 2026 in the website and React Native app.

## Delivered

- Four steps: Student, Guardian, Admission and Academics, followed by editable review within step four.
- Nursery, P.1–P.7 and S.1–S.6 requirements; calculated age and PLE aggregates; pending PLE only when school permits it; offered A-Level combinations without requiring legacy UCE aggregates.
- Consent before child information entry, optional guardian email, account prefilling and Uganda phone default.
- Private, immutable PDF/JPG/PNG uploads up to 10 MB, progress, preview, replace/remove from drafts and document reuse.
- Supabase drafts with revision checks and reusable student profiles. Submitted application snapshots are independent of profile edits.
- Payment-backed submissions, duplicate prevention per student/school/class/year/term, and recovery of pending payment submissions.
- School configuration, year/term filters, secure document links, requests for more information, interviews and parent replies. Existing accept/decline/export actions are retained.

## Main files

Website: `src/pages/parents/ApplyToSchool.tsx`, `AdmissionUpload.tsx`, `PaymentPanel.tsx`, `MyApplications.tsx`; `src/lib/admissions.mjs`, `admissions-client.mjs`, `applicantData.ts`; `src/components/admissions/AdmissionFormSettings.tsx`, `AdmissionDocuments.tsx`, `AdmissionConversation.tsx`; dashboard `AdmissionsSettings.tsx`, `Applicants.tsx`, `ApplicantDetail.tsx`.

App: `frontend/Home/ApplyFlow/AdmissionsScreen.js`, existing application route exports; `frontend/api/admissions.mjs`, `admissions-client.mjs`, `APIService.js`; `frontend/Status/AdmissionUpdates.js`, `StatusModal.js`; package and lock files for Expo-compatible document/date pickers.

Backend: `supabase/migrations/202612020001_admissions_v2.sql`, `supabase/functions/_shared/admissions.mjs`, `admission-validation.ts`, and `application-payments/index.ts`. The shared backend checkout at `C:/Users/User/.codex/worktrees/a4d2/apsco` contains the same changes.

## Database changes

The migration adds `admission_form_settings`, `student_profiles`, `admission_drafts`, `admission_documents` and `admission_updates`; the private `admission-documents` storage bucket; owner/school RLS; revision-checked draft RPC; immutable application/file protections; and payment uniqueness that distinguishes multiple children. Existing application records are preserved.

## Verification

- 22 class-specific validation and database tests passed, covering every supported class, conditional documents, consent, invalid dates/options, private storage, school isolation, conflicting drafts, immutable snapshots and multiple children.
- 3 server validation tests passed, including rejection of foreign profiles/documents and canonical document metadata.
- 6 existing payment Edge Function tests passed.
- Website TypeScript check and production build passed.
- Android JavaScript/Hermes export passed. This is not an installed-device or APK test.
- Browser: P.1 consent, all four steps, account prefilling, draft save/reload/resume, editable review and successful synthetic submission verified. No real child application or payment was submitted.

## Deployment status and remaining work

The production migration and updated application-payments Edge Function were deployed to Supabase project jlrkimhotnzdofzqwkwd (Apsco) on 2 December 2026 after explicit user approval. Supabase reported successful execution and successful function deployment.

Live verification confirmed all 10 existing applications remain, all five new tables have row-level security enabled, the admission-documents bucket is private with a 10 MB limit, and anonymous users have no SELECT grant on student_profiles. The deployed function boots and returns HTTP 200 for OPTIONS; an unauthenticated submission request returns HTTP 401. No live child application or payment was created by these checks.

Remaining release work: deploy the website and rebuild/distribute the native app with its new native modules, then verify authenticated document upload and the full application flow. Configure each school's years, terms, class levels, boarding options and A-Level combinations before opening admissions. Paid application checkout remains dependent on the existing Flutterwave secrets and school account configuration.
The existing `expo-modules-core` patch reported an installation warning. The Android bundle succeeds, but a clean native build still needs verification before releasing the app. Website build retains its existing large-chunk/Browserslist warnings. Full live submission, native device interactions and real payments remain untested.

The standalone function bundle and exact migration preview are in the workspace's `admissions-changes/backend/`. Test fixtures live only under `tests/` and are excluded from production imports.

Responsive verification: inspected the actual form in a 390-pixel iframe viewport; progress indicator and fields fit the narrow layout. The browser viewport override did not take effect, so the explicit-width iframe was used for this check.
