import { runChecks } from '../core/engine';
import { loadSettings } from '../shared/storage';
import type { Finding } from '../shared/types';
import { buildDraftFromThunderbird } from './extract';
import type { ThunderbirdMessengerApi } from './types';

interface PendingCheck {
  findings: Finding[];
  windowId?: number;
  resolve: (proceed: boolean) => void;
}

const pending = new Map<string, PendingCheck>();

function getMessenger(): ThunderbirdMessengerApi | null {
  const g = globalThis as unknown as {
    messenger?: ThunderbirdMessengerApi;
    browser?: ThunderbirdMessengerApi;
  };
  return g.messenger ?? g.browser ?? null;
}

function createRequestId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function startThunderbirdBackground(): void {
  const api = getMessenger();
  if (!api?.compose?.onBeforeSend) return;

  api.runtime.onMessage.addListener((rawMessage: unknown) => {
    const msg = rawMessage as
      | { type?: string; id?: string; proceed?: boolean }
      | null
      | undefined;
    if (!msg || !msg.id) return undefined;

    if (msg.type === 'pokayoke:get-findings') {
      const entry = pending.get(msg.id);
      return Promise.resolve({ findings: entry?.findings ?? [] });
    }

    if (msg.type === 'pokayoke:decision') {
      const entry = pending.get(msg.id);
      if (entry) {
        pending.delete(msg.id);
        entry.resolve(Boolean(msg.proceed));
      }
      return Promise.resolve({ ok: true });
    }

    return undefined;
  });

  api.windows.onRemoved.addListener((closedWindowId) => {
    for (const [id, entry] of pending.entries()) {
      if (entry.windowId === closedWindowId) {
        pending.delete(id);
        // ウィンドウを閉じた場合は安全側（送信中止）に倒す
        entry.resolve(false);
      }
    }
  });

  api.compose.onBeforeSend.addListener(async (tab, details) => {
    const settings = await loadSettings('thunderbird');
    if (!settings.enabled) {
      return { cancel: false };
    }

    const attachments = await api.compose.listAttachments(tab.id).catch(() => []);
    const draft = buildDraftFromThunderbird(details, attachments);
    const result = runChecks(draft, { settings });

    // 問題 0 件 → 完全無音でそのまま送信を通す
    if (result.findings.length === 0) {
      return { cancel: false };
    }

    const reqId = createRequestId();
    const shouldProceed = await new Promise<boolean>((resolve) => {
      const entry: PendingCheck = { findings: result.findings, resolve };
      pending.set(reqId, entry);

      api.windows
        .create({
          type: 'popup',
          url: api.runtime.getURL(`confirm.html?id=${encodeURIComponent(reqId)}`),
          width: 580,
          height: 540,
          allowScriptsToClose: true,
        })
        .then((win) => {
          entry.windowId = win.id;
        })
        .catch(() => {
          pending.delete(reqId);
          resolve(false);
        });
    });

    return { cancel: !shouldProceed };
  });
}

startThunderbirdBackground();
