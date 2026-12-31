begin;
-- Additive migration for the standalone loans database.
alter table public.documents drop constraint if exists documents_kind_check;
alter table public.documents add constraint documents_kind_check check(kind in ('identity','bank_statement','payslip','selfie','other','utility_bill','passport_photo','address_photo','guarantor_form','credit_bureau','screening','adverse_media'));
alter table public.documents add column if not exists issued_on date;
alter table public.documents add column if not exists latitude numeric;
alter table public.documents add column if not exists longitude numeric;
create table public.compliance_cases(
 id uuid primary key references public.customers, details jsonb not null default '{}', declarations jsonb not null default '{}',
 email_verified boolean not null default false, bvn_verified boolean not null default false, nin_verified boolean not null default false, phone_matched boolean not null default false, phone_verified boolean not null default false, biometric_verified boolean not null default false,
 verified_phone text, bvn_last4 text, nin_last4 text, status text not null default 'draft' check(status in ('draft','pending_review','under_review','needs_info','approved','rejected','escalated','on_hold')), comments text, officer uuid references public.profiles, reviewed_at timestamptz, updated_at timestamptz default now());
create table public.loan_compliance(id uuid primary key references public.applications, customer_id uuid not null references public.customers, consents jsonb not null default '{}', guarantor jsonb not null default '{}', guarantor_submission jsonb, guarantor_status text not null default 'pending' check(guarantor_status in ('pending','submitted','approved','rejected','needs_info')), credit_bureau boolean default false, screening boolean default false, adverse_media boolean default false, status text default 'pending_review' check(status in ('pending_review','under_review','needs_info','approved','rejected','escalated','on_hold')), findings text, officer uuid references public.profiles, reviewed_at timestamptz);
create table public.guarantor_invites(id uuid primary key default gen_random_uuid(), application_id uuid not null references public.loan_compliance, token_hash text unique not null, expires_at timestamptz not null default now()+interval '7 days', consumed_at timestamptz);
create table public.otp_challenges(id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers, purpose text not null check(purpose in ('email','phone')), target text not null, digest text not null, attempts int not null default 0, expires_at timestamptz not null default now()+interval '10 minutes', created_at timestamptz default now(), consumed_at timestamptz);
create table public.email_outbox(id uuid primary key default gen_random_uuid(), customer_id uuid, recipient text not null, template_key text not null, subject text not null, message text not null, link text, state text not null default 'pending' check(state in ('pending','sending','sent','failed')), attempts integer not null default 0, created_at timestamptz default now(), sent_at timestamptz, last_error text);
create table public.virtual_accounts(id uuid primary key references public.customers, customer_code text unique, account_number text unique, account_name text, bank_name text, status text not null default 'pending', created_at timestamptz default now());
create table public.virtual_receipts(id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers, reference text unique not null, amount bigint not null check(amount>0), allocated bigint not null default 0, created_at timestamptz default now());
create table public.wallet_funding(id uuid primary key default gen_random_uuid(), facility_id uuid not null references public.facilities, amount bigint not null check(amount>0), reference text unique not null, maker uuid not null references public.profiles, checker uuid references public.profiles, status text not null default 'pending' check(status in ('pending','approved','rejected')), created_at timestamptz default now(), check(checker is null or checker<>maker));
alter table public.offers add column if not exists net_disbursement bigint;
alter table public.loans add column if not exists net_disbursement bigint;
alter table public.kyc_sessions add column if not exists purpose text;
alter table public.kyc_sessions add column if not exists provider_status text;
do $$declare t text; begin foreach t in array array['compliance_cases','loan_compliance','guarantor_invites','otp_challenges','email_outbox','virtual_accounts','virtual_receipts','wallet_funding'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);end loop;end$$;
grant select on public.compliance_cases,public.loan_compliance,public.virtual_accounts,public.virtual_receipts,public.wallet_funding,public.email_outbox to authenticated;
create policy case_read on public.compliance_cases for select to authenticated using((id=auth.uid() and public.is_customer()) or public.is_staff(array['admin','reviewer','super_admin']));
create policy lc_read on public.loan_compliance for select to authenticated using((customer_id=auth.uid() and public.is_customer()) or public.is_staff(array['admin','reviewer','super_admin','finance']));
create policy va_read on public.virtual_accounts for select to authenticated using((id=auth.uid() and public.is_customer()) or public.is_staff(array['admin','finance','super_admin']));
create policy vr_read on public.virtual_receipts for select to authenticated using((customer_id=auth.uid() and public.is_customer()) or public.is_staff(array['admin','finance','super_admin']));
create policy wf_read on public.wallet_funding for select to authenticated using(public.is_staff(array['admin','finance','super_admin']));
create policy email_read on public.email_outbox for select to authenticated using(public.is_staff(array['super_admin']));
insert into public.compliance_cases(id) select id from public.customers on conflict do nothing;
create or replace function public.on_signup() returns trigger language plpgsql security definer set search_path='' as $$begin
 insert into public.profiles(id,full_name) values(new.id,left(coalesce(new.raw_user_meta_data->>'full_name',''),100));
 insert into public.customers(id,phone) values(new.id,left(new.raw_user_meta_data->>'phone',30));
 insert into public.compliance_cases(id) values(new.id);
 return new;
