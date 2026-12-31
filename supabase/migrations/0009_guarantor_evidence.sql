create function public.submit_guarantor_pdf(p_application uuid,p_path text) returns void language plpgsql security definer set search_path='' as $$begin
 if not public.is_customer() or split_part(p_path,'/',1)<>auth.uid()::text or not exists(select 1 from storage.objects where bucket_id='loan-documents' and name=p_path) then raise exception 'Invalid evidence';end if;
 update public.loan_compliance set guarantor_submission=jsonb_build_object('pdf_path',p_path,'source','customer_uploaded_signed_form'),guarantor_status='submitted',status='pending_review' where id=p_application and customer_id=auth.uid() and guarantor_status in ('pending','needs_info','rejected');if not found then raise exception 'Guarantor request unavailable';end if;
 update public.guarantor_invites set consumed_at=now() where application_id=p_application and consumed_at is null;
end$$;
revoke all on function public.submit_guarantor_pdf(uuid,text) from public,anon,authenticated;
grant execute on function public.submit_guarantor_pdf(uuid,text) to authenticated;
