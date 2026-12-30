import { describe, expect, it } from 'vitest';
import { describePostCounts, filterPosts } from './filter-posts';

const english = (status: 'draft' | 'published') => ({ status, views: 0 });
const posts = [
  { id: 1, status: 'published', english: english('published') },
  { id: 2, status: 'published', english: english('draft') },
  { id: 3, status: 'draft', english: english('published') },
  { id: 4, status: 'published', english: null },
  { id: 5, status: 'draft', english: null },
] as const;

describe('filterPosts', () => {
  it.each([
    ['all', [1, 2, 3, 4, 5]],
    ['published', [1, 2, 3, 4]],
    ['draft', [2, 3, 5]],
  ] as const)(
    '%s는 두 언어판 중 하나라도 그 상태인 글이다',
    (status, expected) => {
      expect(filterPosts([...posts], status).map((p) => p.id)).toEqual(
        expected
      );
    }
  );
});

describe('describePostCounts', () => {
  it('한국어판을 기준으로 세고 영어판 수를 덧붙인다', () => {
    expect(describePostCounts([...posts])).toBe(
      '전체 5개 · 발행 3개 · 임시저장 2개 · 영어판 3개'
    );
  });

  it('영어판이 하나도 없으면 전과 같다', () => {
    expect(describePostCounts(posts.slice(3))).toBe(
      '전체 2개 · 발행 1개 · 임시저장 1개'
    );
  });
});
