-- Profile access without exposing Auth emails or PINs. Apply to the dedicated project only.
begin;
grant usage on schema rosita_private to service_role;
create table rosita_private.profile_settings (
  singleton boolean primary key default true check (singleton),
  pepper bytea not null default extensions.gen_random_bytes(32),
  signup_day date not null default current_date,
  signup_count integer not null default 0
);
insert into rosita_private.profile_settings(singleton) values(true);
create table rosita_private.profile_credentials (
  user_id uuid primary key references public.rosita_members(id) on delete cascade,
  pin_hash text not null,
  failed_attempts integer not null default 0,
  window_started timestamptz not null default now(),
  locked_until timestamptz
);
alter table rosita_private.profile_settings enable row level security;
alter table rosita_private.profile_credentials enable row level security;
revoke all on rosita_private.profile_settings,rosita_private.profile_credentials from public,anon,authenticated;
grant select,insert,update,delete on rosita_private.profile_settings,rosita_private.profile_credentials to service_role;
create unique index rosita_members_name_unique on public.rosita_members (lower(trim(display_name)));

-- Only the trusted Edge Function can call these invoker functions. No PIN hashes,
-- private emails, auth secrets, or account state beyond has_pin are returned publicly.
create function public.rosita_profile_directory() returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',m.display_name,'has_pin',c.user_id is not null) order by lower(m.display_name)), '[]'::jsonb)
 from public.rosita_members m left join rosita_private.profile_credentials c on c.user_id=m.id;
$$;

create function public.rosita_signup_admit(p_name text) returns text
language plpgsql set search_path='' as $$
declare s rosita_private.profile_settings%rowtype;
begin
 if p_name is null or char_length(trim(p_name)) not between 2 and 35 or p_name ~ '[[:cntrl:]]' then return 'invalid'; end if;
 if exists(select 1 from public.rosita_members where lower(trim(display_name))=lower(trim(p_name))) then return 'taken'; end if;
 select * into s from rosita_private.profile_settings where singleton for update;
 if s.signup_day=current_date and s.signup_count>=25 then return 'quota'; end if;
 update rosita_private.profile_settings set signup_day=current_date,signup_count=case when signup_day=current_date then signup_count+1 else 1 end where singleton;
 return 'ok';
end $$;

create function rosita_private.valid_pin(p_pin text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(p_pin ~ '^[0-9]{4}$' and p_pin not in ('1234','4321','0123','2345','3456','4567','5678','6789','9876','8765','7654','6543','5432','3210','1212','1122','2580','2468','1357','0000','1111','2222','3333','4444','5555','6666','7777','8888','9999'),false)
$$;
revoke all on function rosita_private.valid_pin(text) from public,anon,authenticated;
grant execute on function rosita_private.valid_pin(text) to service_role;

create function public.rosita_enroll_pin(p_user uuid,p_pin text) returns text
language plpgsql set search_path='' as $$
declare pepper_value bytea;
begin
 if not rosita_private.valid_pin(p_pin) then return 'weak'; end if;
 if not exists(select 1 from public.rosita_members where id=p_user) then return 'denied'; end if;
 select pepper into pepper_value from rosita_private.profile_settings where singleton;
 insert into rosita_private.profile_credentials(user_id,pin_hash)
 values(p_user,extensions.crypt(encode(extensions.hmac(convert_to(p_pin,'UTF8'),pepper_value,'sha256'),'hex'),extensions.gen_salt('bf',10)))
 on conflict (user_id) do update set pin_hash=excluded.pin_hash,failed_attempts=0,window_started=now(),locked_until=null;
 return 'ok';
end $$;

create function public.rosita_register_profile(p_user uuid,p_name text,p_pin text) returns text
language plpgsql set search_path='' as $$
begin
 if not rosita_private.valid_pin(p_pin) then return 'weak'; end if;
 if p_name is null or char_length(trim(p_name)) not between 2 and 35 or p_name ~ '[[:cntrl:]]' then return 'invalid'; end if;
 insert into public.rosita_members(id,display_name) values(p_user,trim(p_name));
 return public.rosita_enroll_pin(p_user,p_pin);
exception when unique_violation then return 'taken';
end $$;

-- Serialize attempts across all devices and Edge Function instances. Five wrong
-- PINs in a rolling 24-hour period lock the profile for 24 hours.
create function public.rosita_verify_pin(p_user uuid,p_pin text) returns text
language plpgsql set search_path='' as $$
declare c rosita_private.profile_credentials%rowtype; pepper_value bytea; n integer;
begin
 if p_pin is null or p_pin !~ '^[0-9]{4}$' then return 'invalid'; end if;
 select * into c from rosita_private.profile_credentials where user_id=p_user for update;
 if not found then return 'unavailable'; end if;
 if c.locked_until>now() then return 'locked'; end if;
 if c.window_started<now()-interval '24 hours' or c.locked_until is not null then
  c.failed_attempts:=0; c.window_started:=now();
 end if;
 select pepper into pepper_value from rosita_private.profile_settings where singleton;
 if c.pin_hash=extensions.crypt(encode(extensions.hmac(convert_to(p_pin,'UTF8'),pepper_value,'sha256'),'hex'),c.pin_hash) then
  update rosita_private.profile_credentials set failed_attempts=0,window_started=now(),locked_until=null where user_id=p_user;
  return 'ok';
 end if;
 n:=c.failed_attempts+1;
 update rosita_private.profile_credentials set failed_attempts=n,window_started=c.window_started,
 locked_until=case when n>=5 then now()+interval '24 hours' else null end where user_id=p_user;
 return case when n>=5 then 'locked' else 'wrong' end;
end $$;

revoke all on function public.rosita_profile_directory(),public.rosita_signup_admit(text),public.rosita_enroll_pin(uuid,text),public.rosita_register_profile(uuid,text,text),public.rosita_verify_pin(uuid,text) from public,anon,authenticated;
grant execute on function public.rosita_profile_directory(),public.rosita_signup_admit(text),public.rosita_enroll_pin(uuid,text),public.rosita_register_profile(uuid,text,text),public.rosita_verify_pin(uuid,text) to service_role;
grant select,insert on public.rosita_members to service_role;
commit;
