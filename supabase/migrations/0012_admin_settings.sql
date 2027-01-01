begin;
-- The settings row holds public-facing support contact details, not provider secrets.
create table public.app_settings(
 id uuid primary key default '00000000-0000-0000-0000-000000000001' check(id='00000000-0000-0000-0000-000000000001'),
 support_phone text not null default '',
 support_email text not null default '',
 support_whatsapp text not null default '',
 required_documents text[] not null default array['identity','utility_bill','bank_statement']::text[],
 revision bigint not null default 1,
 updated_at timestamptz not null default now(),
 check(required_documents <@ array['identity','utility_bill','bank_statement','passport_photo','address_photo','payslip','other','selfie']::text[]),
 check(array_position(required_documents,null) is null),
 check(support_phone='' or support_phone ~ '^\+[1-9][0-9]{6,14}$'),
 check(support_whatsapp='' or support_whatsapp ~ '^\+[1-9][0-9]{6,14}$'),
 check(length(support_email)<=254 and (support_email='' or support_email ~ '^[A-Za-z0-9.!_+%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'))
);
insert into public.app_settings default values;
alter table public.app_settings enable row level security;
revoke all on public.app_settings from public,anon,authenticated;
grant select on public.app_settings to authenticated;
create policy settings_read on public.app_settings for select to authenticated using(public.is_customer() or public.is_staff(array['admin','super_admin','reviewer','finance','support']));
create function public.update_app_settings(p_phone text,p_email text,p_whatsapp text,p_required_documents text[],p_revision bigint)
returns bigint language plpgsql security definer set search_path='' as $$
declare next_revision bigint; current_settings public.app_settings;
begin
 perform public.require_staff(array['admin','super_admin']);
 if p_required_documents is null or array_position(p_required_documents,null) is not null or not(p_required_documents <@ array['identity','utility_bill','bank_statement','passport_photo','address_photo','payslip','other','selfie']::text[]) then raise exception 'Invalid document selection';end if;
 select * into current_settings from public.app_settings where id='00000000-0000-0000-0000-000000000001' for update;
 if current_settings.revision is distinct from p_revision then raise exception 'Settings changed by another administrator; refresh and try again';end if;
 update public.app_settings set support_phone=trim(coalesce(p_phone,'')),support_email=trim(coalesce(p_email,'')),support_whatsapp=trim(coalesce(p_whatsapp,'')),required_documents=array(select distinct unnest(p_required_documents) order by 1),revision=revision+1,updated_at=now() where id=current_settings.id returning revision into next_revision;
 if current_settings.required_documents is distinct from (select required_documents from public.app_settings where id=current_settings.id) then perform public.log_event('required documents settings updated',current_settings.id);end if;
 perform public.log_event('app settings updated',current_settings.id);
 return next_revision;
end$$;
revoke all on function public.update_app_settings(text,text,text,text[],bigint) from public,anon,authenticated;
grant execute on function public.update_app_settings(text,text,text,text[],bigint) to authenticated;
-- Return configured kinds that lack a current, qualifying document. Optional kinds
-- are not checked. Upload date rules for bills/statements are unchanged.
create function public.missing_required_documents(p_customer uuid,p_approved boolean)
returns text[] language sql stable security definer set search_path='' as $$
 select coalesce(array_agg(k order by k),array[]::text[]) from public.app_settings s cross join lateral unnest(s.required_documents) k
 where not exists(select 1 from public.documents d where d.customer_id=p_customer and d.kind=k and d.is_current
 and (case when p_approved then d.status='approved' else d.status in ('pending','approved') end)
 and (k not in ('utility_bill','bank_statement') or d.issued_on between current_date-interval '3 months' and current_date))
$$;
revoke all on function public.missing_required_documents(uuid,boolean) from public,anon,authenticated;
-- Use the existing KYC decisions, replacing the previous hardcoded list with the live policy.
create or replace function public.submit_compliance() returns void language plpgsql security definer set search_path='' as $$declare c public.compliance_cases; k text; begin
 if not public.is_customer() then raise exception 'Forbidden';end if;
 select * into c from public.compliance_cases where id=auth.uid() for update;
 if c.status not in ('draft','needs_info','rejected') or not(c.email_verified and c.bvn_verified and c.nin_verified and c.phone_matched and c.phone_verified and c.biometric_verified) or not(c.declarations @> '{"privacy":true,"terms":true,"accuracy":true,"credit":true,"fees":true}') then raise exception 'Complete identity, OTP and declarations';end if;
 foreach k in array array['first_name','last_name','dob','gender','origin','nationality','marital','pep','house','street','state','lga','country','employment','kin_name','kin_relation','kin_phone','kin_address'] loop if coalesce(trim(c.details->>k),'')='' then raise exception 'Missing required information: %',k;end if;end loop;
 if c.details->>'gender' not in ('Male','Female') or c.details->>'country' is distinct from 'Nigeria' or not exists(select 1 from public.nigeria_lgas where state=c.details->>'state' and lga=c.details->>'lga') then raise exception 'Invalid gender or location';end if;
 if not exists(select 1 from public.identity_claims where customer_id=c.id) then raise exception 'Reverify BVN and NIN';end if;
 if c.details->>'pep'='Yes' and coalesce(c.details->>'pep_details','')='' then raise exception 'PEP details required';end if;
 if not exists(select 1 from public.bank_accounts where customer_id=c.id and verified) then raise exception 'Verified bank account required';end if;
 if cardinality(public.missing_required_documents(c.id,false))>0 then raise exception 'Missing or stale required document(s): %',array_to_string(public.missing_required_documents(c.id,false),', ');end if;
 update public.compliance_cases set status='pending_review',updated_at=now() where id=c.id;
