// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  extractGmailAttachments,
  extractGmailBodyText,
  gmailAdapter,
  isGmailSendButton,
} from '../src/adapters/gmail';

describe('gmailAdapter', () => {
  it('recognizes Gmail send button and ignores schedule-send dropdown', () => {
    document.body.innerHTML = `
      <div>
        <div id="send-jp" role="button" data-tooltip="送信 ‪(Ctrl+Enter)‬" aria-label="送信 ‪(Ctrl+Enter)‬">送信</div>
        <div id="send-en" role="button" aria-label="Send ‪(⌘Enter)‬">Send</div>
        <div id="sched-jp" role="button" aria-haspopup="true" aria-label="その他の送信オプション">▼</div>
        <div id="sched-en" role="button" aria-label="More send options">▼</div>
      </div>
    `;

    expect(isGmailSendButton(document.getElementById('send-jp')!)).toBe(true);
    expect(isGmailSendButton(document.getElementById('send-en')!)).toBe(true);
    expect(isGmailSendButton(document.getElementById('sched-jp')!)).toBe(false);
    expect(isGmailSendButton(document.getElementById('sched-en')!)).toBe(false);
  });

  it('extracts authored body while stripping .gmail_quote and .gmail_signature', () => {
    document.body.innerHTML = `
      <div id="body" role="textbox" contenteditable="true" aria-label="メッセージ本文">
        <div>お世話になっております。</div>
        <div>12月28日（月）にてお願いいたします。</div>
        <div class="gmail_signature">-- <br>山田太郎 / 2025年1月1日（月）</div>
        <div class="gmail_quote">
          <div class="gmail_attr">2026年12月20日(日) 10:00 田中:</div>
          <blockquote>資料を添付いたします。12月1日（月）まで。</blockquote>
        </div>
      </div>
    `;

    const body = extractGmailBodyText(document.getElementById('body'));
    expect(body).toContain('12月28日（月）にてお願いいたします。');
    expect(body).not.toContain('資料を添付いたします');
    expect(body).not.toContain('山田太郎');
  });

  it('extracts attachment filenames cleanly and detects Drive chips', () => {
    document.body.innerHTML = `
      <div role="dialog" id="compose">
        <input name="subjectbox" value="見積書送付" />
        <div role="textbox" contenteditable="true" aria-label="メッセージ本文">
          添付いたします。
          <div class="gmail_chip"><a href="https://drive.google.com/file/d/123">共有資料</a></div>
        </div>
        <div class="dL"><div class="vI">見積書_下書き.pdf (124K)</div></div>
        <div class="dL"><div class="vI">仕様書_確定版.pdf (1.2 MB)</div></div>
        <div id="send" role="button" aria-label="送信">送信</div>
      </div>
    `;

    const compose = gmailAdapter.findComposeFromElement(document.getElementById('send')!);
    expect(compose).not.toBeNull();

    const draft = gmailAdapter.extractDraft(compose!);
    expect(draft.subject).toBe('見積書送付');
    expect(draft.attachments).toEqual(['見積書_下書き.pdf', '仕様書_確定版.pdf']);
    expect(draft.hasDriveLink).toBe(true);
  });

  it('falls back to aria-label attachment removal buttons', () => {
    document.body.innerHTML = `
      <div id="wrap">
        <div role="button" aria-label="ファイルを添付">📎</div>
        <div role="button" aria-label="report_draft.xlsx の添付ファイルを削除">×</div>
      </div>
    `;
    const res = extractGmailAttachments(document.getElementById('wrap')!);
    expect(res.attachments).toEqual(['report_draft.xlsx']);
    expect(res.hasDriveLink).toBe(false);
  });
});
