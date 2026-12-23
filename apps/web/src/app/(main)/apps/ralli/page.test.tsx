import { render, screen, within } from '@testing-library/react';
import { ralliMeta } from './_utils/ralli-content';
import RalliPage, { metadata } from './page';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

describe('RalliPage', () => {
  it('구간 제목을 순서대로 렌더한다', () => {
    render(<RalliPage />);
    expect(
      screen
        .getAllByRole('heading')
        .map((heading) => heading.textContent?.replace('\u00a0', ' '))
    ).toEqual([
      'Tennis scores, right on your wrist.',
      'Play by your own rules.',
      'Turn the crown. Point scored.',
      'A match is a workout — logged automatically.',
      'Every match, back on your iPhone.',
      'Go win the next one.',
    ]);
  });

  it('첫 화면에 소개 문장과 다운로드 버튼, 30 : 15 점수가 있다', () => {
    render(<RalliPage />);
    const hero = screen
      .getByRole('heading', { level: 1 })
      .closest('section') as HTMLElement;
    expect(
      within(hero).getByText(/Your phone stays in the bag/)
    ).toBeInTheDocument();
    expect(
      within(hero).getByRole('link', { name: /App Store/ })
    ).toHaveAttribute('href', ralliMeta.appStoreUrl);
    expect(within(hero).getByTestId('score-screen')).toHaveTextContent(
      '9:414:3MEOPP3015Undo'
    );
  });

  it('다운로드·문의·개인정보처리방침 링크가 그대로다', () => {
    render(<RalliPage />);
    expect(screen.getAllByRole('link', { name: /App Store/ })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Support' })).toHaveAttribute(
      'href',
      'mailto:qlrogo91lp@gmail.com'
    );
    expect(
      screen.getByRole('link', { name: 'Privacy Policy' })
    ).toHaveAttribute('href', '/apps/ralli/privacy');
  });

  it('확인하지 못한 기능과 앱에 없는 기능은 쓰지 않는다', () => {
    const { container } = render(<RalliPage />);
    expect(container).not.toHaveTextContent(
      /Lock Screen|Dynamic Island|Smart Stack|doubles|singles/i
    );
  });

  it('본문 영역이 영어로 표시된다', () => {
    const { container } = render(<RalliPage />);
    expect(container.firstElementChild).toHaveAttribute('lang', 'en');
  });

  it('제목·설명·대표 주소·공유 이미지가 스펙과 같다', () => {
    expect(metadata.title).toBe('Ralli – Tennis Score Counter for Apple Watch');
    expect(metadata.description).toBe(
      'Keep tennis score with a tap or a turn of the Digital Crown on Apple Watch. Ralli logs each match as a workout and keeps scores and stats on iPhone. Free.'
    );
    expect(metadata.alternates).toMatchObject({
      canonical: '/apps/ralli',
      types: { 'application/rss+xml': '/feed.xml' },
    });
    expect(metadata.openGraph).toMatchObject({
      siteName: 'YJlogs',
      images: [{ width: 1200, height: 630 }],
    });
  });
});
