import type { DraftInput } from '../shared/types';
import type { ComposeHandle, SiteAdapter } from './types';

const SEND_LABEL_EXCLUDE =
  /(?:その他の送信|送信オプション|送信予約|日時を設定|送信取り消し|more\s+send|schedule\s+send|undo)/i;
const SEND_LABEL_MATCH = /(?:^|\s)送信(?:\s|$|[（(]|$)|\bsend\b/i;

const QUOTE_AND_SIG_SELECTORS = [
  '.gmail_quote',
  '.gmail_quote_container',
  '.gmail_attr',
  '.gmail_signature',
  '[data-smartmail="gmail_signature"]',
  'blockquote',
  '.ajR',
].join(', ');

const BLOCK_TAGS = new Set([
  'DIV',
  'P',
  'LI',
  'TR',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'SECTION',
  'ARTICLE',
]);

/**
 * DOM要素からブラウザ差・JSDOM差なく改行付きプレーンテキストを取り出す
 */
export function extractReadableText(root: Node): string {
  const parts: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      parts.push(node.textContent ?? '');
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    const tag = el.tagName;

    if (tag === 'BR') {
      parts.push('\n');
      return;
    }
    if (tag === 'SCRIPT' || tag === 'STYLE') {
      return;
    }

    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock && parts.length > 0 && !parts[parts.length - 1]?.endsWith('\n')) {
      parts.push('\n');
    }

    for (const child of Array.from(el.childNodes)) {
      walk(child);
    }

    if (isBlock && parts.length > 0 && !parts[parts.length - 1]?.endsWith('\n')) {
      parts.push('\n');
    }
  };

  walk(root);
  return parts.join('').replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function isGmailSendButton(el: HTMLElement): boolean {
  if (el.getAttribute('role') !== 'button') return false;
  if (el.getAttribute('aria-haspopup') === 'true') return false;

  const tooltip = el.getAttribute('data-tooltip') ?? '';
  const ariaLabel = el.getAttribute('aria-label') ?? '';
  const label = `${tooltip} ${ariaLabel}`.trim();

  if (label) {
    if (SEND_LABEL_EXCLUDE.test(label)) return false;
    if (SEND_LABEL_MATCH.test(label)) return true;
  }

  // フォールバック: Gmail の既知送信ボタンクラス + 表示テキスト確認
  if (el.classList.contains('aoO')) {
    const text = (el.textContent ?? '').trim();
    if (!SEND_LABEL_EXCLUDE.test(text) && /^(?:送信|send)$/i.test(text)) {
      return true;
    }
  }

  return false;
}

function findBodyElement(container: HTMLElement): HTMLElement | null {
  const candidates = Array.from(
    container.querySelectorAll<HTMLElement>('[role="textbox"][contenteditable="true"]')
  );
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0]!;

  const prioritized = candidates.find((el) => {
    const label = el.getAttribute('aria-label') ?? '';
    return /(?:メッセージ本文|本文|message\s*body)/i.test(label);
  });
  return prioritized ?? candidates[0]!;
}

function findSendButtonIn(container: HTMLElement): HTMLElement | null {
  const buttons = Array.from(container.querySelectorAll<HTMLElement>('[role="button"]'));
  return buttons.find(isGmailSendButton) ?? null;
}

function findComposeRoot(startEl: HTMLElement): ComposeHandle | null {
  let current: HTMLElement | null = startEl;
  for (let depth = 0; depth < 20 && current; depth++) {
    const body = findBodyElement(current);
    const sendButton = findSendButtonIn(current);
    if (body && sendButton) {
      return { root: current, sendButton, bodyElement: body };
    }
    current = current.parentElement;
  }
  return null;
}

function cleanAttachmentLabel(raw: string): string {
  return raw
    .replace(/\s*\(\d+(?:[.,]\d+)?\s*[KMGT]?B?\)\s*$/i, '')
    .replace(/\s*\d+(?:[.,]\d+)?\s*[KMGT]B\s*$/i, '')
    .replace(/^(?:添付ファイル|Attachment)\s*[:：]\s*/i, '')
    .trim();
}

