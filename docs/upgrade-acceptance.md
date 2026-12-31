# Acceptance and validation
- Run migrations on a fresh dedicated test Supabase and on a restored old-project clone; verify prior 0003 state and grants, triggers, storage policies. No live deployment performed.
- Test RLS with two customers and reviewer/finance/support/super_admin; ensure direct state changes, old KYC endpoint and maker self-approval denied.
- OTP: expired/incorrect/replay/rate-limited; actual Termii email and SMS delivery. Confirm dispatch worker scheduled, template variables and admin targets. Review bounced/failed emails separately.
- Dojah sandbox: match and mismatch names/DOB/phone, missing fields, failed liveness, actual response paths, repeat/reload; no approval on just hosted callback. Verify KYC evidence, PEP, GPS, address, income, bank, consent, independent officer approval.
- Guarantor invitation expiry/replay, PDF alternative, rejection and request more information. Loan eligibility and final offer must fail when compliance incomplete.
- Paystack: verify real customer validation and DVA assignment, asynchronous webhook/refresh, transfer recipient, balance, maker-checker, exact net disbursement, duplicate payment callbacks, concurrent payments, surplus and reversals. Fund provider separately and reconcile wallet funding reference before internal approval.
- Verify browser/mobile layouts, stepper validation, dialogs, PDF/CSV/XLSX; test accessibility and camera permission.
- Static source checks and money math tests are not integration tests. Do not enable production before completing the above.
