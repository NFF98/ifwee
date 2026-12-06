-- Sprint 1 Day 1：待隔離驗證的 schema；不是已套用的 migration。
-- 只在 IFWEE 專用資料庫執行；auth.users、auth.uid() 由 Supabase 提供。
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema ifwee_private;
revoke all on schema ifwee_private from public, anon, authenticated;
grant usage on schema ifwee_private to authenticated;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 50),
 created_at timestamptz not null default now()
);
create table public.groups (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id),
 name text not null check(char_length(btrim(name)) between 1 and 80),
 next_message_seq bigint not null default 1 check(next_message_seq>0),
 created_at timestamptz not null default now()
);
create index groups_owner_idx on public.groups(owner_id);
create table public.group_members (
 group_id uuid not null references public.groups(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 role text not null check(role in ('owner','member')),
 status text not null default 'active' check(status in ('active','left')),
 joined_at timestamptz not null default now(),
 primary key(group_id,user_id)
);
create index group_members_user_idx on public.group_members(user_id,status);
create table public.invites (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.groups(id) on delete cascade,
 token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 created_by uuid not null references public.profiles(id)
);
create index invites_group_idx on public.invites(group_id);
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.invites enable row level security;
revoke all on public.profiles,public.groups,public.group_members,public.invites from public,anon,authenticated;
grant select(id,display_name,created_at) on public.profiles to authenticated;
grant select(id,owner_id,name,created_at) on public.groups to authenticated;
grant select on public.group_members to authenticated;
-- 安全 helper 不接受任意 actor，且不暴露在 Data API schema。
create function ifwee_private.is_member(g uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.group_members m where m.group_id=g and m.user_id=auth.uid() and m.status='active')
$$;
create policy profile_self on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy groups_member on public.groups for select to authenticated using(ifwee_private.is_member(id));
create policy member_self on public.group_members for select to authenticated using(user_id=(select auth.uid()) and status='active');
-- 無 invites 讀/寫 policy，原始憑證不儲存、不暴露。
create function ifwee_private.ensure_profile() returns uuid language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid(); begin
 if u is null then raise exception 'UNAUTHENTICATED' using errcode='42501'; end if;
 insert into public.profiles(id,display_name) values(u,'IFWEE 使用者') on conflict(id) do nothing;
 return u;
 end $$;
create function ifwee_private.create_group(p_name text) returns uuid language plpgsql security definer set search_path='' as $$
 declare u uuid; g uuid; begin
 u:=ifwee_private.ensure_profile();
 if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 insert into public.groups(owner_id,name) values(u,btrim(p_name)) returning id into g;
 insert into public.group_members(group_id,user_id,role) values(g,u,'owner');
 return g;
 end $$;
create function ifwee_private.create_invite(p_group_id uuid,p_expires_hours integer) returns jsonb language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid(); tok text; iid uuid; exp timestamptz; begin
 if u is null or p_expires_hours is null or p_expires_hours not between 1 and 168 then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.groups where id=p_group_id and owner_id=u for update;
 if not found or not ifwee_private.is_member(p_group_id) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if (select count(*) from public.invites where group_id=p_group_id and revoked_at is null and expires_at>now())>=10 then raise exception 'LIMIT_EXCEEDED' using errcode='22023'; end if;
 tok:=encode(extensions.gen_random_bytes(32),'hex'); exp:=now()+make_interval(hours=>p_expires_hours);
 insert into public.invites(group_id,token_hash,expires_at,created_by) values(p_group_id,encode(extensions.digest(tok,'sha256'),'hex'),exp,u) returning id into iid;
 return jsonb_build_object('invite_id',iid,'token',tok,'expires_at',exp);
 end $$;
create function ifwee_private.preview_invite(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
 declare outval jsonb; begin
 if auth.uid() is null or p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 select jsonb_build_object('id',g.id,'name',g.name) into outval from public.invites i join public.groups g on g.id=i.group_id where i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and i.revoked_at is null and i.expires_at>now();
 if outval is null then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 return outval;
 end $$;
create function ifwee_private.redeem_invite(p_token text) returns uuid language plpgsql security definer set search_path='' as $$
 declare u uuid; g uuid; begin
 u:=ifwee_private.ensure_profile();
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 select i.group_id into g from public.invites i where i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and i.revoked_at is null and i.expires_at>now();
 if g is null then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 perform 1 from public.groups where id=g for update;
 if not found then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 perform 1 from public.invites i where i.group_id=g and i.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and i.revoked_at is null and i.expires_at>clock_timestamp() for update;
 if not found then raise exception 'INVITE_INVALID' using errcode='22023'; end if;
 insert into public.group_members(group_id,user_id,role) values(g,u,'member') on conflict(group_id,user_id) do update set status='active';
 return g;
 end $$;
create function ifwee_private.revoke_invite(p_invite_id uuid) returns void language plpgsql security definer set search_path='' as $$
 declare g uuid; u uuid:=auth.uid(); begin
 select i.group_id into g from public.invites i join public.groups gg on gg.id=i.group_id where i.id=p_invite_id and gg.owner_id=u;
 if g is null or not ifwee_private.is_member(g) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.groups where id=g for update;
 update public.invites set revoked_at=coalesce(revoked_at,now()) where id=p_invite_id and group_id=g;
 end $$;
create function ifwee_private.leave_group(p_group_id uuid) returns void language plpgsql security definer set search_path='' as $$
 declare u uuid:=auth.uid(); begin
 if u is null or not ifwee_private.is_member(p_group_id) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.groups where id=p_group_id for update;
 if exists(select 1 from public.groups where id=p_group_id and owner_id=u) then raise exception 'OWNER_CANNOT_LEAVE' using errcode='22023'; end if;
 update public.group_members set status='left' where group_id=p_group_id and user_id=u;
 end $$;
-- 僅 public SECURITY INVOKER wrapper 暴露 RPC；實際 privileged handler 在 private schema。
create function public.ifwee_create_group(p_name text) returns uuid language sql security invoker set search_path='' as $$ select ifwee_private.create_group(p_name) $$;
create function public.ifwee_create_invite(p_group_id uuid,p_expires_hours integer) returns jsonb language sql security invoker set search_path='' as $$ select ifwee_private.create_invite(p_group_id,p_expires_hours) $$;
create function public.ifwee_preview_invite(p_token text) returns jsonb language sql security invoker set search_path='' as $$ select ifwee_private.preview_invite(p_token) $$;
create function public.ifwee_redeem_invite(p_token text) returns uuid language sql security invoker set search_path='' as $$ select ifwee_private.redeem_invite(p_token) $$;
create function public.ifwee_revoke_invite(p_invite_id uuid) returns void language sql security invoker set search_path='' as $$ select ifwee_private.revoke_invite(p_invite_id) $$;
create function public.ifwee_leave_group(p_group_id uuid) returns void language sql security invoker set search_path='' as $$ select ifwee_private.leave_group(p_group_id) $$;
revoke all on all functions in schema ifwee_private from public,anon,authenticated;
grant execute on function ifwee_private.is_member(uuid),ifwee_private.create_group(text),ifwee_private.create_invite(uuid,integer),ifwee_private.preview_invite(text),ifwee_private.redeem_invite(text),ifwee_private.revoke_invite(uuid),ifwee_private.leave_group(uuid) to authenticated;
revoke all on function public.ifwee_create_group(text),public.ifwee_create_invite(uuid,integer),public.ifwee_preview_invite(text),public.ifwee_redeem_invite(text),public.ifwee_revoke_invite(uuid),public.ifwee_leave_group(uuid) from public,anon,authenticated;
grant execute on function public.ifwee_create_group(text),public.ifwee_create_invite(uuid,integer),public.ifwee_preview_invite(text),public.ifwee_redeem_invite(text),public.ifwee_revoke_invite(uuid),public.ifwee_leave_group(uuid) to authenticated;
commit;