end$$;
create function public.enqueue_email(p_customer uuid,p_key text,p_subject text,p_message text,p_link text default null) returns void language plpgsql security definer set search_path='' as $$begin
 insert into public.email_outbox(customer_id,recipient,template_key,subject,message,link)
 select p_customer,email,p_key,p_subject,p_message,p_link from auth.users where id=p_customer and email is not null;
 insert into public.email_outbox(customer_id,recipient,template_key,subject,message,link)
 select p_customer,u.email,'admin_event',p_subject,p_message,null from public.profiles p join auth.users u on u.id=p.id where p.active and p.role in ('admin','reviewer','super_admin') and u.email is not null and p.id<>p_customer;
end$$;
create function public.lifecycle_email() returns trigger language plpgsql security definer set search_path='' as $$declare j jsonb; c uuid; k text; msg text; begin j=to_jsonb(new);
 if tg_op='UPDATE' and coalesce(to_jsonb(old)->>'status','')=coalesce(j->>'status','') then return new; end if;
 if tg_table_name='compliance_cases' then c=new.id;elsif tg_table_name='disbursements' then select customer_id into c from public.loans where id=new.loan_id;else c=(j->>'customer_id')::uuid;end if;
 k=tg_table_name||'_'||coalesce(j->>'status','created');msg=replace(tg_table_name,'_',' ')||' status: '||replace(coalesce(j->>'status','created'),'_',' ')||'. Sign in to Paratus Pay for details.';
 if c is not null then perform public.enqueue_email(c,k,'Paratus Pay – '||replace(k,'_',' '),msg);end if;return new;
end$$;
do $$declare t text;begin foreach t in array array['compliance_cases','loan_compliance','applications','documents','loans','disbursements','payments','tickets','virtual_accounts'] loop
 if t='virtual_accounts' then continue; end if;
 execute format('create trigger lifecycle_email after insert or update on public.%I for each row execute function public.lifecycle_email()',t);
