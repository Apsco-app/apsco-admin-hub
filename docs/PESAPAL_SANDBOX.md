# APSCO: Pesapal Sandbox and app crash fix

Implemented 3 December 2026.

## Current status

The local backend, website and mobile source now use Pesapal API 3.0 JSON in Sandbox. The shared backend checkout is synchronized. Credentials are saved only in ignored backend `.env` files; examples contain empty credential placeholders.

**The approved Supabase switch to Pesapal Sandbox is deployed.** The migration succeeded, all six backend secrets were saved, and both `payments` and the `application-payments` compatibility adapter were deployed. The preflight found 10 existing applications and zero unfinished checkouts. The old Flutterwave webhook now returns HTTP 410 and performs no processing. No Flutterwave custom secrets existed on the project.

The website and mobile releases remain to be published. The configured public callback `https://apsco.tech/payment/callback` currently fails DNS resolution from this machine; a working published frontend URL is needed for the hosted return flow. No real payment or APSCO application was created during provider connection testing.

## App crash

The screenshot reports `RNDatePicker could not be found`: the installed native build lacks the newly imported date-picker module. The form now uses a JavaScript calendar with year/month/day selection, and the native date-picker dependency has been removed. Date validity and calculated age checks remain.

Document picker and browser modules are loaded only when available. An older build can still open checkout in the system browser; uploads show a clear update message instead of crashing. A new native build includes `expo-document-picker` and SDK-compatible `expo-web-browser`.

The existing Expo patch contained generated CMake/build files. It now retains only its original one-line Kotlin null-safety fix. The original patch is preserved in the task workspace.

For a development build, restart Metro from `C:/Users/User/Desktop/apsco`:

```powershell
npx expo start --dev-client --clear
```

Reload APSCO through that development server. A previously packaged release APK requires a new build; restarting Metro does not replace its embedded bundle.

## Payment endpoints

The canonical backend is the Supabase `payments` Edge Function. Web and mobile call these same routes using the signed-in parent's Supabase token:

| Method | Function suffix | Purpose |
| --- | --- | --- |
| POST | `/payments/prepare` | Validate the application and snapshot its server-controlled school fee |
| POST | `/payments/initiate` | Receive `{request_id}` and return checkout tracking/reference/redirect URL |
| GET | `/payments/pesapal/status/:orderTrackingId` | Verify ownership and query the authoritative provider status |
| POST | `/payments/verify` | Resume/check a saved request by `{request_id}` |
| POST | `/payments/pesapal/ipn` | Public notification receiver; independently verifies with Pesapal |

The hosted prefix is `https://jlrkimhotnzdofzqwkwd.supabase.co/functions/v1`. The optional FastAPI router exposes equivalent `/api/payments/...` paths and forwards them to the same function. There are no separate payment implementations to drift apart.

The existing `application-payments` function remains as a compatibility adapter for already-installed clients. It delegates to Pesapal and contains no Flutterwave processing.

## Backend behavior

- Bearer tokens are cached until 30 seconds before expiry, with one refresh on an expired-token response.
- IPN IDs are stored in a service-role-only table keyed by environment, merchant fingerprint and callback URL. Registration is reused; cold starts check the provider's list and recover missing registrations.
- The database generates the unique merchant reference. Amount and currency come from the saved school fee, never a client-provided checkout amount.
- Checkout creation is claimed once before the provider call. An ambiguous timeout cannot silently create another charge. The IPN can recover and bind the tracking ID if it arrives before the checkout response is saved.
- Completion requires matching reference, currency and exact amount. Neither redirect parameters nor IPN claims can mark a payment completed.
- Reconciliation locks the request and submits the application atomically. Duplicate notifications do not create duplicate applications. Reversals are recorded without deleting submitted applications.
- The real Sandbox response for an unpaid order is HTTP 200 with body `status: "500"`, `status_code: 0`, and `error.code: "payment_details_not_found"`. Only this narrow shape is mapped to pending; unrelated provider errors remain errors.
- Sandbox payments are labelled as tests and excluded from school collection totals. Sandbox does not provide real school payouts or withdrawals.
- Old provider records remain intact for audit/reconciliation. Only unsubmitted requests with no checkout attempt, transaction ID or payment are eligible to switch providers.

## Hosted deployment reference (backend already deployed)

Run these from `C:/Users/User/Desktop/apsco`. Authenticate the Supabase CLI if necessary:

```powershell
npx supabase login
```

1. The APSCO SQL Editor successfully applied `supabase/migrations/202612030001_pesapal_sandbox.sql`. Do not run it again on this project, reset the production database, or replay old migrations.
2. Save the backend variables and deploy the new function and compatibility adapter:

