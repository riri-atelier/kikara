// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/core/engine';
import { getDefaultSettings } from '../src/shared/defaults';
import { buildDraftFromThunderbird } from '../src/thunderbird/extract';

describe('Thunderbird integration helpers', () => {
  it('strips Thunderbird blockquote, cite prefix, and signature while collecting recipients and attachments', () => {
    const draft = buildDraftFromThunderbird(
      {
        subject: 'Re: レビュー依頼',
        isPlainText: false,
        body: `
          <html><body>
            <p>お疲れ様です。2027年1月12日（月）にてお願いいたします。</p>
            <div class="moz-signature">-- <br>Signature 2025年1月1日（月）</div>
            <div class="moz-cite-prefix">On 2026/12/20, Alex wrote:</div>
            <blockquote>バカ 2026年2月30日</blockquote>
          </body></html>
        `,
        to: ['Alex <alex@acme.co.uk>'],
        cc: 'tanaka@example.co.jp',
      },
      [{ id: 1, name: '企画書_下書き.pdf', size: 12345 }]
    );

    expect(draft.body).toContain('2027年1月12日（月）');
    expect(draft.body).not.toContain('2026年2月30日');
    expect(draft.body).not.toContain('Signature');
    expect(draft.recipients).toEqual(['Alex <alex@acme.co.uk>', 'tanaka@example.co.jp']);
    expect(draft.attachments).toEqual(['企画書_下書き.pdf']);

    const tbSettings = getDefaultSettings('thunderbird');
    const result = runChecks(draft, {
      settings: tbSettings,
      referenceDate: new Date(2026, 11, 26),
    });
    expect(result.findings.map((f) => f.kind)).toEqual(['date-weekday-mismatch']);
  });

  it('catches sensitive words and user-opted-in body NG words in Thunderbird drafts', () => {
    const tbSettings = {
      ...getDefaultSettings('thunderbird'),
      checkBodyNgWords: true,
      bodyNgWords: ['〇〇様'],
    };
    const result = runChecks(
      {
        subject: '資料送付',
        body: '〇〇様\n誤変換で巨乳と入りました。',
        attachments: [],
      },
      { settings: tbSettings, referenceDate: new Date(2026, 11, 26) }
    );
    expect(result.findings.map((f) => f.kind)).toEqual(['body-sensitive-word', 'body-ng-word']);
  });
});
