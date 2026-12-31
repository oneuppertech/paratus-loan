create function public.virtual_customer_for_email(p_email text) returns uuid language sql stable security definer set search_path='' as $$select v.id from public.virtual_accounts v join auth.users u on u.id=v.id where lower(u.email)=lower(p_email) and v.status='pending' limit 1$$;
revoke all on function public.virtual_customer_for_email(text) from public,anon,authenticated;
grant execute on function public.virtual_customer_for_email(text) to service_role;
