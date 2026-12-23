-- Resume Builder: online resumes and a daily limit for the AI helper.
-- Uses the same Supabase project as the vision board, so one sign-in works for both.
-- Paste into Supabase > SQL Editor and press Run. Safe to run more than once.

-- 1. Resumes. Each row belongs to one signed-in person.
create table if not exists public.resumes (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null check (char_length(id) between 1 and 64),
  doc        jsonb       not null check (octet_length(doc::text) < 2000000),
  rev        integer     not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.resumes enable row level security;

revoke all on public.resumes from anon, authenticated;
grant select, insert, update, delete on public.resumes to authenticated;

drop policy if exists "Read own resumes" on public.resumes;
create policy "Read own resumes" on public.resumes for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Add own resumes" on public.resumes;
create policy "Add own resumes" on public.resumes for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Change own resumes" on public.resumes;
create policy "Change own resumes" on public.resumes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Delete own resumes" on public.resumes;
create policy "Delete own resumes" on public.resumes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Counts AI requests per person per day. Nobody can read or change it directly.
create table if not exists public.ai_use (
  user_id uuid    not null references auth.users (id) on delete cascade,
  day     date    not null default current_date,
  used    integer not null default 0,
  primary key (user_id, day)
);
alter table public.ai_use enable row level security;
revoke all on public.ai_use from anon, authenticated;

-- Uses up one request. False once the day's limit of 40 is reached.
create or replace function public.take_ai_turn() returns boolean
  language plpgsql security definer set search_path = ''
as $$
declare total integer;
begin
  if (select auth.uid()) is null then return false; end if;
  insert into public.ai_use as u (user_id, day, used) values ((select auth.uid()), current_date, 1)
    on conflict (user_id, day) do update set used = least(u.used + 1, 1000)
    returning used into total;
  return total <= 40;
end $$;
revoke all on function public.take_ai_turn() from public, anon;
grant execute on function public.take_ai_turn() to authenticated;

-- 3. Lets people delete their own account. The same function the vision board uses.
create or replace function public.delete_my_account() returns void
  language sql security definer set search_path = ''
as $$ delete from auth.users where id = (select auth.uid()) $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

notify pgrst, 'reload schema';
