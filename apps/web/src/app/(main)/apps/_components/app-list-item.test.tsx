import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import type { App } from '../_utils/apps-data';
import { AppListItem } from './app-list-item';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

const mockApp: App = {
  slug: 'ralli',
  name: 'Ralli',
  description: '테니스 경기 중 점수 카운터 앱',
  iconSrc: '/ralli/icon1.png',
  cover: {
    kind: 'watch',
    className: 'bg-black',
    watch: {
      src: '/ralli/watch.webp',
      alt: 'Ralli 워치 화면',
      width: 844,
      height: 1028,
    },
  },
  platforms: ['ios', 'watch'],
  tags: ['테니스'],
  longDescription: '긴 설명',
  links: [],
};

describe('AppListItem', () => {
  it('앱 이름과 설명을 렌더한다', () => {
    render(<AppListItem app={mockApp} />);
    expect(screen.getByRole('heading', { name: 'Ralli' })).toBeInTheDocument();
    expect(
      screen.getByText('테니스 경기 중 점수 카운터 앱')
    ).toBeInTheDocument();
  });

  it('상세 페이지로 링크한다', () => {
    render(<AppListItem app={mockApp} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/apps/ralli');
  });

  it('앱 아이콘을 alt와 함께 렌더한다', () => {
    render(<AppListItem app={mockApp} />);
    expect(screen.getByAltText('Ralli 앱 아이콘')).toHaveAttribute(
      'src',
      '/ralli/icon1.png'
    );
  });

  it('카드 위쪽에 앱 화면을 렌더한다', () => {
    render(<AppListItem app={mockApp} />);
    expect(screen.getByAltText('Ralli 워치 화면')).toHaveAttribute(
      'src',
      '/ralli/watch.webp'
    );
  });

  it('글자 수 세기 카드의 숫자는 보이는 글을 센 값이다', () => {
    render(
      <AppListItem app={{ ...mockApp, cover: { kind: 'character-counter' } }} />
    );
    const preview = screen.getByRole('img', { name: '글자 수 세기 화면' });
    const text = preview.querySelector('p')?.textContent ?? '';
    expect(text.length).toBeGreaterThan(0);
    expect(preview).toHaveTextContent(`공백 포함${text.length}자`);
    expect(preview).toHaveTextContent(
      `공백 제외${text.replaceAll(' ', '').length}자`
    );
  });

  it('플랫폼 칩을 모두 렌더한다', () => {
    render(<AppListItem app={mockApp} />);
    expect(screen.getByText('iPhone')).toBeInTheDocument();
    expect(screen.getByText('Watch')).toBeInTheDocument();
  });

  it('웹앱은 Web 칩을 렌더한다', () => {
    render(<AppListItem app={{ ...mockApp, platforms: ['web'] }} />);
    expect(screen.getByText('Web')).toBeInTheDocument();
    expect(screen.queryByText('iPhone')).not.toBeInTheDocument();
  });
});
