import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { savePost } from '../_services/save-post';
import { useNewPostStore } from '../_store';
import { PublishAction } from './publish.action';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn() } }));
vi.mock('../_services/save-post', () => ({ savePost: vi.fn() }));

const saved = {
  success: true,
  postId: 1,
  status: 'published',
  publishedAt: new Date(),
} as const;

const click = (element: HTMLElement) =>
  act(async () => {
    fireEvent.click(element);
  });

const dialogButton = (name: string) =>
  within(screen.getByRole('dialog')).getByRole('button', { name });

describe('PublishAction', () => {
  beforeEach(() => {
    useNewPostStore.getState().reset();
    useNewPostStore.getState().setTitle('제목');
    useNewPostStore.getState().setContent('<p>본문</p>');
    useNewPostStore.getState().setSlug('my-post');
    vi.mocked(savePost).mockReset();
    push.mockReset();
    vi.mocked(toast.error).mockReset();
  });

  it('공개되지 않은 글은 "발행"을 눌러도 확인 전에는 저장하지 않는다', async () => {
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '발행' }));

    const dialog = screen.getByRole('dialog', { name: '지금 발행할까요?' });
    expect(dialog).toHaveAccessibleDescription(
      '발행하면 블로그에 바로 공개됩니다.'
    );
    expect(savePost).not.toHaveBeenCalled();
  });

  it('"취소"를 누르면 아무것도 저장하거나 바꾸지 않고 창을 닫는다', async () => {
    render(<PublishAction />);
    const before = useNewPostStore.getState();
    await click(screen.getByRole('button', { name: '발행' }));
    await click(dialogButton('취소'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(savePost).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(useNewPostStore.getState()).toBe(before);
  });

  it('확인하면 발행하고 글 화면으로 간다', async () => {
    vi.mocked(savePost).mockResolvedValue(saved);
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '발행' }));
    await click(dialogButton('발행'));

    expect(savePost).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ intent: 'publish' })
    );
    expect(push).toHaveBeenCalledWith('/posts/my-post');
  });

  it('발행하는 동안에는 다시 누를 수도 취소할 수도 없다', async () => {
    let finish!: (value: typeof saved) => void;
    vi.mocked(savePost).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '발행' }));
    await click(dialogButton('발행'));

    expect(dialogButton('발행 중')).toBeDisabled();
    expect(dialogButton('취소')).toBeDisabled();
    await click(dialogButton('발행 중'));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await act(async () => finish(saved));
    expect(savePost).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('창이 떠 있는 동안 자동 저장이 돌면 끝날 때까지 확인할 수 없다', async () => {
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '발행' }));
    act(() => useNewPostStore.getState().setSaveStatus('saving'));

    expect(dialogButton('발행')).toBeDisabled();
    expect(dialogButton('취소')).toBeEnabled();
  });

  it('실패하면 창을 닫고 사유를 보여주며 쓰던 글은 남는다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      success: false,
      error: '이미 사용 중인 slug입니다',
    });
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '발행' }));
    await click(dialogButton('발행'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('이미 사용 중인 slug입니다');
    expect(push).not.toHaveBeenCalled();
    expect(useNewPostStore.getState().content).toBe('<p>본문</p>');
    expect(useNewPostStore.getState().status).toBe('draft');
  });

  it('요청이 예외로 끝나도 창이 닫히고 알림이 뜨며 다시 발행할 수 있다', async () => {
    vi.mocked(savePost)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(saved);
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '발행' }));
    await click(dialogButton('발행'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith(
      '응답을 받지 못했습니다. 저장됐을 수 있으니 글 목록에서 확인해 주세요'
    );
    expect(useNewPostStore.getState().content).toBe('<p>본문</p>');

    await click(screen.getByRole('button', { name: '발행' }));
    await click(dialogButton('발행'));
    expect(push).toHaveBeenCalledWith('/posts/my-post');
  });

  it('이미 공개된 글은 "완료"를 누르면 묻지 않고 저장한 뒤 글 화면으로 간다', async () => {
    vi.mocked(savePost).mockResolvedValue(saved);
    useNewPostStore.getState().setStatus('published');
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '완료' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(savePost).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ intent: 'save', isManual: true })
    );
    expect(push).toHaveBeenCalledWith('/posts/my-post');
  });

  it('그 사이 비공개가 된 글의 "완료"는 공개하지 않고 편집 화면에 남아 알린다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      ...saved,
      status: 'draft',
      publishedAt: null,
    });
    useNewPostStore.getState().setStatus('published');
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '완료' }));

    expect(push).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(
      expect.stringContaining('비공개로 바뀐 글이라')
    );
    expect(screen.getByRole('button', { name: '발행' })).toBeInTheDocument();
  });

  it('기다리는 사이 다른 글을 열었으면 글 화면으로 끌어내지 않는다', async () => {
    vi.mocked(savePost).mockImplementation(async () => {
      useNewPostStore.getState().reset();
      return saved;
    });
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '발행' }));
    await click(dialogButton('발행'));

    expect(savePost).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it('저장하는 동안 이어 쓴 글이 있으면 편집 화면에 남는다', async () => {
    useNewPostStore.getState().setStatus('published');
    vi.mocked(savePost).mockImplementation(async () => {
      useNewPostStore.getState().setContent('<p>본문 이어 씀</p>');
      return saved;
    });
    render(<PublishAction />);
    await click(screen.getByRole('button', { name: '완료' }));

    expect(push).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(
      '저장하는 동안 고친 내용이 남아 있어 글 화면으로 옮기지 않았습니다'
    );
    expect(useNewPostStore.getState().content).toBe('<p>본문 이어 씀</p>');
  });
});
