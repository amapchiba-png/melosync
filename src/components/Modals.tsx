import { useEffect, useState } from 'react';
import { BookOpen, Check, Cloud, Copy, ExternalLink, KeyRound, Laptop, Settings2, Smartphone, UserPlus, X } from 'lucide-react';
import { SUPABASE_SETUP_SQL, type SupabaseConfig } from '../services/supabaseSync';

interface PlaylistModalProps {
  isOpen: boolean;
  initialName?: string;
  initialDescription?: string;
  mode: 'create' | 'edit';
  onClose: () => void;
  onSubmit: (name: string, description: string) => void;
}

export function PlaylistModal({
  isOpen,
  initialName = '',
  initialDescription = '',
  mode,
  onClose,
  onSubmit,
}: PlaylistModalProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setDescription(initialDescription);
    }
  }, [isOpen, initialName, initialDescription]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed, description.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#141827] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">
            {mode === 'create' ? '新しいプレイリスト' : 'プレイリストを編集'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              プレイリスト名
            </label>
            <input
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例：ドライブ用BGM、作業用プレイリスト"
              className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              メモ・説明（任意）
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="どんなプレイリストかメモを残せます"
              className="w-full resize-none rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-500 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              {mode === 'create' ? '作成する' : '保存する'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface GoogleSettingsModalProps {
  isOpen: boolean;
  currentClientId: string;
  onClose: () => void;
  onSaveAndConnect: (clientId: string) => void;
}

