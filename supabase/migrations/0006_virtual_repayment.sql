begin;
create function public.complete_guarantor(p_hash text,p_data jsonb) returns boolean language plpgsql security definer set search_path='' as $$declare i public.guarantor_invites;begin select * into i from public.guarantor_invites where token_hash=p_hash for update;if not found or i.expires_at<now() or i.consumed_at is not null then raise exception 'Invitation expired';end if;update public.loan_compliance set guarantor_submission=p_data,guarantor_status='submitted',status='pending_review' where id=i.application_id and guarantor_status in ('pending','needs_info','rejected');if not found then raise exception 'Guarantor already submitted';end if;update public.guarantor_invites set consumed_at=now() where application_id=i.application_id and consumed_at is null;return true;end$$;
create function public.settle_virtual_receipt(p_customer uuid,p_reference text,p_amount bigint) returns void language plpgsql security definer set search_path='' as $$declare l public.loans; rem bigint; part bigint; ref text;begin
 if p_amount<=0 or not exists(select 1 from public.virtual_accounts where id=p_customer and status='active') then raise exception 'Invalid virtual payment';end if;
 perform pg_advisory_xact_lock(hashtext(p_customer::text));
 insert into public.virtual_receipts(customer_id,reference,amount) values(p_customer,p_reference,p_amount) on conflict(reference) do nothing;if not found then return;end if;
 rem=p_amount;
 for l in select * from public.loans where customer_id=p_customer and status in ('active','overdue','defaulted') and outstanding>0 order by funded_at,id for update loop
 part=least(rem,l.outstanding);ref=p_reference||':'||l.id::text;
 insert into public.payments(reference,customer_id,loan_id,amount) values(ref,p_customer,l.id,part);
 perform public.settle_payment(ref,part);rem=rem-part;exit when rem=0;
 end loop;
 update public.virtual_receipts set allocated=p_amount-rem where reference=p_reference;
end$$;
revoke all on function public.complete_guarantor(text,jsonb),public.settle_virtual_receipt(uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.complete_guarantor(text,jsonb),public.settle_virtual_receipt(uuid,text,bigint) to service_role;
commit;
