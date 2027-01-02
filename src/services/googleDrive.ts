import type { GoogleUser, LibraryData } from '../types';
import { mergeGamePlayRecords } from './gameCards';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const APP_FOLDER_NAME = 'MeloSync';
const LIBRARY_FILE_NAME = 'library.json';

const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

export const CLIENT_ID_STORAGE_KEY = 'melosync_google_client_id';

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: TokenResponse) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => TokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export function getSavedClientId(): string {
  const fromEnv = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  if (fromEnv) return fromEnv;
  try {
    return localStorage.getItem(CLIENT_ID_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveClientId(clientId: string): void {
  try {
    const trimmed = clientId.trim();
    if (trimmed) {
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function waitForGoogleScript(timeoutMs = 8000): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const start = Date.now();
    const interval = window.setInterval(() => {
      if (window.google?.accounts?.oauth2) {
        window.clearInterval(interval);
        resolve();
      } else if (Date.now() - start > timeoutMs) {
        window.clearInterval(interval);
        reject(new Error('Google認証スクリプトの読み込みに失敗しました。ネットワーク接続を確認してください。'));
      }
    }, 150);
  });
}

export async function requestGoogleAccessToken(
  clientId: string,
  prompt: '' | 'consent' | 'select_account' = 'select_account'
): Promise<{ accessToken: string; expiresAt: number }> {
  await waitForGoogleScript();

  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google Identity Servicesが利用できません。'));
      return;
    }

    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error_description || response.error || 'Google認証がキャンセルされました。'));
          return;
        }
        const expiresIn = response.expires_in ?? 3500;
        resolve({
          accessToken: response.access_token,
          expiresAt: Date.now() + expiresIn * 1000,
        });
      },
      error_callback: (err) => {
        reject(new Error(err.message || `Google認証エラー (${err.type})`));
      },
    });

    tokenClient.requestAccessToken({ prompt });
  });
}

export function revokeGoogleToken(accessToken: string): void {
  try {
    window.google?.accounts?.oauth2?.revoke(accessToken);
  } catch {
    // ignore
  }
}

export async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleUser> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Googleアカウント情報の取得に失敗しました。');
  }
  const data = (await res.json()) as { email?: string; name?: string; picture?: string };
  return {
    email: data.email ?? '',
    name: data.name ?? data.email ?? 'Googleユーザー',
    picture: data.picture,
  };
}

async function driveJsonFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Drive APIエラー (${res.status}): ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

export async function ensureAppFolder(accessToken: string): Promise<string> {
  const q = encodeURIComponent(
    `name = '${APP_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const list = await driveJsonFetch<{ files: Array<{ id: string; name: string }> }>(
    `${DRIVE_API}/files?q=${q}&fields=files(id,name)&spaces=drive`,
    accessToken
  );

  if (list.files && list.files.length > 0) {
    return list.files[0].id;
  }

  const created = await driveJsonFetch<{ id: string }>(`${DRIVE_API}/files`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: APP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  return created.id;
}

export async function loadRemoteLibrary(
  accessToken: string,
  folderId: string
): Promise<{ library: LibraryData | null; fileId: string | null }> {
  const q = encodeURIComponent(
    `name = '${LIBRARY_FILE_NAME}' and '${folderId}' in parents and trashed = false`
  );
  const list = await driveJsonFetch<{ files: Array<{ id: string }> }>(
    `${DRIVE_API}/files?q=${q}&fields=files(id)&spaces=drive`,
    accessToken
  );

  if (!list.files || list.files.length === 0) {
    return { library: null, fileId: null };
  }

  const fileId = list.files[0].id;
  const res = await fetch(`${DRIVE_API}/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`ライブラリデータの読み込みに失敗しました (${res.status})`);
  }
  const library = (await res.json()) as LibraryData;
  return { library, fileId };
}

export async function saveRemoteLibrary(
  accessToken: string,
  folderId: string,
  library: LibraryData,
  existingFileId: string | null
): Promise<string> {
  const jsonContent = JSON.stringify(library, null, 2);

  if (existingFileId) {
    const res = await fetch(`${DRIVE_UPLOAD_API}/files/${existingFileId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: jsonContent,
    });
    if (!res.ok) {
      throw new Error(`ライブラリの保存に失敗しました (${res.status})`);
    }
    return existingFileId;
  }

  const metadata = {
    name: LIBRARY_FILE_NAME,
    parents: [folderId],
    mimeType: 'application/json',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([jsonContent], { type: 'application/json' }));

  const created = await driveJsonFetch<{ id: string }>(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id`,
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );
  return created.id;
}

export function uploadAudioToDrive(
  accessToken: string,
  folderId: string,
  blob: Blob,
  fileName: string,
  mimeType: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const metadata = {
      name: fileName,
      parents: [folderId],
      mimeType: mimeType || 'audio/mpeg',
    };

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', blob, fileName);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id`);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText) as { id: string };
          resolve(data.id);
        } catch {
          reject(new Error('Google Driveからの応答を解析できませんでした。'));
        }
      } else {
        reject(new Error(`アップロードに失敗しました (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('アップロード中にネットワークエラーが発生しました。'));
    xhr.send(form);
  });
}

export async function downloadAudioFromDrive(
  accessToken: string,
  driveFileId: string
): Promise<Blob> {
  const res = await fetch(`${DRIVE_API}/files/${driveFileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`音声ファイルのダウンロードに失敗しました (${res.status})`);
  }
  return await res.blob();
}

export async function deleteDriveFile(accessToken: string, driveFileId: string): Promise<void> {
  await fetch(`${DRIVE_API}/files/${driveFileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch(() => {
    // Ignore if already deleted
  });
}

/**
 * Merges local and remote libraries so tracks/playlists created on PC and mobile don't overwrite each other.
 */
export function mergeLibraries(local: LibraryData, remote: LibraryData): LibraryData {
  // Preserve the newer library's custom track ordering
  const primary = local.updatedAt >= remote.updatedAt ? local : remote;
  const secondary = local.updatedAt >= remote.updatedAt ? remote : local;

  const trackMap = new Map<string, LibraryData['tracks'][number]>();
  for (const t of primary.tracks) {
    trackMap.set(t.id, t);
  }
  for (const t of secondary.tracks) {
    const existing = trackMap.get(t.id);
    if (!existing) {
      trackMap.set(t.id, t);
    } else {
      trackMap.set(t.id, {
        ...existing,
        driveFileId: existing.driveFileId || t.driveFileId,
        supabasePath: existing.supabasePath || t.supabasePath,
      });
    }
  }

  const playlistMap = new Map<string, LibraryData['playlists'][number]>();
  for (const p of remote.playlists) {
    playlistMap.set(p.id, p);
  }
  for (const p of local.playlists) {
    const existing = playlistMap.get(p.id);
    if (!existing || p.updatedAt > existing.updatedAt) {
      playlistMap.set(p.id, p);
    }
  }

  return {
    version: 1,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt, Date.now()),
    tracks: Array.from(trackMap.values()),
    playlists: Array.from(playlistMap.values()).sort((a, b) => a.createdAt - b.createdAt),
    gameUnlocks: mergeGamePlayRecords(local.gameUnlocks, remote.gameUnlocks),
  };
}
