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
  if (parsed.domain) {
    return { key: parsed.domain.toLowerCase(), isInternal: false };
  }

  return { key: hostname, isInternal: false };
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
