// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __SEND_POKAYOKE_NO_AUTOSTART__?: boolean }).__SEND_POKAYOKE_NO_AUTOSTART__ = true;

import { mountPokayoke } from '../src/content/index';
import { formatBadgeSummary } from '../src/content/live-badge';
import { closeWarningModal } from '../src/content/modal';

describe('live badge display & non-blocking browser flow (playground DOM)', () => {
  let unmount: (() => void) | null = null;
  let sendCount = 0;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 26, 13, 0, 0));
    sendCount = 0;
    document.body.innerHTML = `
      <div data-pokayoke-playground>
        <div data-pokayoke-compose>
          <input data-pokayoke-subject value="ご案内" />
          <textarea data-pokayoke-body></textarea>
          <div id="attachments"></div>
          <button type="button" data-pokayoke-send>送信</button>
        </div>
      </div>
    `;
    const sendBtn = document.querySelector<HTMLButtonElement>('[data-pokayoke-send]')!;
    sendBtn.addEventListener('click', () => {
      sendCount += 1;
    });
    unmount = mountPokayoke(document, window, {});
  });

  afterEach(() => {
    unmount?.();
    unmount = null;
    closeWarningModal();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows descriptive inline badge next to send button, opens detail modal on badge click, and never blocks send', () => {
    const body = document.querySelector<HTMLTextAreaElement>('[data-pokayoke-body]')!;
    body.value = '2026年12月28日（日）の会議についてご連絡します。';
    body.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(350);

    // 送信ボタン横に「何がズレているか」まで分かるバッジが出る
    const badgeHost = document.querySelector('[data-pokayoke-badge-host]');
    expect(badgeHost).not.toBeNull();
    const badgeBtn = badgeHost!.shadowRoot!.querySelector('button')!;
    expect(badgeBtn.textContent).toContain('12月28日（月）');

    // バッジをクリックすると詳細確認モーダルが開く
    badgeBtn.click();
    const modal = document.getElementById('send-pokayoke-modal-host');
    expect(modal).not.toBeNull();
    expect(modal!.shadowRoot!.textContent).toContain('日付と曜日が一致していません');
    modal!.shadowRoot!.querySelector<HTMLButtonElement>('.btn-cancel')!.click();
    expect(document.getElementById('send-pokayoke-modal-host')).toBeNull();

    // 送信ボタン自体は横取りせず普通に動く
    document.querySelector<HTMLButtonElement>('[data-pokayoke-send]')!.click();
    expect(sendCount).toBe(1);
  });

  it('hides the badge completely when draft becomes clean', () => {
    const body = document.querySelector<HTMLTextAreaElement>('[data-pokayoke-body]')!;
    body.value = '2027年1月12日（火）14:00にお伺いします。';
    body.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(350);

    expect(document.querySelector('[data-pokayoke-badge-host]')).toBeNull();
  });

  it('masks raw sensitive words in the inline badge label for workplace discretion', () => {
    const label = formatBadgeSummary([
      {
        kind: 'body-sensitive-word',
        severity: 'error',
        title: '不適切・センシティブな表現が含まれています',
        detail: '...',
        matchedText: '巨乳',
      },
    ]);
    expect(label).toBe('! 不適切・センシティブ語あり');
    expect(label).not.toContain('巨乳');
  });
});
