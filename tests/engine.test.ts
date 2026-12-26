import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/core/engine';

const REF = new Date(2026, 11, 26, 13, 0, 0);

describe('runChecks integration', () => {
  it('returns zero findings for a clean email even with noisy reply quote', () => {
    const result = runChecks(
      {
        subject: 'Re: お打ち合わせ日程のご連絡',
        body: [
          '承知いたしました。12月28日（月）14:00にてお待ちしております。',
          '今回は添付は不要です。',
          '',
          'On 2026/12/20, Sato wrote:',
          '> 12月1日（月）の資料を添付いたします。',
        ].join('\n'),
        attachments: [],
      },
      { referenceDate: REF }
    );

    expect(result.findings).toEqual([]);
    expect(result.hasError).toBe(false);
    expect(result.hasWarning).toBe(false);
  });

  it('sorts errors before warnings when multiple issues exist', () => {
    const result = runChecks(
      {
        subject: '日程と資料のご案内',
        body: [
          '12月28日（日）14:00にてお願いいたします。',
          '資料を添付いたします。',
        ].join('\n'),
        attachments: ['提案書_下書き.pdf'],
      },
      {
        referenceDate: REF,
        settings: { checkNgAttachmentName: true, ngWords: ['下書き'] },
      }
    );

    expect(result.hasError).toBe(true);
    expect(result.findings.map((f) => f.kind)).toEqual([
      'date-weekday-mismatch',
      'attachment-ng-filename',
    ]);
  });

  it('respects master enabled=false toggle', () => {
    const result = runChecks(
      {
        subject: 'テスト',
        body: '12月28日（日）に添付します。',
        attachments: [],
      },
      { referenceDate: REF, settings: { enabled: false } }
    );
    expect(result.findings).toEqual([]);
  });
});