export function GoogleSettingsModal({
  isOpen,
  currentClientId,
  onClose,
  onSaveAndConnect,
}: GoogleSettingsModalProps) {
  const [clientId, setClientId] = useState(currentClientId);
  const [copiedOrigin, setCopiedOrigin] = useState(false);

  useEffect(() => {
    if (isOpen) setClientId(currentClientId);
  }, [isOpen, currentClientId]);

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';

  const copyOrigin = () => {
    void navigator.clipboard.writeText(currentOrigin);
    setCopiedOrigin(true);
    window.setTimeout(() => setCopiedOrigin(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = clientId.trim();
    if (!trimmed) return;
    onSaveAndConnect(trimmed);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-[#141827] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Googleドライブ同期の設定</h2>
              <p className="text-xs text-slate-400">PC・スマホ間で曲とプレイリストを自動同期</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 space-y-2.5 rounded-2xl bg-white/[0.03] p-4 text-xs leading-relaxed text-slate-300 ring-1 ring-white/[0.06]">
          <p className="font-semibold text-indigo-300">初回セットアップ手順（無料・クレカ不要）</p>
          <ol className="list-decimal space-y-1.5 pl-4 text-slate-300">
            <li>
              <a
                href="https://console.cloud.google.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-indigo-400 underline hover:text-indigo-300"
              >
                Google Cloud Console
                <ExternalLink className="h-3 w-3" />
              </a>
              で新しいプロジェクトを作成し、<strong>Google Drive API</strong> を有効化します。
            </li>
            <li>
              「OAuth同意画面」を外部（テスト）で作成し、自分のGoogleメールアドレスをテストユーザーに追加します。
            </li>
            <li>
              「認証情報」→「OAuthクライアントID（ウェブアプリケーション）」を作成し、<strong>承認済みのJavaScript生成元</strong>に下のURLを追加します：
              <div className="mt-1.5 flex items-center gap-2 rounded-lg bg-black/40 px-2.5 py-1.5 font-mono text-[11px] text-cyan-300">
                <span className="truncate">{currentOrigin}</span>
                <button
                  type="button"
                  onClick={copyOrigin}
                  className="ml-auto shrink-0 rounded px-1.5 py-0.5 text-slate-300 hover:bg-white/10"
                >
                  {copiedOrigin ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </li>
            <li>発行されたクライアントIDを下に入力して接続します（`.env` に `VITE_GOOGLE_CLIENT_ID` として保存も可能です）。</li>
          </ol>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Google OAuth クライアントID
            </label>
            <input
              type="text"
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="xxxxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
              className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white"
            >
              閉じる
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-500 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              保存してGoogleログイン
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface InstallGuideModalProps {
  isOpen: boolean;
  isIos: boolean;
  onClose: () => void;
}

export function InstallGuideModal({ isOpen, isIos, onClose }: InstallGuideModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#141827] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">アプリとしてインストール</h2>
              <p className="text-xs text-slate-400">ブラウザ枠なしで専用アプリのように起動できます</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-slate-300">
          {isIos ? (
            <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/[0.06]">
              <p className="mb-2 font-semibold text-cyan-300">iPhone / iPad の場合</p>
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>画面下（または上）の <strong>共有ボタン（□に↑）</strong> をタップします。</li>
                <li>メニューを少し下にスクロールして <strong>「ホーム画面に追加」</strong> をタップします。</li>
                <li>右上の <strong>「追加」</strong> を押すと、ホーム画面から単独アプリとして開けます！</li>
              </ol>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/[0.06]">
                <p className="mb-2 font-semibold text-indigo-300">PC（Edge / Chrome）の場合</p>
                <ol className="list-decimal space-y-1.5 pl-4">
                  <li>アドレスバー右端にある <strong>インストールアイコン（＋やPCマーク）</strong> をクリックします。</li>
                  <li>またはメニュー → <strong>「アプリ」→「このサイトをアプリとしてインストール」</strong> を選びます。</li>
                  <li>デスクトップやタスクバーから独立ウィンドウで起動できます！</li>
                </ol>
              </div>
              <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/[0.06]">
                <p className="mb-2 font-semibold text-cyan-300">Android / iPhone の場合</p>
                <p>ブラウザのメニューから <strong>「アプリをインストール」</strong> または <strong>「ホーム画面に追加」</strong> を選ぶだけでアプリ化できます。</p>
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl bg-indigo-500 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}

interface AccountAuthModalProps {
  isOpen: boolean;
  supabaseConfig: SupabaseConfig;
  isBusy: boolean;
  onClose: () => void;
  onSaveSupabaseConfig: (cfg: SupabaseConfig) => void;
  onSignUp: (username: string, password: string, displayName: string) => Promise<void>;
  onSignIn: (username: string, password: string) => Promise<void>;
}

export function AccountAuthModal({
  isOpen,
  supabaseConfig,
  isBusy,
  onClose,
  onSaveSupabaseConfig,
  onSignUp,
  onSignIn,
}: AccountAuthModalProps) {
  const isConfigured = Boolean(supabaseConfig.url && supabaseConfig.anonKey);
  const [section, setSection] = useState<'auth' | 'setup' | 'guide'>(
    isConfigured ? 'auth' : 'setup'
  );
  const [tab, setTab] = useState<'signup' | 'login'>('signup');

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const [urlInput, setUrlInput] = useState(supabaseConfig.url);
  const [keyInput, setKeyInput] = useState(supabaseConfig.anonKey);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setUrlInput(supabaseConfig.url);
      setKeyInput(supabaseConfig.anonKey);
      setSection(supabaseConfig.url && supabaseConfig.anonKey ? 'auth' : 'setup');
    }
  }, [isOpen, supabaseConfig]);

  if (!isOpen) return null;

  const handleCopySql = () => {
    void navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
    setCopiedSql(true);
    window.setTimeout(() => setCopiedSql(false), 2000);
  };

  const handleSaveServer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || !keyInput.trim()) return;
    onSaveSupabaseConfig({ url: urlInput.trim(), anonKey: keyInput.trim() });
    setSection('auth');
    setError('');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (tab === 'signup') {
        await onSignUp(username, password, displayName);
      } else {
        await onSignIn(username, password);
      }
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '処理に失敗しました。');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-[#141827] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400">
              {section === 'guide' ? (
                <BookOpen className="h-5 w-5" />
              ) : section === 'setup' ? (
                <Settings2 className="h-5 w-5" />
              ) : tab === 'signup' ? (
                <UserPlus className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-white">アカウント登録・同期設定</h2>
              <p className="text-xs text-slate-400">13歳以下でもOK・メールアドレス不要でPC＆スマホ同期</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Top 3-section switcher */}
        <div className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-white/[0.05] p-1">
          <button
            type="button"
            onClick={() => setSection('auth')}
            disabled={!isConfigured}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors disabled:opacity-40 ${
              section === 'auth'
                ? 'bg-indigo-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            ID登録・ログイン
          </button>
          <button
            type="button"
            onClick={() => setSection('setup')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
              section === 'setup'
                ? 'bg-indigo-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            クラウド接続設定
          </button>
          <button
            type="button"
            onClick={() => setSection('guide')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
              section === 'guide'
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-cyan-300 hover:bg-cyan-500/10'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            PC・スマホ完全ガイド
          </button>
        </div>

        {section === 'guide' ? (
          <div className="space-y-4 text-xs leading-relaxed text-slate-300">
            <div className="rounded-2xl bg-gradient-to-br from-indigo-500/15 to-cyan-500/10 p-4 ring-1 ring-indigo-500/30">
              <p className="text-sm font-bold text-white">
                PC・スマホ共通アクセスURL
              </p>
              <p className="mt-1 break-all font-mono text-cyan-300">
                https://amapchiba-png.github.io/melosync/
              </p>
            </div>

            {/* PC Guide */}
            <div className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.07]">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-indigo-300">
                <Laptop className="h-4 w-4" />
                1. パソコン（Windows）での使い方
              </h3>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>起動</strong>：デスクトップの <strong>「MeloSync」</strong> アイコンからブラウザ枠なしの専用アプリとして起動できます（タスクバーにピン留めもOK）。
                </li>
                <li>
                  <strong>音楽を追加</strong>：<strong>「音楽ファイルを追加」</strong> ボタン、または曲ファイルを画面に <strong>ドラッグ＆ドロップ</strong>（MP3 / MPEG / MP4 / M4A / WAV / OGG / FLAC 対応）。
                </li>
                <li>
                  <strong>プレイリスト作成</strong>：左メニュー <strong>「＋ 新規作成」</strong> で作成し、各曲右側の <strong>≡+</strong> ボタンで追加します。
                </li>
                <li>
                  <strong>曲順の並び替え</strong>：「すべての曲」でもプレイリスト内でも、左端（<strong>⋮⋮</strong>）をドラッグ、または右側の <strong>↑ / ↓</strong> ボタンで自由に変更できます。
                </li>
                <li>
                  <strong>再生機能</strong>：下部バーでシャッフル・リピート（オフ / 全曲 / 1曲）・シーク・音量を操作できます。
                </li>
              </ul>
            </div>

            {/* Smartphone Guide */}
            <div className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.07]">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-cyan-300">
                <Smartphone className="h-4 w-4" />
                2. スマホ（iPhone / Android）での使い方＆同期手順
              </h3>
              <ol className="list-decimal space-y-2 pl-5">
                <li>
                  <strong>アプリ化する（Safari / Chrome の枠を消す）</strong>：
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-400">
                    <li><strong>iPhone (Safari)</strong>：上のURLを開く → 共有ボタン（□に↑）→ <strong>「ホーム画面に追加」</strong> → <strong>「追加」</strong></li>
                    <li><strong>Android (Chrome)</strong>：上のURLを開く → メニュー → <strong>「アプリとしてインストール」</strong></li>
                  </ul>
                </li>
                <li>
                  <strong>クラウドに接続する（初回1回だけ）</strong>：
                  ホーム画面のMeloSyncを開き、右上 <strong>「アカウント」</strong> → <strong>「クラウド接続設定」</strong> タブに、PCと同じ <strong>API URL</strong> と <strong>Publishable key</strong> を入力して保存します。
                </li>
                <li>
                  <strong>ログインして同期する</strong>：
                  <strong>「ID登録・ログイン」</strong> タブ → <strong>「登録済みIDでログイン」</strong> を選び、PCで作った <strong>ユーザーID</strong> と <strong>パスワード</strong> を入力すると、曲とプレイリストが自動同期されます！
                </li>
                <li>
                  <strong>スマホでの操作</strong>：
                  曲をタップで再生（2回目以降は端末キャッシュから即再生）。下部バーをタップで全画面プレイヤーになり、ロック画面操作にも対応しています。曲順変更は右側の <strong>↑ / ↓</strong> ボタンで操作できます。
                </li>
              </ol>
            </div>

            {/* Under-13 & Tips */}
            <div className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.07]">
              <h3 className="mb-2 text-sm font-bold text-emerald-300">
                3. 13歳以下のお子さん・家族での利用＆コツ
              </h3>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>メール・Googleアカウント不要</strong>：同じクラウド接続のまま、人ごとに別の <strong>ユーザーID＋パスワード</strong> を登録すれば、それぞれ専用のプレイリストを持てます。
                </li>
                <li>
                  <strong>すぐ最新を反映したいとき</strong>：別端末で曲を追加・並び替えした直後は、メニューの <strong>「今すぐ同期」</strong> を押すと即反映されます。
                </li>
                <li>
                  <strong>アイコンの意味</strong>：緑の雲マーク（☁）＝クラウド同期済み、ハードディスク＝この端末のみ保存中。
                </li>
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSection(isConfigured ? 'auth' : 'setup')}
                className="rounded-xl bg-indigo-500 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
              >
                {isConfigured ? 'ID登録・ログインへ' : 'クラウド接続設定へ'}
              </button>
            </div>
          </div>
        ) : section === 'setup' ? (
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl bg-white/[0.03] p-4 text-xs leading-relaxed text-slate-300 ring-1 ring-white/[0.06]">
              <p className="font-semibold text-indigo-300">
                初回のみ：無料クラウド（Supabase）の接続設定（クレカ不要）
              </p>
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>
                  <a
                    href="https://supabase.com/dashboard"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-400 underline hover:text-indigo-300"
                  >
                    Supabase
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  で無料プロジェクトを作成します。
                </li>
                <li>
                  左メニュー <strong>Authentication → Providers → Email</strong> で
                  <strong>「Confirm email」をオフ</strong>にして保存します（これでメール不要のID登録ができます）。
                </li>
                <li>
                  左メニュー <strong>SQL Editor</strong> に下のSQLを貼り付けて <strong>Run</strong> を押します：
                  <div className="mt-1.5">
                    <button
                      type="button"
                      onClick={handleCopySql}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/20 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
                    >
                      {copiedSql ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          SQLをコピーしました！
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          セットアップ用SQLをコピー
                        </>
                      )}
                    </button>
                  </div>
                </li>
                <li>
                  左下の歯車 <strong>Project Settings → Data API</strong> で <strong>Project URL</strong> をコピーし、
                  <strong>Project Settings → API Keys</strong> で <strong>Publishable key</strong>（`sb_publishable_...`）をコピーして下に入力します（Legacyタブの `anon` キーでもOK）。
                </li>
              </ol>
            </div>

            <form onSubmit={handleSaveServer} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Supabase Project URL
                </label>
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://xxxxxxxxxxxx.supabase.co"
                  className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Supabase Publishable Key（または anon key）
                </label>
                <input
                  type="text"
                  required
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="sb_publishable_... または eyJhbGci..."
                  className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                {isConfigured && (
                  <button
                    type="button"
                    onClick={() => setSection('auth')}
                    className="rounded-xl px-4 py-2 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  >
                    ログイン画面に戻る
                  </button>
                )}
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-500 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
                >
                  保存してID登録へ進む
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.05] p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setError('');
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  tab === 'signup'
                    ? 'bg-indigo-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                新しく登録する
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  tab === 'login'
                    ? 'bg-indigo-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                登録済みIDでログイン
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200 ring-1 ring-rose-500/35">
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  ユーザーID（半角英数字 3〜24文字）
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="例: yuki_music"
                  className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-indigo-500"
                />
              </div>

              {tab === 'signup' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    ニックネーム（任意・画面に表示されます）
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="例: ゆき"
                    className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-indigo-500"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  パスワード（6文字以上）
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-indigo-500"
                />
              </div>

              <p className="text-[11px] leading-relaxed text-slate-400">
                メールアドレスやGoogleアカウントは不要です。決めたユーザーIDとパスワードをスマホでも入力すると、プレイリストと曲が自動で同期されます。
              </p>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="rounded-xl bg-indigo-500 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                >
                  {isBusy
                    ? '処理中...'
                    : tab === 'signup'
                      ? 'アカウントを作成する'
                      : 'ログインする'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
