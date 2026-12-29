import { describe, expect, it } from 'vitest';
import { getPostPath, toPostLocale } from './post-locale';

describe('toPostLocale', () => {
  it("'en'만 영어로 보고 나머지는 모두 한국어로 본다", () => {
    expect(toPostLocale('en')).toBe('en');
    for (const value of ['ko', 'EN', 'fr', '', null, undefined, 1, {}]) {
      expect(toPostLocale(value)).toBe('ko');
    }
  });
});

describe('getPostPath', () => {
  it('영어판만 /en이 붙는다', () => {
    expect(getPostPath('seiko-sne597', 'ko')).toBe('/posts/seiko-sne597');
    expect(getPostPath('seiko-sne597', 'en')).toBe('/en/posts/seiko-sne597');
  });
});
