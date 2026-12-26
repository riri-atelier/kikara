import type { Finding, FindingKind } from '../shared/types';
import type { ThunderbirdMessengerApi } from './types';

const KIND_LABELS: Record<FindingKind, string> = {
  'date-weekday-mismatch': '曜日ズレ',
  'date-invalid': 'ありえない日付',
  'body-sensitive-word': '不適切・センシティブ語',
  'body-ng-word': '本文NGワード',
  'attachment-ng-filename': '添付NGファイル名',
};

function getMessenger(): ThunderbirdMessengerApi | null {
  const g = globalThis as unknown as {
    messenger?: ThunderbirdMessengerApi;
    browser?: ThunderbirdMessengerApi;
  };
  return g.messenger ?? g.browser ?? null;
}

async function init(): Promise<void> {
  const api = getMessenger();
  const params = new URLSearchParams(window.location.search);
  const reqId = params.get('id') ?? '';

  const headerEl = document.getElementById('header');
  const titleEl = document.getElementById('title');
  const listEl = document.getElementById('findings');
  const cancelBtn = document.getElementById('cancel') as HTMLButtonElement | null;
  const proceedBtn = document.getElementById('proceed') as HTMLButtonElement | null;

  let findings: Finding[] = [];
  if (api && reqId) {
    const res = (await api.runtime
      .sendMessage({ type: 'pokayoke:get-findings', id: reqId })
      .catch(() => ({ findings: [] }))) as { findings?: Finding[] };
    findings = res?.findings ?? [];
  }

  const hasError = findings.some((f) => f.severity === 'error');
  if (!hasError && headerEl) {
    headerEl.classList.add('warning-only');
  }
  if (titleEl) {
    titleEl.textContent = hasError
      ? `送信前に論理矛盾を検知しました（${findings.length}件）`
      : `送信前に確認したい点があります（${findings.length}件）`;
  }

  if (listEl) {
    listEl.innerHTML = '';
    for (const f of findings) {
      const card = document.createElement('div');
      card.className = f.severity === 'warning' ? 'finding warning' : 'finding';

      const top = document.createElement('div');
      top.className = 'finding-top';

      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = KIND_LABELS[f.kind];

      const title = document.createElement('span');
      title.className = 'finding-title';
      title.textContent = f.title;

      top.append(tag, title);

      const detail = document.createElement('p');
      detail.className = 'finding-detail';
      detail.textContent = f.detail;

      card.append(top, detail);

      if (f.suggestion) {
        const sug = document.createElement('div');
        sug.className = 'suggestion';
        sug.textContent = `候補: ${f.suggestion}`;
        card.appendChild(sug);
      }

      listEl.appendChild(card);
    }
  }

  let decided = false;
  const decide = async (proceed: boolean) => {
    if (decided) return;
    decided = true;
    if (api && reqId) {
      await api.runtime
        .sendMessage({ type: 'pokayoke:decision', id: reqId, proceed })
        .catch(() => undefined);
    }
    window.close();
  };

  cancelBtn?.addEventListener('click', () => void decide(false));
  proceedBtn?.addEventListener('click', () => void decide(true));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      void decide(false);
    }
  });

  // 安全設計：デフォルトフォーカスは「戻って修正する」
  cancelBtn?.focus();
}

void init();
