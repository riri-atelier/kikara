# Kikara ストア掲載文（日本語）＆ 審査フォーム回答テンプレ

## 1. ストア掲載項目（コピペ用）

### 名前（Chrome Web Store / Firefox AMO / Thunderbird ATN 共通）
```text
Kikara（キカラ）— メール送信前の曜日ズレ・不適切語ポカヨケ
```

### 短い説明（132文字以内：現在 74 文字）
```text
編集中に気づく、送信前のポカヨケ。問題がなければ何も表示せず、曜日ズレ・ありえない日付・不適切語があるときだけ送信ボタン横にそっと知らせます。
```

### 詳細説明
```text
「毎回出る確認ダイアログは、そのうち誰も見なくなる。」

Kikara（キカラ）は、「猿も木から落ちる」うっかりミスをメール編集中にそっと知らせるポカヨケ拡張機能です（ブラウザ版は Gmail に対応）。
既存の誤送信防止ツールのように送信のたび確認画面で割り込むことはありません。

■ 問題がなければ何も表示しない。間違いがあるときだけ、そっと知らせる
下書きに問題がないときは、バッジもポップアップも一切出しません。
間違いがあるときだけ、送信ボタンのすぐ横に具体的な中身（例：「2026年12月28日(日) → 12月28日（月）」）を小さく表示します。
送信クリック自体は邪魔しないため、普段のメール操作を妨げません。

■ 誤爆しないチェックだけに厳選（初期値 ON は 3 つだけ）
1. 日付と曜日のズレ
   - 例：「12月28日（日）」「12月26日は日曜日です」「12/28(水)」「12-28(水)」「令和8年12月28日（土）」「Dec 28 (Fri)」
   - 曜日の勘違いや西暦の打ち間違いによる曜日ズレをローカル計算で検知します。
2. ありえない日付
   - 例：「2月30日」「4月31日」、非うるう年の「2月29日」など実在しない日付を検知します。
3. 不適切・センシティブな表現（内蔵辞書）
   - 音声入力の誤変換やハラスメント語・暴言を内蔵辞書で検知します。
   - 医療・保育・ビジネス一般語や返信の引用文では誤爆しない設計です。設定画面に単語一覧は表示されず、送信ボタン横のバッジにも生々しい語句は伏せて表示します。

■ 自分で追加できるカスタムNGワード
4. 本文・件名のNGワード
   - 「〇〇様」「極秘案件名」など、自分で登録した語句を検知します（返信の引用文は除外）。
5. 添付ファイル名のNGワード
   - 「下書き」「社外秘」「draft」など、自分で登録した語句や Office 一時ロックファイル（~$...）を検知します。

■ 100% ローカル動作・最小権限
- メール本文・宛先・添付ファイル名が外部サーバーへ送信されることは一切ありません。
- 要求権限は設定保存用の storage のみ。外部通信・トラッキングは一切行っていません。
```

### カテゴリ・言語
- カテゴリ：**仕事効率化（Productivity）**
- 言語：日本語（英語も併用可）

---

## 2. Chrome Web Store 審査フォーム用回答（英語・そのままコピペOK）

### Single Purpose Description（単一目的の説明）
```text
Kikara locally checks email compose drafts on Gmail for objective date/weekday inconsistencies (mismatched weekday or non-existent calendar dates) and sensitive/user-defined NG words, showing an inline badge next to the Send button only when an issue is found.
```

### Permission Justification：`storage`
```text
Used exclusively to save the user's local toggle preferences and optional custom NG words on-device via chrome.storage.local. No data is synced or sent to external servers.
```

### Host / Content Script Justification：`https://mail.google.com/*`
```text
The extension runs its content script solely on Gmail compose pages (https://mail.google.com/*) to read the active draft locally (excluding quoted replies and signatures) and render an inline warning badge next to the Send button when needed. No network requests are made.
```

### Are you using remote code?
- **No, I am not using remote code.**

### Privacy Practices（データ使用の開示）
- すべてのデータ種別のチェックボックス：**未選択（収集なし）**
- 3つの宣誓チェックボックス（限定使用ポリシー準拠等）：**すべてチェック ON**
