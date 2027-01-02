import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { hanjanMeta } from './_utils/hanjan-content';
import HanjanPage, { metadata } from './page';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

const mailto = `mailto:${hanjanMeta.supportEmail}`;

function sectionOf(name: string) {
  return screen
    .getByRole('heading', { name })
    .closest('section') as HTMLElement;
}

describe('HanjanPage', () => {
  it('구간 제목을 순서대로 렌더한다', () => {
    render(<HanjanPage />);
    expect(
      screen.getAllByRole('heading').map((heading) => heading.textContent)
    ).toEqual([
      '내가 정한 한도까지만, 천천히',
      '폰에서도, 워치에서도',
      '쉬어가고, 돌아보고',
      '문의',
    ]);
  });

  it('첫 화면에서 바로 문의하고 처리방침을 볼 수 있다', () => {
    render(<HanjanPage />);
    const hero = within(sectionOf('내가 정한 한도까지만, 천천히'));
    expect(hero.getByRole('link', { name: '메일로 문의하기' })).toHaveAttribute(
      'href',
      mailto
    );
    expect(
      hero.getByRole('link', { name: '개인정보 처리방침' })
    ).toHaveAttribute('href', '/apps/hanjan/privacy');
  });

  it('문의 구간에 메일 주소가 글자로 보인다', () => {
    render(<HanjanPage />);
    const contact = within(sectionOf('문의'));
    expect(
      contact.getByRole('link', { name: hanjanMeta.supportEmail })
    ).toHaveAttribute('href', mailto);
  });

  it('첫 화면에서 App Store로 받을 수 있다', () => {
    render(<HanjanPage />);
    const hero = within(sectionOf('내가 정한 한도까지만, 천천히'));
    expect(
      hero.getByRole('link', { name: 'Download on the App Store' })
    ).toHaveAttribute('href', 'https://apps.apple.com/kr/app/id6850462180');
  });

  it('본문 영역이 한국어로 표시된다', () => {
    const { container } = render(<HanjanPage />);
    expect(container.firstElementChild).toHaveAttribute('lang', 'ko');
  });

  it('제목은 스토어 이름이고 대표 주소와 언어를 알린다', () => {
    expect(metadata.title).toBe('한잔 - 음주 기록과 주량 관리');
    expect(metadata.alternates?.canonical).toBe('/apps/hanjan');
    expect(metadata.openGraph).toMatchObject({ locale: 'ko_KR' });
  });
});