export function extractGmailAttachments(container: HTMLElement): {
  attachments: string[];
  hasDriveLink: boolean;
} {
  const names = new Set<string>();

  // 1. 添付チップ（Gmail のファイル名要素 .vI / .aQA span / [data-attachment-name]）
  const chipSelectors = [
    '.dL .vI',
    '.vI',
    '.aQA > span',
    '[data-attachment-name]',
    'a[download]',
  ];
  for (const selector of chipSelectors) {
    for (const el of Array.from(container.querySelectorAll<HTMLElement>(selector))) {
      const candidate =
        el.getAttribute('data-attachment-name') ??
        el.getAttribute('download') ??
        el.textContent ??
        '';
      const cleaned = cleanAttachmentLabel(candidate);
      if (cleaned && cleaned.length <= 260) {
        names.add(cleaned);
      }
    }
  }

  // 2. aria-label ベースの添付削除ボタン／添付チップのフォールバック
  if (names.size === 0) {
    const ariaChips = Array.from(
      container.querySelectorAll<HTMLElement>(
        '[aria-label*="添付ファイル"], [aria-label*="Attachment"]'
      )
    );
    for (const el of ariaChips) {
      const label = el.getAttribute('aria-label') ?? '';
      // 「ファイルを添付」ボタン自体は除外
      if (/^(?:ファイルを添付|Attach\s+files?)$/i.test(label.trim())) continue;
      // 「○○ の添付ファイルを削除」 / "Remove attachment foo.pdf"
      const jpDel = label.match(/^(.+?)\s*の添付ファイルを削除/);
      const enDel = label.match(/^Remove\s+attachment\s+(.+)$/i);
      const rawName = jpDel?.[1] ?? enDel?.[1] ?? '';
      const cleaned = cleanAttachmentLabel(rawName);
      if (cleaned) {
        names.add(cleaned);
      }
    }
  }

  // 3. Google Drive 共有チップや本文内 Drive リンクの検知
  const hasDriveLink = Boolean(
    container.querySelector(
      '.gmail_chip, a[href*="drive.google.com/file"], a[href*="docs.google.com/"]'
    )
  );

  return { attachments: Array.from(names), hasDriveLink };
}

export function extractGmailBodyText(bodyElement: HTMLElement | null): string {
  if (!bodyElement) return '';
  const clone = bodyElement.cloneNode(true) as HTMLElement;
  for (const el of Array.from(clone.querySelectorAll(QUOTE_AND_SIG_SELECTORS))) {
    el.remove();
  }
  return extractReadableText(clone);
}

export function extractGmailRecipients(container: HTMLElement): string[] {
  const found = new Set<string>();
  for (const el of Array.from(container.querySelectorAll<HTMLElement>('[email], [data-hovercard-id]'))) {
    const email = (el.getAttribute('email') ?? el.getAttribute('data-hovercard-id') ?? '').trim();
    if (email.includes('@')) {
      found.add(email);
    }
  }
  for (const input of Array.from(
    container.querySelectorAll<HTMLInputElement>('input[name="to"], input[name="cc"], input[name="bcc"]')
  )) {
    const val = input.value.trim();
    if (val.includes('@')) {
      found.add(val);
    }
  }
  return Array.from(found);
}

export const gmailAdapter: SiteAdapter = {
  id: 'gmail',

  matches(loc: Location): boolean {
    return loc.hostname === 'mail.google.com';
  },

  findSendButtonFromTarget(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    const btn = target.closest<HTMLElement>('[role="button"]');
    if (!btn) return null;
    return isGmailSendButton(btn) ? btn : null;
  },

  findComposeFromElement(el: HTMLElement): ComposeHandle | null {
    return findComposeRoot(el);
  },

  findAllComposes(doc: Document): ComposeHandle[] {
    const seenRoots = new Set<HTMLElement>();
    const handles: ComposeHandle[] = [];
    const buttons = Array.from(doc.querySelectorAll<HTMLElement>('[role="button"]')).filter(
      isGmailSendButton
    );

    for (const btn of buttons) {
      const handle = findComposeRoot(btn);
      if (handle && !seenRoots.has(handle.root)) {
        seenRoots.add(handle.root);
        handles.push(handle);
      }
    }
    return handles;
  },

  extractDraft(compose: ComposeHandle): DraftInput {
    const subjectInput = compose.root.querySelector<HTMLInputElement>(
      'input[name="subjectbox"]'
    );
    const subject = subjectInput?.value ?? '';
    const body = extractGmailBodyText(compose.bodyElement);
    const { attachments, hasDriveLink } = extractGmailAttachments(compose.root);
    const recipients = extractGmailRecipients(compose.root);
    return { subject, body, attachments, recipients, hasDriveLink };
  },

  triggerSend(compose: ComposeHandle): void {
    compose.sendButton.click();
  },
};
