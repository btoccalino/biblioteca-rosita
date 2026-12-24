-- Expose only aggregate availability, never a borrower's identity, dates or history.
begin;
create or replace function public.rosita_public_availability()
returns table(book_id text, total bigint, lent bigint)
language sql stable security definer set search_path = '' as $$
 select c.book_id, count(*) as total, count(l.id) as lent
 from public.rosita_copies c
 left join public.rosita_loans l on l.record_id=c.record_id and l.copy_no=c.copy_no and l.returned_at is null
 group by c.book_id
 having count(l.id)>0
 order by c.book_id;
$$;
revoke all on function public.rosita_public_availability() from public,anon,authenticated;
grant execute on function public.rosita_public_availability() to service_role;
commit;
