import { act, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { savePost } from '../_services/save-post';
import { useNewPostStore } from '../_store';
import { BottomBar } from './bottom-bar';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../_services/save-post', () => ({ savePost: vi.fn() }));

const store = () => useNewPostStore.getState();

beforeEach(() => store().reset());

it('자동 저장이 실패한 까닭을 보여 주고, 저장되면 지운다', async () => {
  store().setTitle('제목');
  store().setContent('<p>본문</p>');
  store().setSlug('taken');
  render(<BottomBar />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();

  vi.mocked(savePost).mockResolvedValueOnce({
    success: false,
    error: '이미 사용 중인 slug입니다',
  });
  await act(() => store().submitPost('save'));
  expect(screen.getByRole('status')).toHaveTextContent(
    '이미 사용 중인 slug입니다'
  );
  expect(screen.getByText('저장 실패')).toBeInTheDocument();

  vi.mocked(savePost).mockResolvedValueOnce({
    success: true,
    postId: 1,
    status: 'draft',
    publishedAt: null,
  });
  await act(() => store().submitPost('save'));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
