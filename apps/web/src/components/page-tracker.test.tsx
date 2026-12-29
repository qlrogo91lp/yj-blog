import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PageTracker } from './page-tracker';

const state = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({ usePathname: () => state.pathname }));

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<object>>(
  async () => ({})
);

/** 그 주소를 열었을 때 보낸 내용. 보내지 않았으면 null. */
function track(pathname: string) {
  state.pathname = pathname;
  render(<PageTracker />);
  const [call] = fetchMock.mock.calls;
  if (!call) return null;
  expect(call[0]).toBe('/api/track');
  return JSON.parse(String(call[1].body));
}

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

describe('PageTracker', () => {
  it('한국어 글', () => {
    expect(track('/posts/seiko-sne597')).toEqual({
      referrer: '',
      slug: 'seiko-sne597',
      locale: 'ko',
    });
  });

  it('영어 글은 언어를 함께 보낸다', () => {
    expect(track('/en/posts/seiko-sne597')).toEqual({
      referrer: '',
      slug: 'seiko-sne597',
      locale: 'en',
    });
  });

  it.each(['/', '/posts', '/en/posts', '/tags/a', '/fr/posts/a', '/posts/a/b'])(
    '글이 아닌 화면 %s은 slug 없이 보낸다',
    (pathname) => {
      expect(track(pathname)).toEqual({ referrer: '' });
    }
  );

  it('관리자 화면은 보내지 않는다', () => {
    expect(track('/admin/posts')).toBeNull();
  });

  it('주소가 바뀔 때마다 한 번씩 보낸다', () => {
    state.pathname = '/posts/a';
    const { rerender } = render(<PageTracker />);
    rerender(<PageTracker />);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    state.pathname = '/en/posts/a';
    rerender(<PageTracker />);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