end loop;end$$;
create function public.kyc_approved(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.compliance_cases where id=p_id and status='approved' and email_verified and bvn_verified and nin_verified and phone_matched and phone_verified and biometric_verified)$$;
create function public.save_compliance(p_details jsonb,p_declarations jsonb) returns void language plpgsql security definer set search_path='' as $$declare c public.compliance_cases; begin
 if not public.is_customer() then raise exception 'Forbidden';end if;
 select * into c from public.compliance_cases where id=auth.uid() for update;
 if c.status not in ('draft','needs_info','rejected') then raise exception 'Case locked for review';end if;
 if p_details ?| array['bvn','nin'] then raise exception 'Do not store raw identity numbers';end if;
 if p_details->>'first_name' is null or p_details->>'last_name' is null or p_details->>'dob' is null then raise exception 'Personal details required';end if;
 if c.details->>'first_name' is distinct from p_details->>'first_name' or c.details->>'last_name' is distinct from p_details->>'last_name' or c.details->>'dob' is distinct from p_details->>'dob' or c.details->>'phone' is distinct from p_details->>'phone' then
 update public.compliance_cases set bvn_verified=false,nin_verified=false,phone_matched=false,phone_verified=false,biometric_verified=false,verified_phone=null where id=c.id;
 end if;
 update public.compliance_cases set details=p_details,declarations=p_declarations,status='draft',updated_at=now() where id=c.id;
 update public.customers set phone=p_details->>'phone',address=concat_ws(', ',p_details->>'house',p_details->>'street',p_details->>'state'),employment=p_details->>'employment',income=coalesce(nullif(p_details->>'income','')::bigint,0),consent_at=case when p_declarations @> '{"privacy":true}' then now() else null end where id=c.id;
 update public.profiles set full_name=concat_ws(' ',p_details->>'first_name',nullif(p_details->>'middle_name',''),p_details->>'last_name') where id=c.id;
end$$;
create function public.submit_compliance() returns void language plpgsql security definer set search_path='' as $$declare c public.compliance_cases; k text; begin
 if not public.is_customer() then raise exception 'Forbidden';end if;
 select * into c from public.compliance_cases where id=auth.uid() for update;
 if c.status not in ('draft','needs_info','rejected') or not(c.email_verified and c.bvn_verified and c.nin_verified and c.phone_matched and c.phone_verified and c.biometric_verified) or not(c.declarations @> '{"privacy":true,"terms":true,"accuracy":true,"credit":true,"fees":true}') then raise exception 'Complete identity, OTP and declarations';end if;
 foreach k in array array['first_name','last_name','dob','gender','origin','nationality','marital','id_type','id_number','pep','house','street','landmark','bus_stop','state','country','employment','kin_name','kin_relation','kin_phone','kin_address'] loop if coalesce(trim(c.details->>k),'')='' then raise exception 'Missing required information: %',k;end if;end loop;
 if c.details->>'pep'='Yes' and coalesce(c.details->>'pep_details','')='' then raise exception 'PEP details required';end if;
 if not exists(select 1 from public.bank_accounts where customer_id=c.id and verified) then raise exception 'Verified bank account required';end if;
 foreach k in array array['identity','utility_bill','bank_statement','passport_photo','address_photo'] loop
 if not exists(select 1 from public.documents d where d.customer_id=c.id and d.kind=k and d.status<>'rejected' and (k not in ('utility_bill','bank_statement') or d.issued_on between current_date-interval '3 months' and current_date) and (k<>'address_photo' or d.latitude is not null and d.longitude is not null)) then raise exception 'Missing or stale document: %',k;end if;
 end loop;
 update public.compliance_cases set status='pending_review',updated_at=now() where id=c.id;
end$$;
create function public.review_compliance(p_id uuid,p_status text,p_comments text) returns void language plpgsql security definer set search_path='' as $$declare c public.compliance_cases;k text;begin
 perform public.require_staff(array['admin','reviewer','super_admin']);
 select * into c from public.compliance_cases where id=p_id for update;
 if c.status not in ('pending_review','under_review','needs_info','escalated','on_hold') or p_status not in ('under_review','needs_info','approved','rejected','escalated','on_hold') or length(trim(p_comments))=0 then raise exception 'Invalid review';end if;
 if p_status='approved' then
 if not(c.email_verified and c.bvn_verified and c.nin_verified and c.phone_matched and c.phone_verified and c.biometric_verified) then raise exception 'Verification incomplete';end if;
 foreach k in array array['identity','utility_bill','bank_statement','passport_photo','address_photo'] loop if not exists(select 1 from public.documents where customer_id=p_id and kind=k and status='approved' and (k not in ('utility_bill','bank_statement') or issued_on between current_date-interval '3 months' and current_date)) then raise exception 'Approve required documents: %',k;end if;end loop;
 end if;
 update public.compliance_cases set status=p_status,comments=p_comments,officer=auth.uid(),reviewed_at=now() where id=p_id;
 perform public.log_event('compliance '||p_status,p_id);
