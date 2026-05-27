import dns from 'dns/promises';
import { withTimeout } from '../utils/timeout';
import { DEFAULT_DNS_TIMEOUT } from '../utils/constants';

export interface DnsLookupResult {
  mxRecords: string[];
  error: string | null;
  errorCode?: string;
}

/**
 * Performs MX record lookup for a given domain.
 * Sorts results by priority (lowest priority value first).
 */
export async function lookupMxRecords(
  domain: string,
  timeoutMs: number = DEFAULT_DNS_TIMEOUT
): Promise<DnsLookupResult> {
  try {
    const mxRecords = await withTimeout(
      dns.resolveMx(domain),
      timeoutMs,
      `DNS Lookup timeout after ${timeoutMs}ms`
    );

    if (!mxRecords || mxRecords.length === 0) {
      return {
        mxRecords: [],
        error: 'No MX records found for this domain.',
        errorCode: 'ENOMX',
      };
    }

    // Sort by priority (ascending) and clean up hostnames (strip trailing dots)
    const sortedExchanges = mxRecords
      .sort((a, b) => a.priority - b.priority)
      .map((rec) => rec.exchange.toLowerCase().replace(/\.$/, ''));

    return {
      mxRecords: sortedExchanges,
      error: null,
    };
  } catch (err: any) {
    let errorCode = err.code || 'UNKNOWN';
    let errorMessage = err.message;

    if (err.message && err.message.includes('timeout')) {
      errorCode = 'ETIMEOUT';
    }

    if (errorCode === 'ENOTFOUND') {
      errorMessage = `Domain not found: ${domain}`;
    } else if (errorCode === 'ENODATA') {
      // ENODATA means domain is registered but has no MX records
      return {
        mxRecords: [],
        error: 'No MX records found for this domain.',
        errorCode: 'ENOMX',
      };
    }

    return {
      mxRecords: [],
      error: errorMessage,
      errorCode,
    };
  }
}
