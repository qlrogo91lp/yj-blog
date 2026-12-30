import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import PostStatsPage from './page';

const { selectEnglishVersion } = vi.hoisted(() => ({
  selectEnglishVersion: vi.fn(),
}));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/db/queries/post-translations', () => ({ selectEnglishVersion }));
vi.mock('@/db/queries/posts', () => ({
  selectPostById: async () => ({ id: 1, title: '제목', views: 1128 }),
}));
vi.mock('@/db/queries/statistics', () => ({
  selectPostDailyViews: async () => [],
  selectReferrersByPost: async () => [],
}));

it.each([
  [null, '누적 조회수: 1,128회'],
  [{ status: 'draft', views: 0 }, '누적 조회수: 1,128회'],
  [{ status: 'published', views: 0 }, '누적 조회수: 한국어 1,128회, 영어 0회'],
  // 내린 뒤에도 그동안의 조회수를 보여 준다
  [{ status: 'draft', views: 45 }, '누적 조회수: 한국어 1,128회, 영어 45회'],
])('영어판이 %o이면 "%s"', async (english, text) => {
  selectEnglishVersion.mockResolvedValue({ slug: 'post', english });
  const { container } = render(
    await PostStatsPage({ params: Promise.resolve({ id: '1' }) })
  );

  expect(container.querySelector('h1 + p')?.textContent).toBe(text);
});
