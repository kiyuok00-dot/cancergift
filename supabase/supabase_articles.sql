-- 「特集・コラム」（記事）の表と、記事の写真の置き場所
-- 運営サイト（admin/）の「特集・コラム」から、記事の追加・編集・並べかえ・非表示ができます。
-- Supabase の SQL Editor に貼り付けて「Run」を押してください（何度実行しても壊れません）。
-- 先に supabase_lockdown.sql（maaiq_is_admin を作る）を実行しておいてください。
--
-- 読むのは誰でもできる（利用者サイトの表示に使うため。ただし「表示しない」にした記事は運営だけ）
-- 書き込めるのは運営のアカウントでログインした人だけ
-- 病気や利用者個人に関する情報は、この表に入れないこと

create table if not exists public.cg_articles (
  id            text primary key,                 -- 記事のアドレスに使う名前（英数字。例：award-2027）
  sort_order    integer not null default 0,
  visible       boolean not null default true,    -- false にするとサイトに出さない
  category      text not null default '',         -- 例：STORY、アワード、からだを動かす、お知らせ
  title         text not null,
  lead          text not null default '',         -- 一覧のカードと記事の冒頭に出す、ひとことの紹介
  body          text not null default '',         -- 本文（「## 」で始まる行は小見出し。空行で段落を分ける）
  image_url     text not null default '',
  link_url      text not null default '',         -- 記事の最後に出すボタンの行き先（応募ページなど。あれば）
  link_label    text not null default '',         -- そのボタンの文字
  sponsor       text not null default '',         -- 協賛いただいた会社の名前（記事の最後に「協賛：〇〇」と小さく出すだけ）
  published_on  date,                             -- サイトに出す日付（空なら出さない）
  updated_at    timestamptz not null default now(),
  constraint cg_articles_id_format check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  constraint cg_articles_urls check (
    (image_url = '' or image_url ~* '^https://' or image_url ~ '^assets/articles/[A-Za-z0-9_.-]+$') and
    (link_url = '' or link_url ~* '^https://')
  )
);

-- あとから足した列（すでに表を作ってある場合のため）
alter table public.cg_articles add column if not exists sponsor text not null default '';

alter table public.cg_articles enable row level security;

grant select on public.cg_articles to anon, authenticated;
grant insert, update, delete on public.cg_articles to authenticated;

drop policy if exists "read cg articles"         on public.cg_articles;
drop policy if exists "admin insert cg articles" on public.cg_articles;
drop policy if exists "admin update cg articles" on public.cg_articles;
drop policy if exists "admin delete cg articles" on public.cg_articles;
create policy "read cg articles"         on public.cg_articles for select using (visible or public.maaiq_is_admin());
create policy "admin insert cg articles" on public.cg_articles for insert to authenticated with check (public.maaiq_is_admin());
create policy "admin update cg articles" on public.cg_articles for update to authenticated using (public.maaiq_is_admin()) with check (public.maaiq_is_admin());
create policy "admin delete cg articles" on public.cg_articles for delete to authenticated using (public.maaiq_is_admin());

-- 記事の写真の置き場所（Supabase Storage の無料枠を使う。1枚 3MB まで、画像だけ）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cg-articles', 'cg-articles', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "admin upload cg article images" on storage.objects;
drop policy if exists "admin update cg article images" on storage.objects;
drop policy if exists "admin delete cg article images" on storage.objects;
create policy "admin upload cg article images" on storage.objects for insert to authenticated with check (bucket_id = 'cg-articles' and public.maaiq_is_admin());
create policy "admin update cg article images" on storage.objects for update to authenticated using (bucket_id = 'cg-articles' and public.maaiq_is_admin());
create policy "admin delete cg article images" on storage.objects for delete to authenticated using (bucket_id = 'cg-articles' and public.maaiq_is_admin());
