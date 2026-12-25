import { describe, expect, it } from 'vitest';
import { isRestrictedUrl } from '../restricted';

describe('isRestrictedUrl', () => {
  it('flags restricted browser and store URLs', () => {
    expect(isRestrictedUrl(undefined)).toBe(true);
    expect(isRestrictedUrl('')).toBe(true);
    expect(isRestrictedUrl('chrome://settings')).toBe(true);
    expect(isRestrictedUrl('chrome-extension://xyz/popup.html')).toBe(true);
    expect(isRestrictedUrl('edge://flags')).toBe(true);
    expect(isRestrictedUrl('about:blank')).toBe(true);
    expect(isRestrictedUrl('view-source:https://example.com')).toBe(true);
    expect(isRestrictedUrl('file:///Users/demo/index.html')).toBe(true);
    expect(isRestrictedUrl('https://chromewebstore.google.com/detail/abc')).toBe(true);
    expect(isRestrictedUrl('https://chrome.google.com/webstore/detail/abc')).toBe(true);
    expect(isRestrictedUrl('https://example.com/spec.pdf')).toBe(true);
  });

  it('allows normal http/https pages', () => {
    expect(isRestrictedUrl('https://github.com/cunninger/EasyTab')).toBe(false);
    expect(isRestrictedUrl('http://localhost:3000/dashboard')).toBe(false);
  });
});
