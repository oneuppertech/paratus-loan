# Paratus Pay V5 upgrade

Use a backed-up staging copy of the standalone loans database first. Do not apply these migrations to the unrelated Paratus production database.

## Deployment
1. Apply `0013_operations_permissions.sql` and `0014_financial_trace_profile.sql` after V4's 0012. New installs use all migrations in order.
2. Redeploy the Edge Functions (shared authorization changed):
   ```sh
   supabase functions deploy
   ```
   No new mandatory secret. Preserve existing Dojah, Termii, fingerprint and Paystack secrets; keep ENABLE_TRANSFERS=false while staging. Configure Supabase Auth site URL and allow APP_URL/reset-password for staff invitation/recovery. Staff invitations and password recovery use Supabase Auth mail (configure its SMTP); existing lifecycle messages remain Termii.
3. Deploy frontend. Settings: /admin/settings. User management: /admin/staff. Cash flow: /admin/cashflow. Customer profile: /profile.

## Operations
- Admin can toggle email OTP, combined BVN/NIN identity, phone OTP and face/liveness; phone and face require identity. Non-required checks are not marked verified. Privacy consent, verified bank account, manual compliance, legal acceptance, credit/screening, and independent financial approval remain. Live Paystack transfers still require actual BVN/NIN identity linked and verified. Virtual accounts retain Paystack's identity prerequisites.
- Guarantors can be disabled; allowed submission methods and declaration fields are configurable. Core name, phone and relationship remain required while enabled. Email is required for email invitations. PDF signatures and consent remain required as evidence; compliance must verify any uploaded PDF. Changes apply to subsequent decisions and invitation access, including existing pending cases; historical data is retained. Actual biometric and provider behavior requires sandbox testing.
- Reports toggle hides route/export access; audit toggle hides the audit register, but internal audit events are always retained. Role permissions on operational data remain independent of reporting access.

## Staff roles
Built-in roles: super_admin, admin, reviewer, finance, support, credit_officer, compliance_officer, collections_officer, accountant, auditor, operations_officer. Super admin can edit per-role read/page and action permission sets. Admin with users.manage can invite, manage non-admin staff and disable customer accounts; super admin controls administrator accounts and permission editing. Existing users retain roles, mapped to presets. No custom-role creation UI; role templates are editable. A staff invitation uses standard Supabase Auth invite/recovery email, not the customer signup flow. Account disable is enforced through active profile checks, not an immediate revocation of every existing Supabase session. Existing RLS controls and RPCs use capabilities, including the Edge Function checks on sensitive operations. Test all grants with real Supabase JWTs before production.

## Profile and forms
Customer profile presents onboarding details, bank account summaries, account email/password controls, preferences and correction requests. Verified onboarding data is locked until compliance approves reopening; the customer then updates onboarding through the existing KYC wizard. Email changes follow Supabase Auth's configured confirmation policy; confirmed changes invalidate the old email check. All Vuetify text/select/text-area/file fields use shared external labels and Paratus red focus style; native forms also receive matching CSS. Mobile dialog spacing retained.

## Funding and cash trace
- Stable prefixed IDs are generated from existing UUIDs for customer, application, loan, funding, disbursement, payment, virtual receipt. Original Paystack references remain unchanged.
- New confirmed wallet funding entries (maker/checker approved) are eligible for FIFO **internal** funding allocation. On disbursement approval the exact net disbursement is reserved against one or more funding lots in the same facility; insufficient eligible funding denies approval. Successful transfers consume reservations; failed/reversed-before-success transfers release them. Existing approved/processing disbursements without allocations are not automatically approved for execution.
- Existing historical approved funding is marked ineligible for automatic allocation: V4 had no historical allocation records, so attributing old money would misrepresent accounting. Legacy cash events are flagged historical and timestamp uses best available recorded time, not fabricated settlement timestamp. Do not re-record existing deposits as new funding. Reconcile historical balances and pending approvals with finance before enabling transfers; historical lot reconstruction requires separate supported evidence and reconciliation work.
- Actual receipts are counted once: direct payment or virtual receipt, not both virtual receipt and its per-loan payment allocations. Trace through customer/loan/disbursement/funding plus provider reference. Post-success verified transfer reversals are captured as a separate cash event and flagged for manual reconciliation; loan/outstanding and lot state are not automatically undone when repayments may already exist.
- Cashflow register is **gross internal transaction history**, not a live Paystack balance or statutory double-entry ledger. Funding is manually confirmed against provider statement; provider fees, settlements, refunds, chargebacks, unrelated external balance movements and bank reconciliation are not fully automated. Paystack wallet balance/history remains independent. Do not use internal totals as proof of available money; confirm provider statements before execution.
- Date filter and export (requires reports permission) available. Audit all migrations and workflow under real Supabase before enabling live transfers.
