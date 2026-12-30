import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LocaleSwitch } from './locale-switch';

describe('LocaleSwitch', () => {
  it('한국어 글에서는 한국어가 지금 언어이고 영어 주소로 링크한다', () => {
    const { container } = render(
      <LocaleSwitch slug="seiko-sne597" locale="ko" />
    );

    expect(container).toHaveTextContent('한국어English');
    expect(screen.getByText('한국어')).toHaveAttribute('aria-current', 'page');
    const link = screen.getByRole('link');
    expect(link).toHaveTextContent('English');
    expect(link).toHaveAttribute('href', '/en/posts/seiko-sne597');
    expect(link).toHaveAttribute('hreflang', 'en');
    expect(link).toHaveAttribute('lang', 'en');
  });

  it('영어 글에서는 순서는 같고 한국어 주소로 링크한다', () => {
    const { container } = render(
      <LocaleSwitch slug="seiko-sne597" locale="en" />
    );

    expect(container).toHaveTextContent('한국어English');
    expect(screen.getByText('English')).toHaveAttribute('aria-current', 'page');
    const link = screen.getByRole('link');
    expect(link).toHaveTextContent('한국어');
    expect(link).toHaveAttribute('href', '/posts/seiko-sne597');
    expect(link).toHaveAttribute('hreflang', 'ko');
    expect(link).toHaveAttribute('lang', 'ko');
  });
});
