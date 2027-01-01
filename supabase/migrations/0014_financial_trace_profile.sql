begin;
-- Stable human-readable references preserve original UUID keys and provider references.
alter table public.customers add column tracking_id text generated always as ('CUS-'||id::text) stored unique;
alter table public.applications add column tracking_id text generated always as ('APP-'||id::text) stored unique;
alter table public.loans add column tracking_id text generated always as ('LON-'||id::text) stored unique;
alter table public.payments add column tracking_id text generated always as ('PAY-'||id::text) stored unique;
alter table public.disbursements add column tracking_id text generated always as ('DIS-'||id::text) stored unique;
alter table public.virtual_receipts add column tracking_id text generated always as ('REC-'||id::text) stored unique;
alter table public.wallet_funding add column tracking_id text generated always as ('FND-'||id::text) stored unique;
alter table public.wallet_funding add column allocation_eligible boolean not null default false;
alter table public.wallet_funding alter column allocation_eligible set default true;
alter table public.payments add column virtual_receipt_id uuid references public.virtual_receipts;
update public.payments p set virtual_receipt_id=r.id from public.virtual_receipts r where p.customer_id=r.customer_id and p.reference=r.reference||':'||p.loan_id::text;
create table public.funding_allocations(
 id uuid primary key default gen_random_uuid(),funding_id uuid not null references public.wallet_funding,disbursement_id uuid not null references public.disbursements,amount bigint not null check(amount>0),status text not null default 'reserved' check(status in ('reserved','consumed','released')),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(funding_id,disbursement_id));
create index funding_allocations_disbursement on public.funding_allocations(disbursement_id);
alter table public.funding_allocations enable row level security;
revoke all on public.funding_allocations from public,anon,authenticated;
grant select on public.funding_allocations to authenticated;
create policy funding_allocation_read on public.funding_allocations for select to authenticated using(public.has_permission('cashflow') or public.has_permission('wallet') or public.has_permission('disbursements'));
-- FIFO allocation is an internal accounting attribution, not a Paystack balance claim.
-- Lock the facility and eligible funding rows so parallel approvals cannot overspend.
create function public.allocate_funding_on_approval() returns trigger language plpgsql security definer set search_path='' as $$
declare f public.wallet_funding; remaining bigint; available bigint; portion bigint;
begin
 if new.status='approved' and old.status='pending' then
  perform 1 from public.facilities where id=new.facility_id for update;
  select coalesce(net_disbursement,principal) into remaining from public.loans where id=new.loan_id;
  for f in select * from public.wallet_funding where facility_id=new.facility_id and status='approved' and allocation_eligible order by created_at,id for update loop
   select f.amount-coalesce(sum(amount),0) into available from public.funding_allocations where funding_id=f.id and status in ('reserved','consumed');
   portion=least(remaining,greatest(available,0));
   if portion>0 then insert into public.funding_allocations(funding_id,disbursement_id,amount) values(f.id,new.id,portion);remaining=remaining-portion;end if;
   exit when remaining=0;
  end loop;
  if remaining<>0 then raise exception 'Insufficient traceable approved wallet funding for this disbursement';end if;
 elsif new.status='successful' and old.status<>new.status then
  update public.funding_allocations set status='consumed',updated_at=now() where disbursement_id=new.id and status='reserved';
 elsif new.status in ('failed','reversed','rejected') and old.status<>new.status then
  update public.funding_allocations set status='released',updated_at=now() where disbursement_id=new.id and status='reserved';
 end if;
 return new;
end$$;
revoke all on function public.allocate_funding_on_approval() from public,anon,authenticated;
create trigger allocate_funding before update of status on public.disbursements for each row execute function public.allocate_funding_on_approval();
-- Cash register separates actual gross receipts from manually approved funding entries.
-- It does not infer provider settlement, fees, wallet balances, or historical lot allocation.
create table public.cash_events(
 id uuid primary key default gen_random_uuid(), event_type text not null, source_id uuid not null, customer_id uuid references public.customers,loan_id uuid references public.loans,
 provider_reference text,amount bigint not null check(amount>0),direction text not null check(direction in ('in','out')),occurred_at timestamptz not null default now(),historical boolean not null default false,unique(event_type,source_id));
alter table public.cash_events enable row level security;
revoke all on public.cash_events from public,anon,authenticated;
grant select on public.cash_events to authenticated;
create policy cash_read on public.cash_events for select to authenticated using(public.has_permission('cashflow'));
create function public.capture_cash_event() returns trigger language plpgsql security definer set search_path='' as $$
declare l public.loans; k text; c uuid; loan uuid; amt bigint; dir text;
begin
 if tg_table_name='wallet_funding' and (to_jsonb(new)->>'status')='approved' and (to_jsonb(old)->>'status') is distinct from (to_jsonb(new)->>'status') then k='funding_confirmed';amt=new.amount;dir='in';
 elsif tg_table_name='disbursements' and (to_jsonb(new)->>'status')='successful' and (to_jsonb(old)->>'status') is distinct from (to_jsonb(new)->>'status') then select * into l from public.loans where id=new.loan_id;k='disbursement';c=l.customer_id;loan=l.id;amt=coalesce(l.net_disbursement,l.principal);dir='out';
 elsif tg_table_name='payments' and (to_jsonb(new)->>'status')='successful' and (to_jsonb(old)->>'status') is distinct from (to_jsonb(new)->>'status') and (to_jsonb(new)->>'virtual_receipt_id') is null then k='repayment';c=new.customer_id;loan=new.loan_id;amt=new.amount;dir='in';
 elsif tg_table_name='virtual_receipts' then k='virtual_receipt';c=new.customer_id;amt=new.amount;dir='in';
 else return new;
 end if;
 insert into public.cash_events(event_type,source_id,customer_id,loan_id,provider_reference,amount,direction) values(k,new.id,c,loan,new.reference,amt,dir) on conflict(event_type,source_id) do nothing;
 return new;
