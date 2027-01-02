import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Edit3,
  Gamepad2,
  ListMusic,
  Menu,
  Music,
  Play,
  RefreshCw,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ActiveView,
  AppUser,
  GameId,
  GamePlayRecord,
  GameTrackId,
  GoogleUser,
  LibraryData,
  Playlist,
  SyncState,
  Track,
} from './types';
import {
  deleteAudioBlob,
  EMPTY_LIBRARY,
  getAudioBlob,
  loadLocalLibrary,
  saveAudioBlob,
  saveLocalLibrary,
} from './services/localDb';
import {
  deleteDriveFile,
  ensureAppFolder,
  fetchGoogleUserInfo,
  getSavedClientId,
  loadRemoteLibrary,
  mergeLibraries,
  requestGoogleAccessToken,
  revokeGoogleToken,
  saveClientId,
  saveRemoteLibrary,
  uploadAudioToDrive,
} from './services/googleDrive';
import {
  deleteAudioFromSupabase,
  getSavedSupabaseConfig,
  loadSupabaseLibrary,
  restoreSupabaseSession,
  saveSupabaseConfig,
  saveSupabaseLibrary,
  signInWithId,
  signOutSupabase,
  signUpWithId,
  uploadAudioToSupabase,
  type SupabaseConfig,
} from './services/supabaseSync';
import { extractAudioMetadata } from './utils/audioMetadata';
import { ART_GRADIENTS, formatTime, generateId, hashToAccentIndex } from './utils/format';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useAppUpdate } from './hooks/useAppUpdate';
import { Sidebar } from './components/Sidebar';
import { TrackList } from './components/TrackList';
import { PlayerBar } from './components/PlayerBar';
import { GameCardsView } from './components/GameCardsView';
import {
  buildTrackFromGameCard,
  GAME_CARDS,
  GAME_CARDS_STORAGE_KEY,
  getGameTrackId,
  isGameUnlocked,
  loadGamePlayRecordsFromStorage,
  mergeGamePlayRecords,
  saveGamePlayRecordsToStorage,
  type GameCardDef,
} from './services/gameCards';
import {
  AccountAuthModal,
  GoogleSettingsModal,
  InstallGuideModal,
  PlaylistModal,
} from './components/Modals';

