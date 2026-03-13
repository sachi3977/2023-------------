# 📷 Notion 写真アップロードアプリ

AndroidでもiPhoneでも、カメラで撮影した写真を指定のNotionデータベースに直接アップロードできるPWA（Progressive Web App）です。

---

## 機能

- **カメラ直接起動** または **アルバムから選択**（Android・iPhone両対応）
- 写真のプレビュー確認後にアップロード
- タイトル・メモを添えてNotionページを自動作成
- Notionデータベースのプロパティ構造に**自動対応**（files型、title型、rich_text型）
- 設定はブラウザのLocalStorageに保存（再入力不要）
- **PWA対応**：ホーム画面に追加してアプリのように使用可能
- ダーク/ライトモード自動切り替え

---

## セットアップ

### 1. インストール

```bash
git clone <このリポジトリ>
cd notion-photo-upload
npm install
```

### 2. サーバー起動

```bash
npm start
# → http://localhost:3000 で起動
```

開発時は自動リロード付きで起動:

```bash
npm run dev
```

### 3. Notion側の設定

#### インテグレーション作成
1. [https://www.notion.so/my-integrations](https://www.notion.so/my-integrations) にアクセス
2. 「新しいインテグレーション」を作成
3. **「ファイルのアップロード」権限を有効化**
4. シークレットトークン（`secret_xxx...`）をコピー

#### データベースの準備
1. Notionでデータベースを開く
2. 「...」→「接続」→ 作成したインテグレーションを追加
3. データベースに **「ファイル＆メディア」型のプロパティを追加**
4. データベースURLからIDをコピー

**データベースIDの見つけ方:**
```
https://www.notion.so/workspace/【ここの32文字】?v=...
```

### 4. アプリの設定

1. ブラウザで `http://localhost:3000` を開く
2. 右上の ⚙️ をタップ
3. Notionトークンとデータベースを入力
4. 「接続テスト」で確認 → 「保存する」

---

## スマホでの使い方

### ホーム画面に追加（PWAとして使用）

**iPhone (Safari):**
1. Safariでサーバーのアドレスを開く
2. 共有ボタン →「ホーム画面に追加」

**Android (Chrome):**
1. Chromeでサーバーのアドレスを開く
2. 「...」→「ホーム画面に追加」またはアドレスバーのインストールアイコン

### 写真のアップロード

1. 「カメラで撮影」または「アルバムから選択」をタップ
2. 写真を確認
3. タイトル・メモを入力（省略可）
4. 「Notionにアップロード」をタップ
5. 成功するとNotionページへのリンクが表示されます

---

## Notionデータベースのプロパティ対応表

| Notionプロパティ型 | 対応内容 |
|---|---|
| `title` | 写真のタイトル（必須） |
| `files` | アップロードされた写真ファイル |
| `rich_text` | メモ（プロパティ名に「メモ/memo/note」等を含む場合） |

---

## 外部公開（スマホからアクセス）

同じWi-Fiネットワーク内なら、PCのIPアドレスでアクセス可能です。

```bash
# MacOS/Linux でIPアドレス確認
ifconfig | grep "inet "

# Windows
ipconfig
```

例: `http://192.168.1.5:3000` をスマホのブラウザで開く

インターネット経由でアクセスするには [Railway](https://railway.app)、[Render](https://render.com)、[Fly.io](https://fly.io) などにデプロイしてください。

---

## アイコン生成（オプション）

高品質なアイコンを生成する場合:

```bash
npm install canvas  # canvas ライブラリをインストール
node generate-icons.js
```

---

## 技術スタック

- **Backend**: Node.js + Express
- **File Handling**: Multer（メモリストレージ）
- **Notion**: @notionhq/client + Notion Files API
- **Frontend**: Vanilla HTML/CSS/JS（フレームワークなし）
- **PWA**: Service Worker + Web App Manifest