end$$;
create function public.register_evidence(p_kind text,p_path text,p_issued date,p_lat numeric,p_lng numeric) returns uuid language plpgsql security definer set search_path='' as $$declare v uuid;begin
 if not public.is_customer() or not exists(select 1 from public.compliance_cases where id=auth.uid() and status in ('draft','needs_info','rejected')) then raise exception 'Review in progress';end if;
 if p_kind in ('utility_bill','bank_statement') and (p_issued is null or p_issued<current_date-interval '3 months' or p_issued>current_date) then raise exception 'Evidence must be no older than three months';end if;
 if p_kind='address_photo' and (p_lat is null or p_lng is null or abs(p_lat)>90 or abs(p_lng)>180) then raise exception 'GPS coordinates required';end if;
 v=public.register_document(p_kind,p_path);update public.documents set issued_on=p_issued,latitude=p_lat,longitude=p_lng where id=v;return v;
end$$;
create function public.save_loan_compliance(p_id uuid,p_consents jsonb,p_guarantor jsonb) returns void language plpgsql security definer set search_path='' as $$begin
 if not public.is_customer() or not public.kyc_approved(auth.uid()) or not exists(select 1 from public.applications where id=p_id and customer_id=auth.uid() and status in ('draft','needs_info')) then raise exception 'KYC or application unavailable';end if;
 if not(p_consents @> '{"credit":true,"screening":true,"media":true,"guarantor":true,"contact":true,"fee":true}') or coalesce(p_guarantor->>'name','')='' or coalesce(p_guarantor->>'email','')='' or coalesce(p_guarantor->>'phone','')='' or coalesce(p_guarantor->>'relationship','')='' then raise exception 'Guarantor and consents required';end if;
 insert into public.loan_compliance(id,customer_id,consents,guarantor) values(p_id,auth.uid(),p_consents,p_guarantor) on conflict(id) do update set consents=excluded.consents,guarantor=excluded.guarantor,guarantor_submission=null,guarantor_status='pending',status='pending_review',credit_bureau=false,screening=false,adverse_media=false;
end$$;
create function public.review_loan_compliance(p_id uuid,p_status text,p_guarantor_status text,p_credit boolean,p_screen boolean,p_media boolean,p_findings text) returns void language plpgsql security definer set search_path='' as $$declare c public.loan_compliance;begin
 perform public.require_staff(array['admin','reviewer','super_admin']);select * into c from public.loan_compliance where id=p_id for update;
 if not found or not exists(select 1 from public.applications where id=p_id and status in ('submitted','under_review','needs_info')) or length(trim(p_findings))=0 then raise exception 'Invalid compliance review';end if;
 if p_guarantor_status='approved' and c.guarantor_submission is null then raise exception 'Guarantor form not received';end if;
 if p_status='approved' and not(public.kyc_approved(c.customer_id) and p_credit and p_screen and p_media and p_guarantor_status='approved') then raise exception 'Mandatory compliance checks incomplete';end if;
 update public.loan_compliance set status=p_status,guarantor_status=p_guarantor_status,credit_bureau=p_credit,screening=p_screen,adverse_media=p_media,findings=p_findings,officer=auth.uid(),reviewed_at=now() where id=p_id;perform public.log_event('loan compliance '||p_status,p_id);
