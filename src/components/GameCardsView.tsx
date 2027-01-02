import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Gamepad2,
  Lock,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { GameId, GamePlayRecord, GameTrackId } from '../types';
import {
  formatPlayDuration,
  GAME_CARDS,
  GAME_UNLOCK_SECONDS,
  getGameTrackId,
  isGameUnlocked,
  type GameCardDef,
} from '../services/gameCards';
import { formatTime } from '../utils/format';

interface GameCardsViewProps {
  gameRecords: Partial<Record<GameId, GamePlayRecord>>;
  currentTrackId: string | null;
  isPlaying: boolean;
  isLoadingTrack: boolean;
  onPlayGameTrack: (card: GameCardDef, trackId: GameTrackId) => void;
  onPlayCardAll: (card: GameCardDef) => void;
  onRefreshProgress: () => void;
}

export function GameCardsView({
  gameRecords,
  currentTrackId,
  isPlaying,
  isLoadingTrack,
  onPlayGameTrack,
  onPlayCardAll,
  onRefreshProgress,
}: GameCardsViewProps) {
  const unlockedCount = GAME_CARDS.filter((c) => isGameUnlocked(gameRecords[c.id])).length;

  return (
    <div className="flex-1 overflow-y-auto px-4 pb-36 pt-5 sm:px-6 lg:px-8">
      {/* Top Info Banner */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-indigo-500/20 bg-gradient-to-r from-indigo-500/10 via-violet-500/10 to-cyan-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-white">
                ゲームを累計 3時間 プレイして音楽カードを解放！
              </h3>
              <span className="rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-[11px] font-bold text-indigo-200">
                {unlockedCount} / {GAME_CARDS.length} 解放済み
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              GitHubで公開中のゲームを同じブラウザで遊ぶとプレイ時間が自動で記録されます。
              累計3時間に達すると音楽カードが解放され、MeloSyncのライブラリ＆プレイリストでいつでも聴けるようになります！
            </p>
          </div>
        </div>

        <button
          onClick={onRefreshProgress}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white/[0.08] px-3.5 py-2 text-xs font-semibold text-slate-200 ring-1 ring-white/10 transition-colors hover:bg-white/[0.14]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          プレイ時間を更新
        </button>
      </div>

      {/* Music Cards Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {GAME_CARDS.map((card) => {
          const record = gameRecords[card.id];
          const playSeconds = record?.playSeconds ?? 0;
          const unlocked = isGameUnlocked(record);
          const progressPct = Math.min(100, Math.round((playSeconds / GAME_UNLOCK_SECONDS) * 100));
          const remainingSeconds = Math.max(0, GAME_UNLOCK_SECONDS - playSeconds);

          return (
            <article
              key={card.id}
              className={`group relative flex flex-col overflow-hidden rounded-3xl border transition-all ${
                unlocked
                  ? `border-white/15 bg-[#131726] shadow-2xl ${card.glowClass}`
                  : 'border-white/[0.07] bg-[#10131f]/90'
              }`}
            >
              {/* Card Artwork Header */}
              <div
                className={`relative overflow-hidden bg-gradient-to-br ${card.cardGradient} px-5 py-5 ${
                  unlocked ? '' : 'opacity-60 saturate-50'
                }`}
              >
                <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/15 blur-2xl" />
                <div className="pointer-events-none absolute -bottom-8 left-10 h-24 w-24 rounded-full bg-black/20 blur-xl" />

                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-black/25 text-3xl shadow-inner backdrop-blur-sm ring-1 ring-white/25">
                      {card.emoji}
                    </div>
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white/90 backdrop-blur-sm">
                        <Gamepad2 className="h-3 w-3" />
                        {card.badgeLabel}
                      </span>
                      <h4 className="mt-1 truncate text-lg font-extrabold tracking-tight text-white drop-shadow-sm">
                        {card.name}
                      </h4>
                      <p className="truncate text-xs font-medium text-white/85">
                        {card.japaneseName}
                      </p>
                    </div>
                  </div>

                  {unlocked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-bold text-emerald-100 ring-1 ring-emerald-300/50 backdrop-blur-sm">
                      <Sparkles className="h-3 w-3" />
                      UNLOCKED
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-semibold text-white/85 ring-1 ring-white/20 backdrop-blur-sm">
                      <Lock className="h-3 w-3" />
                      LOCKED
                    </span>
                  )}
                </div>

                <p className="relative mt-3 line-clamp-2 text-xs leading-relaxed text-white/90">
                  {card.tagline}
                </p>
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                {/* Playtime Progress */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-slate-300">
                      <Clock className="h-3.5 w-3.5 text-indigo-400" />
                      累計プレイ時間: <strong className="text-white">{formatPlayDuration(playSeconds)}</strong>
                    </span>
                    <span className="tabular-nums font-semibold text-slate-400">
                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          達成！
                        </span>
                      ) : (
                        `${progressPct}%`
                      )}
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        unlocked
                          ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                          : `bg-gradient-to-r ${card.cardGradient}`
                      }`}
                      style={{ width: `${unlocked ? 100 : progressPct}%` }}
                    />
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {unlocked
                      ? record?.unlockedAt
                        ? `解放日: ${new Date(record.unlockedAt).toLocaleDateString('ja-JP')}`
                        : '音楽カード解放済み'
                      : `解放まであと ${formatPlayDuration(remainingSeconds)}（目標: 3時間）`}
                  </p>
                </div>

                {/* Included Tracks */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    収録サウンドトラック ({card.tracks.length}曲)
                  </p>
                  {card.tracks.map((tr) => {
                    const fullTrackId = getGameTrackId(tr.gameTrackId);
                    const isCurrent = currentTrackId === fullTrackId;
                    const isThisPlaying = isCurrent && isPlaying;

                    return (
                      <div
                        key={tr.gameTrackId}
                        className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 ring-1 transition-colors ${
                          unlocked
                            ? isCurrent
                              ? 'bg-indigo-500/15 ring-indigo-500/40'
                              : 'bg-white/[0.04] ring-white/[0.06] hover:bg-white/[0.07]'
                            : 'bg-white/[0.02] ring-white/[0.04] opacity-70'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              unlocked
                                ? `bg-gradient-to-br ${card.cardGradient} text-white`
                                : 'bg-white/[0.06] text-slate-500'
                            }`}
                          >
                            {unlocked ? (
                              <Music2 className="h-4 w-4" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {tr.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-400">
                              {tr.subtitle} • {formatTime(tr.duration)}
                            </p>
                          </div>
                        </div>

                        {unlocked ? (
                          <button
                            onClick={() => onPlayGameTrack(card, tr.gameTrackId)}
                            disabled={isLoadingTrack && isCurrent}
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 ${
                              isThisPlaying
                                ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/30'
                                : 'bg-white text-slate-950 hover:scale-105'
                            }`}
                            title={isThisPlaying ? '一時停止' : '再生'}
                          >
                            {isThisPlaying ? (
                              <Pause className="h-3.5 w-3.5 fill-current" />
                            ) : (
                              <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
                            )}
                          </button>
                        ) : (
                          <span className="shrink-0 text-[11px] font-medium text-slate-500">
                            未解放
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Card Footer Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {unlocked && (
                    <button
                      onClick={() => onPlayCardAll(card)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm transition-transform hover:scale-[1.01] active:scale-[0.98]"
                    >
                      <Play className="h-3.5 w-3.5 fill-slate-950" />
                      カードを再生
                    </button>
                  )}

                  <a
                    href={card.playUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                      unlocked
                        ? 'bg-white/[0.07] text-slate-200 ring-1 ring-white/10 hover:bg-white/[0.12]'
                        : 'flex-1 bg-indigo-500 text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-400'
                    }`}
                  >
                    <Gamepad2 className="h-3.5 w-3.5" />
                    ゲームをプレイ
                    <ExternalLink className="h-3 w-3 opacity-80" />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
