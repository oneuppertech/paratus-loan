import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('migration declares row locking and settlement execute revocation',()=>{const s=read('supabase/migrations/0002_workflows.sql');assert.match(s,/for update/i);assert.match(s,/revoke all on function/);assert.match(s,/grant execute on function %s to service_role/);assert.match(s,/d.maker=auth.uid\(\)/)})
test('webhook checks signature before verification and financial writes',()=>{const s=read('supabase/functions/paystack-webhook/index.ts');assert(s.indexOf('await validHmac')<s.indexOf('await settleCharge'));assert.match(read('supabase/functions/_shared/core.ts'),/transaction\/verify\//)})
test('Dojah checks are provider fetched, not client verdicts',()=>{const s=read('supabase/functions/compliance-provider/index.ts');assert.match(s,/verification\?reference_id/);assert.match(s,/Completed.*match&&live/);assert.match(read('supabase/functions/kyc-webhook/index.ts'),/410/)})
test('KYC and guarantor gates protect loan offer and disbursement',()=>{const s=read('supabase/migrations/0005_workflow_gates.sql');assert.match(s,/kyc_approved\(auth.uid\(\)\)/);assert.match(s,/loan_compliance_ok/);assert.match(s,/net_disbursement/)})
test('virtual receipts use a unique reference, lock and verify recipient',()=>{assert.match(read('supabase/migrations/0006_virtual_repayment.sql'),/on conflict\(reference\) do nothing/);const s=read('supabase/functions/_shared/core.ts');assert.match(s,/receiver_bank_account_number/);assert.match(s,/customer_code/);assert.match(s,/settle_virtual_receipt/)})
test('OTP rate limiting and worker secret',()=>{assert.match(read('supabase/migrations/0004_paratus_pay.sql'),/attempts>=5/);assert.match(read('supabase/functions/email-dispatch/index.ts'),/EMAIL_DISPATCH_SECRET/)})
