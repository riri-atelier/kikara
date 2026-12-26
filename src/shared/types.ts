export type Severity = 'error' | 'warning';

export type PlatformProfile = 'browser' | 'thunderbird';

export type FindingKind =
  | 'date-weekday-mismatch'
  | 'date-invalid'
  | 'body-sensitive-word'
  | 'body-ng-word'
  | 'attachment-ng-filename';

export interface Finding {
  kind: FindingKind;
  severity: Severity;
  title: string;
  detail: string;
  matchedText: string;
  suggestion?: string;
}

export interface DraftInput {
  subject: string;
  body: string;
  attachments: string[];
  recipients?: string[];
  hasDriveLink?: boolean;
}

export interface Settings {
  enabled: boolean;
  checkDateWeekday: boolean;
  checkInvalidDate: boolean;
  checkSensitiveWords: boolean;
  checkBodyNgWords: boolean;
  bodyNgWords: string[];
  checkNgAttachmentName: boolean;
  ngWords: string[];
}

export interface CheckOptions {
  referenceDate?: Date;
  settings?: Partial<Settings>;
}

export interface CheckResult {
  findings: Finding[];
  hasError: boolean;
  hasWarning: boolean;
}
