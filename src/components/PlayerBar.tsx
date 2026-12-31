import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, Track } from '../types';
import { ART_GRADIENTS, formatTime } from '../utils/format';

interface PlayerBarProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  isLoadingTrack: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffled: boolean;
  repeatMode: RepeatMode;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

export function PlayerBar({
  currentTrack,
  isPlaying,
  isLoadingTrack,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffled,
  repeatMode,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
}: PlayerBarProps) {
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const grad = currentTrack
    ? ART_GRADIENTS[currentTrack.accentIndex % ART_GRADIENTS.length]
    : ART_GRADIENTS[0];

  const repeatTooltip =
    repeatMode === 'off'
      ? 'リピート: オフ'
      : repeatMode === 'all'
        ? 'リピート: 全曲'
        : 'リピート: 1曲';

  return (
    <>
      {/* Full-screen Mobile Now Playing Sheet */}
      {isMobileExpanded && currentTrack && (
        <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[#171c30] via-[#0f121e] to-[#090b12] px-6 pb-10 pt-6 md:hidden">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setIsMobileExpanded(false)}
              className="rounded-full bg-white/[0.07] p-2 text-slate-300"
              aria-label="閉じる"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
            <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              再生中
            </span>
            <div className="w-9" />
          </div>

          <div className="my-auto flex flex-col items-center py-6">
            <div
              className={`flex aspect-square w-64 max-w-[72vw] items-center justify-center rounded-3xl bg-gradient-to-br ${grad} shadow-2xl shadow-indigo-950/80 ring-1 ring-white/15`}
            >
              <Music className="h-24 w-24 text-white/90" />
            </div>

            <div className="mt-8 w-full text-center">
              <h2 className="truncate text-xl font-bold text-white">{currentTrack.title}</h2>
              <p className="mt-1 truncate text-sm text-slate-400">{currentTrack.artist}</p>
            </div>
          </div>

          {/* Mobile Scrubber */}
          <div className="space-y-2">
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="melo-range w-full"
              style={{
                background: `linear-gradient(to right, #818cf8 ${progressPercent}%, rgba(255,255,255,0.12) ${progressPercent}%)`,
                height: '4px',
                borderRadius: '9999px',
              }}
            />
            <div className="flex justify-between text-xs tabular-nums text-slate-400">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Mobile Big Controls */}
          <div className="mt-6 flex items-center justify-between">
            <button
              onClick={onToggleShuffle}
              className={`rounded-full p-3 transition-colors ${
                isShuffled ? 'text-indigo-400' : 'text-slate-400'
              }`}
              aria-label="シャッフル"
            >
              <Shuffle className="h-5 w-5" />
            </button>
            <button
              onClick={onPrev}
              className="rounded-full p-3 text-white active:scale-95"
              aria-label="前の曲"
            >
              <SkipBack className="h-7 w-7 fill-white" />
            </button>
            <button
              onClick={onTogglePlay}
              disabled={isLoadingTrack}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-950 shadow-xl active:scale-95"
              aria-label={isPlaying ? '一時停止' : '再生'}
            >
              {isLoadingTrack ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-7 w-7 fill-slate-950" />
              ) : (
                <Play className="h-7 w-7 translate-x-0.5 fill-slate-950" />
              )}
            </button>
            <button
              onClick={onNext}
              className="rounded-full p-3 text-white active:scale-95"
              aria-label="次の曲"
            >
              <SkipForward className="h-7 w-7 fill-white" />
            </button>
            <button
              onClick={onCycleRepeat}
              className={`rounded-full p-3 transition-colors ${
                repeatMode !== 'off' ? 'text-indigo-400' : 'text-slate-400'
              }`}
              aria-label={repeatTooltip}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-5 w-5" />
              ) : (
                <Repeat className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Persistent Bottom Player Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/[0.08] bg-[#0e111b]/95 backdrop-blur-xl">
        {/* Thin top progress line on mobile */}
        <div className="h-0.5 w-full bg-white/[0.06] md:hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-150"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="mx-auto flex h-20 max-w-screen-2xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Current Track Info */}
          <div
            onClick={() => currentTrack && setIsMobileExpanded(true)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 md:w-72 md:flex-none md:cursor-default"
          >
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${grad} shadow-md`}
            >
              <Music className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {currentTrack ? currentTrack.title : '曲が選択されていません'}
              </p>
              <p className="truncate text-xs text-slate-400">
                {isLoadingTrack
                  ? '読み込み中...'
                  : currentTrack
                    ? currentTrack.artist
                    : '曲をクリックして再生'}
              </p>
            </div>
            {currentTrack && (
              <ChevronUp className="h-4 w-4 shrink-0 text-slate-500 md:hidden" />
            )}
          </div>

          {/* Center: Playback Controls + Progress */}
          <div className="flex flex-col items-center md:flex-1 md:max-w-xl">
            <div className="flex items-center gap-2 sm:gap-4">
              <button
                onClick={onToggleShuffle}
                title={isShuffled ? 'シャッフル: オン' : 'シャッフル: オフ'}
                className={`hidden rounded-lg p-1.5 transition-colors sm:block ${
                  isShuffled
                    ? 'bg-indigo-500/15 text-indigo-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shuffle className="h-4 w-4" />
              </button>

              <button
                onClick={onPrev}
                disabled={!currentTrack}
                className="rounded-lg p-1.5 text-slate-300 transition-colors hover:text-white disabled:opacity-35"
                title="前の曲"
              >
                <SkipBack className="h-5 w-5 fill-current" />
              </button>

              <button
                onClick={onTogglePlay}
                disabled={!currentTrack || isLoadingTrack}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-950 shadow-lg transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
                title={isPlaying ? '一時停止' : '再生'}
              >
                {isLoadingTrack ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-5 w-5 fill-slate-950" />
                ) : (
                  <Play className="h-5 w-5 translate-x-0.5 fill-slate-950" />
                )}
              </button>

              <button
                onClick={onNext}
                disabled={!currentTrack}
                className="rounded-lg p-1.5 text-slate-300 transition-colors hover:text-white disabled:opacity-35"
                title="次の曲"
              >
                <SkipForward className="h-5 w-5 fill-current" />
              </button>

              <button
                onClick={onCycleRepeat}
                title={repeatTooltip}
                className={`hidden rounded-lg p-1.5 transition-colors sm:block ${
                  repeatMode !== 'off'
                    ? 'bg-indigo-500/15 text-indigo-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Desktop Seek Bar */}
            <div className="mt-1.5 hidden w-full items-center gap-2.5 md:flex">
              <span className="w-9 text-right text-[11px] tabular-nums text-slate-400">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={currentTime}
                disabled={!currentTrack}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="melo-range flex-1"
                style={{
                  background: `linear-gradient(to right, #818cf8 ${progressPercent}%, rgba(255,255,255,0.12) ${progressPercent}%)`,
                  height: '4px',
                  borderRadius: '9999px',
                }}
              />
              <span className="w-9 text-[11px] tabular-nums text-slate-400">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* Right: Volume Control (Desktop) */}
          <div className="hidden w-40 items-center justify-end gap-2 lg:flex">
            <button
              onClick={onToggleMute}
              className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              title={isMuted ? 'ミュート解除' : 'ミュート'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="melo-range w-24"
              style={{
                background: `linear-gradient(to right, #94a3b8 ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.12) ${(isMuted ? 0 : volume) * 100}%)`,
                height: '4px',
                borderRadius: '9999px',
              }}
            />
          </div>
        </div>
      </footer>
    </>
  );
}
