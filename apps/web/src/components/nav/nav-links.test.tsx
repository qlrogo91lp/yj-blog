import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NavLinks } from './nav-links';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const pathname = vi.hoisted(() => ({ current: '/posts' }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

describe('NavLinks', () => {
  beforeEach(() => {
    pathname.current = '/posts';
  });

  it('영어 글(/en/posts/…)에서도 Blog 링크가 켜진다', () => {
    pathname.current = '/en/posts/seiko-sne597';
    render(<NavLinks />);
    const activeLink = screen.getByRole('link', { name: 'Blog' });
    expect(activeLink.querySelector('.bg-white\\/15')).toBeInTheDocument();
  });

  it('Home·Blog·Series·Tags·Apps 링크를 렌더하고 플레이그라운드는 없다', () => {
    render(<NavLinks />);
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute(
      'href',
      '/'
    );
    expect(screen.getByRole('link', { name: 'Blog' })).toHaveAttribute(
      'href',
      '/posts'
    );
    expect(screen.getByRole('link', { name: 'Series' })).toHaveAttribute(
      'href',
      '/series'
    );
    expect(screen.getByRole('link', { name: 'Tags' })).toHaveAttribute(
      'href',
      '/tags'
    );
    expect(screen.getByRole('link', { name: 'Apps' })).toHaveAttribute(
      'href',
      '/apps'
    );
    expect(
      screen.queryByRole('link', { name: '플레이그라운드' })
    ).not.toBeInTheDocument();
  });

  it('현재 경로(/posts) 링크가 활성 스타일과 슬라이딩 인디케이터를 가진다', () => {
    render(<NavLinks />);
    const activeLink = screen.getByRole('link', { name: 'Blog' });
    expect(activeLink).toHaveClass('text-foreground');
    // 활성 링크 내부에 인디케이터(bg-white/15)가 존재
    expect(activeLink.querySelector('.bg-white\\/15')).toBeInTheDocument();
  });

  it('비활성 링크에는 인디케이터가 없다', () => {
    render(<NavLinks />);
    const inactiveLink = screen.getByRole('link', { name: 'Apps' });
    expect(
      inactiveLink.querySelector('.bg-white\\/15')
    ).not.toBeInTheDocument();
  });

  it('홈(/) 링크는 현재 경로가 정확히 /일 때만 활성화된다 (/posts에서는 비활성)', () => {
    render(<NavLinks />);
    const homeLink = screen.getByRole('link', { name: 'Home' });
    expect(homeLink.querySelector('.bg-white\\/15')).not.toBeInTheDocument();
  });

  it('plain variant는 인디케이터 없이 텍스트 스타일만 사용한다', () => {
    render(<NavLinks variant="plain" />);
    const activeLink = screen.getByRole('link', { name: 'Blog' });
    expect(activeLink).toHaveClass('font-bold');
    expect(activeLink.querySelector('.bg-white\\/15')).not.toBeInTheDocument();
  });
});
