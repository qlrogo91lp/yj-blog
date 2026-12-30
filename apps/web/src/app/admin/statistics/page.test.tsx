import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import AdminStatisticsPage from './page';

vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('../_components/stats-chart', () => ({ StatsChart: () => null }));
vi.mock('@/db/queries/daily-stats', () => ({
  selectStatsSummary: async () => ({
    todayViews: 0,
    yesterdayViews: 0,
    totalViews: 0,
    todayVisitors: 0,
    yesterdayVisitors: 0,
    totalVisitors: 0,
  }),
  selectDailyStatsForRange: async () => [],
  selectPeriodComparison: async () => null,
}));
vi.mock('@/db/queries/statistics', () => ({
  selectPopularPosts: async () => [
    { id: 1, locale: 'ko', title: '시계', slug: 'watch', views: 128 },
    { id: 1, locale: 'en', title: 'Watch', slug: 'watch', views: 45 },
  ],
}));

it('인기 글은 언어판마다 한 줄이고 영어판에만 배지를 단다', async () => {
  render(await AdminStatisticsPage({ searchParams: Promise.resolve({}) }));

  const [, korean, english] = screen.getAllByRole('row');
  expect(korean).toHaveTextContent('1시계128');
  expect(english).toHaveTextContent('2영어Watch45');
});
