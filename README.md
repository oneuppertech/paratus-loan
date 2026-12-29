# Paratus Loans
Standalone Vue 3 / TypeScript lending application with a Supabase backend. This is a development implementation with a working synthetic mode and live integration boundaries; it is **not certified for production lending**. It does not connect to or migrate any existing Paratus database.

## Quick start (no Supabase account needed)
Node 20+ and npm are recommended.
```bash
npm ci
cp .env.example .env
npm run dev
```
On PowerShell: `Copy-Item .env.example .env`. Open http://localhost:3001.
Demo mode is explicit in the template. Select Customer, Admin or Finance Checker at login. Demo records are synthetic and stored in this browser's localStorage. Do not enter real financial data or real identity files in demo. Reset synthetic data on the login screen to repeat the workflow.

### Demo walkthrough
1. Customer: save profile, upload synthetic identity and statement files, consent to and simulate verification, add/verify a fictional bank account.
2. Apply for a product, save draft, submit. Sign out.
3. Admin: approve the two documents, enter an underwriting assessment with notes, issue an offer. Optionally create and assign an agent.
4. Customer: review terms and accept the offer. Sign out.
5. Admin: request disbursement using a facility and verified bank. Sign out.
6. Finance Checker: approve the request (the maker cannot approve), simulate transfer.
7. Customer: repay, inspect schedule and payment history. Admin: export reports.
8. Open/resolve a support ticket. All demo operations are local; no emails, provider calls or money movement.

## Stack and branding
Vue 3 TypeScript, Vite, Vuetify 3, Tailwind CSS, Element Plus, GSAP, AOS, Font Awesome i tags, Pinia, Vue Router, ApexCharts, SheetJS, pdfMake, Supabase JS. Existing Paratus asset and brand theme were copied from the supplied Paratus archive: #d90b0b, exact gradient #f01414 / #c00808 / #7a0404, Manrope, Christmas/current supplied logo. Semantic colors remain for status, chart data and action icons. Native-style mobile browser navigation and responsive forms; a web manifest is provided, not a native APK or offline service worker.

## Project map
- `src/views/Auth.vue`: sign-in, registration, password reset, demo selector.
- `src/views/Customer.vue`: dashboard, products/calculator, draft and submission, offer acceptance, verification, upload, accounts, repayment and support.
- `src/views/Admin.vue`: operations metrics, underwriting, documents, customers, products, loans, disbursements, payments, collection notes, funding facilities, agents, staff, export, audit, support.
- `src/services/api.ts`: live Supabase service and isolated synthetic implementation; `stores/session.ts`: authentication/role state.
- `supabase/migrations/`: schema, RLS/private bucket, secured workflow RPCs and audit triggers. Amounts are integer NGN kobo, rates monthly flat basis points (250 = 2.5%). Schedule remainder goes in last installment.
- `supabase/functions/`: payment initialization, verification/webhooks, bank account resolve, transfers, KYC.
- `tests/`: unit math and static safety-contract tests (not a replacement for integration/RLS testing).

## Standalone local backend
Install Supabase CLI and Docker separately. From this folder only:
```bash
supabase start
supabase db reset
supabase status
```
Reset is destructive **only for local instance**; never run against a linked production project. Seed creates example products and funding facility. Local signup emails can be inspected in the local mail inbox shown by CLI. Set frontend env to:
```dotenv
VITE_DEMO_MODE=false
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=your_local_anon_key
```
Never put service role keys, Paystack secrets or provider secrets into VITE_*.
Copy `supabase/functions.env.example` to an ignored local file (e.g. `supabase/functions.env.local`) and edit it. Serve functions:
```bash
supabase functions serve --env-file supabase/functions.env.local
```
Auth confirmation is on. Configure the correct site/redirect URLs including /reset-password in the new project's Auth settings. Use only test keys for integration testing.

### First staff account
Create and confirm an account via signup or Supabase Auth dashboard, then **only** in the new project's SQL editor, promote the intended UUID:
```sql
update public.profiles set role='super_admin', active=true
where id='REPLACE-WITH-NEW-STAFF-UUID' and role='customer';
```
Sign out/in. Create a second account and assign finance role from Staff. Staff assignment must never be used on an existing borrowing account. Agents are standalone operational records, not gated RPC accounts or portal users. No staff login is created for an agent. Admins may create/edit agents with normal RLS-protected CRUD.

## New hosted Supabase deployment
Create a **new** Supabase project (not the existing Paratus project). Verify the project ref before every command. Do not run remote reset.
```bash
supabase login
supabase link --project-ref YOUR_NEW_PROJECT_REF
supabase db push
supabase secrets set --env-file supabase/functions.env.local
supabase functions deploy paystack-initialize
supabase functions deploy paystack-verify
supabase functions deploy bank-verify
supabase functions deploy disburse
supabase functions deploy kyc-start
supabase functions deploy paystack-webhook --no-verify-jwt
supabase functions deploy kyc-webhook --no-verify-jwt
```
Webhook JWT bypass is intentional: signatures are independently verified. Other functions check authenticated user and active role as well. Supabase supplies its URL/anon/service role secrets to hosted functions. Avoid overwriting reserved Supabase secrets. For local seed use db reset; for hosted seed run an approved product/facility insert with business-approved terms instead of the illustrative rates.

