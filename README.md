# Paratus Pay / Loans v2
Vue 3 / TypeScript + standalone Supabase project. This update extends the original Loans implementation using the supplied Paratus Pay requirements. It is development source, not production-certified. No existing hosted database was changed.

## Quick start
Node 20+. `npm ci`, copy `.env.example` to `.env`, `npm run dev`, http://localhost:3001. Demo mode defaults on in the template; synthetic only. Customer, admin and finance checker demo accounts use localStorage. Demo OTP: 123456. No external provider calls or actual money movement. Real KYC must be completed in the Dojah hosted flow. Demo invitation simulates guarantor response.

## Upgrade existing standalone project
Back up your database, test on a clone first. If your original 0001–0003 migrations have already run, apply **0004–0010 only**, in order, after verifying schema compatibility; do not re-run old migrations on an existing database. If starting fresh, all ten migrations apply in order. 0003 fixes missing policy and audit trigger handling; if it was never applied, use the corrected 0003 first. Existing loans/accepted offers retain their original fee and repayment terms (net_disbursement nullable); new offers deduct 1% upfront, with principal + flat interest repayable. Existing customers are placed in draft compliance status; existing already-funded loans may continue repayments. Existing unapproved pipeline records must be brought through new compliance workflow before new disbursements. No blind production upgrade.

Install Supabase CLI + Docker for local testing:
```
supabase start
supabase db reset
```
For new hosted instance: `supabase login`, `supabase link --project-ref YOUR_NEW_PROJECT`, `supabase db push`. Verify ref before every command. Never reset hosted database. Configure Supabase Auth Email provider enabled, Confirm email OFF, as previously requested. The document's email OTP requirement is implemented separately through Termii inside the restricted onboarding portal, not a Supabase signup verification link. Password reset still uses Supabase Auth email and must be configured (or replaced with reviewed Termii recovery before launch).
Set `VITE_DEMO_MODE=false`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Keep service role and all provider secrets server-side. See `supabase/functions.env.example`.
Staff accounts: register dedicated staff, promote a non-borrowing account by SQL only in your new project's SQL editor:
```sql
update public.profiles set role='super_admin' where id='YOUR_STAFF_UUID';
```
Reviewer role is compliance officer. Use a separate finance checker account. Staff menu at /admin/overview, compliance at /admin/kyc-compliance, wallet at /admin/wallet. Customer at /dashboard and /kyc-compliance.

