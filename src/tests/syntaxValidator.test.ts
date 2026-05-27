import { validateEmailSyntax } from '../core/syntaxValidator';

describe('Syntax Validation', () => {
  it('should pass a valid standard email', () => {
    const res = validateEmailSyntax('john.doe@gmail.com');
    expect(res.isValid).toBe(true);
    expect(res.error).toBeNull();
  });

  it('should reject email with missing @ symbol', () => {
    const res = validateEmailSyntax('plainaddress');
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('missing @ symbol');
  });

  it('should reject email with multiple @ symbols', () => {
    const res = validateEmailSyntax('user@@gmail.com');
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('multiple @ symbols');

    const res2 = validateEmailSyntax('user@name@gmail.com');
    expect(res2.isValid).toBe(false);
    expect(res2.error).toContain('multiple @ symbols');
  });

  it('should reject empty or null inputs', () => {
    expect(validateEmailSyntax('').isValid).toBe(false);
    expect(validateEmailSyntax(null).isValid).toBe(false);
    expect(validateEmailSyntax(undefined).isValid).toBe(false);
  });

  it('should reject email containing spaces', () => {
    const res = validateEmailSyntax('user @gmail.com');
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('cannot contain spaces');
  });

  it('should reject email with consecutive dots', () => {
    const res = validateEmailSyntax('user..name@gmail.com');
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('consecutive dots');

    const res2 = validateEmailSyntax('user@gmail..com');
    expect(res2.isValid).toBe(false);
    expect(res2.error).toContain('consecutive dots');
  });

  it('should reject emails exceeding maximum length', () => {
    const longLocal = 'a'.repeat(65);
    const res = validateEmailSyntax(`${longLocal}@gmail.com`);
    expect(res.isValid).toBe(false);
    expect(res.error).toContain('Local part exceeds maximum length');

    const longEmail = 'a'.repeat(250) + '@gmail.com';
    const res2 = validateEmailSyntax(longEmail);
    expect(res2.isValid).toBe(false);
    expect(res2.error).toContain('Email exceeds maximum length');
  });

  it('should reject invalid domain formats', () => {
    const res1 = validateEmailSyntax('user@.gmail.com');
    expect(res1.isValid).toBe(false);

    const res2 = validateEmailSyntax('user@gmail-');
    expect(res2.isValid).toBe(false);

    const res3 = validateEmailSyntax('user@gmail');
    expect(res3.isValid).toBe(false);
    expect(res3.error).toContain('at least one dot and a TLD');
  });

  it('should reject invalid TLDs', () => {
    const res1 = validateEmailSyntax('user@gmail.c');
    expect(res1.isValid).toBe(false);
    expect(res1.error).toContain('TLD must be at least 2 characters');

    const res2 = validateEmailSyntax('user@gmail.c12');
    expect(res2.isValid).toBe(false);
    expect(res2.error).toContain('TLD contains invalid characters');
  });
});
