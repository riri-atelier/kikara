import type { DraftInput } from '../shared/types';

export interface ComposeHandle {
  root: HTMLElement;
  sendButton: HTMLElement;
  bodyElement: HTMLElement | null;
}

export interface SiteAdapter {
  readonly id: string;
  matches(loc: Location, doc: Document): boolean;
  findSendButtonFromTarget(target: EventTarget | null): HTMLElement | null;
  findComposeFromElement(el: HTMLElement): ComposeHandle | null;
  findAllComposes(doc: Document): ComposeHandle[];
  extractDraft(compose: ComposeHandle): DraftInput;
  triggerSend(compose: ComposeHandle): void;
}
