import { describe, expect, it } from 'vitest';
import { extractAuthoredText, normalizeForDateParsing } from '../src/core/sanitize';

describe('extractAuthoredText', () => {
  it('removes > quoted lines and preserves authored body', () => {
    const raw = [
      'お世話になっております。',
      '確認いたしました。',
      '> 資料を添付いたします。',
      '＞ 12月1日（月）までにご確認ください。',
    ].join('\n');

    expect(extractAuthoredText(raw)).toBe('お世話になっております。\n確認いたしました。');
  });

  it('cuts off Gmail English and Japanese reply headers', () => {
    const en = [
      'ありがとうございます。承知しました。',
      '',
      'On Sat, Dec 20, 2026 at 10:00 AM Tanaka <t@example.com> wrote:',
      '資料を添付いたします。',
    ].join('\n');
    expect(extractAuthoredText(en)).toBe('ありがとうございます。承知しました。');

    const jp = [
      '了解しました。',
      '2026年12月20日(日) 10:00 田中 <t@example.com>:',
      '資料を添付します。',
    ].join('\n');
    expect(extractAuthoredText(jp)).toBe('了解しました。');
  });

  it('cuts off forwarded message markers and standard signature delimiter', () => {
    const forwarded = [
      '共有します。',
      '----- Original Message -----',
      '添付ファイルをご確認ください。',
    ].join('\n');
    expect(extractAuthoredText(forwarded)).toBe('共有します。');

    const withSig = ['よろしくお願いいたします。', '-- ', '株式会社テスト / 2026年12月1日（月）'].join(
      '\n'
    );
    expect(extractAuthoredText(withSig)).toBe('よろしくお願いいたします。');
  });

  it('does not cut standalone From: lines without email header block', () => {
    const raw = 'From: 東京オフィス\n12月28日（日）に集合します。';
    expect(extractAuthoredText(raw)).toContain('12月28日（日）');
  });
});

describe('normalizeForDateParsing', () => {
  it('normalizes full-width digits, parentheses and separators', () => {
    expect(normalizeForDateParsing('２０２６年１２月２８日（月）')).toBe('2026年12月28日(月)');
    expect(normalizeForDateParsing('１２／２８（Ｍｏｎ）')).toBe('12/28(Mon)');
  });
});
