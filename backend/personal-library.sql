-- Add personal libraries without changing existing members, readings or loans.
begin;
create table public.rosita_favorites (
 user_id uuid not null references public.rosita_members(id) on delete cascade,
 book_id text not null references public.rosita_books(id),
 created_at timestamptz not null default now(),
 primary key(user_id, book_id)
);
create index rosita_favorites_book_idx on public.rosita_favorites(book_id);
create table public.rosita_genres (
 user_id uuid not null references public.rosita_members(id) on delete cascade,
 genre text not null check(char_length(trim(genre)) between 1 and 100),
 primary key(user_id,genre)
);
create table public.rosita_lists (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.rosita_members(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 1 and 80),
 created_at timestamptz not null default now(),
 unique(user_id,id),
 unique(user_id,name)
);
create table public.rosita_list_items (
 user_id uuid not null,
 list_id uuid not null,
 book_id text not null references public.rosita_books(id),
 created_at timestamptz not null default now(),
 primary key(user_id,list_id,book_id),
 foreign key(user_id,list_id) references public.rosita_lists(user_id,id) on delete cascade
);
create index rosita_list_items_book_idx on public.rosita_list_items(book_id);
create index rosita_list_items_list_idx on public.rosita_list_items(list_id);
-- The authenticated user must be both an authorized family member and owner.
do $$
declare t text;
begin
 foreach t in array array['rosita_favorites','rosita_genres','rosita_lists','rosita_list_items'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public,anon,authenticated',t);
   execute format('grant select,insert,delete on public.%I to authenticated',t);
   execute format('create policy own_rows on public.%I for all to authenticated using ((select rosita_private.is_member()) and user_id=(select auth.uid())) with check ((select rosita_private.is_member()) and user_id=(select auth.uid()))',t);
 end loop;
end $$;
grant update(name) on public.rosita_lists to authenticated;
commit;
