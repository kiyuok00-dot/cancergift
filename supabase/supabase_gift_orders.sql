-- Cancer Gift：応援ギフトのお届け先（お名前・住所など）を受け取る表
-- Supabase の SQL Editor に貼り付けて「Run」を押してください（何度実行しても壊れません）。
-- 先に supabase_lockdown.sql（maaiq_is_admin を作る）を実行しておいてください。
--
-- 書き込み：利用者サイトから、下の関数 cg_submit_order を通してだけ（1件ずつ、内容を確かめてから入れる）
-- 読む・直す・消す：運営のアカウントでログインした人だけ（運営サイト /admin/ で見る）
-- 誰でも読めるようにはしないこと。病名や診断書など、病気に関する情報はこの表に入れないこと。

create table if not exists public.cg_gift_orders (
  id          bigint generated always as identity primary key,
  order_no    text not null unique,
  name        text not null,
  kana        text not null default '',
  postal      text not null,
  address     text not null,
  phone       text not null,
  email       text not null,
  note        text not null default '',
  code        text not null default '',          -- 引き換えコード（REQUIRE_CODE のときだけ）
  status      text not null default 'new' check (status in ('new', 'shipped', 'cancelled')),
  created_at  timestamptz not null default now(),
  shipped_at  timestamptz
);
create index if not exists cg_gift_orders_created_at on public.cg_gift_orders (created_at desc);

alter table public.cg_gift_orders enable row level security;

-- 画面から直接さわれるのは運営だけ（利用者は関数を通して書き込むだけで、読めない）
revoke all on public.cg_gift_orders from anon;
grant select, update, delete on public.cg_gift_orders to authenticated;

drop policy if exists "admin read cg gift orders"   on public.cg_gift_orders;
drop policy if exists "admin update cg gift orders" on public.cg_gift_orders;
drop policy if exists "admin delete cg gift orders" on public.cg_gift_orders;
create policy "admin read cg gift orders"   on public.cg_gift_orders for select to authenticated using (public.maaiq_is_admin());
create policy "admin update cg gift orders" on public.cg_gift_orders for update to authenticated using (public.maaiq_is_admin()) with check (public.maaiq_is_admin());
create policy "admin delete cg gift orders" on public.cg_gift_orders for delete to authenticated using (public.maaiq_is_admin());

-- 利用者サイトから：お届け先を1件受け付けて、受付番号を返す
-- p_order_no は、引き換えコードを使ったときにだけ渡す（コードを使用済みにしたときの申込番号）
create or replace function public.cg_submit_order(
  p_name text, p_kana text, p_postal text, p_address text, p_phone text, p_email text, p_note text,
  p_code text default '', p_order_no text default ''
) returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_order text;
begin
  p_name := btrim(coalesce(p_name, ''));
  p_kana := btrim(coalesce(p_kana, ''));
  p_postal := btrim(coalesce(p_postal, ''));
  p_address := btrim(coalesce(p_address, ''));
  p_phone := btrim(coalesce(p_phone, ''));
  p_email := btrim(coalesce(p_email, ''));
  p_note := btrim(coalesce(p_note, ''));
  p_code := btrim(coalesce(p_code, ''));
  p_order_no := btrim(coalesce(p_order_no, ''));

  -- 画面と同じ決まりで、もう一度確かめる
  if p_name = '' or length(p_name) > 60 or length(p_kana) > 60
     or p_postal !~ '^\d{3}-\d{4}$'
     or p_address = '' or length(p_address) > 200
     or p_phone !~ '^[0-9+\-() ]{10,20}$'
     or p_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(p_email) > 120
     or length(p_note) > 300 or length(p_code) > 40 then
    raise exception 'invalid order' using errcode = '22023';
  end if;

  -- いたずらで大量に送られたときに止める（10分に30件まで）
  if (select count(*) from cg_gift_orders where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'too many orders' using errcode = '54000';
  end if;

  if p_order_no <> '' then
    -- 引き換えコードで受け付けた申込番号だけ使える（まだお届け先が入っていないもの）
    if not exists (select 1 from maaiq_codes where code = p_code and order_no = p_order_no)
       or exists (select 1 from cg_gift_orders where order_no = p_order_no) then
      raise exception 'invalid order number' using errcode = '22023';
    end if;
    v_order := p_order_no;
  else
    loop
      v_order := 'M' || to_char(now() at time zone 'Asia/Tokyo', 'YYYYMMDD') || '-' || lpad(floor(random() * 10000)::int::text, 4, '0');
      exit when not exists (select 1 from cg_gift_orders where order_no = v_order);
    end loop;
  end if;

  insert into cg_gift_orders (order_no, name, kana, postal, address, phone, email, note, code)
  values (v_order, p_name, p_kana, p_postal, p_address, p_phone, p_email, p_note, p_code);
  return v_order;
end;
$$;

revoke execute on function public.cg_submit_order(text, text, text, text, text, text, text, text, text) from public;
grant  execute on function public.cg_submit_order(text, text, text, text, text, text, text, text, text) to anon, authenticated;
