-- 麺歴 サーバーの設計（Supabase / PostgreSQL）
-- プロジェクト：menreki（東京 ap-northeast-1、無料プラン）。2026-12-18 にこの内容で作成（migration: records_sync_v1）
--
-- 記録の同期だけを受け持つ、最初の版です。
--   ・records：お店（shop）・一杯（bowl）・設定（meta）を、ユーザーごとに1件1行で保存する
--   ・写真：Storage の bowl-img バケットに「ユーザーID/記録ID_写真の印.jpg」で保存する
--   ・見られるのは本人だけ（行単位のセキュリティ＝RLS）。ほかの人の記録は読めない
-- ランキングなど、ほかの人と共有するしくみは、まだここにはありません。
-- 何度流しても同じ結果になるように書いています。

-- ---------- 記録 ----------
create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('shop', 'bowl', 'meta')),
  id         text        not null check (char_length(id) between 1 and 60),
  data       jsonb,
  deleted    boolean     not null default false,
  up         bigint      not null,                              -- 端末で最後に直した時刻（ミリ秒）。新しいほうを残す
  updated_at timestamptz not null default clock_timestamp(),   -- サーバーに届いた時刻。差分を受け取る目印
  primary key (user_id, kind, id),
  constraint records_data_size check (data is null or pg_column_size(data) <= 131072)
);

create index if not exists records_user_updated on public.records (user_id, updated_at);

create or replace function public.records_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end
$$;

drop trigger if exists records_touch on public.records;
create trigger records_touch
before insert or update on public.records
for each row execute function public.records_touch();

alter table public.records enable row level security;

drop policy if exists "records: own select" on public.records;
drop policy if exists "records: own insert" on public.records;
drop policy if exists "records: own update" on public.records;
drop policy if exists "records: own delete" on public.records;
create policy "records: own select" on public.records
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "records: own insert" on public.records
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "records: own update" on public.records
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "records: own delete" on public.records
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.records from anon;
grant select, insert, update, delete on public.records to authenticated;

