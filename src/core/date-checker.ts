import { normalizeForDateParsing } from './sanitize';
import type { Finding, Settings } from '../shared/types';

export const JP_WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;

const WEEKDAY_MAP: Record<string, number> = {
  日: 0,
  月: 1,
  火: 2,
  水: 3,
  木: 4,
  金: 5,
  土: 6,
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

const EN_MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

// 曜日表記：
// 1. 括弧内の日本語曜日（日〜土 + 任意の「曜」「曜日」「・祝」「祝」）または英語曜日
// 2. 括弧なしの文章表記（「は」「の」「・」「空白」+ 日本語「○曜(日)」 — 「曜」必須にして「日帰り」「月末」等への誤爆をゼロにする）
const WEEKDAY_GROUP =
  '(?:\\s*\\(\\s*(?<wd>(?:[日月火水木金土](?:曜日?|・?祝)?|(?:sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)))\\s*\\)|(?:\\s*(?:は|の|・)\\s*|\\s+)(?<wd2>[日月火水木金土]曜日?))';

export interface ParsedDateToken {
  start: number;
  end: number;
  raw: string;
  explicitYear: number | null;
  resolvedYear: number;
  month: number;
  day: number;
  isValid: boolean;
  actualDate: Date | null;
  weekdayIndex: number | null;
  weekdayRaw: string | null;
}

function parseWeekday(raw: string | undefined): { index: number; raw: string } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const jpHead = trimmed[0];
  if (jpHead && jpHead in WEEKDAY_MAP) {
    return { index: WEEKDAY_MAP[jpHead]!, raw: trimmed };
  }
  const lower = trimmed.toLowerCase();
  if (lower in WEEKDAY_MAP) {
    return { index: WEEKDAY_MAP[lower]!, raw: trimmed };
  }
  return null;
}

function parseEraYear(era: string, numStr: string): number | null {
  const n = numStr === '元' ? 1 : Number.parseInt(numStr, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (era === '令和' || era.toUpperCase() === 'R') return 2018 + n;
  if (era === '平成' || era.toUpperCase() === 'H') return 1988 + n;
  return null;
}

export function daysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 0;
  return new Date(year, month, 0).getDate();
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * 年が省略された「M月D日」に対し、基準日から最も自然な年（-90日〜+275日）を推定する。
 */
export function inferYear(month: number, day: number, refDay: Date): number {
  const refYear = refDay.getFullYear();
  const candidates = [refYear - 1, refYear, refYear + 1];

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return refYear;
  }

  const probeMonth = month === 2 && day === 29 ? 3 : month;
  const probeDay = month === 2 && day === 29 ? 1 : Math.min(day, 28);

  for (const y of candidates) {
    const d = new Date(y, probeMonth - 1, probeDay);
    const diffDays = Math.round((d.getTime() - refDay.getTime()) / 86_400_000);
    if (diffDays >= -90 && diffDays <= 275) {
      return y;
    }
  }
  return refYear;
}

