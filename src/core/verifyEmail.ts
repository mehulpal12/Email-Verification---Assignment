import { performance } from 'perf_hooks';
import { VerificationOptions, VerificationResult, VerificationResultType, VerificationSubResult } from '../types/email.types';
import { validateEmailSyntax } from './syntaxValidator';
import { getDidYouMean } from './typoDetector';
import { lookupMxRecords } from './dnsLookup';
import { verifySmtpMailbox } from './smtpVerifier';
import { formatVerificationResult } from './resultFormatter';
import { DISPOSABLE_DOMAINS, DEFAULT_RETRIES, DEFAULT_RETRY_DELAY } from '../utils/constants';
import { delay } from '../utils/timeout';

/**
 * Orchestrates the email verification process from syntax to MX DNS lookups and raw SMTP socket validations.
 *
 * @param email - The email address to verify.
 * @param options - Configuration options for timeout, sender identity, and optional checks.
 */
export async function verifyEmail(
  email: string,
  options: VerificationOptions = {}
): Promise<VerificationResult> {
  const startTime = performance.now();
  const checkDisposable = options.checkDisposable ?? true;
  const retries = options.retries ?? DEFAULT_RETRIES;
  const retryDelay = options.retryDelay ?? DEFAULT_RETRY_DELAY;

  try {
    // 1. Syntax Verification
    const syntaxCheck = validateEmailSyntax(email);
    if (!syntaxCheck.isValid) {
      const endTime = performance.now();
      return formatVerificationResult(email, 'invalid', 'invalid_syntax', {
        executiontimeMs: endTime - startTime,
        error: syntaxCheck.error,
      });
    }

    const cleanEmail = email.trim();
    const parts = cleanEmail.split('@');
    const domain = parts[1].toLowerCase();

    // 2. Typo Detection ("Did You Mean?")
    const didYouMean = getDidYouMean(cleanEmail);
    if (didYouMean) {
      const endTime = performance.now();
      return formatVerificationResult(email, 'invalid', 'typo_detected', {
        domain,
        didyoumean: didYouMean,
        executiontimeMs: endTime - startTime,
        error: `Domain typo detected. Did you mean ${didYouMean}?`,
      });
    }

    // 3. Disposable Domain Check
    if (checkDisposable && DISPOSABLE_DOMAINS.has(domain)) {
      const endTime = performance.now();
      return formatVerificationResult(email, 'invalid', 'disposable_domain', {
        domain,
        executiontimeMs: endTime - startTime,
        error: `Disposable email address: ${domain}`,
      });
    }

    // 4. DNS MX Lookup
    const dnsResult = await lookupMxRecords(domain, options.dnsTimeout);
    if (dnsResult.error) {
      const endTime = performance.now();
      let subresult: VerificationSubResult = 'dns_lookup_failed';
      let result: VerificationResultType = 'invalid';

      if (dnsResult.errorCode === 'ENOMX') {
        subresult = 'no_mx_records';
        result = 'invalid';
      } else if (dnsResult.errorCode === 'ETIMEOUT') {
        subresult = 'mx_lookup_timeout';
        result = 'unknown';
      } else if (dnsResult.errorCode === 'ENOTFOUND') {
        subresult = 'dns_lookup_failed';
        result = 'invalid';
      }

      return formatVerificationResult(email, result, subresult, {
        domain,
        mxRecords: [],
        executiontimeMs: endTime - startTime,
        error: dnsResult.error,
      });
    }

    // 5. SMTP Mailbox Verification (with retries for temporary failures)
    let smtpResult = null;
    let attempt = 0;

    while (attempt <= retries) {
      smtpResult = await verifySmtpMailbox(dnsResult.mxRecords, cleanEmail, options);

      // Retry if result was temporarily unavailable or greylisted
      if (
        attempt < retries &&
        smtpResult.subresult === 'temporary_failure'
      ) {
        attempt++;
        await delay(retryDelay);
      } else {
        break;
      }
    }

    if (!smtpResult) {
      throw new Error('SMTP verification failed to yield a result');
    }

    const endTime = performance.now();
    return formatVerificationResult(email, smtpResult.result, smtpResult.subresult, {
      domain,
      mxRecords: dnsResult.mxRecords,
      executiontimeMs: endTime - startTime,
      error: smtpResult.error,
    });
  } catch (err: any) {
    const endTime = performance.now();
    return formatVerificationResult(email, 'unknown', 'unknown_error', {
      executiontimeMs: endTime - startTime,
      error: err.message || String(err),
    });
  }
}