-- まとめて送る。サーバーのほうが新しい記録（ほかの端末で直したもの）は上書きしない
create or replace function public.push_records(rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 200 then
    raise exception 'rows must be an array of at most 200 items';
  end if;
  insert into public.records as r (user_id, kind, id, data, deleted, up)
  select auth.uid(),
         x.kind,
         x.id,
         case when coalesce(x.deleted, false) then null else x.data end,
         coalesce(x.deleted, false),
         x.up
  from jsonb_to_recordset(rows) as x (kind text, id text, data jsonb, deleted boolean, up bigint)
  on conflict (user_id, kind, id) do update
    set data = excluded.data, deleted = excluded.deleted, up = excluded.up
    where r.up <= excluded.up;
  get diagnostics n = row_count;
  return n;
end
$$;

revoke execute on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

-- 本人がアカウントを消す。記録の行も一緒に消える（写真はアプリが先に消す）
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  delete from public.records where user_id = uid;
  delete from auth.users where id = uid;
end
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- 写真 ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bowl-img', 'bowl-img', false, 524288, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "bowl-img: own select" on storage.objects;
drop policy if exists "bowl-img: own insert" on storage.objects;
drop policy if exists "bowl-img: own update" on storage.objects;
drop policy if exists "bowl-img: own delete" on storage.objects;
create policy "bowl-img: own select" on storage.objects
  for select to authenticated
  using (bucket_id = 'bowl-img' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bowl-img: own insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bowl-img' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bowl-img: own update" on storage.objects
  for update to authenticated
  using (bucket_id = 'bowl-img' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'bowl-img' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bowl-img: own delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'bowl-img' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- プロフィール（ほかの人に見える顔：あだ名・どんぶり・称号） ----------
-- 2026-12-19 追加（migration: profiles_v1）。
-- 今は本人しか読めない。表には直接さわらせず、下の関数（save_profile / my_profile / delete_profile）だけで読み書きする。
-- ランキングを作るときに、参加（joined）を選んだ人の分だけを出す関数を足す。そのとき称号も記録から計算し直して確かめる。
create table if not exists public.profiles (
  user_id    uuid        primary key references auth.users (id) on delete cascade,
  nick       text        not null check (char_length(nick) between 2 and 12),
  nick_key   text        not null,                 -- 同じあだ名かを比べる形（全角半角・大文字小文字・空白をそろえたもの）
  nick_no    integer     not null check (nick_no >= 1),   -- そのあだ名の「何代目」か
  title_k    text,                                 -- 見せる称号の印（sh100 など）
  title      text,                                 -- 見せる称号の名前
  rim        smallint    not null default 0 check (rim between 0 and 6),   -- どんぶりの縁（称号の格）
  av         text,                                 -- どんぶりの中の写真の印（avatar/ユーザーID/印.jpg）。なしは絵のどんぶり
  joined     boolean     not null default false,   -- ランキングに参加するか（最初は参加しない）
  updated_at timestamptz not null default now()
);
create index if not exists profiles_nick_key on public.profiles (nick_key);

-- あだ名ごとに、これまで何人が名乗ったか。番号は使い回さない
create table if not exists public.nick_seq (
  nick_key text    primary key,
  last_no  integer not null
);

alter table public.profiles enable row level security;
alter table public.nick_seq enable row level security;
revoke all on public.profiles from anon, authenticated;
revoke all on public.nick_seq from anon, authenticated;

create or replace function public.my_profile()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object('nick', p.nick, 'no', p.nick_no, 'of', coalesce(s.last_no, p.nick_no),
                           'title_k', p.title_k, 'title', p.title, 'rim', p.rim, 'av', p.av, 'joined', p.joined)
  from public.profiles p
  left join public.nick_seq s on s.nick_key = p.nick_key
  where p.user_id = (select auth.uid())
$$;

-- だめなときは nick_len / nick_chars / nick_reserved / prof_bad のどれかで止める
create or replace function public.save_profile(p_nick text, p_title_k text, p_title text, p_rim integer, p_av text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  n   text;
  k   text;
  old_key text;
  old_no  integer;
  num integer;
  bad constant text := '(麺歴|めんれき|メンレキ|menreki|運営|公式|管理|admin|official|staff|support|supabase|google|ちんこ|チンコ|ちんぽ|チンポ|まんこ|マンコ|sex|fuck|死ね|殺す)';
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  n := regexp_replace(btrim(normalize(coalesce(p_nick, ''), NFKC)), '\s+', ' ', 'g');
  if char_length(n) < 2 or char_length(n) > 12 then
    raise exception 'nick_len' using errcode = '22023';
  end if;
  if n ~ '[[:cntrl:]]' or n ~ '[\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF<>@/\\]' then
    raise exception 'nick_chars' using errcode = '22023';
  end if;
  k := lower(replace(n, ' ', ''));
  -- 運営や公式と見まちがう名前と、ひどい言葉（ランキングを作るときに、通報のしくみと一緒に見直す）
  if k ~ bad then
    raise exception 'nick_reserved' using errcode = '22023';
  end if;
  if p_rim is null or p_rim < 0 or p_rim > 6
     or char_length(coalesce(p_title, '')) > 40 or lower(coalesce(p_title, '')) ~ bad
     or (p_title_k is not null and p_title_k !~ '^(sh[0-9]+|pf[0-9]+|st.{1,20}[0-9]+|all10|crown3)$')
     or (p_av is not null and p_av !~ '^[a-z0-9]{1,20}$') then
    raise exception 'prof_bad' using errcode = '22023';
  end if;

  select nick_key, nick_no into old_key, old_no from public.profiles where user_id = uid for update;
  if old_key = k then
    num := old_no;
  else
    insert into public.nick_seq as s (nick_key, last_no) values (k, 1)
      on conflict (nick_key) do update set last_no = s.last_no + 1
      returning last_no into num;
  end if;

  insert into public.profiles (user_id, nick, nick_key, nick_no, title_k, title, rim, av, updated_at)
  values (uid, n, k, num, p_title_k, nullif(p_title, ''), p_rim, p_av, now())
  on conflict (user_id) do update
    set nick = excluded.nick, nick_key = excluded.nick_key, nick_no = excluded.nick_no,
        title_k = excluded.title_k, title = excluded.title, rim = excluded.rim, av = excluded.av,
        updated_at = excluded.updated_at;
  return public.my_profile();
end
$$;

create or replace function public.delete_profile()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.profiles where user_id = (select auth.uid());
$$;

revoke execute on function public.my_profile() from public, anon;
revoke execute on function public.save_profile(text, text, text, integer, text) from public, anon;
revoke execute on function public.delete_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.save_profile(text, text, text, integer, text) to authenticated;
grant execute on function public.delete_profile() to authenticated;

-- どんぶりの中の写真：avatar バケットに「ユーザーID/印.jpg」。今は本人しか読めない
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatar', 'avatar', false, 131072, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatar: own select" on storage.objects;
drop policy if exists "avatar: own insert" on storage.objects;
drop policy if exists "avatar: own update" on storage.objects;
drop policy if exists "avatar: own delete" on storage.objects;
create policy "avatar: own select" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatar' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar: own insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatar' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar: own update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatar' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatar' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar: own delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatar' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- アカウントを消すと（delete_my_account）、auth.users から消えるので、プロフィールも一緒に消える。写真はアプリが先に消す


-- ========== 動いているかの返事（ping_v1） ==========
-- 返事だけをする窓口。記録には触らない。.github/workflows/keep-awake.yml が毎日使う
create or replace function public.ping()
returns text
language sql
volatile
security invoker
set search_path = ''
as $$
  select 'ok'::text;
$$;
revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;


-- ========== 閉店したお店のお知らせ（shop_reports_v1） ==========
-- 記録の画面の「閉店したお店を知らせる」で、ログイン中の人が送る。お店の一覧（shops/）を作り直すときに使う。
-- 送った内容は、送った本人もほかの人も読めない（運営だけが見る）。アカウントを消すと一緒に消える
create table if not exists public.shop_reports (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  shop_id    text        not null check (shop_id ~ '^((node|way|relation)/[0-9]{1,15}|ov/[0-9a-f]{12})$'),
  name       text        not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  primary key (user_id, shop_id)
);
alter table public.shop_reports enable row level security;
revoke all on public.shop_reports from anon, authenticated;

create or replace function public.report_shop(p_id text, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if (select count(*) from public.shop_reports where user_id = uid) >= 300 then
    raise exception 'too many reports';
  end if;
  insert into public.shop_reports (user_id, shop_id, name)
  values (uid, p_id, left(btrim(p_name), 60))
  on conflict (user_id, shop_id) do nothing;
end
$$;
revoke execute on function public.report_shop(text, text) from public, anon;
grant execute on function public.report_shop(text, text) to authenticated;
