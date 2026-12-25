declare module 'tiny-pinyin' {
  export interface PinyinToken {
    source: string;
    type: 1 | 2 | 3; // 1 = LATIN, 2 = PINYIN, 3 = UNKNOWN
    target: string;
  }

  export function isSupported(force?: boolean): boolean;
  export function parse(str: string): PinyinToken[];
  export function convertToPinyin(str: string, separator?: string, lowerCase?: boolean): string;
}
