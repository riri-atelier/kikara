import { gmailAdapter } from '../adapters/gmail';
import { playgroundAdapter } from '../adapters/playground';
import type { SiteAdapter } from '../adapters/types';
import { runChecks } from '../core/engine';
import { mergeSettings } from '../shared/defaults';
import { loadSettings, subscribeSettings } from '../shared/storage';
import type { Settings } from '../shared/types';
import { clearAllLiveBadges, updateLiveBadge } from './live-badge';
import { showWarningModal } from './modal';

const ADAPTERS: readonly SiteAdapter[] = [gmailAdapter, playgroundAdapter];

/**
 * ブラウザ版（Chrome / Firefox）は送信操作を一切横取りせず、
 * 編集中に問題が見つかったときだけ送信ボタンのすぐ横に中身つきバッジを表示する。
 * 問題 0 件のときは完全無音・無表示。
 */
export function mountPokayoke(
  doc: Document = document,
  win: Window = window,
  overrideSettings?: Partial<Settings>
): (() => void) | null {
  const adapter = ADAPTERS.find((a) => a.matches(win.location, doc)) ?? null;
  if (!adapter) return null;

  let settings: Settings = mergeSettings(overrideSettings);

  const refreshAllBadges = () => {
    if (!settings.enabled) {
      clearAllLiveBadges(doc);
      return;
    }
    for (const compose of adapter.findAllComposes(doc)) {
      const draft = adapter.extractDraft(compose);
      const result = runChecks(draft, { settings });
      updateLiveBadge(compose, result, true, () => {
        showWarningModal({
          findings: result.findings,
          allowProceed: false,
          onCancel: () => {
            compose.bodyElement?.focus();
          },
        });
      });
    }
  };

  let debounceTimer: number | null = null;
  const scheduleRefresh = () => {
    if (debounceTimer !== null) {
      win.clearTimeout(debounceTimer);
    }
    debounceTimer = win.setTimeout(() => {
      debounceTimer = null;
      refreshAllBadges();
    }, 280);
  };

  if (!overrideSettings) {
    void loadSettings().then((loaded) => {
      settings = loaded;
      scheduleRefresh();
    });

    subscribeSettings((next) => {
      settings = next;
      refreshAllBadges();
    });
  } else {
    scheduleRefresh();
  }

  const onCustomSettings = (ev: Event) => {
    const detail = (ev as CustomEvent<Partial<Settings>>).detail;
    if (!detail) return;
    settings = mergeSettings({ ...settings, ...detail });
    refreshAllBadges();
  };
  doc.addEventListener('pokayoke:update-settings', onCustomSettings);

  // 入力・添付変更に応じたライブバッジ更新（問題 0 なら無表示）
  doc.addEventListener('input', scheduleRefresh, true);

  const isOwnUiNode = (node: Node): boolean => {
    if (!(node instanceof Element)) return false;
    return (
      node.id === 'send-pokayoke-modal-host' ||
      node.hasAttribute('data-pokayoke-badge-host')
    );
  };

  const observer = new MutationObserver((records) => {
    const hasExternalChange = records.some((rec) => {
      const changed = [...Array.from(rec.addedNodes), ...Array.from(rec.removedNodes)];
      return changed.some((n) => !isOwnUiNode(n));
    });
    if (hasExternalChange) {
      scheduleRefresh();
    }
  });
  observer.observe(doc.body, {
    childList: true,
    subtree: true,
  });

  return () => {
    if (debounceTimer !== null) {
      win.clearTimeout(debounceTimer);
    }
    doc.removeEventListener('input', scheduleRefresh, true);
    doc.removeEventListener('pokayoke:update-settings', onCustomSettings);
    observer.disconnect();
    clearAllLiveBadges(doc);
  };
}

function autoStart(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if ((globalThis as { __SEND_POKAYOKE_NO_AUTOSTART__?: boolean }).__SEND_POKAYOKE_NO_AUTOSTART__) {
    return;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountPokayoke(), { once: true });
  } else {
    mountPokayoke();
  }
}

autoStart();
