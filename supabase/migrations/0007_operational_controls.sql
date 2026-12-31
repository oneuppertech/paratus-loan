begin;
-- Facility ceilings after creation are changed only by independently approved funding.
revoke update(limit_amount) on public.facilities from authenticated;
-- Approvals cannot be invalidated silently. Reopen KYC via controlled review extension.
create or replace function public.review_document(p_id uuid,p_approved boolean) returns void language plpgsql security definer set search_path='' as $$declare d public.documents;begin perform public.require_staff(array['admin','reviewer','super_admin']);select * into d from public.documents where id=p_id for update;if not found then raise exception 'Document missing';end if;if exists(select 1 from public.compliance_cases where id=d.customer_id and status='approved') then raise exception 'Approved KYC is locked; escalate to compliance';end if;update public.documents set status=case when p_approved then 'approved' else 'rejected' end where id=p_id;perform public.log_event('document reviewed',p_id);end$$;
-- One event per actual transition, including guarantor-only transitions.
create or replace function public.lifecycle_email() returns trigger language plpgsql security definer set search_path='' as $$declare j jsonb; o jsonb; c uuid; k text; msg text;begin
 j=to_jsonb(new);if tg_op='UPDATE' then o=to_jsonb(old);end if;
 if tg_table_name='compliance_cases' then c=new.id;elsif tg_table_name='disbursements' then select customer_id into c from public.loans where id=new.loan_id;else c=(j->>'customer_id')::uuid;end if;
 if tg_op='INSERT' or coalesce(o->>'status','')<>coalesce(j->>'status','') then
 k=tg_table_name||'_'||coalesce(j->>'status','created');
 msg=replace(tg_table_name,'_',' ')||' status: '||replace(coalesce(j->>'status','created'),'_',' ')||'. Sign in to Paratus Pay for details.';
 if c is not null then perform public.enqueue_email(c,k,'Paratus Pay – '||replace(k,'_',' '),msg);end if;
 end if;
 if tg_table_name='loan_compliance' and (tg_op='INSERT' or o->>'guarantor_status' is distinct from j->>'guarantor_status') then
 perform public.enqueue_email(c,'guarantor_'||(j->>'guarantor_status'),'Paratus Pay – guarantor update','Guarantor status: '||replace(j->>'guarantor_status','_',' ')||'. Sign in for details.');
 end if;
 return new;
end$$;
-- Offer creation and acceptance, KYC progress, and support responses are additionally captured.
create function public.offer_email() returns trigger language plpgsql security definer set search_path='' as $$begin if tg_op='INSERT' then perform public.enqueue_email(new.customer_id,'offer_ready','Your Paratus Pay offer is ready','Sign in to review your personalized terms and fee before accepting.');elsif old.accepted_at is null and new.accepted_at is not null then perform public.enqueue_email(new.customer_id,'offer_accepted','Paratus Pay offer accepted','Your acceptance is recorded. Disbursement is subject to final approval.');end if;return new;end$$;
create trigger offer_email after insert or update on public.offers for each row execute function public.offer_email();
revoke all on function public.offer_email() from public,anon,authenticated;
-- A stalled sender can be reclaimed after 15 minutes; same Termii order_id is reused.
alter table public.email_outbox add column if not exists claimed_at timestamptz;
create or replace function public.claim_emails() returns setof public.email_outbox language sql security definer set search_path='' as $$update public.email_outbox set state='sending',attempts=attempts+1,claimed_at=now() where id in(select id from public.email_outbox where (state in ('pending','failed') or state='sending' and claimed_at<now()-interval '15 min') and attempts<5 order by created_at limit 20 for update skip locked) returning *$$;
commit;
