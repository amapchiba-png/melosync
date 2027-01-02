import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || '画面の表示中にエラーが発生しました。',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('MeloSync render error:', error, info);
  }

  handleHardReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // Ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#0b0d14] px-6 text-center text-slate-100">
          <div className="max-w-md rounded-3xl border border-white/10 bg-[#131726] p-6 shadow-2xl">
            <h1 className="text-lg font-bold text-white">表示エラーが発生しました</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              アプリの更新直後や古いキャッシュの影響で画面が正しく表示できないことがあります。
              下のボタンからキャッシュをクリアして再読み込みしてください。
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 break-words rounded-xl bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200 ring-1 ring-rose-500/25">
                {this.state.errorMessage}
              </p>
            )}
            <button
              onClick={() => void this.handleHardReload()}
              className="mt-5 w-full rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-indigo-400"
            >
              キャッシュをクリアして再読み込み
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
