import type { DraftInput } from '../shared/types';
import type { ThunderbirdAttachment, ThunderbirdComposeDetails } from './types';

function normalizeRecipientField(value?: string | string[]): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  return value ? [value] : [];
}

/**
 * HTMLメール本文から Thunderbird の引用（blockquote / .moz-cite-prefix）と署名を除去し、
 * プレーンテキストを抽出する（plainTextBody が空の場合のフォールバック）。
 */
export function stripThunderbirdHtml(html: string): string {
  if (!html) return '';
  // DOMParser が使える環境なら安全にDOMで引用・署名を除去
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    for (const el of Array.from(
      doc.querySelectorAll('blockquote, .moz-cite-prefix, .moz-signature, .moz-forward-container, script, style')
    )) {
      el.remove();
    }
    const text = (doc.body?.textContent ?? '').replace(/\u00a0/g, ' ');
    return text.replace(/\r\n?/g, '\n').trim();
  }
  return html
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:div|p|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();
}

export function buildDraftFromThunderbird(
  details: ThunderbirdComposeDetails,
  attachments: readonly ThunderbirdAttachment[]
): DraftInput {
  const recipients = [
    ...normalizeRecipientField(details.to),
    ...normalizeRecipientField(details.cc),
    ...normalizeRecipientField(details.bcc),
  ];

  // HTMLメールの場合は引用ブロックをDOMレベルで正確に落とせるため body を優先し、
  // プレーンテキストメール（または body が空）のときは plainTextBody を使う
  let body = '';
  if (!details.isPlainText && details.body && details.body.trim().length > 0) {
    body = stripThunderbirdHtml(details.body);
  } else {
    body = details.plainTextBody ?? stripThunderbirdHtml(details.body ?? '');
  }

  return {
    subject: details.subject ?? '',
    body,
    attachments: attachments.map((a) => a.name).filter(Boolean),
    recipients,
    hasDriveLink: false,
  };
}
