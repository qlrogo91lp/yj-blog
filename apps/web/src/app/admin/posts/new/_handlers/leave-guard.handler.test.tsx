import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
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

/**
 * 기록을 옮기고 결과가 나올 때까지 기다린다. jsdom은 한 번 옮길 때 타이머를 두 번 거치고, 막으면 되돌아오느라
 * 두 번 더 거친다. 정해 둔 시간만 기다리면 테스트가 잠깐 멈췄을 때 그 시간이 먼저 끝난다.
 */
const traverse = async (move: () => void, check: () => void) => {
  await act(async () => {
    move();
    await vi.waitFor(check);
  });
};
const expectAsked = () => {
  expect(window.location.pathname).toBe(editorPath);
  expect(dialog()).toBeInTheDocument();
};
const expectLeft = () => expect(restore).toHaveBeenCalled();

describe('LeaveGuardHandler', () => {
  beforeEach(() => {
    store().reset();
    vi.clearAllMocks();
    window.history.pushState(null, '', '/admin/posts');
    window.history.pushState(null, '', editorPath);
    window.addEventListener('popstate', restore, { capture: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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

  it('창이 닫히는 동안 "나가기"를 한 번 더 눌러도 한 번만 옮긴다', () => {
    render(
      <>
        {link('/admin/comments')}
        <LeaveGuardHandler />
      </>
    );
    act(() => store().setTitle('쓰던 글'));
    fireEvent.click(screen.getByRole('link'));
    const confirm = screen.getByRole('button', { name: '나가기' });
    act(() => {
      confirm.click();
      confirm.click();
    });

    expect(navigate).toHaveBeenCalledTimes(1);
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

    await traverse(() => window.history.back(), expectAsked);
    expect(restore).not.toHaveBeenCalled();

    clickButton('취소');
    expect(store().title).toBe('쓰던 글');

    await traverse(() => window.history.back(), expectAsked);
    await traverse(() => clickButton('나가기'), expectLeft);
    expect(window.location.pathname).toBe('/admin/posts');
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['바로 돌아와도', []],
    ['한 칸 앞을 지나 돌아와도', [{ index: 1, path: '/admin/posts' }]],
  ])(
    '화면이 멈춘 사이 뒤로 가기를 두 번 누르면 %s 원래 주소에서 묻고, "나가기"는 두 칸 간다',
    (_, passed) => {
      // jsdom에는 Navigation API가 없고 연달아 옮긴 기록도 브라우저와 다르게 처리해, 닿은 자리를 직접 알린다
      let currentEntry = { index: 2 };
      vi.stubGlobal('navigation', {
        get currentEntry() {
          return currentEntry;
        },
      });
      const go = vi.spyOn(window.history, 'go').mockImplementation(() => {});
      const land = (index: number, path: string) => {
        currentEntry = { index };
        window.history.replaceState(null, '', path);
        act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
      };
      render(<LeaveGuardHandler />);
      act(() => store().setTitle('쓰던 글'));

      land(0, '/admin');
      expect(go).toHaveBeenLastCalledWith(2);
      passed.forEach(({ index, path }) => {
        land(index, path);
        expect(go).toHaveBeenLastCalledWith(2 - index);
      });
      expect(dialog()).not.toBeInTheDocument();
      land(2, editorPath);
      expect(dialog()).toBeInTheDocument();
      expect(restore).not.toHaveBeenCalled();

      clickButton('나가기');
      expect(go).toHaveBeenLastCalledWith(-2);
    }
  );

  it('저장된 상태에서는 뒤로 가기를 막지 않는다', async () => {
    render(<LeaveGuardHandler />);
    await traverse(() => window.history.back(), expectLeft);

    expect(dialog()).not.toBeInTheDocument();
    expect(window.location.pathname).toBe('/admin/posts');
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it.each(['뒤로 가기', '링크 클릭'])(
    '%s 뒤에 취소하면 쓰던 칸으로 초점이 돌아온다',
    async (how) => {
      render(
        <>
          <textarea aria-label="본문" />
          {link('/admin/comments')}
          <LeaveGuardHandler />
        </>
      );
      act(() => store().setTitle('쓰던 글'));
      const body = screen.getByRole('textbox', { name: '본문' });
      act(() => body.focus());

      if (how === '뒤로 가기') {
        await traverse(() => window.history.back(), expectAsked);
      } else {
        // 브라우저는 누르는 순간 초점을 링크로 옮긴 뒤 click을 보낸다
        const anchor = screen.getByRole('link');
        fireEvent.pointerDown(anchor);
        act(() => anchor.focus());
        fireEvent.click(anchor, { detail: 1 });
      }
      expect(body).not.toHaveFocus();
      clickButton('취소');

      await waitFor(() => expect(body).toHaveFocus());
    }
  );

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