Deploy frontend to a static host with history fallback to index.html; set VITE_* variables on that host and run npm ci && npm run build. `dist/` is the output. Set HTTPS, `APP_URL` and `ALLOWED_ORIGINS` (exact origins, comma-separated). Configure Auth redirect allowlist and email delivery. `vercel.json` and `public/_redirects` provide SPA fallbacks.

## Paystack
Official references: https://paystack.com/docs/payments/accept-payments/ ; https://paystack.com/docs/payments/verify-payments/ ; https://paystack.com/docs/payments/webhooks/ ; https://paystack.com/docs/transfers/
- Test mode secret key belongs only in server secrets. No frontend secret.
- Configure webhook endpoint `https://YOUR_NEW_PROJECT_REF.supabase.co/functions/v1/paystack-webhook`.
- Checkout initialization reserves an owned loan payment, sends integer kobo amount and unique reference, and redirects to Paystack hosted checkout. Return query is not proof of payment. Server verifies charge with Paystack; checks reference, currency, successful status and expected amount. Webhook uses HMAC-SHA512 and verifies with Paystack independently. Settlement locks existing payment and loan and allocates oldest scheduled installment first. Duplicate delivery does not allocate twice.
- Concurrent checkouts can result in an overpayment; compare amount vs allocated in reports. Surplus requires manual refund/reconciliation, not silently applied to another loan. No automated refund or direct debit is included.
- Bank resolution and transfer-recipient creation run server-side; resolved name must match customer-entered name and registered full name. This is not proof of account beneficial ownership. Before real disbursement implement provider-verified name/identity binding and an exception review process.
- Transfers disabled by default. Maker and independent checker reserve facility before execute. Processing is claimed atomically so ordinary duplicate requests do not re-send. Actual money moves only when ENABLE_TRANSFERS=true, Paystack credentials permit transfers, and account funding/approval rules are satisfied. Verify in test mode first. If API response is uncertain, reconcile using the existing reference; never invent a new reference. Transfer reversal after recorded success, rejected/failed retries and provider OTP/manual approval need a formal reconciliation process; no automatic retry or reversal of loan ledger is provided.
- Facility used_amount represents cumulative reserved/funded principal, not a revolving credit balance that automatically restores on repayment.

## Real biometric provider (adapter contract)
The camera widget is a supporting photo capture, **not biometric liveness verification**. Demo verification simulates success only in explicit demo mode. Real deployment requires an independently hosted identity/KYC provider adapter or equivalent service implementing this contract; no specific paid vendor SDK, BVN/NIN lookup, biometric template storage or fabricated pass is bundled. Configure your chosen provider (e.g. via a server adapter that handles consent, identity documents/ID number, face match and presentation attack/liveness checks). Do not send actual ID or biometric material until your data processing agreement, retention policy and privacy/consent wording have been approved.

`POST KYC_ADAPTER_URL/sessions` receives Bearer KYC_ADAPTER_KEY and JSON:
```json
{"session_id":"uuid","customer_id":"uuid","return_url":"https://app.example/verification","checks":["identity","liveness"]}
```
The adapter creates a provider-hosted verification session and returns:
```json
{"reference":"unique-provider-reference","url":"https://provider.example/hosted-session"}
```
The adapter must bind the reference to this session and authenticate the underlying provider's callbacks; do not allow the browser to determine a result. After definitive provider confirmation, send the raw JSON body below to `/functions/v1/kyc-webhook` with `x-kyc-signature` equal to lowercase hex HMAC-SHA256(raw UTF-8 body, KYC_WEBHOOK_SECRET). Use a unique secret. Send only after session-start returns. Example payload:
```json
{"session_id":"uuid","reference":"unique-provider-reference","status":"verified","identity_verified":true,"liveness_verified":true}
```
Status is verified only if both checks are true. The handler matches session and reference and updates only pending sessions. A failed session requires a new session. Production adapter must implement replay controls, expiry, verified legal name linking, signed provider verification, monitoring and consent/retention. Use HTTPS and a trusted provider allowlist.

## Validation and release gates
Run `npm test` and `npm run build`. Unit tests cover integer rounding, installment totals, invalid input; static checks verify expected security clauses exist, not actual privilege enforcement. Use `docs/acceptance-checklist.md` for database and live sandbox integration tests. Export raw money amounts are kobo. No real integrations have been exercised in this environment. Browser camera needs HTTPS or localhost and user permissions.
Before production: execute migrations in dedicated test Supabase, test RLS isolation and cross-role escalation, review all financial controls (including maker-checker for changes to pricing/facility limits and refunds beyond the included disbursement workflow), legal agreements/consent and licensing, KYC provider and anti-fraud, secure storage retention/deletion and scan uploads, rate limiting, secrets rotation, MFA/staff onboarding, reporting access limits, reconciliation schedules, backups, monitoring, penetration tests, accessibility and mobile device testing. Manual underwriting/collection logging is included; no credit bureau automation, automated collections or late fee engine, restructures, automatic write-offs, full double-entry general ledger, or auto-generated regulatory returns. The included agreement is illustrative, not legally approved. Do not deploy as a live regulated lending platform until these gaps are closed.
