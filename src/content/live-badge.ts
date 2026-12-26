import type { ComposeHandle } from '../adapters/types';
import type { CheckResult, Finding } from '../shared/types';

const BADGE_ATTR = 'data-pokayoke-badge-host';

const BADGE_STYLES = `
:host {
  all: initial;
  display: inline-flex;
  align-items: center;
  margin-left: 10px;
  vertical-align: middle;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Yu Gothic UI", sans-serif;
}

button {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 300px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.3;
  cursor: pointer;
  background: #fff1f2;
  color: #be123c;
  border: 1.5px solid #fda4af;
  box-shadow: 0 1px 3px rgba(190, 18, 60, 0.14);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background-color 120ms ease, border-color 120ms ease;
}

button.warning {
  background: #fffbeb;
  color: #b45309;
  border-color: #fcd34d;
}

button:hover {
  background: #ffe4e6;
  border-color: #fb7185;
}

button.warning:hover {
  background: #fef3c7;
}
`;

function truncate(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

export function formatBadgeSummary(findings: readonly Finding[]): string {
  const first = findings[0];
  if (!first) return '';

  let head = '';
  switch (first.kind) {
    case 'date-weekday-mismatch':
      head = first.suggestion
        ? `${truncate(first.matchedText, 14)} → ${first.suggestion}`
        : `曜日ズレ: ${truncate(first.matchedText, 14)}`;
      break;
    case 'date-invalid':
      head = `ありえない日付: ${truncate(first.matchedText, 14)}`;
      break;
    case 'body-sensitive-word':
      // 職場で横から画面を見られても気まずくないよう、バッジには具体的な卑猥語を出さず詳細クリックで確認
      head = '不適切・センシティブ語あり';
      break;
    case 'body-ng-word':
      head = `NGワード: ${truncate(first.matchedText, 14)}`;
      break;
    case 'attachment-ng-filename':
      head = `添付NG: ${truncate(first.matchedText, 16)}`;
      break;
  }

  const rest = findings.length - 1;
  return rest > 0 ? `! ${head}（他${rest}件）` : `! ${head}`;
}

/**
 * 問題 0 件のときは完全非表示（無音）。
 * 問題が見つかったときだけ送信ボタンのすぐ横に中身つき警告バッジを表示する。
 */
export function updateLiveBadge(
  compose: ComposeHandle,
  result: CheckResult,
  enabled: boolean,
  onClick: () => void
): void {
  const existing = compose.root.querySelector<HTMLElement>(`[${BADGE_ATTR}]`);

  if (!enabled || result.findings.length === 0) {
    existing?.remove();
    return;
  }

  let host = existing;
  if (!host) {
    host = document.createElement('span');
    host.setAttribute(BADGE_ATTR, 'true');
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = BADGE_STYLES;
    const btn = document.createElement('button');
    btn.type = 'button';
    shadow.append(style, btn);

    const anchor = compose.sendButton.parentElement ?? compose.sendButton;
    anchor.insertAdjacentElement('afterend', host);
  }

  const btn = host.shadowRoot?.querySelector('button');
  if (!btn) return;

  btn.className = result.hasError ? '' : 'warning';
  btn.textContent = formatBadgeSummary(result.findings);
  btn.title = `${result.findings.map((f) => `・${f.title}: ${f.detail}`).join('\n')}\n（クリックで詳細を表示）`;
  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick();
  };
}

export function clearAllLiveBadges(doc: Document): void {
  for (const el of Array.from(doc.querySelectorAll(`[${BADGE_ATTR}]`))) {
    el.remove();
  }
}