interface Toast {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export default function App() {
  const [library, setLibrary] = useState<LibraryData>(EMPTY_LIBRARY);
  const [gameRecords, setGameRecords] = useState<Partial<Record<GameId, GamePlayRecord>>>(() =>
    loadGamePlayRecordsFromStorage()
  );
  const [isLoaded, setIsLoaded] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>({ type: 'all' });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Supabase ID+Password Account state (Under-13 friendly, no email required)
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() =>
    getSavedSupabaseConfig()
  );
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);

  // Google Drive Auth & Sync state
  const [clientId, setClientId] = useState<string>(() => getSavedClientId());
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<GoogleUser | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const driveFolderIdRef = useRef<string | null>(null);
  const remoteLibraryFileIdRef = useRef<string | null>(null);

  // Upload progress & Toasts
  const [uploadStatus, setUploadStatus] = useState<{ label: string; percent: number } | null>(
    null
  );
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Modals
  const [playlistModal, setPlaylistModal] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    playlist?: Playlist;
    addTrackId?: string;
  }>({ isOpen: false, mode: 'create' });
  const [isGoogleSettingsOpen, setIsGoogleSettingsOpen] = useState(false);
  const [isAccountAuthOpen, setIsAccountAuthOpen] = useState(false);
  const [isInstallGuideOpen, setIsInstallGuideOpen] = useState(false);
  const pwa = usePwaInstall();
  const appUpdate = useAppUpdate();

  const handleInstallApp = useCallback(async () => {
    if (pwa.canPromptNative) {
      const accepted = await pwa.promptInstall();
      if (accepted) return;
    }
    setIsInstallGuideOpen(true);
  }, [pwa]);

  const pushToast = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = generateId();
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(
      () => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      },
      tone === 'error' ? 9500 : 4200
    );
  }, []);

  // Full sync with Supabase (ID+Password account)
  const runSupabaseSync = useCallback(
    async (user: AppUser, currentLib: LibraryData) => {
      setSyncState('syncing');
      setSyncError(null);
      try {
        const remoteLib = await loadSupabaseLibrary(user.id);
        let merged = remoteLib ? mergeLibraries(currentLib, remoteLib) : { ...currentLib };

        // Upload any local tracks that don't yet have a supabasePath (skip synthesized game card tracks)
        const unsynced = merged.tracks.filter((t) => !t.supabasePath && !t.gameTrackId);
        if (unsynced.length > 0) {
          for (let i = 0; i < unsynced.length; i++) {
            const track = unsynced[i];
            const blob = await getAudioBlob(track.id);
            if (!blob) continue;

            setUploadStatus({
              label: `クラウドへ同期中 (${i + 1}/${unsynced.length}): ${track.title}`,
              percent: Math.round(((i + 0.5) / unsynced.length) * 100),
            });

            const storagePath = await uploadAudioToSupabase(
              user.id,
              track.id,
              blob,
              track.fileName,
              track.mimeType
            );

            merged = {
              ...merged,
              tracks: merged.tracks.map((t) =>
                t.id === track.id ? { ...t, supabasePath: storagePath } : t
              ),
            };
          }
          setUploadStatus(null);
        }

        await saveSupabaseLibrary(user.id, merged);
        const mergedGameRecords = mergeGamePlayRecords(
          loadGamePlayRecordsFromStorage(),
          merged.gameUnlocks
        );
        saveGamePlayRecordsToStorage(mergedGameRecords);
        setGameRecords(mergedGameRecords);
        setLibrary(merged);
        await saveLocalLibrary(merged);
        setSyncState('synced');
        setSyncError(null);
        pushToast('クラウドと同期しました！', 'success');
      } catch (err) {
        setUploadStatus(null);
        setSyncState('error');
        const msg = err instanceof Error ? err.message : 'クラウド同期に失敗しました。';
        setSyncError(msg);
        pushToast(msg, 'error');
      }
    },
    [pushToast]
  );

  // Load local library & restore Supabase session on mount
  useEffect(() => {
    let active = true;
    loadLocalLibrary()
      .then(async (data) => {
        if (!active) return;
        setLibrary(data);
        setIsLoaded(true);

        const restored = await restoreSupabaseSession();
        if (active && restored) {
          setAppUser(restored);
          void runSupabaseSync(restored, data);
        }
      })
      .catch(() => {
        if (active) setIsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [runSupabaseSync]);

  // Persist to IndexedDB & push to active cloud (Supabase or Google Drive)
  const persistLibrary = useCallback(
    async (next: LibraryData, syncToCloud = true) => {
      const updated: LibraryData = { ...next, updatedAt: Date.now() };
      setLibrary(updated);
      await saveLocalLibrary(updated);

      if (syncToCloud && appUser) {
        try {
          setSyncState('syncing');
          await saveSupabaseLibrary(appUser.id, updated);
          setSyncState('synced');
        } catch (err) {
          setSyncState('error');
          pushToast(
            err instanceof Error ? err.message : 'クラウドへの保存に失敗しました。',
            'error'
          );
        }
      } else if (syncToCloud && accessToken && driveFolderIdRef.current) {
        try {
          setSyncState('syncing');
          const fileId = await saveRemoteLibrary(
            accessToken,
            driveFolderIdRef.current,
            updated,
            remoteLibraryFileIdRef.current
          );
          remoteLibraryFileIdRef.current = fileId;
          setSyncState('synced');
        } catch (err) {
          setSyncState('error');
          pushToast(
            err instanceof Error ? err.message : 'Googleドライブへの保存に失敗しました。',
            'error'
          );
        }
      }
    },
    [accessToken, appUser, pushToast]
  );

  // Full sync with Google Drive
  const runFullSync = useCallback(
    async (token: string, currentLib: LibraryData) => {
      setSyncState('syncing');
      try {
        const folderId = driveFolderIdRef.current ?? (await ensureAppFolder(token));
        driveFolderIdRef.current = folderId;

        const { library: remoteLib, fileId } = await loadRemoteLibrary(token, folderId);
        remoteLibraryFileIdRef.current = fileId;

        let merged = remoteLib ? mergeLibraries(currentLib, remoteLib) : { ...currentLib };

        // Upload any local tracks that don't yet have a driveFileId (skip synthesized game card tracks)
        const unsynced = merged.tracks.filter((t) => !t.driveFileId && !t.gameTrackId);
        if (unsynced.length > 0) {
          for (let i = 0; i < unsynced.length; i++) {
            const track = unsynced[i];
            const blob = await getAudioBlob(track.id);
            if (!blob) continue;

            setUploadStatus({
              label: `Googleドライブへ同期中 (${i + 1}/${unsynced.length}): ${track.title}`,
              percent: 0,
            });

            const driveFileId = await uploadAudioToDrive(
              token,
              folderId,
              blob,
              track.fileName,
              track.mimeType,
              (percent) =>
                setUploadStatus({
                  label: `Googleドライブへ同期中 (${i + 1}/${unsynced.length}): ${track.title}`,
                  percent,
                })
            );

            merged = {
              ...merged,
              tracks: merged.tracks.map((t) =>
                t.id === track.id ? { ...t, driveFileId } : t
              ),
            };
          }
          setUploadStatus(null);
        }

        const savedFileId = await saveRemoteLibrary(
          token,
          folderId,
          merged,
          remoteLibraryFileIdRef.current
        );
        remoteLibraryFileIdRef.current = savedFileId;

        const mergedGameRecords = mergeGamePlayRecords(
          loadGamePlayRecordsFromStorage(),
          merged.gameUnlocks
        );
        saveGamePlayRecordsToStorage(mergedGameRecords);
        setGameRecords(mergedGameRecords);
        setLibrary(merged);
        await saveLocalLibrary(merged);
        setSyncState('synced');
        pushToast('Googleドライブと同期しました！', 'success');
      } catch (err) {
        setUploadStatus(null);
        setSyncState('error');
        pushToast(
          err instanceof Error ? err.message : 'Googleドライブ同期に失敗しました。',
          'error'
        );
      }
    },
    [pushToast]
  );

  const handleGoogleLogin = useCallback(
    async (overrideClientId?: string) => {
      const targetClientId = (overrideClientId ?? clientId).trim();
      if (!targetClientId) {
        setIsGoogleSettingsOpen(true);
        return;
      }

      setSyncState('connecting');
      try {
        const { accessToken: token } = await requestGoogleAccessToken(targetClientId);
        const user = await fetchGoogleUserInfo(token);
        setAccessToken(token);
        setGoogleUser(user);
        await runFullSync(token, library);
      } catch (err) {
        setSyncState('local');
        pushToast(
          err instanceof Error ? err.message : 'Googleログインに失敗しました。',
          'error'
        );
      }
    },
    [clientId, library, pushToast, runFullSync]
  );

  const handleSaveSupabaseConfig = useCallback((cfg: SupabaseConfig) => {
    setSupabaseConfig(cfg);
    saveSupabaseConfig(cfg);
    pushToast('クラウド接続設定を保存しました。', 'success');
  }, [pushToast]);

  const handleAccountSignUp = useCallback(
    async (username: string, password: string, displayName: string) => {
      setIsAuthBusy(true);
      setSyncState('connecting');
      try {
        const user = await signUpWithId(username, password, displayName);
        setAppUser(user);
        setGoogleUser(null);
        setAccessToken(null);
        await runSupabaseSync(user, library);
      } catch (err) {
        setSyncState('local');
        throw err;
      } finally {
        setIsAuthBusy(false);
      }
    },
    [library, runSupabaseSync]
  );

  const handleAccountSignIn = useCallback(
    async (username: string, password: string) => {
      setIsAuthBusy(true);
      setSyncState('connecting');
      try {
        const user = await signInWithId(username, password);
        setAppUser(user);
        setGoogleUser(null);
        setAccessToken(null);
        await runSupabaseSync(user, library);
      } catch (err) {
        setSyncState('local');
        throw err;
      } finally {
        setIsAuthBusy(false);
      }
    },
    [library, runSupabaseSync]
  );

  const handleLogout = useCallback(() => {
    if (appUser) {
      void signOutSupabase();
      setAppUser(null);
      setSyncState('local');
      pushToast('ログアウトしました。', 'info');
      return;
    }
    if (accessToken) {
      revokeGoogleToken(accessToken);
    }
    setAccessToken(null);
    setGoogleUser(null);
    driveFolderIdRef.current = null;
    remoteLibraryFileIdRef.current = null;
    setSyncState('local');
    pushToast('Googleアカウントからログアウトしました。', 'info');
  }, [accessToken, appUser, pushToast]);

  const handleSaveClientIdAndConnect = useCallback(
    (newClientId: string) => {
      setClientId(newClientId);
      saveClientId(newClientId);
      void handleGoogleLogin(newClientId);
    },
    [handleGoogleLogin]
  );

  // Lookup maps
  const tracksById = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of library.tracks) map.set(t.id, t);
    return map;
  }, [library.tracks]);

  const activePlaylist = useMemo(() => {
    if (activeView.type !== 'playlist') return null;
    return library.playlists.find((p) => p.id === activeView.playlistId) ?? null;
  }, [activeView, library.playlists]);

  const visibleTracks = useMemo(() => {
    if (!activePlaylist) return library.tracks;
    return activePlaylist.trackIds
      .map((id) => tracksById.get(id))
      .filter((t): t is Track => Boolean(t));
  }, [activePlaylist, library.tracks, tracksById]);

  const totalDuration = useMemo(
    () => visibleTracks.reduce((sum, t) => sum + (t.duration || 0), 0),
    [visibleTracks]
  );

  // Audio player hook
  const player = useAudioPlayer({
    tracksById,
    accessToken,
    hasAppAccount: Boolean(appUser),
    onError: (msg) => pushToast(msg, 'error'),
  });

  // Keep a ref to latest library for storage/focus sync handlers
  const libraryRef = useRef(library);
  libraryRef.current = library;

  // Sync game playtime records from shared localStorage & unlock music card tracks
  const syncGameCards = useCallback(
    async (notifyNewUnlocks = true) => {
      const currentLib = libraryRef.current;
      const storageRecords = loadGamePlayRecordsFromStorage();
      const mergedRecords = mergeGamePlayRecords(storageRecords, currentLib.gameUnlocks);
      saveGamePlayRecordsToStorage(mergedRecords);
      setGameRecords(mergedRecords);

      const existingIds = new Set(currentLib.tracks.map((t) => t.id));
      const newlyUnlockedCardNames: string[] = [];
      const tracksToAdd: Track[] = [];

      for (const card of GAME_CARDS) {
        const rec = mergedRecords[card.id];
        if (!isGameUnlocked(rec)) continue;

        let addedForCard = false;
        const unlockedAt = rec?.unlockedAt ?? Date.now();
        for (const trDef of card.tracks) {
          const fullId = getGameTrackId(trDef.gameTrackId);
          if (!existingIds.has(fullId)) {
            tracksToAdd.push(buildTrackFromGameCard(card, trDef, unlockedAt));
            existingIds.add(fullId);
            addedForCard = true;
          }
        }
        if (addedForCard) {
          newlyUnlockedCardNames.push(card.name);
        }
      }

      const recordsChanged =
        JSON.stringify(mergedRecords) !== JSON.stringify(currentLib.gameUnlocks ?? {});

      if (tracksToAdd.length > 0 || recordsChanged) {
        await persistLibrary({
          ...currentLib,
          tracks: [...tracksToAdd, ...currentLib.tracks],
          gameUnlocks: mergedRecords,
        });
      }

      if (notifyNewUnlocks && newlyUnlockedCardNames.length > 0) {
        pushToast(
          `🎵 音楽カード解放！${newlyUnlockedCardNames.join(' / ')} の曲がMeloSyncに追加されました！`,
          'success'
        );
      }
    },
    [persistLibrary, pushToast]
  );

  // Sync game cards after initial library load, and whenever returning from a game tab
  useEffect(() => {
    if (!isLoaded) return;
    void syncGameCards(true);

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === GAME_CARDS_STORAGE_KEY) {
        void syncGameCards(true);
      }
    };
    const handleFocus = () => {
      void syncGameCards(true);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncGameCards(true);
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isLoaded, syncGameCards]);

  const unlockedGameCardsCount = useMemo(
    () => GAME_CARDS.filter((c) => isGameUnlocked(gameRecords[c.id])).length,
    [gameRecords]
  );

  const ensureCardTracksInLibrary = useCallback(
    async (card: GameCardDef): Promise<string[]> => {
      const currentLib = libraryRef.current;
      const existingIds = new Set(currentLib.tracks.map((t) => t.id));
      const unlockedAt = gameRecords[card.id]?.unlockedAt ?? Date.now();
      const missing: Track[] = [];
      const cardTrackIds: string[] = [];

      for (const trDef of card.tracks) {
        const fullId = getGameTrackId(trDef.gameTrackId);
        cardTrackIds.push(fullId);
        if (!existingIds.has(fullId)) {
          missing.push(buildTrackFromGameCard(card, trDef, unlockedAt));
        }
      }

      if (missing.length > 0) {
        await persistLibrary({
          ...currentLib,
          tracks: [...missing, ...currentLib.tracks],
        });
      }
      return cardTrackIds;
    },
    [gameRecords, persistLibrary]
  );

  const handlePlayGameTrack = useCallback(
    async (card: GameCardDef, gameTrackId: GameTrackId) => {
      const fullId = getGameTrackId(gameTrackId);
      if (player.currentTrackId === fullId) {
        await player.togglePlay();
        return;
      }
      const cardTrackIds = await ensureCardTracksInLibrary(card);
      // Wait a tick if new tracks were just inserted into state
      window.setTimeout(() => {
        player.playFromList(cardTrackIds, fullId);
      }, 0);
    },
    [ensureCardTracksInLibrary, player]
  );

  const handlePlayCardAll = useCallback(
    async (card: GameCardDef) => {
      if (card.tracks.length === 0) return;
      const cardTrackIds = await ensureCardTracksInLibrary(card);
      window.setTimeout(() => {
        player.playFromList(cardTrackIds, cardTrackIds[0]);
      }, 0);
    },
    [ensureCardTracksInLibrary, player]
  );

  // Upload audio files
  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (f) =>
          f.type.startsWith('audio/') ||
          f.type === 'video/mpeg' ||
          f.type === 'video/mp4' ||
          /\.(mp3|mpeg|mpg|mpga|mp2|mp4|wav|m4a|aac|ogg|flac|webm)$/i.test(f.name)
      );

      if (files.length === 0) {
        pushToast('音声ファイル（MP3, MPEG, WAV, M4A, OGG, FLAC等）を選択してください。', 'error');
        return;
      }

      const addedTracks: Track[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadStatus({
          label: `読み込み中 (${i + 1}/${files.length}): ${file.name}`,
          percent: 15,
        });

        const meta = await extractAudioMetadata(file);
        const trackId = generateId();
        await saveAudioBlob(trackId, file);

        let driveFileId: string | undefined;
        let supabasePath: string | undefined;
        if (appUser) {
          try {
            setUploadStatus({
              label: `クラウドへアップロード中 (${i + 1}/${files.length}): ${meta.title}`,
              percent: 55,
            });
            supabasePath = await uploadAudioToSupabase(
              appUser.id,
              trackId,
              file,
              file.name,
              file.type || 'audio/mpeg'
            );
          } catch {
            pushToast(
              `「${meta.title}」のクラウド保存に失敗しました（ローカルには保存済み）`,
              'error'
            );
          }
        } else if (accessToken && driveFolderIdRef.current) {
          try {
            driveFileId = await uploadAudioToDrive(
              accessToken,
              driveFolderIdRef.current,
              file,
              file.name,
              file.type || 'audio/mpeg',
              (percent) =>
                setUploadStatus({
                  label: `Googleドライブへアップロード中 (${i + 1}/${files.length}): ${meta.title}`,
                  percent,
                })
            );
          } catch {
            pushToast(
              `「${meta.title}」のクラウド保存に失敗しました（ローカルには保存済み）`,
              'error'
            );
          }
        }

        addedTracks.push({
          id: trackId,
          title: meta.title,
          artist: meta.artist,
          album: meta.album,
          duration: meta.duration,
          fileName: file.name,
          mimeType: file.type || 'audio/mpeg',
          size: file.size,
          accentIndex: meta.accentIndex,
          createdAt: Date.now() + i,
          driveFileId,
          supabasePath,
        });
      }

      setUploadStatus(null);

      // Add tracks to library (and to active playlist if currently viewing one)
      const nextTracks = [...addedTracks.reverse(), ...library.tracks];
      const nextPlaylists = activePlaylist
        ? library.playlists.map((p) =>
            p.id === activePlaylist.id
              ? {
                  ...p,
                  trackIds: [...p.trackIds, ...addedTracks.map((t) => t.id)],
                  updatedAt: Date.now(),
                }
              : p
          )
        : library.playlists;

      await persistLibrary({
        ...library,
        tracks: nextTracks,
        playlists: nextPlaylists,
      });

      pushToast(`${addedTracks.length}曲を追加しました！`, 'success');
    },
    [accessToken, activePlaylist, appUser, library, persistLibrary, pushToast]
  );

  // Playlist CRUD
  const handleCreateOrEditPlaylist = useCallback(
    async (name: string, description: string) => {
      if (playlistModal.mode === 'create') {
        const newPlaylist: Playlist = {
          id: generateId(),
          name,
          description,
          trackIds: playlistModal.addTrackId ? [playlistModal.addTrackId] : [],
          accentIndex: hashToAccentIndex(name + Date.now()),
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await persistLibrary({
          ...library,
          playlists: [...library.playlists, newPlaylist],
        });
        setActiveView({ type: 'playlist', playlistId: newPlaylist.id });
        pushToast(`プレイリスト「${name}」を作成しました。`, 'success');
      } else if (playlistModal.playlist) {
        const targetId = playlistModal.playlist.id;
        await persistLibrary({
          ...library,
          playlists: library.playlists.map((p) =>
            p.id === targetId ? { ...p, name, description, updatedAt: Date.now() } : p
          ),
        });
        pushToast('プレイリストを更新しました。', 'success');
      }
    },
    [library, persistLibrary, playlistModal, pushToast]
  );

  const handleDeletePlaylist = useCallback(
    async (playlist: Playlist) => {
      if (!window.confirm(`プレイリスト「${playlist.name}」を削除しますか？（曲自体は削除されません）`)) {
        return;
      }
      await persistLibrary({
        ...library,
        playlists: library.playlists.filter((p) => p.id !== playlist.id),
      });
      setActiveView({ type: 'all' });
      pushToast(`プレイリスト「${playlist.name}」を削除しました。`, 'info');
    },
    [library, persistLibrary, pushToast]
  );

  const handleAddTrackToPlaylist = useCallback(
    async (trackId: string, playlistId: string) => {
      const target = library.playlists.find((p) => p.id === playlistId);
      if (!target || target.trackIds.includes(trackId)) return;

      await persistLibrary({
        ...library,
        playlists: library.playlists.map((p) =>
          p.id === playlistId
            ? { ...p, trackIds: [...p.trackIds, trackId], updatedAt: Date.now() }
            : p
        ),
      });
      pushToast(`「${target.name}」に追加しました。`, 'success');
    },
    [library, persistLibrary, pushToast]
  );

  const handleRemoveTrackFromPlaylist = useCallback(
    async (trackId: string, playlistId: string) => {
      await persistLibrary({
        ...library,
        playlists: library.playlists.map((p) =>
          p.id === playlistId
            ? {
                ...p,
                trackIds: p.trackIds.filter((id) => id !== trackId),
                updatedAt: Date.now(),
              }
            : p
        ),
      });
      pushToast('プレイリストから曲を外しました。', 'info');
    },
    [library, persistLibrary, pushToast]
  );

  const handleReorderTracks = useCallback(
    async (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;

      if (activePlaylist) {
        if (toIndex < 0 || toIndex >= activePlaylist.trackIds.length) return;
        const nextIds = [...activePlaylist.trackIds];
        const [moved] = nextIds.splice(fromIndex, 1);
        nextIds.splice(toIndex, 0, moved);

        await persistLibrary({
          ...library,
          playlists: library.playlists.map((p) =>
            p.id === activePlaylist.id ? { ...p, trackIds: nextIds, updatedAt: Date.now() } : p
          ),
        });
        player.syncQueueOrder(nextIds);
      } else {
        if (toIndex < 0 || toIndex >= library.tracks.length) return;
        const nextTracks = [...library.tracks];
        const [moved] = nextTracks.splice(fromIndex, 1);
        nextTracks.splice(toIndex, 0, moved);

        await persistLibrary({
          ...library,
          tracks: nextTracks,
        });
        player.syncQueueOrder(nextTracks.map((t) => t.id));
      }
    },
    [activePlaylist, library, persistLibrary, player]
  );

  const handleDeleteTrack = useCallback(
    async (trackId: string) => {
      const track = tracksById.get(trackId);
      if (!track) return;
      if (!window.confirm(`「${track.title}」をライブラリから完全に削除しますか？`)) {
        return;
      }

      await deleteAudioBlob(trackId);
      if (track.supabasePath && appUser) {
        void deleteAudioFromSupabase(track.supabasePath);
      }
      if (track.driveFileId && accessToken) {
        void deleteDriveFile(accessToken, track.driveFileId);
      }

      await persistLibrary({
        ...library,
        tracks: library.tracks.filter((t) => t.id !== trackId),
        playlists: library.playlists.map((p) => ({
          ...p,
          trackIds: p.trackIds.filter((id) => id !== trackId),
        })),
      });
      pushToast(`「${track.title}」を削除しました。`, 'info');
    },
    [accessToken, appUser, library, persistLibrary, pushToast, tracksById]
  );

  const handlePlayAll = (shuffleStart = false) => {
    if (visibleTracks.length === 0) return;
    const ids = visibleTracks.map((t) => t.id);
    if (shuffleStart && !player.isShuffled) {
      player.toggleShuffle();
    }
    const startId = shuffleStart
      ? ids[Math.floor(Math.random() * ids.length)]
      : ids[0];
    player.playFromList(ids, startId);
  };

  const isGameCardsView = activeView.type === 'game-cards';

  const bannerGrad = isGameCardsView
    ? 'from-fuchsia-600 via-violet-600 to-cyan-500'
    : activePlaylist
      ? ART_GRADIENTS[activePlaylist.accentIndex % ART_GRADIENTS.length]
      : 'from-indigo-600 via-violet-600 to-cyan-600';

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#0b0d14] text-slate-100">
      {/* Sidebar */}
      <Sidebar
        playlists={library.playlists}
        totalTracks={library.tracks.length}
        unlockedGameCardsCount={unlockedGameCardsCount}
        totalGameCardsCount={GAME_CARDS.length}
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenCreatePlaylist={() => setPlaylistModal({ isOpen: true, mode: 'create' })}
        googleUser={googleUser}
        appUser={appUser}
        syncState={syncState}
        syncError={syncError}
        hasClientId={Boolean(clientId)}
        onOpenAccountAuth={() => setIsAccountAuthOpen(true)}
        onGoogleLogin={() => void handleGoogleLogin()}
        onLogout={handleLogout}
        onManualSync={() => {
          if (appUser) {
            void runSupabaseSync(appUser, library);
          } else if (accessToken) {
            void runFullSync(accessToken, library);
          }
        }}
        onOpenGoogleSettings={() => setIsGoogleSettingsOpen(true)}
        showInstallButton={!pwa.isStandalone}
        onInstallApp={() => void handleInstallApp()}
        hasAppUpdate={appUpdate.hasUpdate}
        isUpdatingApp={appUpdate.isUpdating}
        onApplyAppUpdate={() => void appUpdate.applyUpdate()}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Mobile Bar + Playlist Header */}
        <header className="shrink-0 border-b border-white/[0.06] bg-gradient-to-b from-[#15192a] to-[#0d1019] px-4 py-4 sm:px-6 lg:px-8">
          {/* Mobile top nav bar */}
          <div className="mb-4 flex items-center justify-between gap-2 lg:hidden">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-200"
            >
              <Menu className="h-4 w-4" />
              メニュー
            </button>

            <div className="flex items-center gap-2">
              {appUpdate.hasUpdate && (
                <button
                  onClick={() => void appUpdate.applyUpdate()}
                  disabled={appUpdate.isUpdating}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/20 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${appUpdate.isUpdating ? 'animate-spin' : ''}`}
                  />
                  {appUpdate.isUpdating ? '更新中...' : '更新する'}
                </button>
              )}

              <button
                onClick={() => {
                  if (appUser) {
                    void runSupabaseSync(appUser, library);
                  } else if (googleUser && accessToken) {
                    void runFullSync(accessToken, library);
                  } else {
                    setIsAccountAuthOpen(true);
                  }
                }}
                className="flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-200"
              >
                <Cloud
                  className={`h-3.5 w-3.5 ${
                    appUser || googleUser ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                />
                {appUser || googleUser ? '同期' : 'アカウント'}
              </button>
            </div>
          </div>

          {/* Update Available Banner (visible on desktop & mobile when an update is ready) */}
          {appUpdate.hasUpdate && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-gradient-to-r from-emerald-500/15 via-cyan-500/15 to-indigo-500/15 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-100">
                <RefreshCw className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>MeloSync の新しいバージョンが公開されています！</span>
              </div>
              <button
                onClick={() => void appUpdate.applyUpdate()}
                disabled={appUpdate.isUpdating}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-1.5 text-xs font-bold text-slate-950 shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${appUpdate.isUpdating ? 'animate-spin' : ''}`}
                />
                {appUpdate.isUpdating ? '更新中...' : '今すぐ更新する'}
              </button>
            </div>
          )}

          {/* Playlist / All Tracks / Game Cards Hero */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${bannerGrad} shadow-xl shadow-indigo-950/50 sm:h-20 sm:w-20`}
              >
                {isGameCardsView ? (
                  <Gamepad2 className="h-8 w-8 text-white sm:h-9 sm:w-9" />
                ) : activePlaylist ? (
                  <ListMusic className="h-8 w-8 text-white sm:h-9 sm:w-9" />
                ) : (
                  <Music className="h-8 w-8 text-white sm:h-9 sm:w-9" />
                )}
              </div>

              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                  {isGameCardsView
                    ? 'GITHUB GAME COLLECTION'
                    : activePlaylist
                      ? 'プレイリスト'
                      : 'マイライブラリ'}
                </p>
                <h2 className="truncate text-xl font-bold text-white sm:text-2xl">
                  {isGameCardsView
                    ? 'ゲーム音楽カード'
                    : activePlaylist
                      ? activePlaylist.name
                      : 'すべての曲'}
                </h2>
                {activePlaylist?.description && !isGameCardsView && (
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                    {activePlaylist.description}
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-400">
                  {isGameCardsView
                    ? `${unlockedGameCardsCount} / ${GAME_CARDS.length} カード解放済み • 各ゲーム3時間プレイで解放`
                    : `${visibleTracks.length} 曲 • 合計 ${formatTime(totalDuration)}`}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            {!isGameCardsView && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handlePlayAll(false)}
                  disabled={visibleTracks.length === 0}
                  className="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-40"
                >
                  <Play className="h-4 w-4 fill-slate-950" />
                  再生
                </button>
                <button
                  onClick={() => handlePlayAll(true)}
                  disabled={visibleTracks.length === 0}
                  className="flex items-center gap-2 rounded-full bg-white/[0.08] px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/10 transition-colors hover:bg-white/[0.14] disabled:opacity-40"
                >
                  <Shuffle className="h-4 w-4" />
                  シャッフル
                </button>

                {activePlaylist && (
                  <>
                    <button
                      onClick={() =>
                        setPlaylistModal({
                          isOpen: true,
                          mode: 'edit',
                          playlist: activePlaylist,
                        })
                      }
                      className="rounded-full bg-white/[0.06] p-2.5 text-slate-300 transition-colors hover:bg-white/[0.12] hover:text-white"
                      title="プレイリストを編集"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => void handleDeletePlaylist(activePlaylist)}
                      className="rounded-full bg-white/[0.06] p-2.5 text-slate-400 transition-colors hover:bg-rose-500/20 hover:text-rose-400"
                      title="プレイリストを削除"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Upload / Sync Progress Bar */}
          {uploadStatus && (
            <div className="mt-4 rounded-xl bg-indigo-500/10 p-3 ring-1 ring-indigo-500/30">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 truncate font-medium text-indigo-200">
                  <Upload className="h-3.5 w-3.5 shrink-0 animate-bounce" />
                  {uploadStatus.label}
                </span>
                <span className="tabular-nums text-indigo-300">{uploadStatus.percent}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-200"
                  style={{ width: `${uploadStatus.percent}%` }}
                />
              </div>
            </div>
          )}
        </header>

        {/* Main Body: Game Cards or Track List */}
        {isLoaded ? (
          isGameCardsView ? (
            <GameCardsView
              gameRecords={gameRecords}
              currentTrackId={player.currentTrackId}
              isPlaying={player.isPlaying}
              isLoadingTrack={player.isLoadingTrack}
              onPlayGameTrack={(card, gameTrackId) =>
                void handlePlayGameTrack(card, gameTrackId)
              }
              onPlayCardAll={(card) => void handlePlayCardAll(card)}
              onRefreshProgress={() => {
                void syncGameCards(true);
                pushToast('ゲームのプレイ時間を最新の状態に更新しました。', 'info');
              }}
            />
          ) : (
            <TrackList
              tracks={visibleTracks}
              allPlaylists={library.playlists}
              activePlaylist={activePlaylist}
              currentTrackId={player.currentTrackId}
              isPlaying={player.isPlaying}
              onPlayTrack={(trackId) =>
                player.playFromList(
                  visibleTracks.map((t) => t.id),
                  trackId
                )
              }
              onUploadFiles={(files) => void handleUploadFiles(files)}
              onAddTrackToPlaylist={(trackId, playlistId) =>
                void handleAddTrackToPlaylist(trackId, playlistId)
              }
              onRemoveTrackFromPlaylist={(trackId, playlistId) =>
                void handleRemoveTrackFromPlaylist(trackId, playlistId)
              }
              onDeleteTrack={(trackId) => void handleDeleteTrack(trackId)}
              onReorderTracks={(from, to) => void handleReorderTracks(from, to)}
              onCreatePlaylistForTrack={(trackId) =>
                setPlaylistModal({ isOpen: true, mode: 'create', addTrackId: trackId })
              }
            />
          )
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
            ライブラリを読み込み中...
          </div>
        )}
      </main>

      {/* Bottom Player Bar */}
      <PlayerBar
        currentTrack={player.currentTrack}
        isPlaying={player.isPlaying}
        isLoadingTrack={player.isLoadingTrack}
        currentTime={player.currentTime}
        duration={player.duration}
        volume={player.volume}
        isMuted={player.isMuted}
        isShuffled={player.isShuffled}
        repeatMode={player.repeatMode}
        onTogglePlay={() => void player.togglePlay()}
        onNext={player.playNext}
        onPrev={player.playPrev}
        onSeek={player.seek}
        onVolumeChange={player.setVolume}
        onToggleMute={player.toggleMute}
        onToggleShuffle={player.toggleShuffle}
        onCycleRepeat={player.cycleRepeat}
      />

      {/* Modals */}
      <PlaylistModal
        isOpen={playlistModal.isOpen}
        mode={playlistModal.mode}
        initialName={playlistModal.playlist?.name}
        initialDescription={playlistModal.playlist?.description}
        onClose={() => setPlaylistModal({ isOpen: false, mode: 'create' })}
        onSubmit={(name, desc) => void handleCreateOrEditPlaylist(name, desc)}
      />

      <AccountAuthModal
        isOpen={isAccountAuthOpen}
        supabaseConfig={supabaseConfig}
        isBusy={isAuthBusy}
        onClose={() => setIsAccountAuthOpen(false)}
        onSaveSupabaseConfig={handleSaveSupabaseConfig}
        onSignUp={handleAccountSignUp}
        onSignIn={handleAccountSignIn}
      />

      <GoogleSettingsModal
        isOpen={isGoogleSettingsOpen}
        currentClientId={clientId}
        onClose={() => setIsGoogleSettingsOpen(false)}
        onSaveAndConnect={handleSaveClientIdAndConnect}
      />

      <InstallGuideModal
        isOpen={isInstallGuideOpen}
        isIos={pwa.isIos}
        onClose={() => setIsInstallGuideOpen(false)}
      />

      {/* Toast Notifications */}
      <div className="pointer-events-none fixed right-4 top-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-2xl px-4 py-3 text-xs font-medium shadow-2xl backdrop-blur-md ring-1 ${
              t.tone === 'success'
                ? 'bg-emerald-950/90 text-emerald-200 ring-emerald-500/40'
                : t.tone === 'error'
                  ? 'bg-rose-950/90 text-rose-200 ring-rose-500/40'
                  : 'bg-[#1a1f33]/95 text-slate-200 ring-white/15'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
