import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installPopStateGuard } from '@/lib/popstate-guard';
import { useNewPostStore } from '../_store';
import { LeaveGuardHandler } from './leave-guard.handler';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/posts/new',
  useRouter: () => ({ push }),
}));

const editorPath = '/admin/posts/new';
const store = () => useNewPostStore.getState();
const dialog = () =>
  screen.queryByRole('dialog', { name: '저장하지 않고 나갈까요?' });
const clickButton = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

/** Next.js의 Link처럼 클릭을 받아 직접 이동한다 */
const navigate = vi.fn();
const link = (href: string, extra: object = {}) => (
  <a
    href={href}
    {...extra}
    onClick={(event) => {
      event.preventDefault();
      navigate(href);
    }}
  >
    {href}
  </a>
);

/**
 * Next.js의 popstate 처리. 브라우저는 window의 listener를 등록한 순서대로 부르지만 jsdom은 capture를
 * 먼저 부르므로, 같은 순서가 되도록 capture로 등록한다.
 */
const restore = vi.fn();
installPopStateGuard();
const waitForPopState = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      })
  );

describe('LeaveGuardHandler', () => {
  beforeEach(() => {
    store().reset();
    vi.clearAllMocks();
    window.history.pushState(null, '', '/admin/posts');
    window.history.pushState(null, '', editorPath);
    window.addEventListener('popstate', restore, { capture: true });
  });

  afterEach(() => {
    window.removeEventListener('popstate', restore, { capture: true });
  });

  it('저장하지 않은 내용이 있으면 링크로 나가기 전에 묻고, 취소하면 남는다', () => {
    render(
      <>
        {link('/admin/comments')}
        <LeaveGuardHandler />
      </>
    );
    act(() => store().setTitle('쓰던 글'));
    fireEvent.click(screen.getByRole('link'));

    expect(dialog()).toHaveAccessibleDescription(
      '저장하지 않은 내용은 사라집니다.'
    );
    clickButton('취소');
    expect(dialog()).not.toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
    expect(store().title).toBe('쓰던 글');
  });

  it('"나가기"를 누르면 누른 링크로 간다', () => {
    render(
      <>
        {link('/admin/comments')}
        <LeaveGuardHandler />
      </>
    );
    act(() => store().setTitle('쓰던 글'));
    fireEvent.click(screen.getByRole('link'));
    clickButton('나가기');

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/admin/comments');
    expect(dialog()).not.toBeInTheDocument();
  });

  it('저장된 상태에서는 묻지 않는다', () => {
    render(
      <>
        {link('/admin/comments')}
        <LeaveGuardHandler />
      </>
    );
    fireEvent.click(screen.getByRole('link'));

    expect(dialog()).not.toBeInTheDocument();
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('올리는 중인 사진이 있어도 묻는다', async () => {
    render(
      <>
        {link('/admin/comments')}
        <LeaveGuardHandler />
      </>
    );
    act(() => void store().runEdit(() => new Promise(() => {})));
    fireEvent.click(screen.getByRole('link'));

    expect(dialog()).toBeInTheDocument();
  });

  it.each([
    ['같은 주소', link(editorPath), {}],
    ['새 탭으로 여는 클릭', link('/admin'), { metaKey: true }],
    ['새 탭 링크', link('/admin', { target: '_blank' }), {}],
    ['본문 안의 링크', <p key="p">{link('/posts/a')}</p>, {}],
  ])('%s는 묻지 않는다', (name, element, init) => {
    render(
      <>
        <div className={name === '본문 안의 링크' ? 'prose' : ''}>
          {element}
        </div>
        <LeaveGuardHandler />
      </>
    );
    act(() => store().setTitle('쓰던 글'));
    fireEvent.click(screen.getByRole('link'), init);

    expect(dialog()).not.toBeInTheDocument();
  });

  it('뒤로 가면 원래 주소로 되돌린 뒤 묻고, "나가기"를 눌러야 옮긴다', async () => {
    render(<LeaveGuardHandler />);
    act(() => store().setTitle('쓰던 글'));

    window.history.back();
    await waitForPopState();
    expect(dialog()).toBeInTheDocument();
    expect(window.location.pathname).toBe(editorPath);
    expect(restore).not.toHaveBeenCalled();

    clickButton('취소');
    expect(store().title).toBe('쓰던 글');

    window.history.back();
    await waitForPopState();
    clickButton('나가기');
    await waitForPopState();
    expect(window.location.pathname).toBe('/admin/posts');
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it('저장된 상태에서는 뒤로 가기를 막지 않는다', async () => {
    render(<LeaveGuardHandler />);
    window.history.back();
    await waitForPopState();

    expect(dialog()).not.toBeInTheDocument();
    expect(window.location.pathname).toBe('/admin/posts');
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it('탭을 닫거나 새로 고침할 때 저장하지 않은 내용이 있을 때만 막는다', () => {
    render(<LeaveGuardHandler />);
    const close = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    expect(close()).toBe(false);
    act(() => store().setTitle('제목'));
    expect(close()).toBe(true);
  });
});
