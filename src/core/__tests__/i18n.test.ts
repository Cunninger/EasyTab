import { describe, expect, it } from 'vitest';
import en from '../../../public/_locales/en/messages.json';
import zhCN from '../../../public/_locales/zh_CN/messages.json';
import { t } from '../i18n';

describe('i18n', () => {
  it('keeps en and zh_CN keys completely symmetric and non-empty', () => {
    const enKeys = Object.keys(en).sort();
    const zhKeys = Object.keys(zhCN).sort();
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const enMsg = en[key as keyof typeof en].message;
      const zhMsg = zhCN[key as keyof typeof zhCN].message;
      expect(enMsg.trim().length, `en:${key}`).toBeGreaterThan(0);
      expect(zhMsg.trim().length, `zh_CN:${key}`).toBeGreaterThan(0);
    }
  });

  it('falls back to English messages with substitution outside chrome runtime', () => {
    expect(t('extName')).toBe('EasyTab');
    expect(t('groupWindowTitle', '2')).toBe('Window 2');
    expect(t('toastGroupedResult', ['5', '2'])).toBe('Grouped 5 tabs into 2 group(s)');
  });
});
