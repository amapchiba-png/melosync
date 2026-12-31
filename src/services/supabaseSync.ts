import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppUser, LibraryData } from '../types';

const SUPABASE_URL_KEY = 'melosync_supabase_url';
const SUPABASE_ANON_KEY = 'melosync_supabase_anon_key';
const TABLE_NAME = 'melosync_libraries';
const BUCKET_NAME = 'melosync-audio';

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/+(rest|auth|storage)\/v\d+.*$/i, '').replace(/\/+$/, '');
  }
}

export function getSavedSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey) {
    return { url: normalizeSupabaseUrl(envUrl), anonKey: envKey };
  }
  try {
    return {
      url: normalizeSupabaseUrl(localStorage.getItem(SUPABASE_URL_KEY) ?? ''),
      anonKey: localStorage.getItem(SUPABASE_ANON_KEY)?.trim() ?? '',
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  try {
    const url = normalizeSupabaseUrl(config.url);
    const anonKey = config.anonKey.trim();
    if (url && anonKey) {
      localStorage.setItem(SUPABASE_URL_KEY, url);
      localStorage.setItem(SUPABASE_ANON_KEY, anonKey);
    } else {
      localStorage.removeItem(SUPABASE_URL_KEY);
      localStorage.removeItem(SUPABASE_ANON_KEY);
    }
    cachedClient = null;
    cachedConfigKey = '';
  } catch {
    // ignore storage errors
  }
}

export function hasSupabaseConfig(): boolean {
  const cfg = getSavedSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey);
}

function getClient(override?: SupabaseConfig): SupabaseClient {
  const raw = override ?? getSavedSupabaseConfig();
  const cfg = { url: normalizeSupabaseUrl(raw.url), anonKey: raw.anonKey.trim() };
  if (!cfg.url || !cfg.anonKey) {
    throw new Error('SupabaseのURLとAnon Keyが設定されていません。');
  }
  const key = `${cfg.url}::${cfg.anonKey}`;
  if (!cachedClient || cachedConfigKey !== key) {
    cachedClient = createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    cachedConfigKey = key;
  }
  return cachedClient;
}

export function validateUsername(raw: string): { ok: true; clean: string } | { ok: false; error: string } {
  const clean = raw.trim().toLowerCase();
  if (clean.length < 3 || clean.length > 24) {
    return { ok: false, error: 'ユーザーIDは3〜24文字の半角英数字で入力してください。' };
  }
  if (!/^[a-z0-9_-]+$/.test(clean)) {
    return { ok: false, error: 'ユーザーIDには半角英数字・ハイフン(-)・アンダースコア(_)のみ使えます。' };
  }
  return { ok: true, clean };
}

function usernameToSyntheticEmail(username: string): string {
  return `${username.toLowerCase()}@melosync.app`;
}

function extractAppUser(user: { id: string; email?: string; user_metadata?: Record<string, unknown> }): AppUser {
  const metaUsername = typeof user.user_metadata?.username === 'string' ? user.user_metadata.username : '';
  const fromEmail = (user.email ?? '').replace(/@melosync\.(local|app)$/i, '');
  const username = metaUsername || fromEmail || 'user';
  const displayName =
    (typeof user.user_metadata?.display_name === 'string' && user.user_metadata.display_name.trim()) ||
    username;

  return {
    id: user.id,
    username,
    displayName,
  };
}

export async function restoreSupabaseSession(): Promise<AppUser | null> {
  if (!hasSupabaseConfig()) return null;
  try {
    const client = getClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return null;
    return extractAppUser(data.user);
  } catch {
    return null;
  }
}

export async function signUpWithId(
  rawUsername: string,
  password: string,
  displayName?: string
): Promise<AppUser> {
  const check = validateUsername(rawUsername);
  if (!check.ok) throw new Error(check.error);
  if (password.length < 6) {
    throw new Error('パスワードは6文字以上で入力してください。');
  }

  const client = getClient();
  const email = usernameToSyntheticEmail(check.clean);
  const nick = (displayName ?? '').trim() || check.clean;

  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: {
        username: check.clean,
        display_name: nick,
      },
    },
  });

  if (error) {
    if (/already registered/i.test(error.message)) {
      throw new Error('このユーザーIDはすでに使われています。別のIDを試すかログインしてください。');
    }
    throw new Error(`アカウント登録エラー: ${error.message}`);
  }

  if (!data.user) {
    throw new Error('アカウントを作成できませんでした。');
  }

  if (!data.session) {
    throw new Error(
      'メール確認がオンになっています。Supabaseの「Authentication → Providers → Email」で「Confirm email」をオフにしてから再度お試しください。'
    );
  }

  return extractAppUser(data.user);
}

