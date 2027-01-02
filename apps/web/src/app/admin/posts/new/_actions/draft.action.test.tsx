import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { savePost } from '../_services/save-post';
import { useNewPostStore } from '../_store';
import { DraftAction } from './draft.action';

vi.mock('../_services/save-post', () => ({
  savePost: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn() } }));

describe('DraftAction', () => {
  beforeEach(() => {
    useNewPostStore.getState().reset();
    vi.mocked(savePost).mockReset();
    vi.mocked(toast.warning).mockReset();
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 1,
      status: 'draft',
      publishedAt: null,
    });
  });

  it('draft 글에서는 "임시저장" 라벨이고 발행하지 않고 저장한다', async () => {
    render(<DraftAction />);
    const button = screen.getByRole('button', { name: /임시저장/ });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(savePost).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ intent: 'save', isManual: true })
    );
  });

  it('published 글에서는 "저장" 라벨이고 알림 없이 저장한다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 1,
      status: 'published',
      publishedAt: new Date('2026-01-01'),
    });
    useNewPostStore.getState().setStatus('published');
    render(<DraftAction />);
    expect(
      screen.queryByRole('button', { name: /임시저장/ })
    ).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: /^저장$/ });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(savePost).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ intent: 'save', isManual: true })
    );
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('그 사이 비공개가 된 글을 저장하면 공개하지 않았다고 알리고 라벨을 바꾼다', async () => {
    useNewPostStore.getState().setStatus('published');
    render(<DraftAction />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^저장$/ }));
    });

    expect(toast.warning).toHaveBeenCalledWith(
      '비공개로 바뀐 글이라 저장만 하고 공개하지 않았습니다. 다시 공개하려면 발행을 눌러 주세요'
    );
    expect(
      screen.getByRole('button', { name: /임시저장/ })
    ).toBeInTheDocument();
  });

  it('저장 중에는 비활성화된다', () => {
    useNewPostStore.getState().setSaveStatus('saving');
    render(<DraftAction />);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('저장 실패 시 toast.error로 사유를 보여준다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      success: false,
      error: '이미 사용 중인 slug입니다',
    });
    render(<DraftAction />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button'));
    });
    expect(toast.error).toHaveBeenCalledWith('이미 사용 중인 slug입니다');
  });
});
