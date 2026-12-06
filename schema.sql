-- =====================================================================
-- مُقاول برو - مخطط قاعدة البيانات (Supabase / PostgreSQL)
-- الصقه كاملاً في: Supabase Dashboard > SQL Editor > New query > Run
-- =====================================================================

-- ---------- الجداول ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  cc text not null default 'SA',
  settings jsonb not null default '{}'::jsonb,
  trial_start timestamptz,
  subscription_until timestamptz,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists projects_user_idx on public.projects(user_id);

create table if not exists public.activation_codes (
  code text primary key,
  days int not null check (days in (30, 365)),
  contact_key text not null,
  contact_label text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  used_by uuid,
  used_at timestamptz
);

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  benef text not null default 'مؤسسة مُقاول برو',
  wa text not null default '966500000000',
  rajhi text not null default 'SA03 8000 0000 6080 1016 7519',
  kuraimi text not null default '3000123456',
  price_m numeric not null default 99,
  price_y numeric not null default 999
);
insert into public.app_settings (id) values (1) on conflict do nothing;

-- ---------- دوال مساعدة ----------
create or replace function public.contact_key(c text) returns text
language sql immutable as $$
  select case when position('@' in c) > 0
    then 'e:' || lower(trim(c))
    else 'p:' || right(regexp_replace(c, '\D', '', 'g'), 8) end
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false)
$$;

-- الاشتراك فعّال أو التجربة المجانية (7 أيام) سارية لمستخدم التجربة فقط
create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (p.subscription_until is not null and p.subscription_until > now())
        or (u.is_anonymous and p.trial_start is not null and p.trial_start + interval '7 days' > now())
    from public.profiles p join auth.users u on u.id = p.id
    where p.id = auth.uid()
  ), false)
$$;

-- ---------- إنشاء الملف الشخصي تلقائياً عند إنشاء مستخدم ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, cc, trial_start)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'cc', ''), 'SA'),
    case when new.is_anonymous then now() end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- دوال التطبيق (RPC) ----------
create or replace function public.get_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'now', now(), 'name', p.name, 'cc', p.cc, 'settings', p.settings,
    'trial_start', p.trial_start, 'until', p.subscription_until,
    'is_admin', p.is_admin, 'anon', u.is_anonymous,
    'contact', coalesce(u.email, u.phone, ''))
  from public.profiles p join auth.users u on u.id = p.id
  where p.id = auth.uid()
$$;

create or replace function public.set_profile(p_name text, p_cc text) returns void
language sql security definer set search_path = public as $$
  update public.profiles
     set name = left(coalesce(p_name, name), 120), cc = coalesce(nullif(p_cc, ''), cc)
   where id = auth.uid()
$$;

create or replace function public.save_settings(p_settings jsonb) returns void
language sql security definer set search_path = public as $$
  update public.profiles set settings = p_settings where id = auth.uid()
$$;

-- يختصر المستخدم تجربته هو فقط (لزر محاكاة انتهاء الأسبوع)
create or replace function public.expire_my_trial() returns void
language sql security definer set search_path = public as $$
  update public.profiles p set trial_start = now() - interval '7 days 1 second'
    from auth.users u
   where p.id = auth.uid() and u.id = p.id and u.is_anonymous
$$;

create or replace function public.admin_generate_code(p_contact text, p_days int) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text; v_try int := 0;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_days not in (30, 365) then raise exception 'bad_days'; end if;
  if coalesce(trim(p_contact), '') = '' then raise exception 'bad_contact'; end if;
  loop
    v_code := 'MP-' || p_days || 'D-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.activation_codes (code, days, contact_key, contact_label, created_by)
      values (v_code, p_days, public.contact_key(p_contact), left(trim(p_contact), 80), auth.uid());
      return v_code;
    exception when unique_violation then
      v_try := v_try + 1;
      if v_try > 5 then raise; end if;
    end;
  end loop;
end $$;

-- التحقق من الكود وتفعيل الاشتراك بالكامل على الخادم
create or replace function public.redeem_code(p_code text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare r public.activation_codes; v_key text; v_until timestamptz;
begin
  if auth.uid() is null then raise exception 'invalid_code'; end if;
  select public.contact_key(coalesce(u.email, u.phone)) into v_key from auth.users u where u.id = auth.uid();
  select * into r from public.activation_codes where code = upper(trim(p_code)) for update;
  -- رسالة واحدة لكل الحالات حتى لا يمكن تخمين الأكواد
  if not found or r.used_by is not null or v_key is null or v_key <> r.contact_key then
    raise exception 'invalid_code';
  end if;
  update public.activation_codes set used_by = auth.uid(), used_at = now() where code = r.code;
  update public.profiles
     set subscription_until = greatest(now(), coalesce(subscription_until, now())) + make_interval(days => r.days)
   where id = auth.uid()
   returning subscription_until into v_until;
  return v_until;
end $$;

-- ---------- الصلاحيات ----------
revoke all on function public.admin_generate_code(text, int) from public, anon;
revoke all on function public.redeem_code(text) from public, anon;
revoke all on function public.get_status() from public, anon;
revoke all on function public.set_profile(text, text) from public, anon;
revoke all on function public.save_settings(jsonb) from public, anon;
revoke all on function public.expire_my_trial() from public, anon;
grant execute on function public.admin_generate_code(text, int) to authenticated;
grant execute on function public.redeem_code(text) to authenticated;
grant execute on function public.get_status() to authenticated;
grant execute on function public.set_profile(text, text) to authenticated;
grant execute on function public.save_settings(jsonb) to authenticated;
grant execute on function public.expire_my_trial() to authenticated;
grant execute on function public.is_active() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ---------- سياسات الأمان RLS ----------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.activation_codes enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
-- لا توجد سياسات كتابة على profiles: التعديل يتم فقط عبر الدوال أعلاه

drop policy if exists projects_select on public.projects;
drop policy if exists projects_insert on public.projects;
drop policy if exists projects_update on public.projects;
drop policy if exists projects_delete on public.projects;
create policy projects_select on public.projects for select to authenticated using (user_id = auth.uid());
create policy projects_insert on public.projects for insert to authenticated with check (user_id = auth.uid() and public.is_active());
create policy projects_update on public.projects for update to authenticated using (user_id = auth.uid() and public.is_active()) with check (user_id = auth.uid() and public.is_active());
create policy projects_delete on public.projects for delete to authenticated using (user_id = auth.uid() and public.is_active());

drop policy if exists codes_admin_select on public.activation_codes;
create policy codes_admin_select on public.activation_codes for select to authenticated using (public.is_admin());

drop policy if exists settings_select on public.app_settings;
drop policy if exists settings_admin_update on public.app_settings;
create policy settings_select on public.app_settings for select to authenticated using (true);
create policy settings_admin_update on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- مرفقات الفواتير (Storage خاص) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 5242880, array['image/jpeg', 'application/pdf'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists att_select on storage.objects;
drop policy if exists att_insert on storage.objects;
drop policy if exists att_delete on storage.objects;
create policy att_select on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy att_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active());
create policy att_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- بعد تسجيل حسابك في التطبيق، اجعل نفسك مديراً (غيّر البريد) ----------
-- update public.profiles set is_admin = true
--  where id = (select id from auth.users where email = 'you@example.com');
