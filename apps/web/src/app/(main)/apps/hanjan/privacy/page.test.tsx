import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { hanjanMeta } from '../_utils/hanjan-content';
import HanjanPrivacyPage, { metadata } from './page';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('HanjanPrivacyPage', () => {
  it('구간 제목을 순서대로 렌더한다', () => {
    render(<HanjanPrivacyPage />);
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent)
    ).toEqual([
      'Data stored on your device and iCloud',
      'Location',
      'Watch and iPhone syncing',
      'Notifications and Lock Screen',
      'Deleting your data',
      'Data we do not collect',
      'Intended for adults',
      'Changes to this policy',
      'Contact',
    ]);
  });

  it('문의 메일과 소개 페이지로 가는 링크가 있다', () => {
    render(<HanjanPrivacyPage />);
    expect(
      screen.getByRole('link', { name: hanjanMeta.supportEmail })
    ).toHaveAttribute('href', `mailto:${hanjanMeta.supportEmail}`);
    expect(screen.getByRole('link', { name: 'Hanjan' })).toHaveAttribute(
      'href',
      '/apps/hanjan'
    );
  });

  it('제목에 영어 스토어 이름을 쓴다', () => {
    expect(metadata.title).toBe(
      'Privacy Policy — Hanjan - Drink Tracker | YJlogs'
    );
  });
});
