import { useCallback, useEffect, useRef, useState } from 'react';
import type { RepeatMode, Track } from '../types';
import { getAudioBlob, saveAudioBlob } from '../services/localDb';
import { downloadAudioFromDrive } from '../services/googleDrive';
import { downloadAudioFromSupabase } from '../services/supabaseSync';
import { synthesizeGameTrackWav } from '../services/gameSynth';

interface UseAudioPlayerOptions {
  tracksById: Map<string, Track>;
  accessToken: string | null;
  hasAppAccount: boolean;
  onError: (message: string) => void;
}

function shuffleIds(ids: string[], keepFirstId?: string): string[] {
  const rest = keepFirstId ? ids.filter((id) => id !== keepFirstId) : [...ids];
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return keepFirstId && ids.includes(keepFirstId) ? [keepFirstId, ...rest] : rest;
}

export function useAudioPlayer({
  tracksById,
  accessToken,
  hasAppAccount,
  onError,
}: UseAudioPlayerOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [originalQueue, setOriginalQueue] = useState<string[]>([]);
  const [playQueue, setPlayQueue] = useState<string[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingTrack, setIsLoadingTrack] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');

  // Refs for latest state inside audio event listeners
  const stateRef = useRef({
    playQueue,
    currentTrackId,
    repeatMode,
    accessToken,
    hasAppAccount,
    tracksById,
  });
  stateRef.current = {
    playQueue,
    currentTrackId,
    repeatMode,
    accessToken,
    hasAppAccount,
    tracksById,
  };

  // Initialize singleton HTMLAudioElement
  if (!audioRef.current && typeof Audio !== 'undefined') {
    const el = new Audio();
    el.preload = 'auto';
    el.volume = 0.85;
    audioRef.current = el;
  }

  const loadAndPlayTrack = useCallback(
    async (trackId: string, autoPlay = true) => {
      const audio = audioRef.current;
      const track = stateRef.current.tracksById.get(trackId);
      if (!audio || !track) return;

      setCurrentTrackId(trackId);
      setIsLoadingTrack(true);
      setCurrentTime(0);
      setDuration(track.duration || 0);

      try {
        let blob = await getAudioBlob(trackId);
        if (!blob) {
          const token = stateRef.current.accessToken;
          if (track.gameTrackId) {
            blob = await synthesizeGameTrackWav(track.gameTrackId);
            await saveAudioBlob(trackId, blob);
          } else if (track.supabasePath && stateRef.current.hasAppAccount) {
            blob = await downloadAudioFromSupabase(track.supabasePath);
            await saveAudioBlob(trackId, blob);
          } else if (track.driveFileId && token) {
            blob = await downloadAudioFromDrive(token, track.driveFileId);
            await saveAudioBlob(trackId, blob);
          } else {
            throw new Error(
              track.supabasePath || track.driveFileId
                ? 'この曲を再生するにはアカウントにログインしてください。'
                : 'この端末に音声ファイルが見つかりません。'
            );
          }
        }

        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;

        audio.src = url;
        audio.load();

        if (autoPlay) {
          await audio.play();
          setIsPlaying(true);
        }
      } catch (err) {
        setIsPlaying(false);
        const message = err instanceof Error ? err.message : '曲の再生に失敗しました。';
        onError(message);
      } finally {
        setIsLoadingTrack(false);
      }
    },
    [onError]
  );

  const playFromList = useCallback(
    (trackIds: string[], startTrackId: string) => {
      if (trackIds.length === 0) return;
      setOriginalQueue(trackIds);
      const nextQueue = isShuffled ? shuffleIds(trackIds, startTrackId) : [...trackIds];
      setPlayQueue(nextQueue);
      void loadAndPlayTrack(startTrackId, true);
    },
    [isShuffled, loadAndPlayTrack]
  );

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!currentTrackId) {
      if (playQueue.length > 0) {
        await loadAndPlayTrack(playQueue[0], true);
      }
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        onError('再生を開始できませんでした。');
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrackId, playQueue, loadAndPlayTrack, onError]);

  const playNext = useCallback(
    (fromEndedEvent = false) => {
      const { playQueue: q, currentTrackId: curId, repeatMode: rep } = stateRef.current;
      if (q.length === 0) return;

      if (fromEndedEvent && rep === 'one' && audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play();
        return;
      }

      const idx = curId ? q.indexOf(curId) : -1;
      const nextIdx = idx + 1;

      if (nextIdx < q.length) {
        void loadAndPlayTrack(q[nextIdx], true);
      } else if (rep === 'all' || !fromEndedEvent) {
        void loadAndPlayTrack(q[0], true);
      } else {
        setIsPlaying(false);
      }
    },
    [loadAndPlayTrack]
  );

  const playPrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const { playQueue: q, currentTrackId: curId } = stateRef.current;
    if (q.length === 0) return;

    const idx = curId ? q.indexOf(curId) : 0;
    const prevIdx = idx > 0 ? idx - 1 : q.length - 1;
    void loadAndPlayTrack(q[prevIdx], true);
  }, [loadAndPlayTrack]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = Math.max(0, Math.min(time, audio.duration || time));
    setCurrentTime(audio.currentTime);
  }, []);

  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      return next;
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffled((prev) => {
      const next = !prev;
      if (next) {
        setPlayQueue(shuffleIds(originalQueue, currentTrackId ?? undefined));
      } else {
        setPlayQueue([...originalQueue]);
      }
      return next;
    });
  }, [originalQueue, currentTrackId]);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  // Keep queue in sync when tracks are reordered or removed
  const syncQueueOrder = useCallback(
    (newOrder: string[]) => {
      setOriginalQueue(newOrder);
      if (!isShuffled) {
        setPlayQueue(newOrder);
      } else {
        // Keep existing shuffle order for remaining tracks
        const set = new Set(newOrder);
        setPlayQueue((prev) => {
          const kept = prev.filter((id) => set.has(id));
          const added = newOrder.filter((id) => !kept.includes(id));
          return [...kept, ...added];
        });
      }
    },
    [isShuffled]
  );

  // Audio DOM event listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => playNext(true);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, [playNext]);

  // Cleanup object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  // Media Session API (smartphone lock screen & media keys)
  const currentTrack = currentTrackId ? tracksById.get(currentTrackId) ?? null : null;

  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album || 'MeloSync',
    });

    navigator.mediaSession.setActionHandler('play', () => void togglePlay());
    navigator.mediaSession.setActionHandler('pause', () => void togglePlay());
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNext(false));
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) seek(details.seekTime);
    });
  }, [currentTrack, togglePlay, playPrev, playNext, seek]);

  return {
    currentTrack,
    currentTrackId,
    isPlaying,
    isLoadingTrack,
    currentTime,
    duration,
    volume,
    isMuted,
    isShuffled,
    repeatMode,
    playFromList,
    togglePlay,
    playNext: () => playNext(false),
    playPrev,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    syncQueueOrder,
  };
}
