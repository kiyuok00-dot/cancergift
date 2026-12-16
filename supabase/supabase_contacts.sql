-- Cancer Gift：「運営について」ページのお問い合わせを受け取る表
-- Supabase の SQL Editor に貼り付けて「Run」を押してください（何度実行しても壊れません）。
-- 先に supabase_lockdown.sql（maaiq_is_admin を作る）を実行しておいてください。
--
-- 書き込み：利用者サイトから、下の関数 cg_submit_contact を通してだけ（1件ずつ、内容を確かめてから入れる）
-- 読む・直す・消す：運営のアカウントでログインした人だけ（運営サイト /admin/contacts.html で見る）
-- 誰でも読めるようにはしないこと。

create table if not exists public.cg_contacts (
  id          bigint generated always as identity primary key,
  name        text not null,
  email       text not null,
  message     text not null,
  status      text not null default 'new' check (status in ('new', 'done')),
  created_at  timestamptz not null default now(),
  done_at     timestamptz
);
create index if not exists cg_contacts_created_at on public.cg_contacts (created_at desc);

alter table public.cg_contacts enable row level security;

-- 画面から直接さわれるのは運営だけ（利用者は関数を通して書き込むだけで、読めない）
revoke all on public.cg_contacts from anon;
grant select, update, delete on public.cg_contacts to authenticated;

drop policy if exists "admin read cg contacts"   on public.cg_contacts;
drop policy if exists "admin update cg contacts" on public.cg_contacts;
drop policy if exists "admin delete cg contacts" on public.cg_contacts;
create policy "admin read cg contacts"   on public.cg_contacts for select to authenticated using (public.maaiq_is_admin());
create policy "admin update cg contacts" on public.cg_contacts for update to authenticated using (public.maaiq_is_admin()) with check (public.maaiq_is_admin());
create policy "admin delete cg contacts" on public.cg_contacts for delete to authenticated using (public.maaiq_is_admin());

-- 利用者サイトから：お問い合わせを1件受け付ける
create or replace function public.cg_submit_contact(p_name text, p_email text, p_message text)
returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  p_name := btrim(coalesce(p_name, ''));
  p_email := btrim(coalesce(p_email, ''));
  p_message := btrim(coalesce(p_message, ''));

  -- 画面と同じ決まりで、もう一度確かめる
  if p_name = '' or length(p_name) > 60
     or p_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(p_email) > 120
     or p_message = '' or length(p_message) > 1500 then
    raise exception 'invalid contact' using errcode = '22023';
  end if;

  -- いたずらで大量に送られたときに止める（10分に20件まで）
  if (select count(*) from cg_contacts where created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'too many contacts' using errcode = '54000';
  end if;

  insert into cg_contacts (name, email, message) values (p_name, p_email, p_message);
  return true;
end;
$$;

revoke execute on function public.cg_submit_contact(text, text, text) from public;
grant  execute on function public.cg_submit_contact(text, text, text) to anon, authenticated;
