import { verifyEmail } from '../core/verifyEmail';
import { validateEmailSyntax } from '../core/syntaxValidator';
import { getDidYouMean } from '../core/typoDetector';
import { lookupMxRecords } from '../core/dnsLookup';
import { verifySmtpMailbox } from '../core/smtpVerifier';

jest.mock('../core/syntaxValidator');
jest.mock('../core/typoDetector');
jest.mock('../core/dnsLookup');
jest.mock('../core/smtpVerifier');

describe('Orchestrator: verifyEmail', () => {
  const mockValidateSyntax = validateEmailSyntax as jest.Mock;
  const mockGetDidYouMean = getDidYouMean as jest.Mock;
  const mockLookupMx = lookupMxRecords as jest.Mock;
  const mockVerifySmtp = verifySmtpMailbox as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return invalid_syntax response immediately if syntax is invalid', async () => {
    mockValidateSyntax.mockReturnValueOnce({ isValid: false, error: 'Missing @ symbol' });

    const res = await verifyEmail('invalid-email-string');

    expect(res.result).toBe('invalid');
    expect(res.resultcode).toBe(6); // invalid -> 6
    expect(res.subresult).toBe('invalid_syntax');
    expect(res.error).toBe('Missing @ symbol');
    expect(res.executiontimeMs).toBeGreaterThanOrEqual(0);
    expect(mockGetDidYouMean).not.toHaveBeenCalled();
    expect(mockLookupMx).not.toHaveBeenCalled();
    expect(mockVerifySmtp).not.toHaveBeenCalled();
  });

  it('should return typo_detected response immediately if typo is identified', async () => {
    mockValidateSyntax.mockReturnValueOnce({ isValid: true, error: null });
    mockGetDidYouMean.mockReturnValueOnce('test@gmail.com');

    const res = await verifyEmail('test@gmial.com');

    expect(res.result).toBe('invalid');
    expect(res.resultcode).toBe(6); // invalid -> 6
    expect(res.subresult).toBe('typo_detected');
    expect(res.didyoumean).toBe('test@gmail.com');
    expect(mockLookupMx).not.toHaveBeenCalled();
    expect(mockVerifySmtp).not.toHaveBeenCalled();
  });

  it('should return disposable_domain response immediately if email domain is in disposable list', async () => {
    mockValidateSyntax.mockReturnValueOnce({ isValid: true, error: null });
    mockGetDidYouMean.mockReturnValueOnce(null);

    const res = await verifyEmail('john@mailinator.com');

    expect(res.result).toBe('invalid');
    expect(res.resultcode).toBe(6); // invalid -> 6
    expect(res.subresult).toBe('disposable_domain');
    expect(res.error).toContain('Disposable email address');
    expect(mockLookupMx).not.toHaveBeenCalled();
    expect(mockVerifySmtp).not.toHaveBeenCalled();
  });

  it('should return no_mx_records if DNS query returns no MX exchanges', async () => {
    mockValidateSyntax.mockReturnValueOnce({ isValid: true, error: null });
    mockGetDidYouMean.mockReturnValueOnce(null);
    mockLookupMx.mockResolvedValueOnce({
      mxRecords: [],
      error: 'No MX records found',
      errorCode: 'ENOMX',
    });

    const res = await verifyEmail('john@example.com');

    expect(res.result).toBe('invalid');
    expect(res.resultcode).toBe(6); // invalid -> 6
    expect(res.subresult).toBe('no_mx_records');
    expect(res.mxRecords).toEqual([]);
    expect(mockVerifySmtp).not.toHaveBeenCalled();
  });

  it('should return dns_lookup_failed (invalid) if DNS query fails because domain does not exist', async () => {
    mockValidateSyntax.mockReturnValueOnce({ isValid: true, error: null });
    mockGetDidYouMean.mockReturnValueOnce(null);
    mockLookupMx.mockResolvedValueOnce({
      mxRecords: [],
      error: 'Domain not found',
      errorCode: 'ENOTFOUND',
    });

    const res = await verifyEmail('john@example.com');

    expect(res.result).toBe('invalid'); // DNS ENOTFOUND -> invalid
    expect(res.resultcode).toBe(6); // invalid -> 6
    expect(res.subresult).toBe('dns_lookup_failed');
    expect(res.error).toBe('Domain not found');
    expect(mockVerifySmtp).not.toHaveBeenCalled();
  });

  it('should return mx_lookup_timeout (unknown) if DNS query times out', async () => {
    mockValidateSyntax.mockReturnValueOnce({ isValid: true, error: null });
    mockGetDidYouMean.mockReturnValueOnce(null);
    mockLookupMx.mockResolvedValueOnce({
      mxRecords: [],
      error: 'DNS timeout',
      errorCode: 'ETIMEOUT',
    });

    const res = await verifyEmail('john@example.com');

    expect(res.result).toBe('unknown'); // ETIMEOUT -> unknown
    expect(res.resultcode).toBe(3); // unknown -> 3
    expect(res.subresult).toBe('mx_lookup_timeout');
    expect(res.error).toBe('DNS timeout');
  });

  it('should return valid if SMTP mailbox validation succeeds', async () => {
    mockValidateSyntax.mockReturnValueOnce({ isValid: true, error: null });
    mockGetDidYouMean.mockReturnValueOnce(null);
    mockLookupMx.mockResolvedValueOnce({
      mxRecords: ['mx.example.com'],
      error: null,
    });
    mockVerifySmtp.mockResolvedValueOnce({
      result: 'valid',
      subresult: 'mailbox_exists',
      error: null,
    });

    const res = await verifyEmail('john@example.com');

    expect(res.result).toBe('valid');
    expect(res.resultcode).toBe(1);
    expect(res.subresult).toBe('mailbox_exists');
    expect(res.mxRecords).toEqual(['mx.example.com']);
  });

  it('should support retry loops on temporary SMTP delivery failure', async () => {
    mockValidateSyntax.mockReturnValueOnce({ isValid: true, error: null });
    mockGetDidYouMean.mockReturnValueOnce(null);
    mockLookupMx.mockResolvedValueOnce({
      mxRecords: ['mx.example.com'],
      error: null,
    });

    // 1st attempt fails temporarily, 2nd attempt succeeds
    mockVerifySmtp
      .mockResolvedValueOnce({
        result: 'unknown',
        subresult: 'temporary_failure',
        error: 'Greylisted',
      })
      .mockResolvedValueOnce({
        result: 'valid',
        subresult: 'mailbox_exists',
        error: null,
      });

    const res = await verifyEmail('john@example.com', { retries: 1, retryDelay: 2 });

    expect(res.result).toBe('valid');
    expect(res.resultcode).toBe(1);
    expect(res.subresult).toBe('mailbox_exists');
    expect(mockVerifySmtp).toHaveBeenCalledTimes(2);
  });
});
