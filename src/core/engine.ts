import { mergeSettings } from '../shared/defaults';
import type { CheckOptions, CheckResult, DraftInput, Finding } from '../shared/types';
import { checkAttachments, checkBodyNgWords } from './attachment-checker';
import { checkDates } from './date-checker';
import { extractAuthoredText } from './sanitize';
import { checkSensitiveWords } from './sensitive-words';

const SEVERITY_ORDER: Record<Finding['severity'], number> = {
  error: 0,
  warning: 1,
};

export function runChecks(draft: DraftInput, options: CheckOptions = {}): CheckResult {
  const settings = mergeSettings(options.settings);
  if (!settings.enabled) {
    return { findings: [], hasError: false, hasWarning: false };
  }

  const authoredBody = extractAuthoredText(draft.body);
  const textForDates = [draft.subject, authoredBody].filter(Boolean).join('\n');

  const findings: Finding[] = [
    ...checkDates(textForDates, settings, options.referenceDate),
    ...checkSensitiveWords(authoredBody, draft, settings),
    ...checkBodyNgWords(authoredBody, draft, settings),
    ...checkAttachments(authoredBody, draft, settings),
  ];

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  return {
    findings,
    hasError: findings.some((f) => f.severity === 'error'),
    hasWarning: findings.some((f) => f.severity === 'warning'),
  };
}
