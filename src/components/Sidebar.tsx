import {
  Cloud,
  CloudOff,
  Download,
  Gamepad2,
  ListMusic,
  LogIn,
  LogOut,
  Music,
  Plus,
  RefreshCw,
  Settings,
  UserPlus,
  X,
} from 'lucide-react';
import type { ActiveView, AppUser, GoogleUser, Playlist, SyncState } from '../types';
import { ART_GRADIENTS } from '../utils/format';

interface SidebarProps {
  playlists: Playlist[];
  totalTracks: number;
  unlockedGameCardsCount: number;
  totalGameCardsCount: number;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onOpenCreatePlaylist: () => void;
  googleUser: GoogleUser | null;
  appUser: AppUser | null;
  syncState: SyncState;
  syncError: string | null;
  hasClientId: boolean;
  onOpenAccountAuth: () => void;
  onGoogleLogin: () => void;
  onLogout: () => void;
  onManualSync: () => void;
  onOpenGoogleSettings: () => void;
  showInstallButton: boolean;
  onInstallApp: () => void;
  hasAppUpdate: boolean;
  isUpdatingApp: boolean;
  onApplyAppUpdate: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  playlists,
  totalTracks,
  unlockedGameCardsCount,
  totalGameCardsCount,
  activeView,
  onSelectView,
  onOpenCreatePlaylist,
  googleUser,
  appUser,
  syncState,
  syncError,
  hasClientId,
  onOpenAccountAuth,
  onGoogleLogin,
  onLogout,
  onManualSync,
  onOpenGoogleSettings,
  showInstallButton,
  onInstallApp,
  hasAppUpdate,
  isUpdatingApp,
  onApplyAppUpdate,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (view: ActiveView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const isLoggedIn = Boolean(appUser || googleUser);

  const syncLabel =
    syncState === 'synced'
      ? appUser
        ? 'クラウド同期済み'
        : 'Googleドライブ同期済み'
      : syncState === 'syncing'
        ? '同期中...'
        : syncState === 'connecting'
          ? '接続中...'
          : syncState === 'error'
            ? '同期エラー'
            : 'ローカル保存モード';

  const content = (
    <div className="flex h-full flex-col bg-[#0f121c] border-r border-white/[0.06]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 shadow-lg shadow-indigo-500/25">
            <Music className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">MeloSync</h1>
            <p className="text-[11px] text-slate-400">Cloud Playlist Player</p>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
          aria-label="メニューを閉じる"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Navigation */}
      <div className="space-y-1.5 px-3">
        <button
          onClick={() => handleSelect({ type: 'all' })}
          className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
            activeView.type === 'all'
              ? 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30'
              : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
          }`}
        >
          <span className="flex items-center gap-3">
            <Music className="h-4 w-4" />
            すべての曲
          </span>
          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-xs text-slate-400">
            {totalTracks}
          </span>
        </button>

        <button
          onClick={() => handleSelect({ type: 'game-cards' })}
          className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
            activeView.type === 'game-cards'
              ? 'bg-fuchsia-500/15 text-fuchsia-200 ring-1 ring-fuchsia-500/35'
              : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
          }`}
        >
          <span className="flex items-center gap-3">
            <Gamepad2 className="h-4 w-4" />
            ゲーム音楽カード
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
              unlockedGameCardsCount > 0
                ? 'bg-fuchsia-500/25 text-fuchsia-200'
                : 'bg-white/[0.07] text-slate-400'
            }`}
          >
            {unlockedGameCardsCount}/{totalGameCardsCount}
          </span>
        </button>
      </div>

      {/* Playlists Section */}
      <div className="mt-6 flex min-h-0 flex-1 flex-col px-3">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            プレイリスト
          </span>
          <button
            onClick={() => {
              onOpenCreatePlaylist();
              onCloseMobile();
            }}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-400 transition-colors hover:bg-indigo-500/15 hover:text-indigo-300"
          >
            <Plus className="h-3.5 w-3.5" />
            新規作成
          </button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
          {playlists.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] px-3 py-5 text-center">
              <ListMusic className="mx-auto mb-2 h-6 w-6 text-slate-600" />
              <p className="text-xs text-slate-400">まだプレイリストがありません</p>
              <button
                onClick={() => {
                  onOpenCreatePlaylist();
                  onCloseMobile();
                }}
                className="mt-2.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                + 最初のプレイリストを作る
              </button>
            </div>
          ) : (
            playlists.map((pl) => {
              const isActive =
                activeView.type === 'playlist' && activeView.playlistId === pl.id;
              const grad = ART_GRADIENTS[pl.accentIndex % ART_GRADIENTS.length];
              return (
                <button
                  key={pl.id}
                  onClick={() => handleSelect({ type: 'playlist', playlistId: pl.id })}
                  className={`group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-all ${
                    isActive
                      ? 'bg-white/[0.08] text-white'
                      : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${grad} shadow-sm`}
                  >
                    <ListMusic className="h-4 w-4 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{pl.name}</p>
                    <p className="text-[11px] text-slate-500">{pl.trackIds.length} 曲</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Google Drive Cloud Sync Panel */}
      <div className="space-y-2 border-t border-white/[0.06] p-3">
        {hasAppUpdate && (
          <button
            onClick={() => {
              onApplyAppUpdate();
              onCloseMobile();
            }}
            disabled={isUpdatingApp}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isUpdatingApp ? 'animate-spin' : ''}`} />
            {isUpdatingApp ? '更新しています...' : '新しいバージョンに更新'}
          </button>
        )}
        {showInstallButton && (
          <button
            onClick={() => {
              onInstallApp();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500/20 to-cyan-500/20 px-3 py-2 text-xs font-semibold text-indigo-200 ring-1 ring-indigo-500/35 transition-all hover:from-indigo-500/30 hover:to-cyan-500/30"
          >
            <Download className="h-3.5 w-3.5" />
            アプリとしてインストール
          </button>
        )}
        <div className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/[0.06]">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              {isLoggedIn ? (
                <Cloud
                  className={`h-3.5 w-3.5 ${
                    syncState === 'syncing'
                      ? 'animate-pulse text-amber-400'
                      : syncState === 'error'
                        ? 'text-rose-400'
                        : 'text-emerald-400'
                  }`}
                />
              ) : (
                <CloudOff className="h-3.5 w-3.5 text-slate-500" />
              )}
              {syncLabel}
            </span>
            <button
              onClick={appUser ? onOpenAccountAuth : onOpenGoogleSettings}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
              title="クラウド連携設定"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>

          {syncState === 'error' && syncError && (
            <p className="mb-2.5 break-words rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] leading-snug text-rose-200 ring-1 ring-rose-500/30">
              {syncError}
            </p>
          )}

          {appUser ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 text-xs font-bold text-white">
                  {appUser.displayName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{appUser.displayName}</p>
                  <p className="truncate text-[11px] text-slate-400">ID: {appUser.username}</p>
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={onManualSync}
                  disabled={syncState === 'syncing'}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-500/15 px-2.5 py-1.5 text-xs font-medium text-indigo-300 transition-colors hover:bg-indigo-500/25 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  今すぐ同期
                </button>
                <button
                  onClick={onLogout}
                  className="flex items-center justify-center rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                  title="ログアウト"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : googleUser ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                {googleUser.picture ? (
                  <img
                    src={googleUser.picture}
                    alt={googleUser.name}
                    className="h-8 w-8 rounded-full ring-1 ring-white/20"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500/30 text-xs font-bold text-indigo-200">
                    {googleUser.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{googleUser.name}</p>
                  <p className="truncate text-[11px] text-slate-400">{googleUser.email}</p>
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={onManualSync}
                  disabled={syncState === 'syncing'}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-500/15 px-2.5 py-1.5 text-xs font-medium text-indigo-300 transition-colors hover:bg-indigo-500/25 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  今すぐ同期
                </button>
                <button
                  onClick={onLogout}
                  className="flex items-center justify-center rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                  title="ログアウト"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] leading-relaxed text-slate-400">
                ID＋パスワード登録なら13歳以下でもPC・スマホ同期できます。
              </p>
              <button
                onClick={() => {
                  onOpenAccountAuth();
                  onCloseMobile();
                }}
                disabled={syncState === 'connecting'}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-indigo-400 active:scale-[0.98] disabled:opacity-60"
              >
                <UserPlus className="h-3.5 w-3.5" />
                IDで登録・ログイン
              </button>
              <button
                onClick={hasClientId ? onGoogleLogin : onOpenGoogleSettings}
                disabled={syncState === 'connecting'}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/[0.08] px-3 py-2 text-xs font-medium text-slate-200 transition-all hover:bg-white/[0.14] active:scale-[0.98] disabled:opacity-60"
              >
                <LogIn className="h-3.5 w-3.5" />
                {hasClientId ? 'Googleでログイン' : 'Googleドライブ連携'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{content}</aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{content}</aside>
        </div>
      )}
    </>
  );
}
