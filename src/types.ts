export type GameId =
  | 'axolotl-gunfight'
  | 'backrooms'
  | 'level52-defense'
  | 'axolotl-big-adventure';

export type GameTrackId =
  | 'axolotl-gunfight-battle'
  | 'axolotl-gunfight-title'
  | 'backrooms-level0'
  | 'backrooms-poolrooms'
  | 'level52-defense-theme'
  | 'axolotl-adventure-overture';

export interface GamePlayRecord {
  gameId: GameId;
  playSeconds: number;
  unlockedAt?: number;
  lastPlayedAt?: number;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // seconds
  fileName: string;
  mimeType: string;
  size: number; // bytes
  accentIndex: number;
  createdAt: number;
  /** Present once synced to Google Drive */
  driveFileId?: string;
  /** Present once synced to Supabase Storage (ID+Password account) */
  supabasePath?: string;
  /** Present for unlocked GitHub game music card tracks */
  gameId?: GameId;
  gameTrackId?: GameTrackId;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  accentIndex: number;
  createdAt: number;
  updatedAt: number;
}

export interface LibraryData {
  version: number;
  updatedAt: number;
  tracks: Track[];
  playlists: Playlist[];
  gameUnlocks?: Partial<Record<GameId, GamePlayRecord>>;
}

export interface GoogleUser {
  email: string;
  name: string;
  picture?: string;
}

export interface AppUser {
  id: string;
  username: string;
  displayName: string;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type SyncState =
  | 'local'
  | 'connecting'
  | 'syncing'
  | 'synced'
  | 'error';

export type ActiveView =
  | { type: 'all' }
  | { type: 'game-cards' }
  | { type: 'playlist'; playlistId: string };