export function parseDateMentions(
  normalizedText: string,
  referenceDate: Date = new Date()
): ParsedDateToken[] {
  const refDay = startOfLocalDay(referenceDate);
  const tokens: ParsedDateToken[] = [];
  const occupied: Array<[number, number]> = [];

  const overlaps = (start: number, end: number): boolean =>
    occupied.some(([s, e]) => start < e && end > s);

  const register = (rawToken: {
    start: number;
    end: number;
    raw: string;
    explicitYear: number | null;
    month: number;
    day: number;
    weekdayIndex: number | null;
    weekdayRaw: string | null;
  }) => {
    if (overlaps(rawToken.start, rawToken.end)) return;
    occupied.push([rawToken.start, rawToken.end]);
    const resolvedYear =
      rawToken.explicitYear ?? inferYear(rawToken.month, rawToken.day, refDay);
    const valid = isValidCalendarDate(resolvedYear, rawToken.month, rawToken.day);
    tokens.push({
      ...rawToken,
      resolvedYear,
      isValid: valid,
      actualDate: valid ? new Date(resolvedYear, rawToken.month - 1, rawToken.day) : null,
    });
  };

  // 1. 西暦付き（YYYY年M月D日 / YYYY/M/D / YYYY-M-D / YYYY.M.D）+ 任意曜日
  const fullYearRe = new RegExp(
    `(?<!\\d)(?<year>(?:19|20|21)\\d{2})(?:年\\s*(?<m1>\\d{1,2})月\\s*(?<d1>\\d{1,2})日|(?<sep>[/\\-.])(?<m2>\\d{1,2})\\k<sep>(?<d2>\\d{1,2}))(?!\\d)${WEEKDAY_GROUP}?`,
    'gi'
  );
  for (const m of normalizedText.matchAll(fullYearRe)) {
    const start = m.index ?? 0;
    const raw = m[0];
    const groups = m.groups ?? {};
    const year = Number.parseInt(groups.year ?? '', 10);
    const month = Number.parseInt(groups.m1 ?? groups.m2 ?? '', 10);
    const day = Number.parseInt(groups.d1 ?? groups.d2 ?? '', 10);
    const wd = parseWeekday(groups.wd ?? groups.wd2);
    register({
      start,
      end: start + raw.length,
      raw,
      explicitYear: year,
      month,
      day,
      weekdayIndex: wd?.index ?? null,
      weekdayRaw: wd?.raw ?? null,
    });
  }

  // 2. 和暦付き（令和N年M月D日 / 令和元年M月D日 / RN.M.D / RN/M/D）+ 任意曜日
  const eraRe = new RegExp(
    `(?<![A-Za-z0-9])(?<era>令和|平成|[RH])(?<eyear>元|\\d{1,2})(?:年\\s*(?<m1>\\d{1,2})月\\s*(?<d1>\\d{1,2})日|(?<sep>[/\\-.])(?<m2>\\d{1,2})\\k<sep>(?<d2>\\d{1,2}))(?!\\d)${WEEKDAY_GROUP}?`,
    'gi'
  );
  for (const m of normalizedText.matchAll(eraRe)) {
    const start = m.index ?? 0;
    const raw = m[0];
    const groups = m.groups ?? {};
    const year = parseEraYear(groups.era ?? '', groups.eyear ?? '');
    if (year === null) continue;
    const month = Number.parseInt(groups.m1 ?? groups.m2 ?? '', 10);
    const day = Number.parseInt(groups.d1 ?? groups.d2 ?? '', 10);
    const wd = parseWeekday(groups.wd ?? groups.wd2);
    register({
      start,
      end: start + raw.length,
      raw,
      explicitYear: year,
      month,
      day,
      weekdayIndex: wd?.index ?? null,
      weekdayRaw: wd?.raw ?? null,
    });
  }

  // 3. 英語月名（May 4 / Nov 26, 2026 / Dec 28 (Mon)）— 先頭大文字月名に限定して助動詞 "may" 等への誤爆を防止
  const enMonthRe = new RegExp(
    `\\b(?<mon>Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?\\s+(?<d>\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,\\s*(?<year>(?:19|20|21)\\d{2}))?(?!\\d)${WEEKDAY_GROUP}?`,
    'g'
  );
  for (const m of normalizedText.matchAll(enMonthRe)) {
    const start = m.index ?? 0;
    const raw = m[0];
    const groups = m.groups ?? {};
    const monKey = (groups.mon ?? '').toLowerCase();
    const month = EN_MONTH_MAP[monKey];
    if (!month) continue;
    const day = Number.parseInt(groups.d ?? '', 10);
    const year = groups.year ? Number.parseInt(groups.year, 10) : null;
    const wd = parseWeekday(groups.wd ?? groups.wd2);
    register({
      start,
      end: start + raw.length,
      raw,
      explicitYear: year,
      month,
      day,
      weekdayIndex: wd?.index ?? null,
      weekdayRaw: wd?.raw ?? null,
    });
  }

  // 4. 月日のみ（M月D日）+ 任意曜日
  const jpMonthDayRe = new RegExp(
    `(?<!\\d)(?<m>\\d{1,2})月\\s*(?<d>\\d{1,2})日(?!\\d)${WEEKDAY_GROUP}?`,
    'gi'
  );
  for (const m of normalizedText.matchAll(jpMonthDayRe)) {
    const start = m.index ?? 0;
    const raw = m[0];
    const groups = m.groups ?? {};
    const month = Number.parseInt(groups.m ?? '', 10);
    const day = Number.parseInt(groups.d ?? '', 10);
    const wd = parseWeekday(groups.wd ?? groups.wd2);
    register({
      start,
      end: start + raw.length,
      raw,
      explicitYear: null,
      month,
      day,
      weekdayIndex: wd?.index ?? null,
      weekdayRaw: wd?.raw ?? null,
    });
  }

  // 5. スラッシュ・ハイフン月日 + 必須曜日（分数 1/2 や番号 1-2 との誤検知を防ぐため曜日付きのみ対象）
  const slashMonthDayWithWdRe = new RegExp(
    `(?<!\\d)(?<m>\\d{1,2})[/\\-](?<d>\\d{1,2})(?!\\d)${WEEKDAY_GROUP}`,
    'gi'
  );
  for (const m of normalizedText.matchAll(slashMonthDayWithWdRe)) {
    const start = m.index ?? 0;
    const raw = m[0];
    const groups = m.groups ?? {};
    const month = Number.parseInt(groups.m ?? '', 10);
    const day = Number.parseInt(groups.d ?? '', 10);
    const wd = parseWeekday(groups.wd ?? groups.wd2);
    if (!wd) continue;
    register({
      start,
      end: start + raw.length,
      raw,
      explicitYear: null,
      month,
      day,
      weekdayIndex: wd.index,
      weekdayRaw: wd.raw,
    });
  }

  tokens.sort((a, b) => a.start - b.start);
  return tokens;
}

