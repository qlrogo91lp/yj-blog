import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AdminSidebarAction } from './admin-sidebar.action';

const pathname = vi.hoisted(() => ({ current: '/admin/categories' }));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
    prefetch,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    className?: string;
    prefetch?: boolean;
  } & Record<string, unknown>) => (
    <a href={href} className={className} data-prefetch={prefetch} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

function renderSidebar(props: { pendingReplyCount?: number } = {}) {
  return render(
    <SidebarProvider>
      <AdminSidebarAction {...props} />
    </SidebarProvider>
  );
}

describe('AdminSidebarAction', () => {
  beforeEach(() => {
    pathname.current = '/admin/categories';
  });

  it('콘텐츠·통계 메뉴와 그룹 라벨을 렌더한다', () => {
    renderSidebar();

    expect(screen.getByText('콘텐츠')).toBeInTheDocument();
    expect(screen.getByText('통계')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '글 관리' })).toHaveAttribute(
      'href',
      '/admin/posts'
    );
    expect(screen.getByRole('link', { name: /유입경로/ })).toHaveAttribute(
      'href',
      '/admin/statistics/referrers'
    );
  });

  it('블로그 설정과 블로그 보기는 하단에 있다', () => {
    renderSidebar();

    expect(screen.getByRole('link', { name: /블로그 설정/ })).toHaveAttribute(
      'href',
      '/admin/settings'
    );
    expect(screen.getByRole('link', { name: /블로그 보기/ })).toHaveAttribute(
      'href',
      '/'
    );
  });

  it('블로그 화면만 미리 읽지 않는다', () => {
    renderSidebar();

    expect(screen.getByRole('link', { name: /블로그 보기/ })).toHaveAttribute(
      'data-prefetch',
      'false'
    );
    expect(screen.getByRole('link', { name: '글 관리' })).not.toHaveAttribute(
      'data-prefetch'
    );
  });

  it('현재 경로 항목만 활성 상태로 표시된다', () => {
    renderSidebar();

    expect(
      screen
        .getByRole('link', { name: /카테고리 관리/ })
        .closest('[data-active]')
    ).toHaveAttribute('data-active', 'true');
    expect(
      screen.getByRole('link', { name: '글 관리' }).closest('[data-active]')
    ).toHaveAttribute('data-active', 'false');
  });

  it('대시보드는 정확히 /admin일 때만 활성화된다', () => {
    renderSidebar();

    expect(
      screen.getByRole('link', { name: /대시보드/ }).closest('[data-active]')
    ).toHaveAttribute('data-active', 'false');
  });

  it('한 href가 다른 href의 접두사여도 가장 긴 매칭 하나만 활성화된다', () => {
    pathname.current = '/admin/statistics/referrers';
    renderSidebar();

    expect(
      screen.getByRole('link', { name: /유입경로/ }).closest('[data-active]')
    ).toHaveAttribute('data-active', 'true');
    expect(
      screen.getByRole('link', { name: /방문 통계/ }).closest('[data-active]')
    ).toHaveAttribute('data-active', 'false');
  });

  it('답변 대기 수가 있으면 댓글 관리에 뱃지를 렌더한다', () => {
    renderSidebar({ pendingReplyCount: 2 });
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('답변 대기 수가 0이면 뱃지를 렌더하지 않는다', () => {
    renderSidebar({ pendingReplyCount: 0 });
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('답변 대기 수를 주지 않으면 뱃지를 렌더하지 않는다', () => {
    const { container } = renderSidebar();
    expect(
      container.querySelector('[data-slot="sidebar-menu-badge"]')
    ).not.toBeInTheDocument();
  });
});
