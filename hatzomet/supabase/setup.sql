-- הצומת הכלכלית: מסד הנתונים ב-Supabase.
-- רץ באותו פרויקט של אפליקציית השיעורים (tal-drums). כל הטבלאות מתחילות ב-tz_ כדי לא להתערבב איתה.
-- מריצים פעם אחת: Supabase > SQL Editor > מדביקים > Run. אפשר להריץ שוב בלי נזק.
-- כניסה לאזור הניהול: בקישור אישי עם מפתח (?admin&k=...), בלי מייל וסיסמה.
-- את המפתח מכניסים בקובץ נפרד (admin-link.sql), שלא עולה למאגר.

-- ---------- מנהלים ----------
create table if not exists public.tz_admin_keys (
  key text primary key check (char_length(key) >= 24)
);
alter table public.tz_admin_keys enable row level security;
-- בלי מדיניות גישה: אף אחד לא יכול לקרוא את המפתחות מבחוץ.

create table if not exists public.tz_admins (
  uid uuid primary key,
  created_at timestamptz not null default now()
);
alter table public.tz_admins enable row level security;

create or replace function public.tz_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (select 1 from public.tz_admins where uid = auth.uid());
$$;

-- מי שמגיע עם המפתח הנכון הופך למנהל (במכשיר שלו)
create or replace function public.tz_claim_admin(p_key text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return false; end if;
  if not exists (select 1 from public.tz_admin_keys where key = p_key) then return false; end if;
  insert into public.tz_admins (uid) values (auth.uid()) on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.tz_claim_admin(text) from public;
grant execute on function public.tz_claim_admin(text) to authenticated;
grant execute on function public.tz_is_admin() to anon, authenticated;

-- ---------- תוכן האתר ----------
create table if not exists public.tz_site_content (
  key text primary key check (char_length(key) <= 100),
  value text not null check (char_length(value) <= 20000),
  updated_at timestamptz not null default now()
);
alter table public.tz_site_content enable row level security;

drop policy if exists "content is public" on public.tz_site_content;
create policy "content is public" on public.tz_site_content
  for select using (true);

drop policy if exists "admin edits content" on public.tz_site_content;
create policy "admin edits content" on public.tz_site_content
  for all to authenticated using (public.tz_is_admin()) with check (public.tz_is_admin());

-- ---------- פניות ----------
create table if not exists public.tz_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (char_length(phone) between 7 and 20),
  service text check (char_length(service) <= 60),
  message text check (char_length(message) <= 1000),
  status text not null default 'חדש' check (status in ('חדש', 'בטיפול', 'נסגר'))
);
alter table public.tz_leads enable row level security;

drop policy if exists "anyone can send a lead" on public.tz_leads;
create policy "anyone can send a lead" on public.tz_leads
  for insert to anon, authenticated with check (status = 'חדש');

drop policy if exists "admin reads leads" on public.tz_leads;
create policy "admin reads leads" on public.tz_leads
  for select to authenticated using (public.tz_is_admin());

drop policy if exists "admin updates leads" on public.tz_leads;
create policy "admin updates leads" on public.tz_leads
  for update to authenticated using (public.tz_is_admin()) with check (public.tz_is_admin());

drop policy if exists "admin deletes leads" on public.tz_leads;
create policy "admin deletes leads" on public.tz_leads
  for delete to authenticated using (public.tz_is_admin());

-- ---------- ספירת שימוש (בלי פרטים אישיים) ----------
create table if not exists public.tz_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('quiz', 'click', 'lead')),
  topic text check (char_length(topic) <= 30),
  partner text check (char_length(partner) <= 30)
);
alter table public.tz_events enable row level security;

drop policy if exists "anyone can count" on public.tz_events;
create policy "anyone can count" on public.tz_events
  for insert to anon, authenticated with check (true);

drop policy if exists "admin reads events" on public.tz_events;
create policy "admin reads events" on public.tz_events
  for select to authenticated using (public.tz_is_admin());

create index if not exists tz_events_created_at on public.tz_events (created_at);

-- ---------- תמונות ----------
insert into storage.buckets (id, name, public)
values ('tzomet', 'tzomet', true)
on conflict (id) do nothing;

drop policy if exists "tzomet images are public" on storage.objects;
create policy "tzomet images are public" on storage.objects
  for select using (bucket_id = 'tzomet');

drop policy if exists "tzomet admin uploads" on storage.objects;
create policy "tzomet admin uploads" on storage.objects
  for insert to authenticated with check (bucket_id = 'tzomet' and public.tz_is_admin());

drop policy if exists "tzomet admin replaces" on storage.objects;
create policy "tzomet admin replaces" on storage.objects
  for update to authenticated using (bucket_id = 'tzomet' and public.tz_is_admin());

-- ---------- הרשאות (בפרויקטים חדשים של Supabase הן לא ניתנות לבד) ----------
grant select on public.tz_site_content to anon, authenticated;
grant insert, update, delete on public.tz_site_content to authenticated;
grant insert on public.tz_leads to anon, authenticated;
grant select, update, delete on public.tz_leads to authenticated;
grant insert on public.tz_events to anon, authenticated;
grant select on public.tz_events to authenticated;
grant usage on sequence public.tz_events_id_seq to anon, authenticated;