## Deployment
Copy supabase/functions.env.example to supabase/functions.env.local (ignored by git). Configure provider credentials, URL, OTP secret and email worker secret. Hosted Supabase supplies its internal keys.
```
supabase secrets set --env-file supabase/functions.env.local
supabase functions deploy
```
Confirm webhook functions in config have JWT verification disabled and only their own authentication/validation permits operations. Retire old KYC functions by deploying 410 replacements. Set Paystack webhook to /functions/v1/paystack-webhook. Set frontend site/redirect URLs; deploy static dist with existing Vercel SPA fallback. Build `npm run build`.
### Termii
See docs/email-templates/README.md, individual HTML templates and template-ids.example.json. Send OTP using Termii Email Token and SMS; secure digest, expiry, attempt/request caps live in SQL. Configure approved sender ID for Nigeria transactional SMS. Email outbox queues customer + admin/compliance status events, including signup, KYC outcomes, documents, applications, guarantor, offer, disbursement, payment, support. Worker submits via Termii Connections email API, with recipient, template ID, variables and order_id. Configure Termii connection and templates. Set up a trusted scheduled invocation every minute (e.g. Supabase Cron HTTP job with Vault-stored dispatch secret):
POST https://YOUR_NEW_PROJECT.supabase.co/functions/v1/email-dispatch
header x-dispatch-secret: YOUR_EMAIL_DISPATCH_SECRET
body {}
No browser invocation, no exposed secret. Worker retries failed requests up to five times; inspect outbox in SQL for failed/stalled jobs. Sends are queued, not guaranteed delivered. Configure delivery reporting with Termii before production; financial actions do not fail when email provider is temporarily down. Admin event templates intentionally contain no identity numbers or biometrics.
### Dojah
https://docs.dojah.io/api-reference/flows/easyonboard and https://dojah.io/blog/bvn-nin-verification-nigeria
Direct server lookups check BVN/NIN against provided first/last name and DOB, and BVN phone; SMS OTP goes only to matched phone. No raw BVN/NIN in compliance table. Use live or sandbox app credentials. Hosted EasyOnboard bvn_with_selfie starts via POST /api/v1/kyc/verification/initiate; return to portal then click Check result, which fetches the reference server-side. **Set DOJAH_FACE_PASS_PATH and DOJAH_LIVENESS_PASS_PATH to the actual successful fields from your configured Dojah sandbox response; no assumed Completed-only pass.** Unknown/missing results fail closed; verify exact ID and liveness field formats for your subscription. Review Dojah identity evidence in provider dashboard; do not treat uploaded selfie as liveness. Provider data retention and legal/biometric consent must be reviewed. Admin still approves all evidence, including GPS/address, PEP, income and bank. Manual screening, bureau and adverse media checks are recorded as officer findings, not automatic report APIs.
### Paystack
https://paystack.com/docs/payments/dedicated-virtual-accounts/ and https://paystack.com/docs/transfers/managing-transfers/
Admin wallet loads /balance and /balance/ledger, shows actual provider balance separately from internal facility. Fund actual Paystack balance using the approved Paystack dashboard payment instructions (no invented wallet top-up API). Record external transfer reference and independently approve internal facility funding; this record is manual reconciliation, it does not credit Paystack balance. Disbursements require compliance, guarantor, final offer, acceptance and a different checker. ENABLE_TRANSFERS=false by default; enable only after sandbox and compliance signoff. Provider balance and recipient are checked before initiating net transfer, signed webhook verifies transaction, and schedule is generated on confirmed success.
DVA assigned using /dedicated_account/assign with customer email, verified bank account and re-entered identity; financial-services accounts require Paystack customer validation and DVA availability. Customer can refresh account from provider; webhook also handles assignment success. Charge webhook verifies reference/currency/status and matches customer_code AND receiver account number before allocating to oldest loans. Duplicate receipt unique reference and SQL transaction prevent double credit. Excess is unallocated (manual reconciliation), not silently booked. Ordinary hosted checkout still supported. DVA and transfer credentials and provider feature enablement are mandatory. No fabricated live accounts or funds. Failed assignment and transfer reversals need operator reconciliation; no automatic retries which risk duplicate transactions.
## Features and release gates
KYC and Compliance workspace, multi-step onboarding and loan application, dialogs for main create/edit/review actions, Vuetify selects/date picker, GPS camera evidence, guarantor email link or signed PDF, customer/admin email lifecycle, manual officer review, 1% upfront fee, wallet balance/history, maker-checker, unique DVA, repayment allocation, DPD/PAR illustrative metrics, CSV/XLSX/PDF exports. Existing agent normal CRUD retained. See docs/upgrade-acceptance.md.
This is not a regulatory-ready banking ledger. Exceptions (write-offs, restructuring, post-success reversals, surplus refunds), configurable regulatory classification, full double-entry accounting, automated third-party bureau/screening/adverse media, formal document retention/malware scanning and detailed delivery reporting are not completed. Production requires legal and security review, data protection, staff MFA, rate limits for provider calls, device testing, migration and role tests, sandbox provider verification. The bundled loan agreement text is illustrative. Test actual provider behavior before enabling live transactions.

## V3 upgrade
See [docs/V3-UPGRADE.md](docs/V3-UPGRADE.md) for setup, migration 0011, identity fingerprint secret, configurable support contacts and bureau integration readiness.

### V4 — admin-managed settings
Apply `supabase/migrations/0012_admin_settings.sql` to a V3 database, then deploy this frontend. Go to **Admin → Settings** to enter support contacts and select required documents. No frontend environment variables or new Edge Function secrets are required. Blank channels are hidden; support tickets remain available. New KYC submissions, KYC approval, loan submission and offer decisions use the latest settings. Previously accepted/funded loans retain their existing workflows. An approved customer who lacks a newly required document must contact the compliance team to reopen their case. No relaxation of BVN/NIN, biometric, consent or bank checks is implied. See `docs/V4-UPGRADE.md`.

## V5 — configurable operations, staff permissions and cash trace
Apply migrations 0013 and 0014 in order, redeploy Edge Functions and frontend. See [docs/V5-UPGRADE.md](docs/V5-UPGRADE.md) for feature switches, protected staff permission management, profile corrections, funding allocation and historical reconciliation limits.
