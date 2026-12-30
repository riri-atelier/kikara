# Kikara（キカラ） v1.0

> 猿も木から落ちる——うっかりミスを静かに防ぐ、100%ローカル動作のメール送信前ポカヨケ拡張機能。

**普段は完全無音。日付と曜日のズレ・ありえない日付・不適切語や指定NGワードだけ、送信ボタンの横に静かに知らせる 100% ローカル動作のポカヨケ拡張機能です。**  
単一の TypeScript ソースから **Chrome / Firefox / Thunderbird** の 3 環境向けに同時ビルドできます。

- **うるさくならない（ゼロ・ノイズ設計）**：誤爆の芽がある機能はすべて削ぎ落とし、客観的に 100% 間違いと言える点だけ検知します。問題 0 件なら何も表示しません。
- **送信を邪魔しない**：ブラウザ版は送信クリックを横取りせず、送信ボタンのすぐ横に具体的な中身つきバッジを表示します（クリックで詳細表示）。
- **AI不使用・完全ローカル**：外部サーバーや AI API への送信は一切なし。最小権限（ブラウザ版は `storage` のみ）で動作します。

---

## インストール（公式ストア）

- **Firefox（Gmail 向け）**：[Firefox Add-ons（AMO）](https://addons.mozilla.org/addon/kikara/)
- **Thunderbird**：[Thunderbird Add-ons（ATN）](https://addons.thunderbird.net/addon/kikara/)
- **プライバシーポリシー**：[https://riri-atelier.github.io/kikara/privacy-policy.html](https://riri-atelier.github.io/kikara/privacy-policy.html)

---

## v1.0 のチェック機能（全 5 項目）

### 初期値 ON（入れてそのまま使える 3 項目）
1. **日付と曜日のズレ**：`12月28日（日）` → 実際は月曜日（西暦・和暦・月日のみ・全角・英語月名に対応）
2. **ありえない日付**：`2月30日`、`4月31日`、非うるう年の `2月29日` など
3. **不適切・センシティブな表現**：音声入力の誤変換やハラスメント語を内蔵辞書で検知（医療・ビジネス一般語や返信の引用文では誤爆しない設計。画面に単語一覧は露出しません）

### 初期値 OFF（必要な人だけ登録して使える 2 項目）
4. **本文・件名のNGワード（任意）**：自分で登録した語句を検知（返信の引用文は除外）
5. **添付ファイル名のNGワード（任意）**：自分で登録したファイル名ワードや一時ロックファイル（`~$...`, `.tmp`, `.bak`）を検知

---

## セットアップ・ビルド・テスト

```bash
npm install
npm run check   # 型チェック + ユニットテスト + Chrome / Firefox / Thunderbird / Demo ビルド
```

個別ビルド：

```bash
npm run build:chrome        # dist/chrome
npm run build:firefox       # dist/firefox
npm run build:thunderbird   # dist/thunderbird + dist/send-pokayoke-thunderbird.xpi
```

---

## ローカル読み込み手順

- **Chrome / Edge / Brave**：`chrome://extensions`（デベロッパーモード ON）→「パッケージ化されていない拡張機能を読み込む」→ `dist/chrome`
- **Firefox**：`about:debugging#/runtime/this-firefox` →「一時的なアドオンを読み込む…」→ `dist/firefox/manifest.json`
- **Thunderbird**：ツール → 開発ツール → アドオンをデバッグ →「一時的なアドオンを読み込む…」→ `dist/thunderbird/manifest.json`（または `dist/send-pokayoke-thunderbird.xpi`）
- **単体プレビュー**：`dist/demo/playground.html` をブラウザで開くと実メール不要で動作を確認できます。
