import type { Finding, FindingKind } from '../shared/types';

const MODAL_HOST_ID = 'send-pokayoke-modal-host';

const KIND_LABELS: Record<FindingKind, string> = {
  'date-weekday-mismatch': '曜日ズレ',
  'date-invalid': 'ありえない日付',
  'body-sensitive-word': '不適切・センシティブ語',
  'body-ng-word': '本文NGワード',
  'attachment-ng-filename': '添付NGファイル名',
};

const MODAL_STYLES = `
:host {
  all: initial;
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Yu Gothic UI", "Meiryo", sans-serif;
}

.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  box-sizing: border-box;
  animation: fadeIn 120ms ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.dialog {
  width: min(560px, 100%);
  max-height: min(84vh, 680px);
  background: #ffffff;
  color: #0f172a;
  border-radius: 14px;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.34);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  border: 1px solid #fecdd3;
}

.header {
  background: linear-gradient(135deg, #be123c 0%, #9f1239 100%);
  color: #ffffff;
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-warning {
  background: linear-gradient(135deg, #b45309 0%, #92400e 100%);
}

.icon-badge {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 800;
  flex-shrink: 0;
}

.header-text h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.35;
}

.header-text p {
  margin: 2px 0 0;
  font-size: 12px;
  opacity: 0.92;
  line-height: 1.4;
}

.body {
  padding: 16px 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: #f8fafc;
}

.finding {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-left: 4px solid #e11d48;
  border-radius: 10px;
  padding: 12px 14px;
}

.finding.warning {
  border-left-color: #d97706;
}

.finding-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.tag {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: #ffe4e6;
  color: #be123c;
  letter-spacing: 0.02em;
}

.finding.warning .tag {
  background: #fef3c7;
  color: #b45309;
}

.finding-title {
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
}

.finding-detail {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #334155;
  word-break: break-word;
}

.suggestion {
  margin-top: 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #065f46;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  border-radius: 6px;
  padding: 4px 9px;
}

.footer {
  padding: 14px 20px;
  background: #ffffff;
  border-top: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.local-note {
  font-size: 11.5px;
  color: #64748b;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #10b981;
  display: inline-block;
}

.actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

button {
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  border-radius: 8px;
  padding: 9px 15px;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, transform 80ms ease;
}

button:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}

.btn-cancel {
  background: #0f172a;
  color: #ffffff;
  border: 1px solid #0f172a;
}

.btn-cancel:hover {
  background: #1e293b;
}

.btn-proceed {
  background: #ffffff;
  color: #64748b;
  border: 1px solid #cbd5e1;
}

.btn-proceed:hover {
  background: #fff1f2;
  color: #be123c;
  border-color: #fda4af;
}
`;

let activeCleanup: (() => void) | null = null;

export interface ModalOptions {
  findings: Finding[];
  allowProceed: boolean;
  onCancel: () => void;
  onProceed?: () => void;
}

export function closeWarningModal(): void {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}

export function showWarningModal(options: ModalOptions): void {
  closeWarningModal();

  const host = document.createElement('div');
  host.id = MODAL_HOST_ID;
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = MODAL_STYLES;
  shadow.appendChild(style);

  const hasError = options.findings.some((f) => f.severity === 'error');

  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';

  const dialog = document.createElement('div');
  dialog.className = 'dialog';
  dialog.setAttribute('role', 'alertdialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Kikara の確認事項');

  const header = document.createElement('div');
  header.className = hasError ? 'header' : 'header header-warning';

  const iconBadge = document.createElement('div');
  iconBadge.className = 'icon-badge';
  iconBadge.textContent = '!';

  const headerText = document.createElement('div');
  headerText.className = 'header-text';

  const h2 = document.createElement('h2');
  if (options.allowProceed) {
    h2.textContent = hasError
      ? `送信前に論理矛盾を検知しました（${options.findings.length}件）`
      : `送信前に確認したい点があります（${options.findings.length}件）`;
  } else {
    h2.textContent = `確認したい点が見つかりました（${options.findings.length}件）`;
  }

  const subtitle = document.createElement('p');
  subtitle.textContent = options.allowProceed
    ? '問題なければ「このまま送信」、修正するなら「戻って修正」を選んでください。'
    : 'メール本文・添付ファイルをご確認のうえ、必要なら修正してください。';

  headerText.append(h2, subtitle);
  header.append(iconBadge, headerText);

  const body = document.createElement('div');
  body.className = 'body';

  for (const finding of options.findings) {
    const card = document.createElement('div');
    card.className = finding.severity === 'warning' ? 'finding warning' : 'finding';

    const top = document.createElement('div');
    top.className = 'finding-top';

    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = KIND_LABELS[finding.kind];

    const title = document.createElement('span');
    title.className = 'finding-title';
    title.textContent = finding.title;

    top.append(tag, title);

    const detail = document.createElement('p');
    detail.className = 'finding-detail';
    detail.textContent = finding.detail;

    card.append(top, detail);

    if (finding.suggestion) {
      const sug = document.createElement('div');
      sug.className = 'suggestion';
      sug.textContent = `正しい候補: ${finding.suggestion}`;
      card.appendChild(sug);
    }

    body.appendChild(card);
  }

  const footer = document.createElement('div');
  footer.className = 'footer';

  const actions = document.createElement('div');
  actions.className = 'actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn-cancel';
  cancelBtn.textContent = options.allowProceed ? '戻って修正する' : '閉じる';

  const finishCancel = () => {
    closeWarningModal();
    options.onCancel();
  };

  cancelBtn.addEventListener('click', finishCancel);

  if (options.allowProceed && options.onProceed) {
    const proceedBtn = document.createElement('button');
    proceedBtn.type = 'button';
    proceedBtn.className = 'btn-proceed';
    proceedBtn.textContent = '確認済み・このまま送信する';
    proceedBtn.addEventListener('click', () => {
      const cb = options.onProceed;
      closeWarningModal();
      cb?.();
    });
    actions.appendChild(proceedBtn);
  }

  actions.appendChild(cancelBtn);
  footer.append(actions);

  dialog.append(header, body, footer);
  backdrop.appendChild(dialog);
  shadow.appendChild(backdrop);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finishCancel();
    }
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      finishCancel();
    }
  });

  document.addEventListener('keydown', onKeyDown, true);
  document.documentElement.appendChild(host);

  // 安全設計：デフォルトフォーカスは必ず「戻って修正する」
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      cancelBtn.focus();
    });
  } else {
    setTimeout(() => cancelBtn.focus(), 0);
  }

  activeCleanup = () => {
    document.removeEventListener('keydown', onKeyDown, true);
    host.remove();
  };
}
