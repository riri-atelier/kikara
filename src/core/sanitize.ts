/**
 * メール本文から引用・転送ブロックおよび標準署名を除去し、
 * 送信者が今回書いた本文だけを抽出する（誤検知防止の要）。
 */

const CUTOFF_LINE_PATTERNS: readonly RegExp[] = [
  /^-{3,}\s*(?:Original Message|Forwarded message|元のメッセージ|転送されたメッセージ)\s*-{3,}$/i,
  /^On .+ wrote:\s*$/i,
  /^\d{4}年\d{1,2}月\d{1,2}日\([日月火水木金土]\)\s+\d{1,2}:\d{2}\s+.+[:：]\s*$/,
  /^\d{4}\/\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}\s+.+[:：]\s*$/,
  /^From:\s+.+$/i,
  /^差出人[:：]\s+.+$/,
  /^--\s*$/, // RFC 3676 標準署名区切り
];

export function extractAuthoredText(raw: string): string {
  const normalized = raw.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const kept: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    // 引用行（> または ＞ で始まる行）はスキップ
    if (/^[>＞]/.test(trimmed)) {
      continue;
    }

    // Gmail / Outlook の返信ヘッダ・転送ヘッダ・標準署名区切り以降は切り捨て
    if (CUTOFF_LINE_PATTERNS.some((re) => re.test(trimmed))) {
      // "From:" や "差出人:" は本文先頭で単発で使われる誤爆を避け、次行付近に Sent/To/日時/宛先 があるときだけカット
      if (/^(?:From:|差出人[:：])/i.test(trimmed)) {
        const lookahead = lines.slice(i + 1, i + 5).join('\n');
        if (/(?:Sent:|Date:|To:|Subject:|送信日時[:：]|宛先[:：]|件名[:：])/i.test(lookahead)) {
          break;
        }
      } else {
        break;
      }
    }

    kept.push(line);
  }

  return kept.join('\n').trim();
}

/**
 * 全角数字・全角括弧・全角区切り記号を半角に寄せる（日付解析用）
 */
export function normalizeForDateParsing(input: string): string {
  return input
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[Ａ-Ｚａ-ｚ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/／/g, '/')
    .replace(/[‐‑‒–—―－]/g, '-')
    .replace(/．/g, '.')
    .replace(/　/g, ' ');
}
