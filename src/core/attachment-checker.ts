import type { DraftInput, Finding, Settings } from '../shared/types';

// 一時ファイル・ロックファイル（添付ファイル名チェックON時は常時検知）
const TEMP_FILE_PATTERNS: ReadonlyArray<{ re: RegExp; label: string }> = [
  { re: /^~\$/, label: 'Office一時ロックファイル（~$）' },
  { re: /\.(?:tmp|bak|swp|orig)$/i, label: '一時／バックアップ拡張子' },
];

// 1文字の日本語NGワードが通常熟語（仮想・仮説・復旧・秘密保持契約等）に誤爆しないための専用パターン
const SINGLE_KANJI_BOUNDARY = `(?:^|[\\s_\\-./()（）【】\\[\\]「」『』・、。0-9])`;
const SINGLE_KANJI_BOUNDARY_AFTER = `(?:$|[\\s_\\-./()（）【】\\[\\]「」『』・、。0-9])`;

const SINGLE_KANJI_SPECIAL: Record<string, RegExp> = {
  仮: new RegExp(
    `(?:${SINGLE_KANJI_BOUNDARY}仮${SINGLE_KANJI_BOUNDARY_AFTER}|仮(?:案|版|作成|入力|提出|登録|データ|ファイル|見積|請求))`
  ),
  旧: new RegExp(
    `(?:${SINGLE_KANJI_BOUNDARY}旧${SINGLE_KANJI_BOUNDARY_AFTER}|旧(?:版|案|形式|様式|データ|ファイル|フォーマット|資料))`
  ),
  秘: new RegExp(
    `(?:${SINGLE_KANJI_BOUNDARY}秘${SINGLE_KANJI_BOUNDARY_AFTER}|(?:社外|社内|極|マル|〇)秘|㊙)`
  ),
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getFileStem(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0) return base;
  return base.slice(0, dotIdx);
}

function matchAsciiOrTextWord(text: string, word: string): boolean {
  const trimmed = word.trim();
  if (!trimmed) return false;

  // ASCII 英数字のみのワードは英字境界で判定（latest に test が誤爆しないようにする）
  if (/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    const re = new RegExp(`(?<![A-Za-z])${escapeRegExp(trimmed)}(?![A-Za-z])`, 'i');
    return re.test(text);
  }

  return text.toLowerCase().includes(trimmed.toLowerCase());
}

function matchFileNgWord(fileName: string, stem: string, word: string): boolean {
  const trimmed = word.trim();
  if (!trimmed) return false;

  if (/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    const re = new RegExp(`(?<![A-Za-z])${escapeRegExp(trimmed)}(?![A-Za-z])`, 'i');
    return re.test(stem);
  }

  if (trimmed.length === 1 && trimmed in SINGLE_KANJI_SPECIAL) {
    return SINGLE_KANJI_SPECIAL[trimmed]!.test(stem);
  }

  if (trimmed.length === 1) {
    const re = new RegExp(
      `${SINGLE_KANJI_BOUNDARY}${escapeRegExp(trimmed)}${SINGLE_KANJI_BOUNDARY_AFTER}`,
      'i'
    );
    return re.test(stem);
  }

  const target = `${stem} ${fileName}`.toLowerCase();
  return target.includes(trimmed.toLowerCase());
}

/**
 * 本文・件名に含まれる指定NGワードを検知する（返信の引用文は事前に除外済み）。
 */
export function checkBodyNgWords(
  authoredBody: string,
  draft: DraftInput,
  settings: Settings
): Finding[] {
  if (!settings.checkBodyNgWords || settings.bodyNgWords.length === 0) {
    return [];
  }

  const targetText = [draft.subject, authoredBody].filter(Boolean).join('\n');
  if (!targetText) return [];

  const matchedWords: string[] = [];
  for (const rawWord of settings.bodyNgWords) {
    const word = rawWord.trim();
    if (!word) continue;
    if (matchAsciiOrTextWord(targetText, word)) {
      if (!matchedWords.includes(word)) {
        matchedWords.push(word);
      }
    }
  }

  if (matchedWords.length === 0) {
    return [];
  }

  return matchedWords.map((word) => ({
    kind: 'body-ng-word',
    severity: 'error',
    title: '本文・件名に指定NGワードが含まれています',
    detail: `指定したNGワード「${word}」が見つかりました。誤変換や消し忘れがないかご確認ください。`,
    matchedText: word,
  }));
}

/**
 * 添付ファイル名に含まれる指定NGワードおよび一時ファイルを検知する。
 */
export function checkAttachments(
  _authoredText: string,
  draft: DraftInput,
  settings: Settings
): Finding[] {
  const findings: Finding[] = [];

  if (settings.checkNgAttachmentName && draft.attachments.length > 0) {
    for (const rawName of draft.attachments) {
      const fileName = rawName.trim();
      if (!fileName) continue;

      const base = fileName.split(/[\\/]/).pop() ?? fileName;
      const stem = getFileStem(base);
      const hitLabels: string[] = [];

      for (const tempRule of TEMP_FILE_PATTERNS) {
        if (tempRule.re.test(base)) {
          hitLabels.push(tempRule.label);
        }
      }

      for (const ngWord of settings.ngWords) {
        if (matchFileNgWord(base, stem, ngWord)) {
          if (!hitLabels.includes(ngWord)) {
            hitLabels.push(ngWord);
          }
        }
      }

      if (hitLabels.length > 0) {
        findings.push({
          kind: 'attachment-ng-filename',
          severity: 'error',
          title: '添付ファイル名にNGワードが含まれています',
          detail: `添付ファイル「${base}」にNGワード（${hitLabels.join(' / ')}）が含まれています。送付してよいファイルかご確認ください。`,
          matchedText: base,
        });
      }
    }
  }

  return findings;
}
