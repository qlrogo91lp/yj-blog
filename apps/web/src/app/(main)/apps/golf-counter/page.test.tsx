import { render, screen, within } from '@testing-library/react';
import { golfCounterMeta } from './_utils/golf-counter-content';
import GolfCounterPage, { metadata } from './page';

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

describe('GolfCounterPage', () => {
  it('구간 제목을 순서대로 렌더한다', () => {
    render(<GolfCounterPage />);
    expect(
      screen
        .getAllByRole('heading')
        .map((heading) => heading.textContent?.replace('\u00a0', ' '))
    ).toEqual([
      'Every stroke, right on your wrist.',
      'One tap. One stroke.',
      'The full scorecard, a turn away.',
      'A round is a workout — logged automatically.',
      'Every round adds up.',
      'Play the round. Not your phone.',
    ]);
  });

  it('첫 화면에 소개 문장과 다운로드 버튼, 51타 화면이 있다', () => {
    render(<GolfCounterPage />);
    const hero = screen
      .getByRole('heading', { level: 1 })
      .closest('section') as HTMLElement;
    expect(
      within(hero).getByText(/Tap once per stroke on Apple Watch/)
    ).toBeInTheDocument();
    expect(
      within(hero).getByRole('link', { name: /App Store/ })
    ).toHaveAttribute('href', golfCounterMeta.appStoreUrl);
    expect(within(hero).getByTestId('counter-screen')).toHaveTextContent(
      'Par4Hole 12 · 514+5'
    );
  });

  it('다운로드·문의·개인정보처리방침 링크가 그대로다', () => {
    render(<GolfCounterPage />);
    expect(screen.getAllByRole('link', { name: /App Store/ })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Support' })).toHaveAttribute(
      'href',
      'mailto:qlrogo91lp@gmail.com'
    );
    expect(
      screen.getByRole('link', { name: 'Privacy Policy' })
    ).toHaveAttribute('href', '/apps/golf-counter/privacy');
  });

  it('앱에 없는 기능과 뺀 숫자 카드는 쓰지 않는다', () => {
    const { container } = render(<GolfCounterPage />);
    expect(container).not.toHaveTextContent(
      /GPS|distance|calendar|Live Activity|Lock Screen|average putts|TOTAL|BEST/
    );
  });

  it('본문 영역이 영어로 표시된다', () => {
    const { container } = render(<GolfCounterPage />);
    expect(container.firstElementChild).toHaveAttribute('lang', 'en');
  });

  it('앱 정보 데이터에 실제 지원 버전과 두 주소가 들어 있다', () => {
    const { container } = render(<GolfCounterPage />);
    const jsonLd = JSON.parse(
      container.querySelector('script[type="application/ld+json"]')
        ?.textContent ?? '{}'
    );
    expect(jsonLd).toMatchObject({
      name: 'GolfCounter',
      description: golfCounterMeta.description,
      operatingSystem: 'iOS 17.0 or later, watchOS 10.0 or later',
      downloadUrl: golfCounterMeta.appStoreUrl,
    });
    expect(jsonLd.url).toMatch(/\/apps\/golf-counter$/);
    expect(jsonLd.image).toMatch(/\/golf-counter\/golf-counter\.png$/);
  });

  it('제목·설명·대표 주소·공유 이미지가 스펙과 같다', () => {
    expect(metadata.title).toBe(
      'GolfCounter – Golf Stroke Counter for Apple Watch'
    );
    expect(metadata.description).toBe(
      'Count strokes and putts with one tap on Apple Watch. GolfCounter logs every round as a workout and keeps your scorecard and stats on iPhone. Free.'
    );
    expect(metadata.alternates).toMatchObject({
      canonical: '/apps/golf-counter',
      types: { 'application/rss+xml': '/feed.xml' },
    });
    expect(metadata.openGraph).toMatchObject({
      siteName: 'YJlogs',
      images: [{ width: 1200, height: 630 }],
    });
  });
});
