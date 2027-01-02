import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addTag } from '../_services/add-tag';
import { savePost } from '../_services/save-post';
import { useNewPostStore } from '../_store';
import { TagSelectorAction } from './tag-selector.action';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('../_services/add-tag', () => ({ addTag: vi.fn() }));
vi.mock('../_services/save-post', () => ({ savePost: vi.fn() }));

const store = () => useNewPostStore.getState();
const input = () => screen.getByPlaceholderText('태그를 입력하세요');
const flush = () => act(async () => {});

/** 답을 나중에 줄 수 있는 태그 만들기 */
const answers: Record<string, (id: number | null) => Promise<void>> = {};

function create(name: string) {
  fireEvent.change(input(), { target: { value: name } });
  fireEvent.keyDown(input(), { key: 'Enter' });
}

describe('TagSelectorAction', () => {
  beforeEach(() => {
    store().reset();
    store().setTitle('제목');
    store().setContent('<p>본문</p>');
    vi.mocked(toast.error).mockReset();
    vi.mocked(savePost).mockReset();
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 1,
      status: 'draft',
      publishedAt: null,
    });
    vi.mocked(addTag).mockImplementation(
      (name) =>
        new Promise((resolve, reject) => {
          answers[name] = (id) =>
            act(async () => {
              if (id === null) reject(new TypeError('Failed to fetch'));
              else resolve({ success: true, tag: { id, name, slug: name } });
            });
        })
    );
  });

  it('태그의 답이 오기 전에 저장하면 그 저장에 태그가 들어간다', async () => {
    render(<TagSelectorAction allTags={[]} />);
    create('새태그');
    const saving = store().submitPost('save');
    await flush();
    expect(savePost).not.toHaveBeenCalled();

    await answers['새태그'](5);
    await saving;

    expect(vi.mocked(savePost).mock.calls[0][0].tagIds).toEqual([5]);
    expect(screen.getByText('새태그')).toBeInTheDocument();
  });

  it('X를 누르면 그 태그만 빠진다', () => {
    store().setTagIds([1, 2]);
    render(
      <TagSelectorAction
        allTags={[
          { id: 1, name: '지갑', slug: 'wallet' },
          { id: 2, name: '선물', slug: 'gift' },
        ]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '지갑 태그 빼기' }));
    expect(store().tagIds).toEqual([2]);
  });

  it('잇달아 만든 태그와 그 사이 고른 태그가 모두 남는다', async () => {
    render(
      <TagSelectorAction allTags={[{ id: 1, name: '기존', slug: 'old' }]} />
    );
    create('하나');
    create('둘');
    act(() => store().setTagIds([1]));
    fireEvent.change(input(), { target: { value: '셋째 입력 중' } });
    await answers['하나'](5);
    await answers['둘'](6);

    expect(store().tagIds).toEqual([1, 5, 6]);
    expect(input()).toHaveValue('셋째 입력 중');
  });

  it('기다리는 사이 다른 글을 열었으면 그 글에 붙이지 않는다', async () => {
    render(<TagSelectorAction allTags={[]} />);
    create('새태그');
    act(() => store().reset());
    await answers['새태그'](5);

    expect(store().tagIds).toEqual([]);
  });

  it('응답이 끊기면 알리고 다시 저장할 수 있다', async () => {
    render(<TagSelectorAction allTags={[]} />);
    create('새태그');
    await answers['새태그'](null);

    expect(toast.error).toHaveBeenCalledWith('태그 생성에 실패했습니다');
    expect((await store().submitPost('save')).success).toBe(true);
  });
});
