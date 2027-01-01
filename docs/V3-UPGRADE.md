# Paratus Pay V3: customer experience upgrade

This is an additive standalone project upgrade. Do not link it to your unrelated Paratus production database.
Back up your loans database and test in a staging project before deploying.

1. Run `npm ci`, set frontend variables in project-root `.env.local` using `.env.example`.
2. For an existing V2 instance apply only `supabase/migrations/0011_customer_experience.sql` (or use `supabase db push` against the standalone project). For fresh projects apply all migrations in order.
3. Generate a stable secret using `openssl rand -hex 32` and set `supabase secrets set IDENTITY_FINGERPRINT_SECRET=<generated-value>`. Do not expose it to frontend or rotate it without a migration/re-enrolment plan.
4. Redeploy `compliance-provider`, `virtual-account`, and (optional, intentionally disabled) `bureau-check`. Keep all earlier deployed integrations and secrets.
5. For V4 and later, use Admin → Settings after migration 0012; the V3 environment variables are retired. See V4-UPGRADE.md.
6. Run `npm test`, `npm run test:db`, `npm run build`. Deploy frontend.

## Identity and existing accounts
Supabase Auth prevents duplicate emails. Keep Confirm email OFF if intended; compliance email OTP is a separate existing KYC step. BVN and NIN are first collected in KYC, so duplicate identity is prevented at verification/application rather than at initial email-only signup. Unique, keyed HMAC fingerprints are stored on the server, not raw identity numbers. V2 retained only masked values, so historical records cannot be automatically deduplicated. An approved legacy case must be reopened by an authorized reviewer, with a reason, and reverified before new application submission. An existing fingerprint cannot be reassigned to another account; corrections require a controlled support and identity reconciliation process. Existing loans/repayment processing are unaffected. Historical raw document numbers from V2 may still exist in old details or uploaded evidence: restrict access and apply an approved retention/remediation plan.

## Documents and geography
Required document categories: identity (NIN slip), utility bill, bank statement. Utility bills and statements must be dated within three months. Other documents remain optional. Reuploads mark the previous version historical and insert a new pending record; prior files remain private. Approved cases require reviewer reopening. Existing storage objects are not deleted.
The offline state/LGA dataset is derived from nigeria-location-data v1.3.2 (see bundled license). It contains 37 state/FCT entries and 774 unique state/LGA pairs; Abuja is normalized to FCT. Verify spelling against your official data source before launch.

## Legal and guarantor flow
Both legal documents are displayed before submission, with independent scroll-end and checkbox gates. The server stores the accepted version and timestamp. The UI cannot prove genuine comprehension. Draft text is in src/data/legal.ts; obtain Nigerian lending/data protection counsel review, complete controller identity/contact/retention/disclosures and approve versions before live use. Version changes must update both frontend and migration/RPC checks. The final offer is separately accepted.
Guarantor options are app-assisted declaration, downloadable PDF and secure email invitation. App-assisted declarations are explicitly unverified; reviewers must contact the guarantor independently and obtain any separate signed guarantee contract before reliance. The optional PDF is an information/declaration form, not a legally binding guarantee.

## Bureau readiness
Manual copy is role-checked, application-consent-checked and audited. Only masked identity information is copied. Manual check results are recorded with provider, reference, reviewer and findings. Do not store raw BVN/NIN or bureau reports in notes. API button is intentionally disabled. The bureau-check Edge Function authenticates the reviewer and checks application consent, then returns 501. When a bureau provides signed API documentation, implement a named server-side adapter with server-only credentials, approved data minimization and consent, strict timeouts, verified response schema, rate limits, audit and test fixtures. Never accept arbitrary URLs or provider credentials from the browser. No bureau integration or live credit decision is fabricated.

## Admin detail views
Customers, Applications, Loans and Guarantors show related records in a responsive right drawer within role-based RLS. Signed document views and downloads are limited to permitted roles. The KYC and Compliance page remains the place for review decisions.