```powershell
npx supabase secrets set --env-file supabase/.env --project-ref jlrkimhotnzdofzqwkwd
npx supabase functions deploy payments --no-verify-jwt --project-ref jlrkimhotnzdofzqwkwd
npx supabase functions deploy application-payments --project-ref jlrkimhotnzdofzqwkwd
```

`payments` needs a public IPN entry point. Its other routes still explicitly validate the Supabase user token and filter requests by owner. The compatibility function retains gateway JWT verification.

3. The old webhook has been retired with a minimal HTTP 410 response. Its old payment-processing code is no longer deployed. There were no Flutterwave custom secrets to remove. Historical database records are preserved.

4. Deploy the website build containing `/payment/callback`, and rebuild/distribute the mobile app. Set `PESAPAL_CALLBACK_URL` to the verified working public frontend URL followed by `/payment/callback`; do not use the unresolved domain until its DNS is fixed.

Supabase deployment and secrets commands: [official documentation](https://supabase.com/docs/guides/functions/deploy), [backend secrets](https://supabase.com/docs/guides/functions/secrets).

## Exact local website sandbox-card test

The hosted migration/function setup is complete. Both local clients use the configured shared Supabase backend. Configure the callback below before testing locally.

1. Set `PESAPAL_CALLBACK_URL=http://localhost:8080/payment/callback` in `C:/Users/User/Desktop/apsco/supabase/.env`. Keep `PESAPAL_IPN_URL=https://jlrkimhotnzdofzqwkwd.supabase.co/functions/v1/payments/pesapal/ipn` publicly reachable. Send the updated backend environment with the secrets command above. The consumer key and secret must never be put in `VITE_*` or `EXPO_PUBLIC_*` variables.
2. Start the website:

```powershell
Set-Location C:/Users/User/Desktop/apsco-admin
npm install
npm run dev
```

3. Open `http://localhost:8080`. Use a test parent account and an open test school/class with a nonzero application fee, for example UGX 1,000. Use synthetic student/guardian details. A free application does not open checkout.
4. Complete the four application steps, review the details and press **Continue to payment**. The browser should open `https://cybqa.pesapal.com/...`.
5. Select Visa/card and enter:
   - Card: `4111 1111 1111 1111`
   - CVV: `962`
   - Expiry: a future month/year, for example `12/2030`
   - Cardholder: a test name
6. Finish the sandbox checkout. The return page should show **Checking your payment**, then **Payment confirmed** only after backend verification. Applications should contain exactly one submitted application.
7. Refresh the callback page and check again: there must still be one application. Reopen a checkout without paying: status must remain pending or failed, and no application should be submitted. Confirm the sandbox payment does not increase the school's real collected balance.

Test-card details are from [Pesapal's sandbox guide](https://www.pesapal.com/blog/pesapal-test-cards-how-to-test-payments-in-the-pesapal-sandbox). Follow the sandbox page's instructions if its card requirements change.

## Mobile sandbox-card test

1. Use a new development build containing the browser and upload modules:

```powershell
Set-Location C:/Users/User/Desktop/apsco
npm install
npx expo run:android
```

2. Use a publicly reachable HTTPS frontend callback page (the published website or an HTTPS tunnel to the local website). A physical phone cannot reach the computer's `localhost`. Set the backend callback variable to that page before testing.
3. Apply to the same test school, open Pesapal checkout and use the test card above. Tap **Return to app**, or close the checkout browser. The app checks the saved request through the backend when returning to the foreground and polls briefly for confirmation.
4. Confirm that closing checkout without paying does not submit an application, and returning after payment submits it once. **Check payment status** remains available if confirmation is delayed.

## Verification evidence

- 13 payment-service/handler tests pass, including token refresh, persisted IPNs, foreign references, exact amount checks, duplicate checkout claims, authenticated ownership, forged notifications and the actual Sandbox pending-response shape.
- 23 admissions/database tests pass, including the new reconciliation migration, duplicate IPNs, IPN/checkout race recovery, reversals, RLS and sandbox exclusion from real balances.
- 5 parent-domain tests pass, including allowed checkout-host checks.
- Website TypeScript check and production build pass.
- Android JavaScript/Hermes export passes. This is separate from a native APK/device test.
- Browser callback checks pass for checking-to-confirmed, failed, and mismatched-reference states using an isolated fixture.
- Actual Pesapal Sandbox authentication, IPN listing/registration, synthetic unpaid checkout creation and authoritative pending-status lookup pass. No test card was charged during these connection checks.
- Consumer key/secret scans pass for frontend source, built website assets and Android bundle.
- Live deployment checks pass: `OPTIONS /payments/initiate` returns 200, unauthenticated status lookup returns 401, invalid IPN returns 400, and the retired Flutterwave webhook returns 410.

Native APK build status: blocked by local generated-build file locks. The last attempt used the installed SDK `aapt2.exe` to avoid a Java certificate-store download failure, then failed at `:expo:packageDebugResources` because Windows could not delete generated `merged.dir` and `stripped.dir` under `node_modules/expo/android/build`. No new APK was produced. JavaScript/Hermes validation passed, but a device run and full end-to-end sandbox card submission remain unverified.

## Changed files

Paths below are relative to the indicated repository root. Backend mirrors are listed separately; generated preview bundles are not production imports.

### App: `C:/Users/User/Desktop/apsco`

- `frontend/Home/ApplyFlow/AdmissionsScreen.js`: safe module loading, JavaScript date selection, Pesapal checkout and foreground/status polling.
- `frontend/Home/ApplyFlow/DateOfBirthPicker.js`: new native-independent calendar.
- `frontend/Home/ApplyFlow/payment-browser.js`: Expo browser checkout with safe old-build fallback.
- `frontend/api/admissions-client.mjs`: shared payment routes.
- `supabase/functions/_shared/pesapal.mjs`: JSON transport, configuration, authentication, IPN reuse and status validation.
- `supabase/functions/_shared/payments.ts`: checkout, server verification and database reconciliation.
- `supabase/functions/_shared/payment-handler.ts`: authenticated API routes and verified public IPN handler.
- `supabase/functions/payments/index.ts`: new shared function entry point.
- `supabase/functions/application-payments/index.ts`: compatibility adapter.
- `supabase/functions/flutterwave-webhook/index.ts`: removed.
- `supabase/functions/_shared/payment-validation.ts`: obsolete provider helpers removed.
- `supabase/migrations/202612030001_pesapal_sandbox.sql`: forward migration, IPN cache, tracking/status, atomic reconciliation and sandbox report filtering.
- `supabase/config.toml`: function authentication configuration.
- `supabase/.env`, `supabase/.env.example`: backend configuration; examples omit credentials.
- `backend/main.py`, `backend/payment_routes.py`: FastAPI aliases; unused old payment model removed.
- `backend/.env`, `backend/.env.example`: backend-only environment configuration.
- `package.json`, `package-lock.json`: removed native date picker, added Expo browser and payment test command. No Flutterwave SDK dependency was present.
- `patches/expo-modules-core+1.12.26.patch`: retained source fix, removed generated build artifacts.
- `.gitignore`: excludes verification exports and local sandbox smoke result.
- `tests/pesapal.test.cjs`, `tests/sandbox-smoke.mjs`: regression and provider connection checks.
- `docs/PESAPAL_SANDBOX.md`: this guide.

### Website: `C:/Users/User/Desktop/apsco-admin`

- `src/lib/admissions-client.mjs`, `src/lib/parent-api.ts`: new shared routes and status wrapper.
- `src/lib/parent-domain.ts`: payment status fields and sandbox checkout URL validation.
- `src/pages/parents/PaymentPanel.tsx`: checkout redirect, test label and status messages.
- `src/pages/parents/PaymentCallback.tsx`: new verified callback/polling screen and app return link.
- `src/App.tsx`: callback route.
- `src/pages/dashboard/AdmissionsSettings.tsx`, `src/pages/Privacy.tsx`, `src/pages/TermsAndConditions.tsx`: provider text updated.
- `public/payment-return.html`: forwards the old return URL to the verified callback route.
- `supabase/migrations/202612030001_pesapal_sandbox.sql`: migration mirror.
- `package.json`: database payment test command.
- `tests/parent-domain.test.mjs`, `tests/pesapal-db.test.mjs`: checkout allowlist and database tests.
- `tests/admissions-browser-fixture.ts`: fixture updated for the shared prepare route.
- `tests/payments-browser-fixture.ts`, `tests/payments.vite.config.ts`: isolated callback UI checks.
- `tests/pesapal-function-source.txt`, `tests/pesapal-compat-source.txt`, `tests/pesapal-migration-source.txt`: temporary non-secret deployment previews.
- `tests/admissions-function-source.txt`, `tests/admissions-migration-source.txt`: stale preview files removed.
- `public/sitemap.xml`: regenerated by the normal build command.
- `docs/PESAPAL_SANDBOX.md`: this guide.

### Shared backend: `C:/Users/User/.codex/worktrees/a4d2/apsco`

The same Supabase functions, migration, configuration and backend environment example are mirrored here. `tests/pesapal.test.cjs` replaces provider regressions; `tests/payment-functions.test.cjs` delegates to it. `tests/payments.test.mjs` retains historical migration coverage without obsolete provider helper imports. `frontend/api/PaymentService.js`, `frontend/Home/ApplyFlow/ApplicationPaymentScreen.js` and `ApplicationFeeCard.js` now use the shared Pesapal routes/checkout host and labels. `.gitignore` excludes local verification artifacts. Existing historical migrations are intentionally preserved.
