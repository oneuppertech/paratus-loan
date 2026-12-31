-- Compliance officers need to inspect verified bank evidence as part of KYC.
drop policy if exists owner_read on public.bank_accounts;
create policy owner_read on public.bank_accounts for select to authenticated using ((customer_id=auth.uid() and public.is_customer()) or public.is_staff(array['admin','reviewer','finance','super_admin']));
