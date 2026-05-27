export type VerificationResultType = 'valid' | 'invalid' | 'unknown';

export type VerificationResultCode = 1 | 3 | 6; // 1: valid, 3: unknown, 6: invalid

export type VerificationSubResult =
  | 'mailbox_exists'
  | 'mailbox_does_not_exist'
  | 'invalid_syntax'
  | 'no_mx_records'
  | 'typo_detected'
  | 'disposable_domain'
  | 'dns_lookup_failed'
  | 'provider_restricted'
  | 'smtp_timeout'
  | 'mx_lookup_timeout'
  | 'smtp_connection_failed'
  | 'catch_all_detected'
  | 'temporary_failure'
  | 'unknown_error';

export interface VerificationResult {
  email: string;
  result: VerificationResultType;
  resultcode: VerificationResultCode;
  subresult: VerificationSubResult;
  didyoumean?: string | null;
  domain: string;
  mxRecords: string[];
  executiontimeMs: number; // In milliseconds
  error: string | null;
  timestamp: string;
}

export interface VerificationOptions {
  smtpTimeout?: number;
  dnsTimeout?: number;
  senderEmail?: string;
  heloDomain?: string;
  retries?: number;
  retryDelay?: number;
  checkCatchAll?: boolean;
  checkDisposable?: boolean;
}
