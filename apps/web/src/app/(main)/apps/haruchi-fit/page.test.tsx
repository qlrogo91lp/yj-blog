import { render, screen, within } from '@testing-library/react';
import { haruchiFitMeta } from './_utils/haruchi-fit-content';
import HaruchiFitPage, { metadata } from './page';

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

describe('HaruchiFitPage', () => {
  it('구간 제목을 순서대로 렌더한다', () => {
    render(<HaruchiFitPage />);
    expect(
      screen.getAllByRole('heading').map((heading) => heading.textContent)
    ).toEqual([
      'One square for every workout day.',
      'A workout grid that keeps growing.',
      'Lift and cardio in a single workout.',
      'Every workout, saved to Apple Health.',
      'No sets. No weights. Just a tag and a note.',
      "Fill in today's square.",
    ]);
  });

  it('첫 화면에 소개 문장과 다운로드 버튼이 있다', () => {
    render(<HaruchiFitPage />);
    const hero = screen
      .getByRole('heading', { level: 1 })
      .closest('section') as HTMLElement;
    expect(
      within(hero).getByText(/today's square fills in/)
    ).toBeInTheDocument();
    expect(
      within(hero).getByRole('link', { name: /App Store/ })
    ).toHaveAttribute('href', 'https://apps.apple.com/app/id6824680383');
  });

  it('문의 메일과 개인정보처리방침 링크가 그대로다', () => {
    render(<HaruchiFitPage />);
    expect(screen.getByRole('link', { name: 'Support' })).toHaveAttribute(
      'href',
      `mailto:${haruchiFitMeta.supportEmail}`
    );
    expect(
      screen.getByRole('link', { name: 'Privacy Policy' })
    ).toHaveAttribute('href', '/apps/haruchi-fit/privacy');
  });

  it('첫 화면의 칸은 오늘에서 끝난다', () => {
    render(<HaruchiFitPage />);
    const grid = screen.getByRole('img', { name: /Workout grid filling in/ });
    const cells = grid.querySelectorAll('[data-level]');
    expect(cells).toHaveLength(59);
    expect(cells[58]).toHaveAttribute('data-today', 'true');
    expect(cells[58]).toHaveAttribute('data-level', '4');
    expect(grid.querySelectorAll('[data-today]')).toHaveLength(1);
  });

  it('본문 영역이 영어로 표시된다', () => {
    const { container } = render(<HaruchiFitPage />);
    expect(container.firstElementChild).toHaveAttribute('lang', 'en');
  });

  it('제목·설명·대표 주소가 스펙과 같다', () => {
    expect(metadata.title).toBe(
      'Haruchi Fit – Workout Grid for Apple Watch & iPhone'
    );
    expect(metadata.description).toBe(
      'One square for every workout day. Start on Apple Watch, switch between lift and cardio with one tap, and watch your activity grid fill in. No sets to log.'
    );
    expect(metadata.alternates?.canonical).toBe('/apps/haruchi-fit');
  });
});