export async function signInWithId(rawUsername: string, password: string): Promise<AppUser> {
  const check = validateUsername(rawUsername);
  if (!check.ok) throw new Error(check.error);

  const client = getClient();
  const email = usernameToSyntheticEmail(check.clean);

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (/invalid login credentials/i.test(error.message)) {
      throw new Error('ユーザーIDまたはパスワードが違います。');
    }
    throw new Error(`ログインエラー: ${error.message}`);
  }

  if (!data.user) {
    throw new Error('ログインに失敗しました。');
  }

  return extractAppUser(data.user);
}

export async function signOutSupabase(): Promise<void> {
  if (!hasSupabaseConfig()) return;
  try {
    const client = getClient();
    await client.auth.signOut();
  } catch {
    // ignore
  }
}

export async function loadSupabaseLibrary(userId: string): Promise<LibraryData | null> {
  const client = getClient();
  const { data, error } = await client
    .from(TABLE_NAME)
    .select('library_json')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`クラウドのライブラリ読み込みに失敗しました: ${error.message}`);
  }

  if (!data?.library_json) return null;
  return data.library_json as LibraryData;
}

export async function saveSupabaseLibrary(userId: string, library: LibraryData): Promise<void> {
  const client = getClient();
  const { error } = await client.from(TABLE_NAME).upsert(
    {
      user_id: userId,
      library_json: library,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(`クラウドへの保存に失敗しました: ${error.message}`);
  }
}

export async function uploadAudioToSupabase(
  userId: string,
  trackId: string,
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<string> {
  const client = getClient();
  const extMatch = fileName.match(/\.([a-zA-Z0-9]{1,8})$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'mp3';
  const storagePath = `${userId}/${trackId}.${ext}`;

  const { error } = await client.storage.from(BUCKET_NAME).upload(storagePath, blob, {
    contentType: mimeType || 'audio/mpeg',
    upsert: true,
  });

  if (error) {
    throw new Error(`音声ファイルのアップロードに失敗しました: ${error.message}`);
  }

  return storagePath;
}

export async function downloadAudioFromSupabase(storagePath: string): Promise<Blob> {
  const client = getClient();
  const { data, error } = await client.storage.from(BUCKET_NAME).download(storagePath);
  if (error || !data) {
    throw new Error(`音声ファイルのダウンロードに失敗しました: ${error?.message ?? ''}`);
  }
  return data;
}

export async function deleteAudioFromSupabase(storagePath: string): Promise<void> {
  try {
    const client = getClient();
    await client.storage.from(BUCKET_NAME).remove([storagePath]);
  } catch {
    // ignore
  }
}

export const SUPABASE_SETUP_SQL = `create table if not exists public.melosync_libraries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  library_json jsonb not null default '{"version":1,"updatedAt":0,"tracks":[],"playlists":[]}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.melosync_libraries enable row level security;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.melosync_libraries to authenticated;
drop policy if exists "Users can manage own library" on public.melosync_libraries;
create policy "Users can manage own library" on public.melosync_libraries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('melosync-audio', 'melosync-audio', false) on conflict (id) do nothing;

drop policy if exists "Users can read own audio" on storage.objects;
create policy "Users can read own audio" on storage.objects for select
  using (bucket_id = 'melosync-audio' and auth.uid()::text = (storage.foldername(name))[1]);
drop policy if exists "Users can upload own audio" on storage.objects;
create policy "Users can upload own audio" on storage.objects for insert
  with check (bucket_id = 'melosync-audio' and auth.uid()::text = (storage.foldername(name))[1]);
drop policy if exists "Users can update own audio" on storage.objects;
create policy "Users can update own audio" on storage.objects for update
  using (bucket_id = 'melosync-audio' and auth.uid()::text = (storage.foldername(name))[1]);
drop policy if exists "Users can delete own audio" on storage.objects;
create policy "Users can delete own audio" on storage.objects for delete
  using (bucket_id = 'melosync-audio' and auth.uid()::text = (storage.foldername(name))[1]);`;
