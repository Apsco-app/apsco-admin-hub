# School receiving methods and withdrawals

Updated 3 December 2026.

## Implemented

- Admission Payments shows Total collected and Available to withdraw separately. Commission and school-share cards/columns and the long payout notice were removed from this page. New Pesapal Sandbox requests use zero commission; historical records are preserved.
- The eye toggle hides the amounts in the cards and history, remembers the preference per school, and defaults to hidden. Hidden values are replaced with placeholders, not only blurred in the DOM.
- Owners can save MTN Mobile Money, Airtel Money, or bank receiving details during school creation or in Admission Payments. New methods are pending verification. Failed account saves after school creation do not ask users to create a duplicate school.
- Account details live in apsco_private.school_payout_methods. Only the school owner can save or replace them. Authorized fee managers can read a masked summary. Anonymous users cannot call the RPCs; clients cannot read/write the raw account table.
- The migration 202612010001_school_payout_methods.sql was applied successfully to Supabase project jlrkimhotnzdofzqwkwd using the SQL editor. Its prerequisite migration was already deployed. Do not reapply this migration to that project. Post-deployment read-only checks confirmed both RPCs exist, authenticated users cannot select raw receiving details, and anonymous users cannot execute save_school_payout_method.

## Not yet live: withdrawals

The Withdraw button is disabled and displays “Withdrawals coming soon.” The payout summary returns available_balance: null and withdrawals_enabled: false. No transfer is initiated and no withdrawable balance is inferred from lifetime collections.

The application payment backend now uses Pesapal API 3.0 Sandbox. Test payments simulate checkout and application submission. They do not collect real money, fund school accounts, or create withdrawable balances. The old Flutterwave webhook is retired.

School receiving details remain saved for future setup. Saving them does not connect a payout account or enable transfers. Real withdrawals require a separately approved live provider and settlement implementation; they are outside the current Sandbox integration.

Keep Pesapal consumer credentials in backend environment files and Supabase secrets only. See [PESAPAL_SANDBOX.md](PESAPAL_SANDBOX.md) for deployed endpoints and test steps.
## Verification

Run npm run test:payouts for form validation and in-memory PostgreSQL authorization, masking and verification-reset tests. Run npm run build for the application build. No real account details or transfers are used by these tests. The authenticated dashboard browser check requires a school login; the local preview was redirected to the sign-in page.

