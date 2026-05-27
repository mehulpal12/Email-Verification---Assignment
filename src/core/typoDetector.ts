import { levenshteinDistance } from '../utils/levenshtein';
import { COMMON_DOMAINS } from '../utils/constants';

/**
 * Checks if the email domain has a close typo match with any popular email domains.
 * Returns the suggested email address if a typo is found (edit distance <= 2), or null otherwise.
 */
export function getDidYouMean(email: string): string | null {
  const parts = email.split('@');
  if (parts.length !== 2) {
    return null;
  }

  const [localPart, domain] = parts;
  const domainLower = domain.toLowerCase();

  let bestMatch: string | null = null;
  let minDistance = Infinity;

  for (const commonDomain of COMMON_DOMAINS) {
    if (commonDomain === domainLower) {
      // Exact match, no typo correction needed
      return null;
    }

    const dist = levenshteinDistance(domainLower, commonDomain);
    if (dist <= 2 && dist < minDistance) {
      minDistance = dist;
      bestMatch = commonDomain;
    }
  }

  if (bestMatch) {
    return `${localPart}@${bestMatch}`;
  }

  return null;
}
