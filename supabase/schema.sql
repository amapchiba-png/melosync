-- MeloSync用 Supabase セットアップSQL
-- Supabaseの「SQL Editor」にそのまま貼り付けて「Run」を押してください。

-- 1. ライブラリ（曲一覧・プレイリスト）保存テーブル
create table if not exists public.melosync_libraries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  library_json jsonb not null default '{"version":1,"updatedAt":0,"tracks":[],"playlists":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.melosync_libraries enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.melosync_libraries to authenticated;

drop policy if exists "Users can manage own library" on public.melosync_libraries;
create policy "Users can manage own library"
  on public.melosync_libraries
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. 音楽ファイル保存バケット（プライベート）
insert into storage.buckets (id, name, public)
values ('melosync-audio', 'melosync-audio', false)
on conflict (id) do nothing;

-- 自分のフォルダ (<user_id>/*) のみ読み書き削除を許可
drop policy if exists "Users can read own audio" on storage.objects;
create policy "Users can read own audio"
  on storage.objects
  for select
  using (
    bucket_id = 'melosync-audio'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can upload own audio" on storage.objects;
create policy "Users can upload own audio"
  on storage.objects
  for insert
  with check (
    bucket_id = 'melosync-audio'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can update own audio" on storage.objects;
create policy "Users can update own audio"
  on storage.objects
  for update
  using (
    bucket_id = 'melosync-audio'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can delete own audio" on storage.objects;
create policy "Users can delete own audio"
  on storage.objects
  for delete
  using (
    bucket_id = 'melosync-audio'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
