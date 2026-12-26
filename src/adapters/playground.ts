import type { DraftInput } from '../shared/types';
import type { ComposeHandle, SiteAdapter } from './types';

/**
 * ローカル検証用デモページ（demo/playground.html）向けアダプタ。
 * 実際のメールを送らずにChrome/Firefox上でモーダル・バッジ・キーボード送信を確認できる。
 */
export const playgroundAdapter: SiteAdapter = {
  id: 'playground',

  matches(_loc: Location, doc: Document): boolean {
    return Boolean(doc.querySelector('[data-pokayoke-playground]'));
  },

  findSendButtonFromTarget(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    return target.closest<HTMLElement>('[data-pokayoke-send]');
  },

  findComposeFromElement(el: HTMLElement): ComposeHandle | null {
    const root = el.closest<HTMLElement>('[data-pokayoke-compose]');
    if (!root) return null;
    const sendButton = root.querySelector<HTMLElement>('[data-pokayoke-send]');
    const bodyElement = root.querySelector<HTMLElement>('[data-pokayoke-body]');
    if (!sendButton) return null;
    return { root, sendButton, bodyElement };
  },

  findAllComposes(doc: Document): ComposeHandle[] {
    const roots = Array.from(doc.querySelectorAll<HTMLElement>('[data-pokayoke-compose]'));
    const handles: ComposeHandle[] = [];
    for (const root of roots) {
      const sendButton = root.querySelector<HTMLElement>('[data-pokayoke-send]');
      const bodyElement = root.querySelector<HTMLElement>('[data-pokayoke-body]');
      if (sendButton) {
        handles.push({ root, sendButton, bodyElement });
      }
    }
    return handles;
  },

  extractDraft(compose: ComposeHandle): DraftInput {
    const subjectEl = compose.root.querySelector<HTMLInputElement>('[data-pokayoke-subject]');
    const recipientsEl = compose.root.querySelector<HTMLInputElement>('[data-pokayoke-recipients]');
    const bodyEl = compose.bodyElement as HTMLTextAreaElement | HTMLElement | null;
    const body =
      bodyEl && 'value' in bodyEl
        ? (bodyEl as HTMLTextAreaElement).value
        : bodyEl?.textContent ?? '';

    const attachments = Array.from(
      compose.root.querySelectorAll<HTMLElement>('[data-pokayoke-attachment]')
    )
      .map((el) => (el.dataset.pokayokeAttachment ?? el.textContent ?? '').trim())
      .filter(Boolean);

    const recipients = (recipientsEl?.value ?? '')
      .split(/[,;\n]+/)
      .map((r) => r.trim())
      .filter(Boolean);

    return {
      subject: subjectEl?.value ?? '',
      body,
      attachments,
      recipients,
      hasDriveLink: false,
    };
  },

  triggerSend(compose: ComposeHandle): void {
    compose.sendButton.click();
  },
};
