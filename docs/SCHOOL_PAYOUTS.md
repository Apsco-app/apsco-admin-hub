# School receiving methods and withdrawals

Updated 1 December 2026.

## Implemented

- Admission Payments shows Total collected and Available to withdraw separately. Commission and school-share cards/columns and the long payout notice were removed from this page. The existing 2% fee calculation remains unchanged.
- The eye toggle hides the amounts in the cards and history, remembers the preference per school, and defaults to hidden. Hidden values are replaced with placeholders, not only blurred in the DOM.
- Owners can save MTN Mobile Money, Airtel Money, or bank receiving details during school creation or in Admission Payments. New methods are pending verification. Failed account saves after school creation do not ask users to create a duplicate school.
- Account details live in apsco_private.school_payout_methods. Only the school owner can save or replace them. Authorized fee managers can read a masked summary. Anonymous users cannot call the RPCs; clients cannot read/write the raw account table.
- The migration 202612010001_school_payout_methods.sql was applied successfully to Supabase project jlrkimhotnzdofzqwkwd using the SQL editor. Its prerequisite migration was already deployed. Do not reapply this migration to that project. Post-deployment read-only checks confirmed both RPCs exist, authenticated users cannot select raw receiving details, and anonymous users cannot execute save_school_payout_method.

## Not yet live: withdrawals

The Withdraw button is disabled and displays “Withdrawals coming soon.” The payout summary returns available_balance: null and withdrawals_enabled: false. No transfer is initiated and no withdrawable balance is inferred from lifetime collections.

The existing application payment backend, maintained in the apsco project's Supabase functions, uses Flutterwave COLLECTION subaccount splits. Those payments settle directly to the schools. They are not held in a school wallet that APSCO can pay out a second time. Saving a receiving method does not alter those settlement routes.

Before withdrawals can be enabled, complete the Flutterwave account setup and confirm the approved Uganda payout model. Implement a reconciled wallet for funds actually held by APSCO, including processing fees, refunds, settlements, transfer fees, pending withdrawal reservations, unique idempotency references, verified recipients, and verified transfer callbacks. Existing direct-settlement collections must not be credited to that wallet. API keys alone are not enough to turn on the current button.

Store Flutterwave secrets only in Supabase Edge Function secrets. The existing checkout integration expects FLW_SECRET_KEY, FLW_SECRET_HASH and FLW_REDIRECT_URL. Never add secret keys to VITE_ variables or source code. First test with Flutterwave test credentials and then verify live settlement and transfer permissions.

Receiving methods: https://developer.flutterwave.com/docs/payout-outflow/mobile-money-transfer and https://developer.flutterwave.com/docs/payout-outflow/bank-account-transfer. Uganda mobile payouts support MTN and Airtel. The receiving form uses bank accounts, not card numbers or CVVs.

## Verification

Run npm run test:payouts for form validation and in-memory PostgreSQL authorization, masking and verification-reset tests. Run npm run build for the application build. No real account details or transfers are used by these tests. The authenticated dashboard browser check requires a school login; the local preview was redirected to the sign-in page.
