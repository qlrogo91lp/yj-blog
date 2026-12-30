import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import PostsPage from './page';

const filter = vi.hoisted(() => vi.fn<(props: unknown) => null>(() => null));

vi.mock('@/db/queries/categories', () => ({
  getCategories: async () => [
    {
      id: 1,
      name: '리뷰',
      nameEn: 'Reviews',
      slug: 'review',
      description: '설명',
      createdAt: new Date(),
    },
  ],
  selectCategoryBySlug: vi.fn(),
}));
vi.mock('@/db/queries/posts', () => ({
  selectPosts: async () => ({ items: [], total: 0 }),
}));
vi.mock('@/db/queries/tags', () => ({
  getTagBySlug: vi.fn(),
  selectPublishedTags: async () => [],
  selectTagsByPostIds: async () => new Map(),
}));
vi.mock('./_actions/category-filter.action', () => ({
  CategoryFilterAction: filter,
}));
vi.mock('./_actions/infinite-post-list.action', () => ({
  InfinitePostListAction: () => null,
}));
vi.mock('./_actions/search.action', () => ({ SearchAction: () => null }));
vi.mock('./_actions/tag-filter.action', () => ({
  TagFilterAction: () => null,
}));
vi.mock('../_actions/view-toggle.action', () => ({
  ViewToggleAction: () => null,
}));

it('브라우저에는 카테고리 가운데 화면에 쓰는 칸만 넘긴다', async () => {
  render(await PostsPage({ searchParams: Promise.resolve({}) }));

  expect(filter.mock.calls[0][0]).toEqual({
    categories: [{ name: '리뷰', slug: 'review' }],
    currentSlug: undefined,
  });
});
