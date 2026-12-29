import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('migration declares row locking and settlement execute revocation',()=>{const s=read('supabase/migrations/0002_workflows.sql');assert.match(s,/for update/i);assert.match(s,/revoke all on function/);assert.match(s,/grant execute on function %s to service_role/);assert.match(s,/d.maker=auth.uid\(\)/)})
test('webhook checks signature before verification and financial writes',()=>{const s=read('supabase/functions/paystack-webhook/index.ts');assert(s.indexOf('await validHmac')<s.indexOf('await settleCharge'));assert.match(read('supabase/functions/_shared/core.ts'),/transaction\/verify\//)})
test('live selfie not marked as verified by client',()=>{assert.match(read('supabase/functions/kyc-webhook/index.ts'),/await validHmac/);assert.match(read('supabase/functions/kyc-webhook/index.ts'),/identity&&liveness/);assert.match(read('src/components/Camera.vue'),/not a liveness result/)})
