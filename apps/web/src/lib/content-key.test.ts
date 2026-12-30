import { expect, it } from 'vitest';
import { getContentKey } from './content-key';

const base = {
  title: 'Title',
  content: '<p>Body</p>',
  excerpt: 'Summary',
  metaTitle: 'Meta',
  tagIds: [1, 2],
};

it('빈 값과 null, 태그 순서는 구분하지 않는다', () => {
  expect(getContentKey({ ...base, tagIds: [2, 1, 2] })).toBe(
    getContentKey(base)
  );
  expect(getContentKey({ ...base, excerpt: '', metaTitle: '' })).toBe(
    getContentKey({ ...base, excerpt: null, metaTitle: null })
  );
});

it.each([
  { title: 'Title ' },
  { content: '<p>body</p>' },
  { excerpt: null },
  { metaTitle: 'Met' },
  { tagIds: [1] },
  // 칸 사이로 글자가 옮겨 가도 다른 내용이다
  { title: 'TitleSummary', excerpt: '' },
])('%o가 다르면 다른 내용이다', (change) => {
  expect(getContentKey({ ...base, ...change })).not.toBe(getContentKey(base));
});
