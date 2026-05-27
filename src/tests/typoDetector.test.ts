import { getDidYouMean } from '../core/typoDetector';

describe('Typo Detector ("Did You Mean?")', () => {
  it('should suggest corrected email for common domain typos with distance <= 2', () => {
    expect(getDidYouMean('john.doe@gmial.com')).toBe('john.doe@gmail.com');
    expect(getDidYouMean('john.doe@gamil.com')).toBe('john.doe@gmail.com');
    expect(getDidYouMean('user@outlok.com')).toBe('user@outlook.com');
    expect(getDidYouMean('user@yaho.com')).toBe('user@yahoo.com');
    expect(getDidYouMean('user@hotmaill.com')).toBe('user@hotmail.com');
  });

  it('should return null for exact matches of common domains', () => {
    expect(getDidYouMean('john.doe@gmail.com')).toBeNull();
    expect(getDidYouMean('user@yahoo.com')).toBeNull();
    expect(getDidYouMean('user@outlook.com')).toBeNull();
  });

  it('should return null if domain is completely different (distance > 2)', () => {
    // Distance from custom-domain.com to gmail.com is way higher than 2
    expect(getDidYouMean('user@custom-domain.com')).toBeNull();
    expect(getDidYouMean('user@microsoft.com')).toBeNull();
  });

  it('should return null for invalid email strings with no domain or multiple @', () => {
    expect(getDidYouMean('plainaddress')).toBeNull();
    expect(getDidYouMean('user@@gmail.com')).toBeNull();
  });
});
