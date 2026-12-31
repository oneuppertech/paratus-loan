-- Facility utilization must only be changed by a locked financial workflow.
revoke insert,update on public.facilities from authenticated;
grant insert(name,limit_amount,active),update(name,limit_amount,active) on public.facilities to authenticated;
-- Prevent unrelated finance/review roles from reading customer support content.
drop policy if exists owner_read on public.tickets;
-- Minimize reviewer access to bank and payment records.
drop policy if exists owner_read on public.bank_accounts;
create policy owner_read on public.bank_accounts for select to authenticated using ((customer_id=auth.uid() and public.is_customer()) or public.is_staff(array['admin','finance','super_admin']));
drop policy if exists owner_read on public.payments;
create policy owner_read on public.payments for select to authenticated using ((customer_id=auth.uid() and public.is_customer()) or public.is_staff(array['admin','finance','super_admin']));
-- Audit writes without retaining sensitive payloads or documents.
create or replace function public.audit_row_change() returns trigger language plpgsql security definer set search_path='' as $$
declare entity_id uuid;
begin
 entity_id := coalesce((to_jsonb(new)->>'id')::uuid,(to_jsonb(old)->>'id')::uuid,(to_jsonb(new)->>'application_id')::uuid,(to_jsonb(old)->>'application_id')::uuid);
 insert into public.audit_logs(actor,action,entity) values(auth.uid(),tg_table_name||':'||lower(tg_op),entity_id);
 if tg_op='DELETE' then return old; end if; return new;
end$$;
revoke all on function public.audit_row_change() from public,anon,authenticated;
do $$declare t text; begin foreach t in array array['profiles','products','facilities','agents','assignments','assessments','collections','kyc_sessions','bank_accounts','payments','disbursements','loans','offers','applications','documents','tickets'] loop execute format('drop trigger if exists audit_change on public.%I',t); execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function public.audit_row_change()',t); end loop; end$$;