end$$;
create function public.loan_compliance_ok(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.loan_compliance where id=p_id and status='approved' and guarantor_status='approved' and credit_bureau and screening and adverse_media and public.kyc_approved(customer_id))$$;
create function public.request_wallet_funding(p_facility uuid,p_amount bigint,p_reference text) returns uuid language plpgsql security definer set search_path='' as $$declare v uuid;begin perform public.require_staff(array['admin','finance','super_admin']);insert into public.wallet_funding(facility_id,amount,reference,maker) values(p_facility,p_amount,p_reference,auth.uid()) returning id into v;return v;end$$;
create function public.check_wallet_funding(p_id uuid,p_approve boolean) returns void language plpgsql security definer set search_path='' as $$declare f public.wallet_funding;begin perform public.require_staff(array['admin','finance','super_admin']);select * into f from public.wallet_funding where id=p_id for update;if not found or f.status<>'pending' or f.maker=auth.uid() then raise exception 'Independent checker required';end if;if p_approve then update public.facilities set limit_amount=limit_amount+f.amount where id=f.facility_id;end if;update public.wallet_funding set status=case when p_approve then 'approved' else 'rejected' end,checker=auth.uid() where id=f.id;perform public.log_event('wallet funding checked',p_id);end$$;
create function public.claim_otp(p_customer uuid,p_purpose text,p_target text,p_digest text) returns uuid language plpgsql security definer set search_path='' as $$declare v uuid;begin perform pg_advisory_xact_lock(hashtext(p_customer::text||p_purpose));if exists(select 1 from public.otp_challenges where customer_id=p_customer and purpose=p_purpose and created_at>now()-interval '60 seconds') or (select count(*) from public.otp_challenges where customer_id=p_customer and purpose=p_purpose and created_at>now()-interval '1 hour')>=5 then raise exception 'Wait before requesting another code';end if;update public.otp_challenges set consumed_at=now() where customer_id=p_customer and purpose=p_purpose and consumed_at is null;insert into public.otp_challenges(customer_id,purpose,target,digest) values(p_customer,p_purpose,p_target,p_digest) returning id into v;return v;end$$;
create function public.verify_otp(p_customer uuid,p_purpose text,p_target text,p_digest text) returns boolean language plpgsql security definer set search_path='' as $$declare c public.otp_challenges;begin select * into c from public.otp_challenges where customer_id=p_customer and purpose=p_purpose and target=p_target and consumed_at is null order by created_at desc limit 1 for update;if not found or c.expires_at<now() or c.attempts>=5 then return false;end if;update public.otp_challenges set attempts=attempts+1 where id=c.id;if c.digest<>p_digest then return false;end if;update public.otp_challenges set consumed_at=now() where id=c.id;if p_purpose='email' then update public.compliance_cases set email_verified=true where id=p_customer;else update public.compliance_cases set phone_verified=true where id=p_customer and verified_phone=p_target and phone_matched;end if;return true;end$$;
create function public.claim_emails() returns setof public.email_outbox language sql security definer set search_path='' as $$update public.email_outbox set state='sending',attempts=attempts+1 where id in(select id from public.email_outbox where state in ('pending','failed') and attempts<5 order by created_at limit 20 for update skip locked) returning *$$;
-- Lock direct public execution by default.
do $$declare r record;begin for r in select p.oid::regprocedure sig,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any(array['enqueue_email','lifecycle_email','kyc_approved','save_compliance','submit_compliance','review_compliance','register_evidence','save_loan_compliance','review_loan_compliance','loan_compliance_ok','request_wallet_funding','check_wallet_funding','claim_otp','verify_otp','claim_emails']) loop execute format('revoke all on function %s from public,anon,authenticated',r.sig);if r.proname in ('save_compliance','submit_compliance','review_compliance','register_evidence','save_loan_compliance','review_loan_compliance','request_wallet_funding','check_wallet_funding') then execute format('grant execute on function %s to authenticated',r.sig);end if;execute format('grant execute on function %s to service_role',r.sig);end loop;end$$;
-- Review role is the compliance officer. Audit all compliance and wallet decisions.
do $$declare t text;begin foreach t in array array['compliance_cases','loan_compliance','wallet_funding','virtual_accounts','virtual_receipts'] loop execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function public.audit_row_change()',t);end loop;end$$;
commit;
