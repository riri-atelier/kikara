import { describe, expect, it } from 'vitest';
import { checkAttachments, checkBodyNgWords } from '../src/core/attachment-checker';
import { runChecks } from '../src/core/engine';
import { checkSensitiveWords } from '../src/core/sensitive-words';
import { DEFAULT_SETTINGS, mergeSettings } from '../src/shared/defaults';

describe('checkSensitiveWords (built-in, hidden list, zero false positives)', () => {
  it('catches explicit vulgar, harassment, and insulting terms including elongated forms in Japanese and English', () => {
    const jpCases = [
      '誤変換で巨乳や爆乳や貧乳と入ってしまいました。',
      'そんなことも分からないなんてバカですね。',
      'バーカと誤入力してしまいました。',
      'ばーか、アホー、うざーい、キモーい',
      '本当に無能ですね。',
    ];
    for (const body of jpCases) {
      const hit = checkSensitiveWords(body, { subject: 'ご連絡', body, attachments: [] }, DEFAULT_SETTINGS);
      expect(hit.length, `expected hit for: ${body}`).toBeGreaterThan(0);
      expect(hit[0]?.kind).toBe('body-sensitive-word');
      expect(hit[0]?.severity).toBe('error');
    }

    const enHit = checkSensitiveWords(
      'This is complete bullshit.',
      { subject: 'Note', body: '', attachments: [] },
      DEFAULT_SETTINGS
    );
    expect(enHit).toHaveLength(1);
    expect(enHit[0]?.kind).toBe('body-sensitive-word');
  });

  it('never false-positives on medical, childcare, technical, or ordinary business phrasing', () => {
    const safeText = [
      '母乳外来のおっぱいマッサージ指導および小児科でおちんちんの炎症を確認しました。',
      '性教育の授業でセックスに関する正しい知識と性差解析・乳房検査を扱います。',
      '泌尿器科領域の勃起・射精に関する有効性評価項目を確認しました。',
      '塗装のハゲが見つかりました。金属クズの回収もお願いします。',
      'バーカー氏とバカンス明けにアホウドリの調査資料を送ります。そればかりか馬鹿正直に報告しました。',
      'スケッチおよびエッチング加工の仕様書を送付します。',
      'We completed the class assessment, assignment, and pass criteria analysis.',
      'Please check the Essex facility report.',
    ].join('\n');

    expect(
      checkSensitiveWords(
        safeText,
        { subject: '報告書', body: safeText, attachments: [] },
        DEFAULT_SETTINGS
      )
    ).toEqual([]);
  });

  it('respects checkSensitiveWords=false toggle and ignores quoted replies', () => {
    expect(
      checkSensitiveWords(
        '巨乳',
        { subject: '', body: '', attachments: [] },
        mergeSettings({ checkSensitiveWords: false })
      )
    ).toEqual([]);

    const quoted = runChecks(
      {
        subject: 'Re: 報告',
        body: '承知しました。\n\nOn 2026/12/20, Sato wrote:\n> 巨乳 バカ',
        attachments: [],
      },
      { referenceDate: new Date(2026, 11, 26) }
    );
    expect(quoted.findings).toEqual([]);
  });
});

describe('custom NG words (opt-in: OFF and empty by default)', () => {
  it('stays completely silent by default for template words and draft filenames', () => {
    expect(DEFAULT_SETTINGS.checkBodyNgWords).toBe(false);
    expect(DEFAULT_SETTINGS.bodyNgWords).toEqual([]);
    expect(DEFAULT_SETTINGS.checkNgAttachmentName).toBe(false);
    expect(DEFAULT_SETTINGS.ngWords).toEqual([]);

    const result = runChecks(
      {
        subject: '【要修正】資料の確認依頼',
        body: '〇〇様\n編集中ですが下書きを添付しました。',
        attachments: ['企画書_下書き.pdf', '社内用_資料.xlsx'],
      },
      { referenceDate: new Date(2026, 11, 26) }
    );
    expect(result.findings).toEqual([]);
  });

  it('detects user-configured body and attachment NG words once opted in', () => {
    const customSettings = mergeSettings({
      checkBodyNgWords: true,
      bodyNgWords: ['〇〇様', '極秘案件X'],
      checkNgAttachmentName: true,
      ngWords: ['下書き', 'draft'],
    });

    const bodyHit = checkBodyNgWords(
      '〇〇様\n極秘案件Xの件です。',
      { subject: '件名', body: '', attachments: [] },
      customSettings
    );
    expect(bodyHit.map((f) => f.matchedText)).toEqual(['〇〇様', '極秘案件X']);

    const fileHit = checkAttachments(
      '',
      { subject: '送付', body: '', attachments: ['見積書_下書き.pdf', '~$book.xlsx'] },
      customSettings
    );
    expect(fileHit).toHaveLength(2);
    expect(fileHit.every((f) => f.kind === 'attachment-ng-filename')).toBe(true);
  });
});
