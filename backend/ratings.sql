-- One private rating per profile and catalog title. Independent of reading state.
begin;
create table public.rosita_ratings (
  user_id uuid not null references public.rosita_members(id) on delete cascade,
  book_id text not null references public.rosita_books(id),
  stars smallint not null check(stars between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key(user_id,book_id)
);
create index rosita_ratings_book_idx on public.rosita_ratings(book_id);
alter table public.rosita_ratings enable row level security;
revoke all on table public.rosita_ratings from public,anon,authenticated;
grant select,insert,delete on table public.rosita_ratings to authenticated;
grant update(stars,updated_at) on table public.rosita_ratings to authenticated;
create policy own_ratings on public.rosita_ratings for all to authenticated
using ((select rosita_private.is_member()) and user_id=(select auth.uid()))
with check ((select rosita_private.is_member()) and user_id=(select auth.uid()));
commit;
