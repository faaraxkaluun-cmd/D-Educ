-- Director helpers for the school dashboard (/etablissement)

create or replace function public.is_school_director(_user uuid, _school uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.school_members
    where user_id = _user and school_id = _school and role = 'directeur'
  )
$$;

create or replace function public.is_school_director_any()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.school_members
    where user_id = auth.uid() and role = 'directeur'
  )
$$;

create or replace function public.my_schools()
returns table(school_id uuid, name text, city text, seats integer, active_until timestamptz, member_role text)
language sql
stable
security definer
set search_path = public
as $$
  select m.school_id, s.name, s.city, s.seats, s.active_until, m.role
  from public.school_members m
  join public.schools s on s.id = m.school_id
  where m.user_id = auth.uid()
$$;

create or replace function public.school_roster(_school uuid)
returns table(user_id uuid, role text, joined_at timestamptz, email text, display_name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.is_school_director(auth.uid(), _school) or public.has_role(auth.uid(), 'admin')) then
    raise exception 'Accès refusé';
  end if;
  return query
    select m.user_id, m.role, m.created_at,
           u.email::text,
           coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email::text, '@', 1))
    from public.school_members m
    join auth.users u on u.id = m.user_id
    where m.school_id = _school
    order by m.role, 5;
end
$$;

create or replace function public.director_add_member(_school uuid, _email text, _role text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _uid uuid;
  _seats integer;
  _used integer;
begin
  if not public.is_school_director(auth.uid(), _school) then
    raise exception 'Accès refusé';
  end if;
  if _role is null or _role not in ('eleve', 'enseignant') then
    raise exception 'Rôle non autorisé.';
  end if;
  select seats into _seats from public.schools where id = _school;
  if _seats is null then
    raise exception 'Établissement introuvable.';
  end if;
  select count(*) into _used from public.school_members
    where school_id = _school and role <> 'directeur';
  if _used >= _seats then
    raise exception 'Toutes les places payées sont occupées.';
  end if;
  if exists (select 1 from public.school_members where school_id = _school and user_id = _uid and role = 'directeur') then
    raise exception 'Ce compte est déjà directeur de l''établissement.';
  end if;
  select id into _uid from auth.users where lower(email) = lower(trim(_email));
  if _uid is null then
    raise exception 'Aucun compte avec cet e-mail';
  end if;
  if exists (select 1 from public.school_members where school_id = _school and user_id = _uid and role = 'directeur') then
    raise exception 'Ce compte est déjà directeur de l''établissement.';
  end if;
  insert into public.school_members(school_id, user_id, role) values (_school, _uid, _role)
    on conflict (school_id, user_id) do update set role = EXCLUDED.role;
  return _uid;
end
$$;

create or replace function public.director_remove_member(_school uuid, _user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_school_director(auth.uid(), _school) then
    raise exception 'Accès refusé';
  end if;
  if _user = auth.uid() then
    raise exception 'Vous ne pouvez pas retirer votre propre compte.';
  end if;
  if exists (select 1 from public.school_members where school_id = _school and user_id = _user and role = 'directeur') then
    raise exception 'Un directeur ne peut pas retirer un autre directeur.';
  end if;
  delete from public.school_members where school_id = _school and user_id = _user;
end
$$;

revoke all on function public.is_school_director(uuid, uuid) from public;
revoke all on function public.is_school_director_any() from public;
revoke all on function public.my_schools() from public;
revoke all on function public.school_roster(uuid) from public;
revoke all on function public.director_add_member(uuid, text, text) from public;
revoke all on function public.director_remove_member(uuid, uuid) from public;

grant execute on function public.is_school_director(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_school_director_any() to authenticated, service_role;
grant execute on function public.my_schools() to authenticated, service_role;
grant execute on function public.school_roster(uuid) to authenticated, service_role;
grant execute on function public.director_add_member(uuid, text, text) to authenticated, service_role;
grant execute on function public.director_remove_member(uuid, uuid) to authenticated, service_role;
