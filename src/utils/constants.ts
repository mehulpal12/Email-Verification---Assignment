import { VerificationResultCode } from '../types/email.types';

export const DEFAULT_SMTP_PORT = 25;
export const DEFAULT_SMTP_TIMEOUT = 10000; // 10 seconds
export const DEFAULT_DNS_TIMEOUT = 5000; // 5 seconds
export const DEFAULT_HELO_DOMAIN = 'verify-service.com';
export const DEFAULT_SENDER_EMAIL = 'verify@verify-service.com';
export const DEFAULT_RETRIES = 1;
export const DEFAULT_RETRY_DELAY = 1000; // 1 second

export const RESULT_CODES: Record<'valid' | 'unknown' | 'invalid', VerificationResultCode> = {
  valid: 1,
  unknown: 3,
  invalid: 6,
};

export const COMMON_DOMAINS = [
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'icloud.com',
  'aol.com',
  'mail.com',
  'zoho.com',
  'proton.me',
  'protonmail.com',
];

export const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'yopmail.com',
  '10minutemail.com',
  'tempmail.com',
  'sharklasers.com',
  'guerrillamail.com',
  'dispostable.com',
  'getairmail.com',
  'maildrop.cc',
  'mintemail.com',
  'trashmail.com',
]);