end$$;
revoke all on function public.capture_cash_event() from public,anon,authenticated;
create trigger funding_cash after update of status on public.wallet_funding for each row execute function public.capture_cash_event();
create trigger disbursement_cash after update of status on public.disbursements for each row execute function public.capture_cash_event();
create trigger payment_cash after update of status on public.payments for each row execute function public.capture_cash_event();
create trigger virtual_cash after insert on public.virtual_receipts for each row execute function public.capture_cash_event();
insert into public.cash_events(event_type,source_id,provider_reference,amount,direction,occurred_at,historical) select 'funding_confirmed',id,reference,amount,'in',created_at,true from public.wallet_funding where status='approved';
insert into public.cash_events(event_type,source_id,customer_id,loan_id,provider_reference,amount,direction,occurred_at,historical) select 'disbursement',d.id,l.customer_id,l.id,d.reference,coalesce(l.net_disbursement,l.principal),'out',coalesce(l.funded_at,d.created_at),true from public.disbursements d join public.loans l on l.id=d.loan_id where d.status='successful';
insert into public.cash_events(event_type,source_id,customer_id,loan_id,provider_reference,amount,direction,occurred_at,historical) select 'repayment',id,customer_id,loan_id,reference,amount,'in',created_at,true from public.payments where status='successful' and virtual_receipt_id is null;
insert into public.cash_events(event_type,source_id,customer_id,provider_reference,amount,direction,occurred_at,historical) select 'virtual_receipt',id,customer_id,reference,amount,'in',created_at,true from public.virtual_receipts;
create or replace function public.settle_virtual_receipt(p_customer uuid,p_reference text,p_amount bigint) returns void language plpgsql security definer set search_path='' as $$
declare l public.loans; rem bigint; part bigint; ref text; receipt uuid;
begin
 if p_amount<=0 or not exists(select 1 from public.virtual_accounts where id=p_customer and status='active') then raise exception 'Invalid virtual payment';end if;
 perform pg_advisory_xact_lock(hashtext(p_customer::text));
 insert into public.virtual_receipts(customer_id,reference,amount) values(p_customer,p_reference,p_amount) on conflict(reference) do nothing returning id into receipt;if not found then return;end if;
 rem=p_amount;
 for l in select * from public.loans where customer_id=p_customer and status in ('active','overdue','defaulted') and outstanding>0 order by funded_at,id for update loop
 part=least(rem,l.outstanding);ref=p_reference||':'||l.id::text;
 insert into public.payments(reference,customer_id,loan_id,amount,virtual_receipt_id) values(ref,p_customer,l.id,part,receipt);
 perform public.settle_payment(ref,part);rem=rem-part;exit when rem=0;
 end loop;
 update public.virtual_receipts set allocated=p_amount-rem where id=receipt;
