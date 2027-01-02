import type { ComponentProps } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { removePost } from '../_services/remove-post';
import { PostActionsCellAction } from './post-actions-cell.action';

vi.mock('../_services/remove-post', () => ({
  removePost: vi.fn(async () => ({ success: true })),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn() } }));

vi.mock('next/link', () => ({
  default: ({
    children,
    prefetch,
    ...props
  }: ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a {...props} data-prefetch={prefetch}>
      {children}
    </a>
  ),
}));

const view = (englishStatus: 'draft' | 'published' | null) =>
  render(
    <PostActionsCellAction
      postId={1}
      postTitle="제목"
      slug="post"
      englishStatus={englishStatus}
    />
  );
const openMenu = () =>
  fireEvent.keyDown(screen.getByRole('button', { name: '수정' }), {
    key: 'Enter',
  });
const menuLinks = () =>
  screen
    .getAllByRole('menuitem')
    .map((item) => [item.textContent, item.getAttribute('href')]);

it('영어판이 없으면 연필이 바로 한국어판 편집 화면으로 간다', () => {
  view(null);
  expect(screen.getByRole('link', { name: '수정' })).toHaveAttribute(
    'href',
    '/admin/posts/1/edit'
  );
});

it('영어판이 있으면 연필에서 언어판을 고르고, 발행 중이면 글도 볼 수 있다', () => {
  const { unmount } = view('published');
  openMenu();
  expect(menuLinks()).toEqual([
    ['한국어판 고치기', '/admin/posts/1/edit'],
    ['영어판 고치기', '/admin/posts/1/edit/en'],
    ['영어 글 보기', '/en/posts/post'],
  ]);
  // 미리 읽는 중에 영어판을 내리면 내린 글이 계속 열릴 수 있다
  expect(
    screen.getByRole('menuitem', { name: '영어 글 보기' })
  ).toHaveAttribute('data-prefetch', 'false');
  unmount();

  view('draft');
  openMenu();
  expect(menuLinks()).toHaveLength(2);
});

it.each([
  [
    'draft',
    /한국어판과 영어판을 모두 삭제할까요\? .*이 글에서만 쓴 사진과 댓글도/,
    '모두 삭제',
  ],
  [null, /을\(를\) 삭제하시겠습니까\? .*관련 댓글도/, '삭제'],
] as const)(
  '영어판이 %s인 글을 지우기 전에 알맞게 묻는다',
  (englishStatus, description, name) => {
    view(englishStatus);
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(description);

    fireEvent.click(screen.getByRole('button', { name }));
    expect(removePost).toHaveBeenCalledWith(1);
  }
);

describe('글을 지운 결과', () => {
  const remove = () => {
    view(null);
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
  };

  it('사진 파일이 남았으면 창을 닫고 알린다', async () => {
    vi.mocked(removePost).mockResolvedValueOnce({
      success: true,
      warning: '사진이 남았습니다',
    });
    remove();

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(toast.warning).toHaveBeenCalledWith(
      '사진이 남았습니다',
      expect.anything()
    );
  });

  it.each([
    [
      '지우지 못하면',
      async () => ({ success: false as const, error: '삭제에 실패했습니다' }),
      '삭제에 실패했습니다',
    ],
    [
      '응답이 끊기면',
      async () => {
        throw new TypeError('Failed');
      },
      '응답을 받지 못했습니다. 지워졌을 수 있으니 새로 고침해 확인해 주세요',
    ],
  ])('%s 창을 그대로 두고 알린다', async (_, answer, message) => {
    vi.mocked(removePost).mockImplementationOnce(answer);
    remove();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
