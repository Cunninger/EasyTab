import enMessages from '../../public/_locales/en/messages.json';

type MessageKey = keyof typeof enMessages;

function applySubstitutions(template: string, substitutions?: string | string[]): string {
  if (!substitutions) return template;
  const list = Array.isArray(substitutions) ? substitutions : [substitutions];
  let out = template;
  list.forEach((value, idx) => {
    out = out.replaceAll(`$${idx + 1}`, value);
  });
  return out;
}

export function t(key: MessageKey, substitutions?: string | string[]): string {
  if (typeof chrome !== 'undefined' && chrome.i18n && typeof chrome.i18n.getMessage === 'function') {
    const localized = chrome.i18n.getMessage(key, substitutions);
    if (localized) return localized;
  }
  const fallback = enMessages[key]?.message ?? key;
  return applySubstitutions(fallback, substitutions);
}

export type { MessageKey };
