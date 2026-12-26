import { DEFAULT_BODY_NG_WORDS, DEFAULT_NG_WORDS } from '../shared/defaults';
import { detectPlatformProfile, loadSettings, saveSettings } from '../shared/storage';
import type { Settings } from '../shared/types';

const CHECKBOX_IDS = [
  'enabled',
  'checkDateWeekday',
  'checkInvalidDate',
  'checkSensitiveWords',
  'checkBodyNgWords',
  'checkNgAttachmentName',
] as const;

type BooleanSettingKey = (typeof CHECKBOX_IDS)[number];

function parseNgWords(text: string): string[] {
  return text
    .split(/[\n,、]+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0);
}

function showStatus(el: HTMLElement, message: string): void {
  el.textContent = message;
  window.setTimeout(() => {
    if (el.textContent === message) {
      el.textContent = '';
    }
  }, 1500);
}

async function init(): Promise<void> {
  const platform = detectPlatformProfile();
  let current: Settings = await loadSettings(platform);

  const mainContent = document.getElementById('main-content');
  const bodyNgExpander = document.getElementById('body-ng-expander');
  const ngExpander = document.getElementById('ng-expander');
  const bodyNgCountEl = document.getElementById('body-ng-count');
  const bodyNgWordsInput = document.getElementById('bodyNgWords') as HTMLTextAreaElement | null;
  const saveBodyNgBtn = document.getElementById('saveBodyNgWords');
  const resetBodyNgBtn = document.getElementById('resetBodyNgWords');
  const ngCountEl = document.getElementById('ng-count');
  const ngWordsInput = document.getElementById('ngWords') as HTMLTextAreaElement | null;
  const saveNgBtn = document.getElementById('saveNgWords');
  const resetNgBtn = document.getElementById('resetNgWords');
  const statusEl = document.getElementById('status');

  const persist = async (label: string) => {
    await saveSettings(current, platform);
    if (statusEl) {
      showStatus(statusEl, label);
    }
  };

  const syncDependents = () => {
    bodyNgExpander?.classList.toggle('disabled', !current.checkBodyNgWords);
    ngExpander?.classList.toggle('disabled', !current.checkNgAttachmentName);
  };

  const syncUi = () => {
    for (const key of CHECKBOX_IDS) {
      const box = document.getElementById(key) as HTMLInputElement | null;
      if (box) {
        box.checked = current[key];
      }
    }

    mainContent?.classList.toggle('disabled', !current.enabled);

    if (bodyNgWordsInput) {
      bodyNgWordsInput.value = current.bodyNgWords.join(', ');
    }
    if (bodyNgCountEl) {
      bodyNgCountEl.textContent = `${current.bodyNgWords.length}件`;
    }

    if (ngWordsInput) {
      ngWordsInput.value = current.ngWords.join(', ');
    }
    if (ngCountEl) {
      ngCountEl.textContent = `${current.ngWords.length}件`;
    }

    syncDependents();
  };

  syncUi();

  for (const key of CHECKBOX_IDS) {
    const box = document.getElementById(key) as HTMLInputElement | null;
    if (!box) continue;
    box.addEventListener('change', () => {
      current = { ...current, [key as BooleanSettingKey]: box.checked };
      if (key === 'enabled') {
        mainContent?.classList.toggle('disabled', !current.enabled);
      }
      syncDependents();
      void persist('保存しました');
    });
  }

  saveBodyNgBtn?.addEventListener('click', () => {
    if (!bodyNgWordsInput) return;
    current = { ...current, bodyNgWords: parseNgWords(bodyNgWordsInput.value) };
    syncUi();
    void persist('本文NGワードを保存しました');
  });

  resetBodyNgBtn?.addEventListener('click', () => {
    current = { ...current, bodyNgWords: [...DEFAULT_BODY_NG_WORDS] };
    syncUi();
    void persist('クリアしました');
  });

  saveNgBtn?.addEventListener('click', () => {
    if (!ngWordsInput) return;
    current = { ...current, ngWords: parseNgWords(ngWordsInput.value) };
    syncUi();
    void persist('添付NGワードを保存しました');
  });

  resetNgBtn?.addEventListener('click', () => {
    current = { ...current, ngWords: [...DEFAULT_NG_WORDS] };
    syncUi();
    void persist('クリアしました');
  });
}

void init();