end$$;
create or replace function public.review_compliance(p_id uuid,p_status text,p_comments text) returns void language plpgsql security definer set search_path='' as $$declare c public.compliance_cases;k text;begin
 perform public.require_staff(array['admin','reviewer','super_admin']);
 select * into c from public.compliance_cases where id=p_id for update;
 if c.status not in ('pending_review','under_review','needs_info','escalated','on_hold') or p_status not in ('under_review','needs_info','approved','rejected','escalated','on_hold') or length(trim(p_comments))=0 then raise exception 'Invalid review';end if;
 if p_status='approved' then
 if not exists(select 1 from public.identity_claims where customer_id=c.id) then raise exception 'Reverify BVN and NIN';end if;
 if not(c.email_verified and c.bvn_verified and c.nin_verified and c.phone_matched and c.phone_verified and c.biometric_verified) then raise exception 'Verification incomplete';end if;
 if cardinality(public.missing_required_documents(p_id,true))>0 then raise exception 'Approve required document(s): %',array_to_string(public.missing_required_documents(p_id,true),', ');end if;
 end if;
 update public.compliance_cases set status=p_status,comments=p_comments,officer=auth.uid(),reviewed_at=now() where id=p_id;
 perform public.log_event('compliance '||p_status,p_id);
end$$;
create or replace function public.submit_application(p_id uuid) returns void language plpgsql security definer set search_path='' as $$begin if not exists(select 1 from public.legal_acceptances where application_id=p_id and customer_id=auth.uid() and privacy_version='2027-01-01-v1' and service_version='2027-01-01-v1') then raise exception 'Accept privacy policy and service agreement first';end if; if not exists(select 1 from public.identity_claims where customer_id=auth.uid()) then raise exception 'Reverify identity before applying';end if; if not public.kyc_approved(auth.uid()) or not exists(select 1 from public.loan_compliance where id=p_id and customer_id=auth.uid()) or not public.is_customer() or not exists(select 1 from public.customers where id=auth.uid() and consent_at is not null and income is not null) or not exists(select 1 from public.kyc_sessions where customer_id=auth.uid() and status='verified' and identity_verified and liveness_verified) or cardinality(public.missing_required_documents(auth.uid(),true))>0 then raise exception 'Complete profile, verified KYC and required documents'; end if; update public.applications set status='submitted' where id=p_id and customer_id=auth.uid() and status in ('draft','needs_info'); if not found then raise exception 'Invalid application'; end if; perform public.log_event('application submitted',p_id); end$$;
create or replace function public.review_application(p_id uuid,p_decision text,p_note text) returns void language plpgsql security definer set search_path='' as $$declare a public.applications; p public.products; i bigint; begin perform public.require_staff(array['admin','reviewer','super_admin']); select * into a from public.applications where id=p_id for update; if not found or a.status not in ('submitted','under_review') then raise exception 'Invalid application state'; end if; if p_decision='offered' then if not public.loan_compliance_ok(p_id) then raise exception 'Loan compliance and guarantor approval required';end if; if not exists(select 1 from public.assessments where application_id=a.id) or cardinality(public.missing_required_documents(a.customer_id,true))>0 or not exists(select 1 from public.kyc_sessions where customer_id=a.customer_id and status='verified' and identity_verified and liveness_verified) then raise exception 'Assessment, KYC and approved documents required'; end if; select * into p from public.products where id=a.product_id and active; if not found or a.amount not between p.min_amount and p.max_amount or a.months not between p.min_months and p.max_months then raise exception 'Product terms changed'; end if; i=round(a.amount::numeric*p.rate_bps*a.months/10000); insert into public.offers(application_id,customer_id,principal,interest,fee,total,months,rate_bps,expires_at,agreement_text,net_disbursement) values(a.id,a.customer_id,a.amount,i,round(a.amount::numeric/100),a.amount+i,a.months,p.rate_bps,now()+interval '7 days','Flat monthly interest. Non-refundable management fee of 1% is deducted upfront from the approved amount; repayment includes principal and interest. Monthly installments start one month after disbursement.',a.amount-round(a.amount::numeric/100)); elsif p_decision not in ('under_review','needs_info','rejected') then raise exception 'Invalid decision'; end if; update public.applications set status=p_decision,note=p_note where id=a.id; insert into public.notifications(customer_id,message) values(a.customer_id,'Application: '||p_decision); perform public.log_event('application '||p_decision,a.id); end$$;
commit;
