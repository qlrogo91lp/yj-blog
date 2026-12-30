import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { editPostStatus } from '../_services/edit-post-status';
import { editTranslationStatus } from '../_services/edit-translation-status';
import { PostStatusToggleAction } from './post-status-toggle.action';

vi.mock('../_services/edit-post-status', () => ({
  editPostStatus: vi.fn(async () => ({ success: true })),
}));

vi.mock('../_services/edit-translation-status', () => ({
  editTranslationStatus: vi.fn(async () => ({ success: true })),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

describe('PostStatusToggleAction', () => {
  beforeEach(() => {
    vi.mocked(editPostStatus).mockClear();
    vi.mocked(editPostStatus).mockResolvedValue({ success: true });
  });

  it('발행 글은 켜진 스위치와 "발행 중" 라벨을 보여준다', () => {
    render(
      <PostStatusToggleAction locale="ko" postId={1} status="published" />
    );

    expect(screen.getByRole('switch')).toHaveAttribute('data-state', 'checked');
    expect(screen.getByText('발행 중')).toBeInTheDocument();
  });

  it('임시저장 글은 꺼진 스위치와 "비공개" 라벨을 보여준다', () => {
    render(<PostStatusToggleAction locale="ko" postId={1} status="draft" />);

    expect(screen.getByRole('switch')).toHaveAttribute(
      'data-state',
      'unchecked'
    );
    expect(screen.getByText('비공개')).toBeInTheDocument();
  });

  it('켜면 편집 화면과 같은 창으로 묻고, 확인해야 발행한다', async () => {
    render(<PostStatusToggleAction locale="ko" postId={7} status="draft" />);

    fireEvent.click(screen.getByRole('switch'));

    const dialog = screen.getByRole('dialog', { name: '지금 발행할까요?' });
    expect(editPostStatus).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: '발행' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(editPostStatus).toHaveBeenCalledExactlyOnceWith(7, 'published');
  });

  it('"취소"를 누르면 아무것도 바꾸지 않는다', () => {
    render(<PostStatusToggleAction locale="ko" postId={7} status="draft" />);

    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('button', { name: '취소' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(editPostStatus).not.toHaveBeenCalled();
  });

  it('응답이 끊기면 화면을 그대로 두고 알린다', async () => {
    vi.mocked(editPostStatus).mockRejectedValue(new TypeError('Failed'));
    render(
      <PostStatusToggleAction locale="ko" postId={7} status="published" />
    );

    fireEvent.click(screen.getByRole('switch'));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        '응답을 받지 못했습니다. 바뀌었을 수 있으니 새로 고침해 확인해 주세요'
      )
    );
    expect(screen.getByRole('switch')).toBeInTheDocument();
  });

  it('끄면 묻지 않고 draft로 서버 액션을 호출한다', async () => {
    render(
      <PostStatusToggleAction locale="ko" postId={7} status="published" />
    );

    fireEvent.click(screen.getByRole('switch'));

    await waitFor(() =>
      expect(editPostStatus).toHaveBeenCalledWith(7, 'draft')
    );
  });

  it('영어 스위치는 영어판을 발행하는지 묻고 영어판의 상태만 바꾼다', async () => {
    render(<PostStatusToggleAction locale="en" postId={7} status="draft" />);
    expect(screen.getByText('영어')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: '영어판 발행' }));

    const dialog = screen.getByRole('dialog', { name: '영어판을 발행할까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '발행' }));

    await waitFor(() =>
      expect(editTranslationStatus).toHaveBeenCalledExactlyOnceWith(
        7,
        'published'
      )
    );
    expect(editPostStatus).not.toHaveBeenCalled();
  });
});