end$$;
-- Customer-editable profile preferences do not overwrite verified identity or bank fields.
create table public.customer_preferences(customer_id uuid primary key references public.customers,preferred_name text not null default '',alternate_phone text not null default '',contact_channel text not null default 'email' check(contact_channel in ('email','phone','whatsapp')),updated_at timestamptz not null default now());
create table public.profile_change_requests(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers,reason text not null check(length(reason) between 5 and 1000),status text not null default 'pending' check(status in ('pending','approved','rejected')),reviewer uuid references public.profiles,notes text,created_at timestamptz not null default now());
create unique index profile_change_pending on public.profile_change_requests(customer_id) where status='pending';
alter table public.customer_preferences enable row level security;alter table public.profile_change_requests enable row level security;
revoke all on public.customer_preferences,public.profile_change_requests from public,anon,authenticated;
grant select on public.customer_preferences,public.profile_change_requests to authenticated;
create policy preferences_read on public.customer_preferences for select to authenticated using((customer_id=auth.uid() and public.is_customer()) or public.has_permission('customers'));
create policy profile_change_read on public.profile_change_requests for select to authenticated using((customer_id=auth.uid() and public.is_customer()) or public.has_permission('kyc-compliance') or public.has_permission('customers'));
create function public.save_customer_preferences(p_name text,p_phone text,p_channel text) returns void language plpgsql security definer set search_path='' as $$begin
if not public.is_customer() or length(coalesce(p_name,''))>100 or length(coalesce(p_phone,''))>30 or p_channel not in ('email','phone','whatsapp') then raise exception 'Invalid profile preferences';end if;
insert into public.customer_preferences(customer_id,preferred_name,alternate_phone,contact_channel) values(auth.uid(),coalesce(trim(p_name),''),coalesce(trim(p_phone),''),p_channel) on conflict(customer_id) do update set preferred_name=excluded.preferred_name,alternate_phone=excluded.alternate_phone,contact_channel=excluded.contact_channel,updated_at=now();
perform public.log_event('customer preferences changed',auth.uid());end$$;
create function public.request_profile_change(p_reason text) returns uuid language plpgsql security definer set search_path='' as $$declare v uuid;begin if not public.is_customer() then raise exception 'Forbidden';end if;insert into public.profile_change_requests(customer_id,reason) values(auth.uid(),trim(p_reason)) returning id into v;perform public.log_event('profile correction requested',v);return v;end$$;
create function public.review_profile_change(p_id uuid,p_approve boolean,p_notes text) returns void language plpgsql security definer set search_path='' as $$declare r public.profile_change_requests;begin perform public.require_permission('compliance.review');select * into r from public.profile_change_requests where id=p_id and status='pending' for update;if not found or length(trim(coalesce(p_notes,'')))=0 then raise exception 'Review reason required';end if;if p_approve then update public.compliance_cases set status='needs_info',comments=p_notes,updated_at=now(),bvn_verified=false,nin_verified=false,phone_matched=false,phone_verified=false,biometric_verified=false where id=r.customer_id;end if;update public.profile_change_requests set status=case when p_approve then 'approved' else 'rejected' end,reviewer=auth.uid(),notes=p_notes where id=r.id;perform public.log_event('profile correction reviewed',r.id);end$$;
revoke all on function public.save_customer_preferences(text,text,text),public.request_profile_change(text),public.review_profile_change(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.save_customer_preferences(text,text,text),public.request_profile_change(text),public.review_profile_change(uuid,boolean,text) to authenticated;
create or replace function public.save_customer(p_phone text,p_address text,p_employment text,p_income bigint,p_consent boolean) returns void language plpgsql security definer set search_path='' as $$begin if not public.is_customer() or not p_consent or not exists(select 1 from public.compliance_cases where id=auth.uid() and status in ('draft','needs_info','rejected')) then raise exception 'Profile locked or consent missing';end if;update public.customers set phone=p_phone,address=p_address,employment=p_employment,income=p_income,consent_at=now() where id=auth.uid();end$$;
alter table public.disbursements add column reconciliation_required boolean not null default false;
create or replace function public.settle_disbursement(p_reference text,p_status text,p_amount bigint) returns void language plpgsql security definer set search_path='' as $$declare d public.disbursements; l public.loans; o public.offers; n int; begin select * into d from public.disbursements where reference=p_reference for update; if not found then raise exception 'Unknown reference'; end if; select * into l from public.loans where id=d.loan_id for update; if coalesce(l.net_disbursement,l.principal)<>p_amount then raise exception 'Amount mismatch'; end if; if d.status=p_status then return; end if; if d.status='successful' and p_status='reversed' then
 insert into public.cash_events(event_type,source_id,customer_id,loan_id,provider_reference,amount,direction) values('transfer_reversal',d.id,l.customer_id,l.id,d.reference,p_amount,'in') on conflict(event_type,source_id) do nothing;
 update public.disbursements set reconciliation_required=true where id=d.id;
 perform public.log_event('verified transfer reversal requires manual reconciliation',d.id);
 return;end if; if d.status not in ('processing','approved') then raise exception 'Manual reconciliation required'; end if; if p_status='successful' then select * into o from public.offers where id=l.offer_id; update public.loans set status='active',funded_at=now() where id=l.id; update public.applications set status='funded' where id=o.application_id; for n in 1..o.months loop insert into public.schedules(loan_id,installment,due_date,amount) values(l.id,n,(current_date+make_interval(months=>n))::date,l.total/o.months+case when n=o.months then l.total%o.months else 0 end); end loop; insert into public.notifications(customer_id,message) values(l.customer_id,'Your loan has been disbursed.'); elsif p_status in ('failed','reversed') then update public.facilities set used_amount=used_amount-coalesce(l.net_disbursement,l.principal) where id=d.facility_id; else raise exception 'Invalid settlement status'; end if; update public.disbursements set status=p_status where id=d.id; end$$;
-- Account email changes invalidate the email verification once the Auth address changes.
create function public.invalidate_changed_email() returns trigger language plpgsql security definer set search_path='' as $$
begin if new.email is distinct from old.email then update public.compliance_cases set email_verified=false,updated_at=now(),status=case when status='approved' and exists(select 1 from public.app_settings where 'email'=any(verification_checks)) then 'needs_info' else status end where id=new.id;end if;return new;end$$;
revoke all on function public.invalidate_changed_email() from public,anon,authenticated;
create trigger profile_email_changed after update of email on auth.users for each row execute function public.invalidate_changed_email();
commit;
