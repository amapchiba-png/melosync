# MeloSync — Googleドライブ連携クラウド音楽プレイヤー

音楽ファイル（MP3 / M4A / WAV / OGG / FLAC 等）をアップロードしてプレイリストを作成し、**GoogleアカウントでログインすることでPCとスマホ間で曲とプレイリストを自動同期**できるWebアプリ（PWA対応）です。

## 主な機能
- **音楽ファイルの追加**: ドラッグ＆ドロップまたはファイル選択で複数曲を一括追加（ID3タグ・ファイル名から曲名・アーティスト名を自動取得）
- **プレイリスト管理**: 作成・名前変更・削除、曲の追加・削除
- **曲順の並び替え**: PCではドラッグ＆ドロップ、スマホでは上下ボタンで直感的に並び替え
- **プレイヤー機能**: シャッフル再生、リピート（オフ / 全曲 / 1曲）、シークバー、音量調整、スマホのロック画面操作（Media Session API）
- **Googleドライブ同期**: 自分のGoogleドライブ（無料15GB）内の `MeloSync` フォルダに音声ファイルと `library.json` を保存。スマホから同じGoogleアカウントでログインするとPCで作ったプレイリストをそのまま再生できます
- **ローカル保存モード**: Google未設定でもIndexedDBを使ってブラウザ上で今すぐ試せます

---

## ローカル起動方法

```bash
npm install
npm run dev
```

ブラウザで `http://localhost:5173` を開いてください。

---

## Googleドライブ連携（PC・スマホ同期）のセットアップ手順（無料・クレカ不要）

1. [Google Cloud Console](https://console.cloud.google.com/) を開き、新しいプロジェクトを作成します。
2. 左メニュー「APIとサービス」→「ライブラリ」から **Google Drive API** を検索して有効にします。
3. 「APIとサービス」→「OAuth同意画面」を開き、User Type を **外部** にしてアプリ名（例：`MeloSync`）を登録します。
   - 「テストユーザー」に**自分のGoogleメールアドレス**を追加します。
4. 「APIとサービス」→「認証情報」→「認証情報を作成」→ **OAuth クライアント ID** を選びます。
   - アプリケーションの種類：**ウェブ アプリケーション**
   - 承認済みの JavaScript 生成元：
     - ローカル用：`http://localhost:5173`
     - スマホからアクセスする公開URL（Vercel / Netlify / Cloudflare Pages等にデプロイしたURL）：例 `https://your-app.vercel.app`
5. 発行されたクライアントID（`xxxx.apps.googleusercontent.com`）を `.env` に書くか、アプリ画面の「Google連携を設定」に貼り付けます。

```env
VITE_GOOGLE_CLIENT_ID=あなたのクライアントID.apps.googleusercontent.com
```

### スマホから使うコツ
- Vercel や Cloudflare Pages（どちらも無料）にこのプロジェクトをデプロイして公開URLを発行し、そのURLをGoogle Cloud Consoleの「承認済みの JavaScript 生成元」に追加すれば、外出先のスマホからもいつでもPCで作ったプレイリストを聴けます。
- スマホのブラウザで「ホーム画面に追加」すると、アプリのように全画面で使えます。
