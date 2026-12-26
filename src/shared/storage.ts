import { mergeSettings } from './defaults';
import type { PlatformProfile, Settings } from './types';

const STORAGE_KEY = 'sendPokayokeSettings';

interface StorageAreaLike {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

interface StorageApiLike {
  local: StorageAreaLike;
  onChanged?: {
    addListener(
      cb: (changes: Record<string, { newValue?: unknown }>, areaName: string) => void
    ): void;
  };
}

function getStorageApi(): StorageApiLike | null {
  const g = globalThis as unknown as {
    messenger?: { storage?: StorageApiLike };
    browser?: { storage?: StorageApiLike };
    chrome?: { storage?: StorageApiLike };
  };
  if (g.messenger?.storage?.local) return g.messenger.storage;
  if (g.browser?.storage?.local) return g.browser.storage;
  if (g.chrome?.storage?.local) return g.chrome.storage;
  return null;
}

export function detectPlatformProfile(): PlatformProfile {
  const g = globalThis as unknown as {
    messenger?: { compose?: unknown };
    browser?: { compose?: unknown };
  };
  if (g.messenger?.compose || g.browser?.compose) {
    return 'thunderbird';
  }
  return 'browser';
}

export async function loadSettings(
  platform: PlatformProfile = detectPlatformProfile()
): Promise<Settings> {
  const storage = getStorageApi();
  if (!storage) {
    return mergeSettings(undefined, platform);
  }
  try {
    const result = await storage.local.get(STORAGE_KEY);
    const saved = result[STORAGE_KEY] as Partial<Settings> | undefined;
    return mergeSettings(saved, platform);
  } catch {
    return mergeSettings(undefined, platform);
  }
}

export async function saveSettings(
  next: Settings,
  platform: PlatformProfile = detectPlatformProfile()
): Promise<void> {
  const storage = getStorageApi();
  if (!storage) return;
  await storage.local.set({ [STORAGE_KEY]: mergeSettings(next, platform) });
}

export function subscribeSettings(
  onChange: (settings: Settings) => void,
  platform: PlatformProfile = detectPlatformProfile()
): void {
  const storage = getStorageApi();
  if (!storage?.onChanged) return;
  storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    const entry = changes[STORAGE_KEY];
    if (!entry) return;
    onChange(mergeSettings(entry.newValue as Partial<Settings> | undefined, platform));
  });
}
