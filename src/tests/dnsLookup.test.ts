import { lookupMxRecords } from '../core/dnsLookup';
import dns from 'dns/promises';

jest.mock('dns/promises');

describe('DNS Lookup', () => {
  const mockResolveMx = dns.resolveMx as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should resolve and sort MX records by priority (lowest number first) and clean hostnames', async () => {
    mockResolveMx.mockResolvedValueOnce([
      { exchange: 'mx2.example.com.', priority: 20 },
      { exchange: 'mx1.example.com.', priority: 10 },
      { exchange: 'mx3.example.com', priority: 15 },
    ]);

    const res = await lookupMxRecords('example.com');
    expect(res.error).toBeNull();
    expect(res.mxRecords).toEqual(['mx1.example.com', 'mx3.example.com', 'mx2.example.com']);
  });

  it('should return ENOMX if the mx records array is empty', async () => {
    mockResolveMx.mockResolvedValueOnce([]);

    const res = await lookupMxRecords('example.com');
    expect(res.mxRecords).toEqual([]);
    expect(res.errorCode).toBe('ENOMX');
    expect(res.error).toContain('No MX records found');
  });

  it('should return ENOMX when dns.resolveMx throws ENODATA', async () => {
    const error = new Error('DNS Query ENODATA');
    (error as any).code = 'ENODATA';
    mockResolveMx.mockRejectedValueOnce(error);

    const res = await lookupMxRecords('example.com');
    expect(res.mxRecords).toEqual([]);
    expect(res.errorCode).toBe('ENOMX');
    expect(res.error).toContain('No MX records found');
  });

  it('should return ENOTFOUND when domain does not exist', async () => {
    const error = new Error('getaddrinfo ENOTFOUND');
    (error as any).code = 'ENOTFOUND';
    mockResolveMx.mockRejectedValueOnce(error);

    const res = await lookupMxRecords('nonexistent-domain-123.com');
    expect(res.mxRecords).toEqual([]);
    expect(res.errorCode).toBe('ENOTFOUND');
    expect(res.error).toContain('Domain not found');
  });

  it('should handle resolution timeouts correctly', async () => {
    // Return a promise that takes 100ms to resolve
    mockResolveMx.mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => resolve([{ exchange: 'mx.com', priority: 10 }]), 100))
    );

    // Call lookupMxRecords with a 20ms timeout limit
    const res = await lookupMxRecords('example.com', 20);
    expect(res.mxRecords).toEqual([]);
    expect(res.errorCode).toBe('ETIMEOUT');
    expect(res.error).toContain('timeout');
  });
});
