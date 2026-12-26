import type { PlatformProfile, Settings } from './types';

export const DEFAULT_BODY_NG_WORDS: readonly string[] = [];
export const DEFAULT_NG_WORDS: readonly string[] = [];

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  checkDateWeekday: true,
  checkInvalidDate: true,
  checkSensitiveWords: true,
  checkBodyNgWords: false,
  bodyNgWords: [],
  checkNgAttachmentName: false,
  ngWords: [],
};

export function getDefaultSettings(_platform: PlatformProfile = 'browser'): Settings {
  return {
    ...DEFAULT_SETTINGS,
    bodyNgWords: [],
    ngWords: [],
  };
}

export function mergeSettings(
  partial?: Partial<Settings>,
  platform: PlatformProfile = 'browser'
): Settings {
  const base = getDefaultSettings(platform);
  if (!partial) return base;

  return {
    enabled: partial.enabled ?? base.enabled,
    checkDateWeekday: partial.checkDateWeekday ?? base.checkDateWeekday,
    checkInvalidDate: partial.checkInvalidDate ?? base.checkInvalidDate,
    checkSensitiveWords: partial.checkSensitiveWords ?? base.checkSensitiveWords,
    checkBodyNgWords: partial.checkBodyNgWords ?? base.checkBodyNgWords,
    bodyNgWords: Array.isArray(partial.bodyNgWords)
      ? partial.bodyNgWords.map((w) => w.trim()).filter((w) => w.length > 0)
      : [...base.bodyNgWords],
    checkNgAttachmentName: partial.checkNgAttachmentName ?? base.checkNgAttachmentName,
    ngWords: Array.isArray(partial.ngWords)
      ? partial.ngWords.map((w) => w.trim()).filter((w) => w.length > 0)
      : [...base.ngWords],
  };
}
