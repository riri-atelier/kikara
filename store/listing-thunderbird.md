# Kikara Thunderbird Add-ons (ATN) 掲載文（コピペ用）

提出ファイル：`dist/kikara-thunderbird-v1.0.0.xpi`
提出先：https://addons.thunderbird.net/developers/
プライバシーポリシー URL：`https://riri-atelier.github.io/kikara/privacy-policy.html`
サポートメール：`riri-atelier@pm.me`

---

## 日本語（Japanese）

### 名前（Name）
```text
Kikara（キカラ）— 送信前の曜日ズレ・不適切語ポカヨケ
```

### 要約（Summary / 250文字以内）
```text
問題がなければ完全無音。日付と曜日のズレ・ありえない日付・不適切語や登録NGワードがあるときだけ、送信前に確認ウィンドウでそっと知らせる 100% ローカル動作のポカヨケです。
```

### 詳細説明（Description）
```text
「毎回出る確認ダイアログは、そのうち誰も見なくなる。」

Kikara（キカラ）は、「猿も木から落ちる」うっかりミスを送信直前にそっと防ぐ、Thunderbird 向けのポカヨケアドオンです。

■ 問題がなければ完全無音。間違いがあるときだけ止める
下書きに問題が 0 件のときは、確認ウィンドウも通知も一切出さずにそのまま送信します。
曜日ズレ・ありえない日付・不適切語や指定NGワードが見つかったときだけ送信を一時停止し、確認ウィンドウで該当箇所と正しい曜日の候補を知らせます。

■ 誤爆しないチェックだけに厳選（初期値 ON は 3 つ）
1. 日付と曜日のズレ
   - 例：「12月28日（日）」「12/28(水)」「令和8年12月28日（土）」「Dec 28 (Fri)」など
   - 曜日の勘違いや西暦の打ち間違いをローカル計算で検知し、正しい曜日を提示します。
2. ありえない日付
   - 例：「2月30日」「4月31日」、非うるう年の「2月29日」など実在しない日付を検知します。
3. 不適切・センシティブな表現（内蔵辞書）
   - 音声入力の誤変換や不適切な語句を内蔵辞書で検知します（返信の引用文や一般的な医療・ビジネス語での誤爆を抑えた設計）。

■ 自分で追加できるカスタムNGワード（初期値 OFF）
4. 本文・件名のNGワード
   - 「〇〇様」「極秘案件名」など、自分で登録した語句を検知します（返信の引用文は除外）。
5. 添付ファイル名のNGワード
   - 「下書き」「社外秘」「draft」などの指定ワードや、Office の一時ロックファイル（~$...）を検知します。

■ 100% ローカル動作・AI不使用・最小権限
- メール本文・宛先・添付ファイル名が外部サーバーや AI へ送信されることは一切ありません。
- 要求権限は送信前チェック用の compose と設定保存用の storage のみ。外部通信・トラッキングは一切行っていません。
```

---

## 英語（English / 任意で併用）

### Name
```text
Kikara — Pre-Send Date & Word Guard
```

### Summary
```text
Silent when your draft is clean. Pops up a confirmation window before sending only when weekday mismatches, impossible dates, or sensitive/NG words are detected. 100% local.
```

### Description
```text
Tools that pop up on every email eventually get ignored.

Kikara (inspired by the Japanese proverb "Even monkeys fall from trees") runs 100% locally in Thunderbird immediately before sending. When your draft has 0 issues, it stays completely silent and lets your email send normally. Only when an objective mistake or registered NG word is detected does Kikara pause sending and show a clear confirmation window.

Core checks (ON by default):
1. Date & Weekday Mismatch (e.g., "Dec 28 (Sun)" when it is Monday; supports ISO, slash, hyphen, English month names, and Japanese formats)
2. Impossible Calendar Dates (e.g., Feb 30, Apr 31, non-leap Feb 29)
3. Sensitive / Profanity Guard (built-in dictionary, excluding quoted replies)

Optional custom checks (OFF by default):
4. Custom Body / Subject NG Words (quoted replies excluded)
5. Custom Attachment Filename NG Words & Office temp/lock files (~$..., .tmp, .bak)

Privacy:
- 100% local execution, zero AI API calls, zero network requests, zero analytics.
- Uses only `compose` (pre-send inspection) and `storage` (local preferences).
```

---

## レビュアー向けメモ（Notes for Reviewers / ソース提出時用）
```text
Source repository: https://github.com/riri-atelier/kikara
Build environment: Node.js 20+ (tested on Linux)
Build command:
  npm ci
  npm run build:thunderbird

Output package: dist/kikara-thunderbird-v1.0.0.xpi (from dist/thunderbird/)
```