export function formatDateJp(year: number, month: number, day: number): string {
  return `${year}年${month}月${day}日`;
}

export function formatDateWithWeekdayJp(date: Date): string {
  return `${date.getMonth() + 1}月${date.getDate()}日（${JP_WEEKDAYS[date.getDay()]!}）`;
}

export function checkDates(
  text: string,
  settings: Settings,
  referenceDate: Date = new Date()
): Finding[] {
  if (!settings.checkDateWeekday && !settings.checkInvalidDate) {
    return [];
  }

  const normalized = normalizeForDateParsing(text);
  const tokens = parseDateMentions(normalized, referenceDate);
  const findings: Finding[] = [];

  for (const token of tokens) {
    const year = token.resolvedYear;

    // 1. ありえない日付（例: 2月30日, 4月31日, 非うるう年の2月29日, 13月1日）
    if (!token.isValid || !token.actualDate) {
      if (settings.checkInvalidDate) {
        const maxDay = daysInMonth(year, token.month);
        const reason =
          maxDay > 0
            ? `${year}年${token.month}月は${maxDay}日までです。`
            : `「${token.month}月」は存在しません。`;
        findings.push({
          kind: 'date-invalid',
          severity: 'error',
          title: 'ありえない日付が記載されています',
          detail: `「${token.raw}」は実在しない日付です（${reason}）`,
          matchedText: token.raw,
        });
      }
      continue;
    }

    const actualDate = token.actualDate;
    const actualWdIndex = actualDate.getDay();
    const actualWdJp = JP_WEEKDAYS[actualWdIndex]!;

    // 2. 日付と曜日のズレ（客観的に100%誤りなので常に検知）
    if (
      settings.checkDateWeekday &&
      token.weekdayIndex !== null &&
      token.weekdayIndex !== actualWdIndex
    ) {
      findings.push({
        kind: 'date-weekday-mismatch',
        severity: 'error',
        title: '日付と曜日が一致していません',
        detail: `「${token.raw}」と記載されていますが、${formatDateJp(year, token.month, token.day)}は「${actualWdJp}曜日」です。`,
        matchedText: token.raw,
        suggestion: `${token.month}月${token.day}日（${actualWdJp}）`,
      });
    }
  }

  return findings;
}
