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
