import { describe, expect, it } from 'vitest';
import {
  extractDomainKey,
  formatCompactUrlPath,
  INTERNAL_DOMAIN_KEY,
  pickStableGroupColor,
  splitDomainDisplay,
} from '../domain';

describe('domain', () => {
  it('merges subdomains under eTLD+1 root domain', () => {
    expect(extractDomainKey('https://docs.github.com/en/actions', 'etld1')).toEqual({
      key: 'github.com',
      isInternal: false,
    });
    expect(extractDomainKey('https://github.com/trending', 'etld1')).toEqual({
      key: 'github.com',
      isInternal: false,
    });
  });

  it('handles multi-part public suffixes accurately', () => {
    expect(extractDomainKey('https://news.bbc.co.uk/sport', 'etld1')).toEqual({
      key: 'bbc.co.uk',
      isInternal: false,
    });
    expect(extractDomainKey('https://sub.example.com.cn/path', 'etld1')).toEqual({
      key: 'example.com.cn',
      isInternal: false,
    });
  });

  it('keeps full hostname when granularity is hostname', () => {
    expect(extractDomainKey('https://docs.github.com/en', 'hostname')).toEqual({
      key: 'docs.github.com',
      isInternal: false,
    });
    expect(extractDomainKey('https://github.com/en', 'hostname')).toEqual({
      key: 'github.com',
      isInternal: false,
    });
  });

  it('groups by second-level subdomain while stripping www and collapsing deeper levels', () => {
    expect(extractDomainKey('https://github.com/a', 'subdomain')).toEqual({
      key: 'github.com',
      isInternal: false,
    });
    expect(extractDomainKey('https://www.github.com/a', 'subdomain')).toEqual({
      key: 'github.com',
      isInternal: false,
    });
    expect(extractDomainKey('https://docs.github.com/a', 'subdomain')).toEqual({
      key: 'docs.github.com',
      isInternal: false,
    });
    expect(extractDomainKey('https://api.github.com/a', 'subdomain')).toEqual({
      key: 'api.github.com',
      isInternal: false,
    });
    expect(extractDomainKey('https://v2.docs.github.com/a', 'subdomain')).toEqual({
      key: 'docs.github.com',
      isInternal: false,
    });
    expect(extractDomainKey('https://www.docs.github.com/a', 'subdomain')).toEqual({
      key: 'docs.github.com',
      isInternal: false,
    });
    expect(extractDomainKey('https://a.b.example.com.cn/x', 'subdomain')).toEqual({
      key: 'b.example.com.cn',
      isInternal: false,
    });
    expect(extractDomainKey('http://localhost:3000/app', 'subdomain')).toEqual({
      key: 'localhost',
      isInternal: false,
    });
    expect(extractDomainKey('http://127.0.0.1:8080', 'subdomain')).toEqual({
      key: '127.0.0.1',
      isInternal: false,
    });
    expect(extractDomainKey('chrome://settings', 'subdomain')).toEqual({
      key: INTERNAL_DOMAIN_KEY,
      isInternal: true,
    });
  });

  it('handles localhost and IP addresses', () => {
    expect(extractDomainKey('http://localhost:3000/app', 'etld1')).toEqual({
      key: 'localhost',
      isInternal: false,
    });
    expect(extractDomainKey('http://127.0.0.1:8080', 'etld1')).toEqual({
      key: '127.0.0.1',
      isInternal: false,
    });
  });

  it('classifies non-http(s) and invalid URLs as internal', () => {
    for (const url of [
      'chrome://settings',
      'chrome-extension://abc/options.html',
      'about:blank',
      'file:///Users/test/a.html',
      '',
      undefined,
    ]) {
      expect(extractDomainKey(url, 'etld1')).toEqual({
        key: INTERNAL_DOMAIN_KEY,
        isInternal: true,
      });
    }
  });

  it('picks deterministic Chrome group color per domain', () => {
    const c1 = pickStableGroupColor('github.com');
    const c2 = pickStableGroupColor('GITHUB.COM');
    expect(c1).toBe(c2);
  });

  it('splits subdomain display into emphasized prefix and muted root suffix', () => {
    expect(splitDomainDisplay('jaeger-docker.yukework.com')).toEqual({
      primary: 'jaeger-docker',
      secondary: '.yukework.com',
    });
    expect(splitDomainDisplay('docs.github.com')).toEqual({
      primary: 'docs',
      secondary: '.github.com',
    });
    expect(splitDomainDisplay('github.com')).toEqual({
      primary: 'github.com',
      secondary: '',
    });
    expect(splitDomainDisplay('127.0.0.1')).toEqual({
      primary: '127.0.0.1',
      secondary: '',
    });
  });

  it('formats compact url paths for duplicate-titled tabs', () => {
    expect(formatCompactUrlPath('https://github.com/')).toBe('');
    expect(formatCompactUrlPath('https://op.yukework.com/service/list?env=prod')).toBe(
      '/service/list?env=prod',
    );
    expect(formatCompactUrlPath('chrome://settings')).toBe('');
    const longPath = formatCompactUrlPath(`https://example.com/${'a'.repeat(80)}`);
    expect(longPath.endsWith('…')).toBe(true);
    expect(longPath.length).toBe(42);
  });
});
