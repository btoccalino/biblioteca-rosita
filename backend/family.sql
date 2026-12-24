-- Dedicated Rosita personal project only. No names, emails or loans are seeded.
begin;
create schema if not exists rosita_private;
revoke all on schema rosita_private from public, anon, authenticated;
grant usage on schema rosita_private to authenticated;

create table public.rosita_members (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80)
);
alter table public.rosita_members enable row level security;
revoke all on public.rosita_members from public, anon, authenticated;
grant select on public.rosita_members to authenticated;

-- This internal function avoids recursive policies on membership. It checks auth.uid(),
-- uses a fixed search_path, and cannot be called by the anonymous role.
create function rosita_private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.rosita_members where id=(select auth.uid()));
$$;
revoke all on function rosita_private.is_member() from public, anon, authenticated;
grant execute on function rosita_private.is_member() to authenticated;
create policy members_read on public.rosita_members for select to authenticated
using ((select rosita_private.is_member()));

create table public.rosita_books (
  id text primary key
);
create table public.rosita_copies (
  record_id text not null,
  copy_no smallint not null check(copy_no>0),
  book_id text not null references public.rosita_books(id),
  primary key(record_id,copy_no)
);
alter table public.rosita_books enable row level security;
alter table public.rosita_copies enable row level security;
revoke all on public.rosita_books,public.rosita_copies from public,anon,authenticated;
grant select on public.rosita_books,public.rosita_copies to authenticated;
create policy books_read on public.rosita_books for select to authenticated using ((select rosita_private.is_member()));
create policy copies_read on public.rosita_copies for select to authenticated using ((select rosita_private.is_member()));

create table public.rosita_reading (
  user_id uuid not null references public.rosita_members(id) on delete cascade,
  book_id text not null references public.rosita_books(id),
  state text not null check(state in ('reading','read')),
  updated_at timestamptz not null default now(),
  primary key(user_id,book_id)
);
alter table public.rosita_reading enable row level security;
revoke all on public.rosita_reading from public,anon,authenticated;
grant select,delete on public.rosita_reading to authenticated;
grant insert(user_id,book_id,state),update(state,updated_at) on public.rosita_reading to authenticated;
create policy reading_select on public.rosita_reading for select to authenticated
using ((select rosita_private.is_member()) and user_id=(select auth.uid()));
create policy reading_insert on public.rosita_reading for insert to authenticated
with check ((select rosita_private.is_member()) and user_id=(select auth.uid()));
create policy reading_update on public.rosita_reading for update to authenticated
using ((select rosita_private.is_member()) and user_id=(select auth.uid()))
with check ((select rosita_private.is_member()) and user_id=(select auth.uid()));
create policy reading_delete on public.rosita_reading for delete to authenticated
using ((select rosita_private.is_member()) and user_id=(select auth.uid()));

create table public.rosita_loans (
  id bigint generated always as identity primary key,
  record_id text not null,
  copy_no smallint not null,
  borrower uuid not null references public.rosita_members(id),
  borrowed_at timestamptz not null default now(),
  returned_at timestamptz,
  foreign key(record_id,copy_no) references public.rosita_copies(record_id,copy_no),
  check (returned_at is null or returned_at >= borrowed_at)
);
create unique index rosita_loans_one_active_copy on public.rosita_loans(record_id,copy_no) where returned_at is null;
create index rosita_loans_borrower_idx on public.rosita_loans(borrower);
create index rosita_reading_book_idx on public.rosita_reading(book_id);
create index rosita_copies_book_idx on public.rosita_copies(book_id);
alter table public.rosita_loans enable row level security;
revoke all on public.rosita_loans from public,anon,authenticated;
grant select on public.rosita_loans to authenticated;
grant insert(record_id,copy_no,borrower),update(returned_at) on public.rosita_loans to authenticated;
grant usage on sequence public.rosita_loans_id_seq to authenticated;
create policy loans_select on public.rosita_loans for select to authenticated
using ((select rosita_private.is_member()) and (returned_at is null or borrower=(select auth.uid())));
create policy loans_insert on public.rosita_loans for insert to authenticated
with check ((select rosita_private.is_member()) and borrower=(select auth.uid()) and returned_at is null);
create policy loans_return on public.rosita_loans for update to authenticated
using ((select rosita_private.is_member()) and borrower=(select auth.uid()) and returned_at is null)
with check ((select rosita_private.is_member()) and borrower=(select auth.uid()) and returned_at is not null);
commit;
