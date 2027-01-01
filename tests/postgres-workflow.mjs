import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
const db=new PGlite()
await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create schema storage;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;")
const dir=new URL('../supabase/migrations/',import.meta.url)
for(const file of fs.readdirSync(dir).sort()){try{await db.exec(fs.readFileSync(new URL(file,dir),'utf8').replace('create extension if not exists pgcrypto;',''));console.log('PASS',file)}catch(e){console.error('FAIL',file,e.message,e.detail,e.position);process.exit(1)}}
await db.exec("insert into auth.users values('11111111-1111-1111-1111-111111111111','test@example.com','{\"full_name\":\"Demo\"}');")
console.log('signup', (await db.query('select status,email_verified from public.compliance_cases')).rows, (await db.query('select template_key from public.email_outbox')).rows)
const customer='11111111-1111-1111-1111-111111111111',admin='22222222-2222-2222-2222-222222222222',checker='33333333-3333-3333-3333-333333333333'
await db.exec(`insert into auth.users values('${admin}','admin@example.com','{"full_name":"Admin"}'),('${checker}','fin@example.com','{"full_name":"Finance"}');update public.profiles set role='super_admin' where id='${admin}';update public.profiles set role='finance' where id='${checker}';insert into public.products(name,min_amount,max_amount,min_months,max_months,rate_bps,fee) values('Test',100000,10000000,1,12,250,0);insert into public.facilities(name,limit_amount) values('Test wallet',10000000);`)
const q=async(sql,params=[])=> (await db.query(sql,params)).rows
const a=async(id)=>db.exec(`select set_config('request.jwt.claim.sub','${id}',false)`)
await a(customer)
await q("select public.save_compliance($1,$2)",[{first_name:'Ada',last_name:'Test',dob:'1990-01-01',phone:'08012345678',gender:'Female',origin:'Lagos',nationality:'Nigeria',marital:'Single',id_type:'NIN',pep:'No',house:'1',street:'Test',landmark:'Test',bus_stop:'Test',state:'Lagos',lga:'Ikeja',country:'Nigeria',employment:'Employed',income:50000,kin_name:'Test',kin_relation:'Sibling',kin_phone:'123',kin_address:'Test'},{privacy:true,terms:true,accuracy:true,credit:true,fees:true}])
await q("select public.claim_identity($1,$2,$3,'1234','5678','2348012345678',(select updated_at from public.compliance_cases where id=$1))",[customer,'a'.repeat(64),'b'.repeat(64)])
await db.exec(`update public.compliance_cases set email_verified=true,bvn_verified=true,nin_verified=true,phone_matched=true,phone_verified=true,biometric_verified=true where id='${customer}';insert into public.kyc_sessions(customer_id,status,identity_verified,liveness_verified) values('${customer}','verified',true,true);insert into public.bank_accounts(customer_id,bank_code,account_number,account_name,recipient_code,verified) values('${customer}','001','0000000000','Ada Test','demo',true);`)
for(const k of ['identity','utility_bill','bank_statement']) await q("insert into public.documents(customer_id,kind,path,status,issued_on,latitude,longitude) values($1,$2,$3,'approved',current_date,1,1)",[customer,k,k])
const replacementPath=customer+'/replacement.pdf'
await q("insert into storage.objects(bucket_id,name) values('loan-documents',$1)",[replacementPath])
const replacement=(await q("select public.register_evidence('identity',$1,null,null,null) id",[replacementPath]))[0].id
const versions=await q("select is_current,status from public.documents where customer_id=$1 and kind='identity'",[customer])
if(versions.length!==2||versions.filter(v=>v.is_current).length!==1||!versions.some(v=>v.is_current&&v.status==='pending'))throw new Error('Document replacement failed')
await a(admin);await q("select public.review_document($1,true)",[replacement]);await a(customer);console.log('PASS replacement')
const duplicate='44444444-4444-4444-4444-444444444444';await db.exec(`insert into auth.users values('${duplicate}','duplicate@example.com','{}')`)
for(const [bh,nh] of [['a'.repeat(64),'c'.repeat(64)],['d'.repeat(64),'b'.repeat(64)]]){try{await q("select public.claim_identity($1,$2,$3,'1234','5678','2348012345678',(select updated_at from public.compliance_cases where id=$1))",[duplicate,bh,nh]);throw new Error('duplicate allowed')}catch(e){if(e.message==='duplicate allowed')throw e}}
console.log('PASS duplicate BVN and NIN rejected')
const updateSettings=async(docs,revision)=>q("select public.update_app_settings('+2348000000000','support@example.invalid','+2348000000001',$1,$2)",[docs,revision])
const reject=async(fn,label)=>{let denied=false;try{await fn()}catch{denied=true}if(!denied)throw new Error(label+' was allowed');console.log('PASS '+label)}
await reject(()=>updateSettings([],1),'customer settings update denied')
await a(checker);await reject(()=>updateSettings([],1),'finance settings update denied')
await a(admin);await updateSettings(['identity','utility_bill','bank_statement','payslip'],1)
await reject(()=>updateSettings([],1),'stale settings revision denied')
await reject(()=>updateSettings(['unknown'],2),'unknown document type denied')
await a(customer);await reject(()=>q("select public.submit_compliance()"),'new required payslip blocks KYC')
await a(admin);await updateSettings(['identity','utility_bill'],2)
await q("update public.documents set is_current=false where customer_id=$1 and kind='bank_statement'",[customer])
await a(customer);await q("select public.submit_compliance()");console.log('PASS unchecked bank statement does not block KYC')
await a(admin);await updateSettings(['identity','utility_bill','payslip'],3)
await reject(()=>q("select public.review_compliance($1,'approved','Checked')",[customer]),'new requirement blocks KYC approval')
await updateSettings(['identity','utility_bill'],4)
await a(admin);await q("select public.review_compliance($1,$2,$3)",[customer,'approved','Checked'])
await a(customer);const product=(await q("select id from public.products"))[0].id
const app=(await q("select public.save_application($1,100000,3,'Test',null) id",[product]))[0].id
await q("select public.save_loan_compliance($1,$2,$3)",[app,{credit:true,screening:true,media:true,guarantor:true,contact:true,fee:true},{name:'Test',email:'g@example.com',phone:'123',relationship:'Friend'}])
try{await q("select public.submit_application($1)",[app]);throw new Error('missing terms accepted')}catch(e){if(e.message==='missing terms accepted')throw e;console.log('PASS consent gate')}
await q("select public.accept_application_terms($1,'2027-01-01-v1','2027-01-01-v1')",[app])
await a(admin);await updateSettings(['identity','utility_bill','payslip'],5)
await a(customer);await reject(()=>q("select public.submit_application($1)",[app]),'new requirement blocks application')
await a(admin);await updateSettings(['identity','utility_bill'],6)
await a(customer);await q("select public.submit_application($1)",[app])
await q("select public.submit_guarantor_details($1,$2)",[app,{name:'Test',email:'g@example.com',phone:'123',relationship:'Friend',address:'Test',employment:'Test',signature:'Test',consent:true}])
await a(admin);await q("select public.audit_bureau_copy($1,$2)",[customer,app]);await q("select public.record_bureau_check($1,$2,'Test bureau','clear','test-ref','Synthetic test')",[customer,app]);console.log('PASS bureau manual record');await q("select public.review_loan_compliance($1,'approved','approved',true,true,true,'Checked')",[app])
await q("insert into public.assessments(application_id,reviewer,score,notes) values($1,$2,80,'Checked')",[app,admin])
await updateSettings(['identity','utility_bill','payslip'],7)
await reject(()=>q("select public.review_application($1,'offered','Approved')",[app]),'new requirement blocks offer')
await updateSettings(['identity','utility_bill'],8)
await q("select public.review_application($1,'offered','Approved')",[app])
const offer=(await q("select * from public.offers"))[0];console.log('offer',offer.principal,offer.fee,offer.net_disbursement,offer.total)
await a(customer);const loan=(await q("select public.accept_offer($1,true) id",[offer.id]))[0].id
await a(admin);const facility=(await q("select id from public.facilities"))[0].id,bank=(await q("select id from public.bank_accounts"))[0].id
const funding=(await q("select public.request_wallet_funding($1,100000,'verified-test-funding') id",[facility]))[0].id
await a(checker);await q("select public.check_wallet_funding($1,true)",[funding]);await a(admin)
const disp=(await q("select public.request_disbursement($1,$2,$3) id",[loan,facility,bank]))[0].id
try{await q("select public.check_disbursement($1,true)",[disp]);throw new Error('maker accepted')}catch(e){if(e.message==='maker accepted')throw e;console.log('PASS maker denied')}
await a(checker);await q("select public.check_disbursement($1,true)",[disp])
const ref=(await q("select reference from public.disbursements"))[0].reference
await q("select public.settle_disbursement($1,'successful',99000)",[ref])
await q("insert into public.virtual_accounts(id,status,customer_code,account_number) values($1,'active','demo','0000000000')",[customer])
await q("select public.settle_virtual_receipt($1,'ref-test',50000)",[customer]);await q("select public.settle_virtual_receipt($1,'ref-test',50000)",[customer])
const l=(await q("select outstanding from public.loans"))[0];console.log('PASS virtual receipt',l, 'emails', (await q("select count(*) from public.email_outbox"))[0]);if(Number(l.outstanding)!==57500)throw new Error('Wrong outstanding')
const allocation=await q('select * from public.funding_allocations where disbursement_id=$1',[disp]);if(allocation.length!==1||allocation[0].status!=='consumed'||Number(allocation[0].amount)!==99000||allocation[0].funding_id!==funding)throw new Error('Funding lineage failed');
const events=await q('select event_type from public.cash_events');if(events.length!==3||!events.some(x=>x.event_type==='virtual_receipt'))throw new Error('Cash event double count');console.log('PASS funding allocation and single receipt event');
await a(admin);const revision=(await q('select revision from public.app_settings'))[0].revision;
await q("select public.update_operational_settings(array['identity'],false,array['in_app'],array['name','phone','relationship'],false,false,$1)",[revision]);
const perms=(await q('select public.my_permissions() as p'))[0].p;if(perms.includes('reports')||perms.includes('audit')||perms.includes('guarantors'))throw new Error('Disabled module allowed');
await a(customer);await q("select public.save_customer_preferences('Ada','08012345678','email')");
const correction=(await q("select public.request_profile_change('Correct residential address') id"))[0].id;
await reject(()=>q("select public.review_profile_change($1,true,'test')",[correction]),'customer profile review denied');
await a(admin);await q("select public.review_profile_change($1,true,'Confirm correction')",[correction]);
await a(checker);await reject(()=>q("select public.set_role_permissions('finance',array['audit'])"),'finance role changes denied');
await a(admin);await q("select public.set_role_permissions('credit_officer',array['applications','applications.review'])");
console.log('PASS module controls and profile change workflow');
await db.exec('set role authenticated');const hiddenAudit=await q('select * from public.audit_logs');if(hiddenAudit.length)throw new Error('Disabled audit visible');await db.exec('reset role');
await q("select public.settle_disbursement($1,'reversed',99000)",[ref]);await q("select public.settle_disbursement($1,'reversed',99000)",[ref]);const reversals=await q("select * from public.cash_events where event_type='transfer_reversal'");if(reversals.length!==1)throw new Error('Reversal duplicated');console.log('PASS verified reversal flagged without changing loan');

await db.close()
