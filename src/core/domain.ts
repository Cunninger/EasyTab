import { parse } from 'tldts';
import type { ChromeGroupColor, DomainGranularity } from './types';

export const INTERNAL_DOMAIN_KEY = '__internal__';

export const CHROME_GROUP_COLORS: readonly ChromeGroupColor[] = [
  'blue',
  'cyan',
  'green',
  'yellow',
  'orange',
  'red',
  'pink',
  'purple',
  'grey',
];

const AUTO_GROUP_PALETTE: readonly ChromeGroupColor[] = [
  'blue',
  'cyan',
  'green',
  'orange',
  'purple',
  'pink',
  'red',
  'yellow',
];

export interface DomainKeyResult {
  key: string;
  isInternal: boolean;
}

export function extractDomainKey(
  rawUrl: string | undefined,
  granularity: DomainGranularity,
): DomainKeyResult {
  if (!rawUrl) {
    return { key: INTERNAL_DOMAIN_KEY, isInternal: true };
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { key: INTERNAL_DOMAIN_KEY, isInternal: true };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { key: INTERNAL_DOMAIN_KEY, isInternal: true };
  }

  const hostname = url.hostname.toLowerCase();
  if (!hostname) {
    return { key: INTERNAL_DOMAIN_KEY, isInternal: true };
  }

  if (granularity === 'hostname') {
    return { key: hostname, isInternal: false };
  }

  const parsed = parse(hostname, { allowPrivateDomains: true });
  const rootDomain = parsed.domain ? parsed.domain.toLowerCase() : null;
  if (!rootDomain) {
    return { key: hostname, isInternal: false };
  }

  if (granularity === 'etld1') {
    return { key: rootDomain, isInternal: false };
  }

  // granularity === 'subdomain': strip leading "www." and keep at most one subdomain label above eTLD+1
  let sub = (parsed.subdomain ?? '').toLowerCase();
  if (sub === 'www') {
    sub = '';
  } else if (sub.startsWith('www.')) {
    sub = sub.slice(4);
  }

  if (!sub) {
    return { key: rootDomain, isInternal: false };
  }

  const labels = sub.split('.').filter(Boolean);
  const secondLevelLabel = labels[labels.length - 1];
  if (!secondLevelLabel) {
    return { key: rootDomain, isInternal: false };
  }

  return { key: `${secondLevelLabel}.${rootDomain}`, isInternal: false };
}

export function pickStableGroupColor(seed: string): ChromeGroupColor {
  const normalized = seed.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % AUTO_GROUP_PALETTE.length;
  return AUTO_GROUP_PALETTE[index] ?? 'blue';
}

export interface DomainDisplayParts {
  primary: string;
  secondary: string;
}

export function splitDomainDisplay(domainKey: string): DomainDisplayParts {
  const trimmed = domainKey.trim();
  if (!trimmed || trimmed === INTERNAL_DOMAIN_KEY) {
    return { primary: trimmed, secondary: '' };
  }

  const parsed = parse(trimmed, { allowPrivateDomains: true });
  if (parsed.domain && parsed.subdomain) {
    return {
      primary: parsed.subdomain,
      secondary: `.${parsed.domain}`,
    };
  }

  return { primary: trimmed, secondary: '' };
}

export function formatCompactUrlPath(rawUrl: string, maxLength = 42): string {
  if (!rawUrl) return '';
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return '';
  }
  const combined = `${parsed.pathname}${parsed.search}`;
  if (!combined || combined === '/') {
    return '';
  }
  if (combined.length > maxLength) {
    return `${combined.slice(0, maxLength - 1)}…`;
  }
  return combined;
}
