-- Cancer Gift 専用の「よくある質問」と「設定（問い合わせ先・家事サービス）」の表
-- MAAIQ と同じ Supabase プロジェクトを使うため、表の名前を cg_ で分けて、内容が混ざらないようにします。
-- Supabase の SQL Editor に貼り付けて「Run」を押してください（何度実行しても壊れません）。
-- 先に supabase_accounts_codes.sql と supabase_lockdown.sql（maaiq_is_admin を作る）を実行しておいてください。
--
-- 読むのは誰でもできる（利用者サイトの表示に使うため）
-- 書き込めるのは運営のアカウントでログインした人だけ

create table if not exists public.cg_faqs (
  id          text primary key,
  category    text not null,
  question    text not null,
  answer      text not null,
  keywords    text not null default '',
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.cg_settings (
  key    text primary key,
  value  text not null
);

alter table public.cg_faqs     enable row level security;
alter table public.cg_settings enable row level security;

grant select on public.cg_faqs, public.cg_settings to anon, authenticated;
grant insert, update, delete on public.cg_faqs to authenticated;
grant insert, update on public.cg_settings to authenticated;

drop policy if exists "read cg faqs"         on public.cg_faqs;
drop policy if exists "admin insert cg faqs" on public.cg_faqs;
drop policy if exists "admin update cg faqs" on public.cg_faqs;
drop policy if exists "admin delete cg faqs" on public.cg_faqs;
create policy "read cg faqs"         on public.cg_faqs for select using (true);
create policy "admin insert cg faqs" on public.cg_faqs for insert to authenticated with check (public.maaiq_is_admin());
create policy "admin update cg faqs" on public.cg_faqs for update to authenticated using (public.maaiq_is_admin()) with check (public.maaiq_is_admin());
create policy "admin delete cg faqs" on public.cg_faqs for delete to authenticated using (public.maaiq_is_admin());

drop policy if exists "read cg settings"         on public.cg_settings;
drop policy if exists "admin insert cg settings" on public.cg_settings;
drop policy if exists "admin update cg settings" on public.cg_settings;
create policy "read cg settings"         on public.cg_settings for select using (true);
create policy "admin insert cg settings" on public.cg_settings for insert to authenticated with check (public.maaiq_is_admin());
create policy "admin update cg settings" on public.cg_settings for update to authenticated using (public.maaiq_is_admin()) with check (public.maaiq_is_admin());
