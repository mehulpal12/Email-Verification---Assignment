import { VerificationResult, VerificationResultType, VerificationSubResult } from '../types/email.types';
import { RESULT_CODES } from '../utils/constants';

/**
 * Utility to construct a standardized VerificationResult object.
 */
export function formatVerificationResult(
  email: string,
  result: VerificationResultType,
  subresult: VerificationSubResult,
  options: {
    domain?: string;
    mxRecords?: string[];
    didyoumean?: string | null;
    executiontimeMs: number;
    error?: string | null;
  }
): VerificationResult {
  const cleanEmail = typeof email === 'string' ? email.trim() : String(email);
  let domain = options.domain || '';
  if (!domain && cleanEmail.includes('@')) {
    domain = cleanEmail.split('@')[1];
  }

  return {
    email: cleanEmail,
    result,
    resultcode: RESULT_CODES[result],
    subresult,
    didyoumean: options.didyoumean || null,
    domain: domain.toLowerCase(),
    mxRecords: options.mxRecords || [],
    executiontimeMs: Math.round(options.executiontimeMs),
    error: options.error || null,
    timestamp: new Date().toISOString(),
  };
}
