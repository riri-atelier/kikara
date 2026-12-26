import type { DraftInput, Finding, Settings } from '../shared/types';

/**
 * 内蔵のセンシティブ・不適切語フィルター（UI上には単語リストを表示しない）。
 *
 * 設計原則（全職種・誤爆ゼロ）：
 * - 医療・産婦人科・小児科・保育・研究・ビジネスで正当に使い得る語（おっぱい・ちんちん・セックス・乳房・性差・射精・勃起・バカンス・バーカー・アホウドリ・金属クズ・assessment・class 等）は含めない。
 * - どの職種でも通常業務メールに入り得ない露骨な性的俗語・セクハラ語・明確な罵倒語のみを厳選。
 */
const BUILTIN_JP_SENSITIVE_PATTERNS: readonly RegExp[] = [
  // 性的俗語・セクハラ表現（医療・保育の正規語は除外）
  /ちんこ|チンコ|ちんぽ|チンポ/,
  /まんこ|マンコ|おまんこ|オマンコ/,
  /えっち(?![ァ-ヶーa-z])|エッチ(?![ァ-ヶーa-z])/, // スケッチ・エッチング除外
  /巨乳|貧乳|爆乳|美乳|微乳|スケベ|すけべ|ムラムラ|むラムラ|ロリコン/,
  /フェラ(?:チオ)?|パイズリ|オナニー|シコ(?:る|った|って)|中出し/,
  /ヤリマン|ヤリチン|風俗嬢|援交|パパ活|デリヘル|ソープランド/,
  /セフレ|ラブホ(?:テル)?|アダルトビデオ|エロ(?:動画|画像|サイト|漫画|本|い)/,

  // 罵倒・暴言・ハラスメント中傷語（伸ばし棒「バーカ」「アホー」対応・日常語誤爆除外）
  /バ[ー〜～]*カ(?![ンスーァ-ヶ])|ば[ー〜～]*か(?!り|し)|馬鹿(?!正直|丁寧)/,
  /ア[ー〜～]*ホ[ー〜～]*(?!ウドリ)|あ[ー〜～]*ほ[ー〜～]*(?!うどり)/,
  /無能|役立たず|頭おかしい|頭がおかしい|うざ[ー〜～]*い|ウザ[ー〜～]*い|ざま[ー〜～]*あ|ザマ[ー〜～]*ァ/,
  /クソ(?:が|野郎|やろう|ったれ|ボケ|ババア|ジジイ)|くそ(?:野郎|やろう|ったれ|ボケ)/,
  /死ね|しねよ|殺すぞ|ぶっ殺す|ゴミクズ|人間のクズ|クズ野郎|キモ[ー〜～]*い|きも[ー〜～]*い|(?<![ァ-ヶ])ブス(?![ァ-ヶー])|(?<![ァ-ヶ])デブ(?![ァ-ヶー])|ハゲ(?:野郎|親父)/,
];

const BUILTIN_EN_SENSITIVE_PATTERNS: readonly RegExp[] = [
  /(?<![a-z])(?:fuck|fucking|fucked|fucker|motherfucker)(?![a-z])/i,
  /(?<![a-z])(?:shit|bullshit|shitty)(?![a-z])/i,
  /(?<![a-z])(?:bitch|bastard|asshole|dickhead|dumbass|idiot|moron)(?![a-z])/i,
  /(?<![a-z])(?:porn|porno|pornography|blowjob|handjob|boobs|titties|pussy|cocksucker)(?![a-z])/i,
];

export function checkSensitiveWords(
  authoredBody: string,
  draft: DraftInput,
  settings: Settings
): Finding[] {
  if (!settings.checkSensitiveWords) {
    return [];
  }

  const targetText = [draft.subject, authoredBody].filter(Boolean).join('\n');
  if (!targetText) return [];

  const matched = new Set<string>();

  for (const re of BUILTIN_JP_SENSITIVE_PATTERNS) {
    const m = targetText.match(re);
    if (m?.[0]) {
      matched.add(m[0]);
    }
  }

  for (const re of BUILTIN_EN_SENSITIVE_PATTERNS) {
    const m = targetText.match(re);
    if (m?.[0]) {
      matched.add(m[0]);
    }
  }

  if (matched.size === 0) {
    return [];
  }

  return Array.from(matched).map((word) => ({
    kind: 'body-sensitive-word',
    severity: 'error',
    title: '不適切・センシティブな表現が含まれています',
    detail: `本文・件名に「${word}」が含まれています。音声入力の誤変換や入力ミスがないかご確認ください。`,
    matchedText: word,
  }));
}
