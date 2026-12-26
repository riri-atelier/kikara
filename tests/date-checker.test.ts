import { describe, expect, it } from 'vitest';
import { checkDates } from '../src/core/date-checker';
import { DEFAULT_SETTINGS, mergeSettings } from '../src/shared/defaults';

// 2026年12月26日（土）を基準日とする
const REF = new Date(2026, 11, 26, 13, 0, 0);

describe('checkDates', () => {
  it('returns empty for valid dates with matching weekdays', () => {
    const text = [
      '2026年12月28日（月）14:00よりお願いいたします。',
      '2026/12/29(火) または 2026-12-30 (Wed) でも可能です。',
      '令和8年12月31日（木）が年内最終日です。',
      '年明けは 1月5日（火）や 1/6(水) に調整しましょう。',
    ].join('\n');

    expect(checkDates(text, DEFAULT_SETTINGS, REF)).toEqual([]);
  });

  it('detects weekday mismatch across Japanese, full-width, slash, era, and English formats', () => {
    const cases = [
      { text: '次回は 12月28日（日）でお願いします。', expectedSuggestion: '12月28日（月）' },
      { text: '２０２６年１２月２８日（火）に変更します。', expectedSuggestion: '12月28日（月）' },
      { text: '12/28(水) 10:00〜', expectedSuggestion: '12月28日（月）' },
      { text: '12/28は水曜日です', expectedSuggestion: '12月28日（月）' },
      { text: '12-28(水) 10:00〜', expectedSuggestion: '12月28日（月）' },
      { text: '2026-12-28 (Fri)', expectedSuggestion: '12月28日（月）' },
      { text: '令和8年12月28日（土）提出', expectedSuggestion: '12月28日（月）' },
      { text: 'R8.12.28(日)', expectedSuggestion: '12月28日（月）' },
    ];

    for (const c of cases) {
      const findings = checkDates(c.text, DEFAULT_SETTINGS, REF);
      expect(findings.some((f) => f.kind === 'date-weekday-mismatch')).toBe(true);
      const mismatch = findings.find((f) => f.kind === 'date-weekday-mismatch');
      expect(mismatch?.suggestion).toBe(c.expectedSuggestion);
    }
  });

  it('infers next year correctly around year-end for omitted-year dates', () => {
    expect(checkDates('1月5日（火）に伺います。', DEFAULT_SETTINGS, REF)).toEqual([]);
    const bad = checkDates('1月5日（月）に伺います。', DEFAULT_SETTINGS, REF);
    expect(bad).toHaveLength(1);
    expect(bad[0]?.kind).toBe('date-weekday-mismatch');
    expect(bad[0]?.detail).toContain('2027年1月5日');
    expect(bad[0]?.detail).toContain('火曜日');
  });

  it('detects impossible calendar dates including non-leap Feb 29, and respects toggle', () => {
    expect(checkDates('提出は2026年2月30日まで', DEFAULT_SETTINGS, REF)[0]?.kind).toBe(
      'date-invalid'
    );
    expect(checkDates('4月31日に開催', DEFAULT_SETTINGS, REF)[0]?.kind).toBe('date-invalid');
    expect(checkDates('2026年2月29日（日）', DEFAULT_SETTINGS, REF)[0]?.kind).toBe('date-invalid');
    expect(checkDates('2028年2月29日（火）に予定', DEFAULT_SETTINGS, REF)).toEqual([]);

    expect(
      checkDates('提出は2026年2月30日まで', mergeSettings({ checkInvalidDate: false }), REF)
    ).toEqual([]);
  });

  it('does not false-positive on past factual mentions, while still catching weekday mismatch on past dates', () => {
    // 過去の事実報告は誤爆防止のため警告しない
    expect(checkDates('12月20日（日）に会議がありました。', DEFAULT_SETTINGS, REF)).toEqual([]);
    expect(checkDates('12月10日に山田さんと話しました。', DEFAULT_SETTINGS, REF)).toEqual([]);

    // ただし過去日付でも「曜日ズレ」は客観的に誤りなので確実に検知する
    const mismatch = checkDates('12月20日（月）に会議がありました。', DEFAULT_SETTINGS, REF);
    expect(mismatch).toHaveLength(1);
    expect(mismatch[0]?.kind).toBe('date-weekday-mismatch');
  });

  it('does not false-positive on fractions or version numbers', () => {
    const text = [
      '全体の 1/2 から 3/4 程度が完了しています。',
      'アプリ v2.1.3 をリリースしました。',
    ].join('\n');

    expect(checkDates(text, DEFAULT_SETTINGS, REF)).toEqual([]);
  });

  it('detects natural prose weekday mentions like "12月26日は日曜日です" without false positives', () => {
    // 2026年12月26日は土曜日
    const badProse = [
      '12月26日は日曜日です。',
      '2026年12月26日は日曜になります。',
      '12月28日・火曜日にお願いします。',
      '12月28日 火曜日に伺います。',
    ];
    for (const text of badProse) {
      const findings = checkDates(text, DEFAULT_SETTINGS, REF);
      expect(findings.length, `expected mismatch for: ${text}`).toBe(1);
      expect(findings[0]?.kind).toBe('date-weekday-mismatch');
    }

    // 正しい曜日・他の西暦（2020年12月26日は土曜日、2021年12月26日は日曜日）・誤爆しやすい語は無音
    const safeProse = [
      '12月26日は土曜日です。',
      '2020年12月26日は土曜日でした。',
      '2021年12月26日は日曜日でした。',
      '12月26日は日帰りで出張します。',
      '12月28日は月末締切です。',
      '12月29日は水道点検があります。',
      '12月26日、月曜日も対応可能です。',
    ].join('\n');
    expect(checkDates(safeProse, DEFAULT_SETTINGS, REF)).toEqual([]);
  });
});
