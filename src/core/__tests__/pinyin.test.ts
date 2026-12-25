import { describe, expect, it } from 'vitest';
import { matchPinyinToken, mergeTextRanges } from '../pinyin';

describe('pinyin matching', () => {
  it('matches Chinese text by pinyin initials and returns exact character ranges', () => {
    const hit = matchPinyinToken('运维管理平台', 'ywgl');
    expect(hit).not.toBeNull();
    expect(hit?.ranges).toEqual([[0, 4]]);
    expect('运维管理平台'.slice(hit!.ranges[0]![0], hit!.ranges[0]![1])).toBe('运维管理');
  });

  it('matches full pinyin and mixed pinyin prefixes accurately', () => {
    const full = matchPinyinToken('服务中心 | 运维管理平台', 'yunwei');
    expect(full).not.toBeNull();
    expect('服务中心 | 运维管理平台'.slice(full!.ranges[0]![0], full!.ranges[0]![1])).toBe('运维');

    const prefix = matchPinyinToken('安全漏洞修复指引', 'anquanl');
    expect(prefix).not.toBeNull();
    expect('安全漏洞修复指引'.slice(prefix!.ranges[0]![0], prefix!.ranges[0]![1])).toBe(
      '安全漏',
    );

    const mixed = matchPinyinToken('钉钉文档', 'ddwen');
    expect(mixed).not.toBeNull();
    expect('钉钉文档'.slice(mixed!.ranges[0]![0], mixed!.ranges[0]![1])).toBe('钉钉文');
  });

  it('ignores pure English strings or non-matching queries', () => {
    expect(matchPinyinToken('GitHub Pull Requests', 'ghpr')).toBeNull();
    expect(matchPinyinToken('运维管理平台', 'xyz')).toBeNull();
  });

  it('merges overlapping or adjacent text ranges', () => {
    expect(
      mergeTextRanges([
        [4, 7],
        [0, 2],
        [2, 5],
      ]),
    ).toEqual([[0, 7]]);
  });
});
