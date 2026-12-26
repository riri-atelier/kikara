# Kikara v1.0.0 ストア公開チェックリスト（Riri Atelier 名義・本名完全分離版）

## 1. 生成済みの提出ファイル（`npm run build` で毎回3環境同時生成）
- **Chrome Web Store 用**：`dist/kikara-chrome-v1.0.0.zip`
- **Firefox Add-ons (AMO) 用**：`dist/kikara-firefox-v1.0.0.zip`
- **Thunderbird Add-ons (ATN) 用**：`dist/kikara-thunderbird-v1.0.0.xpi`

## 2. ストア用画像（`store/assets/`）
- `screenshot-1-hero.png`（1280×800 RGB PNG）
- `screenshot-2-detail.png`（1280×800 RGB PNG）
- `screenshot-3-settings.png`（1280×800 RGB PNG）
- `promo-small-440x280.png`（440×280 RGB PNG）
- アイコン：`src/icons/icon128.png`（128×128 PNG）

## 3. 公開手順

### Step A：りり専用の連絡先メール（作成済み）
- **`riri-atelier@pm.me`**
- これをストアの公開サポート連絡先・Firefox / Thunderbird 開発者アカウント・プライバシーポリシー連絡先に使う

### Step B：プライバシーポリシー URL を無料公開（GitHub Organization）
1. GitHub にログイン → 右上 `+` → **New organization** → 無料プラン（Free）で **`riri-atelier`** を作成
2. Organization の **People** タブで、自分のアカウントの表示設定が **Private** になっていることを確認（初期値で Private）
3. `riri-atelier` の中に Public リポジトリ **`kikara`** を作成し、このフォルダから push
4. リポジトリの **Settings** → **Pages** → Source を `Deploy from a branch`、Branch を `main` / `/docs` に設定して Save
5. 発行される URL：`https://riri-atelier.github.io/kikara/privacy-policy.html`

### Step C：Firefox Add-ons (AMO) へ公開（登録無料・Googleアカウント不要）
1. https://addons.mozilla.org/developers/ に Proton メールで登録・ログイン
2. 公開者名（Author display name）を **`Riri Atelier`** に設定
3. 「新しいアドオンを送信」→「このサイト上（On this site）」を選択し、`dist/kikara-firefox-v1.0.0.zip` をアップロード
4. ソースコード提出を求められた場合は、リポジトリの URL（または `node_modules`・`dist` を除いた ZIP）とビルド手順 `npm ci && npm run build:firefox` を記載
5. `store/listing-ja.md` / `store/listing-en.md` と `store/assets/screenshot-*.png` を登録して申請

### Step D：Chrome Web Store へ公開（初回のみデベロッパー登録 $5）
1. りり用の Google アカウントを作成（裏のログイン専用・年齢はサトシ本人でOK）
2. https://chrome.google.com/webstore/devconsole でデベロッパー登録（非トレーダー／無料拡張なら公開画面に本名・住所は出ません）
3. アカウントタブで公開者名（Publisher display name）を **`Riri Atelier`**、公開サポートメールに Proton メールを設定
4. 「新しいアイテム」→ `dist/kikara-chrome-v1.0.0.zip` をアップロード
5. `store/listing-ja.md` の掲載文・審査フォーム回答テンプレ、`store/assets/*.png`、Step B のプライバシーポリシー URL を入力して申請

### Step E：Thunderbird Add-ons (ATN) へ公開（登録無料・Googleアカウント不要）
1. Thunderbird で `dist/kikara-thunderbird-v1.0.0.xpi` を 1 回動作確認
2. https://addons.thunderbird.net/developers/ からアップロード＆掲載文登録
