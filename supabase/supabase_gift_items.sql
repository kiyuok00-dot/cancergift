-- 応援ギフトの「ギフトの中身」に並べる品物の表と、写真の置き場所
-- 運営サイト（admin/）の「ギフトの中身」から、品物の追加・編集・並べかえ・非表示ができます。
-- Supabase の SQL Editor に貼り付けて「Run」を押してください（何度実行しても壊れません）。
-- 先に supabase_lockdown.sql（maaiq_is_admin を作る）を実行しておいてください。
--
-- 読むのは誰でもできる（利用者サイトの表示に使うため。ただし「表示しない」にした品物は運営だけ）
-- 書き込めるのは運営のアカウントでログインした人だけ
-- 病気や利用者に関する情報は、この表に入れないこと

create table if not exists public.cg_gift_items (
  id             text primary key,                 -- 特設ページのアドレスに使う名前（英数字）
  sort_order     integer not null default 0,
  visible        boolean not null default true,    -- false にするとサイトに出さない
  name           text not null,
  sponsor        text not null default '',
  catch_copy     text not null default '',         -- ひとことの紹介
  description    text not null default '',         -- 本文
  points         jsonb not null default '[]'::jsonb, -- おすすめのポイント [{title, text}]
  image_url      text not null default '',
  page_url       text not null default '',         -- 別の場所で作った特設ページの URL（空ならサイト内のページ）
  sponsor_url    text not null default '',         -- 協賛会社さまのサイト
  sponsor_about  text not null default '',
  note           text not null default '',
  updated_at     timestamptz not null default now(),
  constraint cg_gift_items_id_format check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  constraint cg_gift_items_urls check (
    (image_url = '' or image_url ~* '^https://' or image_url ~ '^assets/items/[A-Za-z0-9_.-]+$') and
    (page_url = '' or page_url ~* '^https://') and
    (sponsor_url = '' or sponsor_url ~* '^https://')
  )
);

alter table public.cg_gift_items enable row level security;

grant select on public.cg_gift_items to anon, authenticated;
grant insert, update, delete on public.cg_gift_items to authenticated;

drop policy if exists "read cg gift items"         on public.cg_gift_items;
drop policy if exists "admin insert cg gift items" on public.cg_gift_items;
drop policy if exists "admin update cg gift items" on public.cg_gift_items;
drop policy if exists "admin delete cg gift items" on public.cg_gift_items;
create policy "read cg gift items"         on public.cg_gift_items for select using (visible or public.maaiq_is_admin());
create policy "admin insert cg gift items" on public.cg_gift_items for insert to authenticated with check (public.maaiq_is_admin());
create policy "admin update cg gift items" on public.cg_gift_items for update to authenticated using (public.maaiq_is_admin()) with check (public.maaiq_is_admin());
create policy "admin delete cg gift items" on public.cg_gift_items for delete to authenticated using (public.maaiq_is_admin());

-- 品物の写真の置き場所（Supabase Storage の無料枠を使う。1枚 3MB まで、画像だけ）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cg-gift-items', 'cg-gift-items', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "admin upload cg gift item images" on storage.objects;
drop policy if exists "admin update cg gift item images" on storage.objects;
drop policy if exists "admin delete cg gift item images" on storage.objects;
create policy "admin upload cg gift item images" on storage.objects for insert to authenticated with check (bucket_id = 'cg-gift-items' and public.maaiq_is_admin());
create policy "admin update cg gift item images" on storage.objects for update to authenticated using (bucket_id = 'cg-gift-items' and public.maaiq_is_admin());
create policy "admin delete cg gift item images" on storage.objects for delete to authenticated using (bucket_id = 'cg-gift-items' and public.maaiq_is_admin());

-- 写真には、サイトに置いたファイル（assets/items/〜）も使えるようにする（すでに表を作ってある場合のため）
alter table public.cg_gift_items drop constraint if exists cg_gift_items_urls;
alter table public.cg_gift_items add constraint cg_gift_items_urls check (
  (image_url = '' or image_url ~* '^https://' or image_url ~ '^assets/items/[A-Za-z0-9_.-]+$') and
  (page_url = '' or page_url ~* '^https://') and
  (sponsor_url = '' or sponsor_url ~* '^https://')
);

-- 準備中の品物：false にすると、サイトでは白い幕と「準備中」を重ねて表示し、特設ページへは進まない
alter table public.cg_gift_items add column if not exists ready boolean not null default true;
