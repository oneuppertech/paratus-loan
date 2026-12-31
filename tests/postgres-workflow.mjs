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
await q("select public.save_compliance($1,$2)",[{first_name:'Ada',last_name:'Test',dob:'1990-01-01',phone:'08012345678',gender:'Female',origin:'Lagos',nationality:'Nigeria',marital:'Single',id_type:'NIN',id_number:'synthetic',pep:'No',house:'1',street:'Test',landmark:'Test',bus_stop:'Test',state:'Lagos',country:'Nigeria',employment:'Employed',income:50000,kin_name:'Test',kin_relation:'Sibling',kin_phone:'123',kin_address:'Test'},{privacy:true,terms:true,accuracy:true,credit:true,fees:true}])
await db.exec(`update public.compliance_cases set email_verified=true,bvn_verified=true,nin_verified=true,phone_matched=true,phone_verified=true,biometric_verified=true where id='${customer}';insert into public.kyc_sessions(customer_id,status,identity_verified,liveness_verified) values('${customer}','verified',true,true);insert into public.bank_accounts(customer_id,bank_code,account_number,account_name,recipient_code,verified) values('${customer}','001','0000000000','Ada Test','demo',true);`)
for(const k of ['identity','utility_bill','bank_statement','passport_photo','address_photo']) await q("insert into public.documents(customer_id,kind,path,status,issued_on,latitude,longitude) values($1,$2,$3,'approved',current_date,1,1)",[customer,k,k])
await q("select public.submit_compliance()")
await a(admin);await q("select public.review_compliance($1,$2,$3)",[customer,'approved','Checked'])
await a(customer);const product=(await q("select id from public.products"))[0].id
const app=(await q("select public.save_application($1,100000,3,'Test',null) id",[product]))[0].id
await q("select public.save_loan_compliance($1,$2,$3)",[app,{credit:true,screening:true,media:true,guarantor:true,contact:true,fee:true},{name:'Test',email:'g@example.com',phone:'123',relationship:'Friend'}])
await q("select public.submit_application($1)",[app])
await q("update public.loan_compliance set guarantor_submission=$2,guarantor_status='submitted' where id=$1",[app,{consent:true}])
await a(admin);await q("select public.review_loan_compliance($1,'approved','approved',true,true,true,'Checked')",[app])
await q("insert into public.assessments(application_id,reviewer,score,notes) values($1,$2,80,'Checked')",[app,admin])
await q("select public.review_application($1,'offered','Approved')",[app])
const offer=(await q("select * from public.offers"))[0];console.log('offer',offer.principal,offer.fee,offer.net_disbursement,offer.total)
await a(customer);const loan=(await q("select public.accept_offer($1,true) id",[offer.id]))[0].id
await a(admin);const facility=(await q("select id from public.facilities"))[0].id,bank=(await q("select id from public.bank_accounts"))[0].id
const disp=(await q("select public.request_disbursement($1,$2,$3) id",[loan,facility,bank]))[0].id
try{await q("select public.check_disbursement($1,true)",[disp]);throw new Error('maker accepted')}catch(e){if(e.message==='maker accepted')throw e;console.log('PASS maker denied')}
await a(checker);await q("select public.check_disbursement($1,true)",[disp])
const ref=(await q("select reference from public.disbursements"))[0].reference
await q("select public.settle_disbursement($1,'successful',99000)",[ref])
await q("insert into public.virtual_accounts(id,status,customer_code,account_number) values($1,'active','demo','0000000000')",[customer])
await q("select public.settle_virtual_receipt($1,'ref-test',50000)",[customer]);await q("select public.settle_virtual_receipt($1,'ref-test',50000)",[customer])
const l=(await q("select outstanding from public.loans"))[0];console.log('PASS virtual receipt',l, 'emails', (await q("select count(*) from public.email_outbox"))[0]);if(Number(l.outstanding)!==57500)throw new Error('Wrong outstanding')
await db.close()
