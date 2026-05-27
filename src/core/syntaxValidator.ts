/**
 * Syntactic email validator according to RFC 5321/5322 requirements.
 */
export interface SyntaxValidationResult {
  isValid: boolean;
  error: string | null;
}

export function validateEmailSyntax(email: unknown): SyntaxValidationResult {
  if (email === null || email === undefined) {
    return { isValid: false, error: 'Email cannot be null or undefined' };
  }

  if (typeof email !== 'string') {
    return { isValid: false, error: 'Email must be a string' };
  }

  const trimmed = email.trim();
  if (trimmed === '') {
    return { isValid: false, error: 'Email cannot be empty' };
  }

  if (email !== trimmed) {
    return { isValid: false, error: 'Email cannot contain leading or trailing spaces' };
  }

  if (email.includes(' ')) {
    return { isValid: false, error: 'Email cannot contain spaces' };
  }

  if (email.length > 254) {
    return { isValid: false, error: 'Email exceeds maximum length of 254 characters' };
  }

  const parts = email.split('@');
  if (parts.length === 1) {
    return { isValid: false, error: 'Email is missing @ symbol' };
  }

  if (parts.length > 2) {
    return { isValid: false, error: 'Email contains multiple @ symbols' };
  }

  const [localPart, domainPart] = parts;

  if (!localPart) {
    return { isValid: false, error: 'Local part cannot be empty' };
  }

  if (!domainPart) {
    return { isValid: false, error: 'Domain part cannot be empty' };
  }

  if (localPart.length > 64) {
    return { isValid: false, error: 'Local part exceeds maximum length of 64 characters' };
  }

  if (domainPart.length > 255) {
    return { isValid: false, error: 'Domain part exceeds maximum length of 255 characters' };
  }

  if (localPart.startsWith('.') || localPart.endsWith('.')) {
    return { isValid: false, error: 'Local part cannot start or end with a dot' };
  }

  if (localPart.includes('..')) {
    return { isValid: false, error: 'Local part cannot contain consecutive dots' };
  }

  if (domainPart.startsWith('.') || domainPart.endsWith('.')) {
    return { isValid: false, error: 'Domain part cannot start or end with a dot' };
  }

  if (domainPart.includes('..')) {
    return { isValid: false, error: 'Domain part cannot contain consecutive dots' };
  }

  if (domainPart.startsWith('-') || domainPart.endsWith('-')) {
    return { isValid: false, error: 'Domain part cannot start or end with a hyphen' };
  }

  // Check for valid characters in local part
  // RFC 5322 allowed local-part characters: a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-
  const localPartRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
  if (!localPartRegex.test(localPart)) {
    return { isValid: false, error: 'Local part contains invalid characters' };
  }

  // Domain segments
  const domainParts = domainPart.split('.');
  if (domainParts.length < 2) {
    return { isValid: false, error: 'Domain must contain at least one dot and a TLD' };
  }

  const domainRegex = /^[a-zA-Z0-9.-]+$/;
  if (!domainRegex.test(domainPart)) {
    return { isValid: false, error: 'Domain contains invalid characters' };
  }

  const tld = domainParts[domainParts.length - 1];
  if (tld.length < 2) {
    return { isValid: false, error: 'TLD must be at least 2 characters long' };
  }

  // TLD should contain only alphabetic characters
  const tldRegex = /^[a-zA-Z]+$/;
  if (!tldRegex.test(tld)) {
    return { isValid: false, error: 'TLD contains invalid characters' };
  }

  return { isValid: true, error: null };
}
