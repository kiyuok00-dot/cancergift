-- 日常・家事の補助（割引サービス）を、会員企業の社員だけが使えるようにするしくみ
-- Supabase の SQL Editor に貼り付けて「Run」を押してください（何度実行しても壊れません）。
-- 先に supabase_accounts_codes.sql・supabase_lockdown.sql・supabase_cancergift.sql を実行しておいてください。
--
-- しくみ
--   ・会員企業（maaiq_companies）ごとに「会員キー」（CG-XXXX-XXXX）を1つ持たせる。社員みんなで同じキーを使う
--     （ギフト交換キーとちがい、何回でも使える）。運営サイトで確認・作り直しができる
--   ・家事サービスの「割引の内容・使い方・リンク」は、誰でも読める cg_settings には置かず、
--     cg_private_settings に置く。ここは運営だけが読み書きでき、利用者は正しい会員キーを入れたときだけ
--     cg_member_housework() から受け取れる
--   ・入力ミスが続くと 15 分間止まる（ギフト交換キーと同じ数え方）

-- ───────── 会員キー ─────────

-- 推測されにくい会員キーを作る（CG-XXXX-XXXX。見まちがえやすい 0 O 1 I L は使わない）
create or replace function public.cg_new_member_key()
returns text language sql volatile set search_path = public as $$
  select 'CG-' || substr(maaiq_new_code(), 7);
$$;

alter table public.maaiq_companies add column if not exists member_key text;
update public.maaiq_companies set member_key = public.cg_new_member_key() where member_key is null;
alter table public.maaiq_companies alter column member_key set default public.cg_new_member_key();
alter table public.maaiq_companies alter column member_key set not null;
create unique index if not exists maaiq_companies_member_key_idx on public.maaiq_companies (member_key);

-- ───────── 会員だけに見せる設定 ─────────

create table if not exists public.cg_private_settings (
  key    text primary key,
  value  text not null
);
alter table public.cg_private_settings enable row level security;

revoke all on public.cg_private_settings from anon;
grant select, insert, update on public.cg_private_settings to authenticated;

drop policy if exists "admin read cg private settings"   on public.cg_private_settings;
drop policy if exists "admin insert cg private settings" on public.cg_private_settings;
drop policy if exists "admin update cg private settings" on public.cg_private_settings;
create policy "admin read cg private settings"   on public.cg_private_settings for select to authenticated using (public.maaiq_is_admin());
create policy "admin insert cg private settings" on public.cg_private_settings for insert to authenticated with check (public.maaiq_is_admin());
create policy "admin update cg private settings" on public.cg_private_settings for update to authenticated using (public.maaiq_is_admin()) with check (public.maaiq_is_admin());

-- これまで誰でも読める場所にあった「割引の内容・使い方・リンク」を、会員だけの場所へ移す
do $$
declare
  v_list    jsonb;
  v_details jsonb := '{}'::jsonb;
  v_item    jsonb;
begin
  select value::jsonb into v_list from public.cg_settings where key = 'housework_services';
  if v_list is null or jsonb_typeof(v_list) <> 'array' then
    return;
  end if;
  if not exists (select 1 from public.cg_private_settings where key = 'housework_details') then
    for v_item in select * from jsonb_array_elements(v_list) loop
      v_details := v_details || jsonb_build_object(v_item->>'id', jsonb_build_object(
        'discount', coalesce(v_item->>'discount', ''),
        'how_to',   coalesce(v_item->>'how_to', ''),
        'link_url', coalesce(v_item->>'link_url', '')));
    end loop;
    insert into public.cg_private_settings (key, value) values ('housework_details', v_details::text);
  end if;
  update public.cg_settings
     set value = (select coalesce(jsonb_agg(e - 'discount' - 'how_to' - 'link_url'), '[]'::jsonb)::text
                    from jsonb_array_elements(v_list) e)
   where key = 'housework_services';
end;
$$;

-- ───────── 利用者：会員キーを確かめて、割引の内容を受け取る ─────────
-- 返すもの：{ "status": "ok", "details": {...} } ／ { "status": "not_found" } ／ { "status": "locked" }
-- どの会社のキーかは返さない（利用者の画面に会社名を出さないため）
create or replace function public.cg_member_housework(p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_client  text := maaiq_client_key();
  v_key     text := upper(btrim(coalesce(p_key, '')));
  v_details text;
begin
  if maaiq_is_locked(v_client) then
    return jsonb_build_object('status', 'locked');
  end if;
  if v_key = '' or not exists (select 1 from maaiq_companies where member_key = v_key) then
    perform maaiq_record_miss(v_client);
    return jsonb_build_object('status', 'not_found');
  end if;
  select value into v_details from cg_private_settings where key = 'housework_details';
  return jsonb_build_object('status', 'ok', 'details', coalesce(v_details, '{}')::jsonb);
end;
$$;

-- ───────── 運営：会員キーの一覧と作り直し ─────────

create or replace function public.cg_admin_list_member_keys()
returns table (company_id uuid, member_key text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform maaiq_assert_admin();
  return query select c.id, c.member_key from maaiq_companies c order by c.created_at;
end;
$$;

-- キーが会員以外に広まってしまったときなどに使う。古いキーはすぐに使えなくなる
create or replace function public.cg_admin_reset_member_key(p_company_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_new text;
begin
  perform maaiq_assert_admin();
  update maaiq_companies set member_key = cg_new_member_key() where id = p_company_id returning member_key into v_new;
  return v_new;
end;
$$;

-- ───────── 実行できる人 ─────────

revoke execute on function public.cg_new_member_key()              from public, anon, authenticated;
revoke execute on function public.cg_member_housework(text)        from public, anon, authenticated;
revoke execute on function public.cg_admin_list_member_keys()      from public, anon, authenticated;
revoke execute on function public.cg_admin_reset_member_key(uuid)  from public, anon, authenticated;
grant  execute on function public.cg_member_housework(text)        to anon, authenticated;
grant  execute on function public.cg_admin_list_member_keys()      to authenticated;
grant  execute on function public.cg_admin_reset_member_key(uuid)  to authenticated;
