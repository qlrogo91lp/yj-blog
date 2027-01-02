import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  conflicted,
  openedEnglish,
  savedEnglish,
  writerDraft,
} from '@/test/english-draft';
import { editTranslationStatus } from '../../_services/edit-translation-status';
import { removeTranslation } from '../../_services/remove-translation';
import { EnglishManageAction } from '../_actions/english-manage.action';
import { LocaleBarAction } from '../_actions/locale-bar.action';
import { generateExcerpt } from '../_services/generate-excerpt';
import { savePost } from '../_services/save-post';
import { saveTranslation } from '../_services/save-translation';
import { selectIsDirty, useNewPostStore } from '../_store';
import { PostEditor } from './post-editor';

const { push, refresh } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));
vi.mock('../_actions/editor-toolbar.action', () => ({
  EditorToolbarAction: () => null,
}));
vi.mock('../_actions/wysiwyg-editor.action', () => ({
  WysiwygEditorAction: () => null,
}));
vi.mock('../_providers/editor.provider', () => ({
  EditorProvider: ({ children }: { children: React.ReactNode }) => children,
  useEditorContext: () => ({ editor: null }),
}));
vi.mock('../_handlers/leave-guard.handler', () => ({
  LeaveGuardHandler: () => null,
}));
vi.mock('../_services/save-post', () => ({ savePost: vi.fn() }));
vi.mock('../_services/add-tag', () => ({ addTag: vi.fn() }));
vi.mock('../_utils/send-photo', () => ({ sendPhoto: vi.fn() }));
vi.mock('../_services/generate-excerpt', () => ({ generateExcerpt: vi.fn() }));
vi.mock('../_services/save-translation', () => ({ saveTranslation: vi.fn() }));
vi.mock('../../_services/edit-translation-status', () => ({
  editTranslationStatus: vi.fn(),
}));
vi.mock('../../_services/remove-translation', () => ({
  removeTranslation: vi.fn(),
}));

const store = () => useNewPostStore.getState();
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (element: HTMLElement) =>
  act(async () => {
    fireEvent.click(element);
  });
const inDialog = (name: string) =>
  within(screen.getByRole('dialog')).getByRole('button', { name });

const editor = (
  <PostEditor
    init={null}
    localeBar={<LocaleBarAction locale="en" postId={1} koreanTitle="한국어" />}
    classification={null}
    manage={<EnglishManageAction />}
    allTags={[]}
  />
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(saveTranslation).mockReset().mockResolvedValue(savedEnglish);
  store().reset();
  store().initializePost(openedEnglish);
});

afterEach(() => {
  expect(savePost).not.toHaveBeenCalled();
});

describe('영어판 편집 화면', () => {
  it('임시저장은 영어판만 저장하고 저장 줄에 영어판이라고 적는다', async () => {
    render(editor);
    act(() => store().setTitle('New'));
    await click(button('임시저장'));

    expect(saveTranslation).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ postId: 1, title: 'New', intent: 'save' })
    );
    expect(screen.getByText(/^영어판 저장됨/)).toBeInTheDocument();
  });

  it('분류, 태그, 제목 순서로 놓는다', () => {
    render(
      <PostEditor
        init={null}
        classification={<p>분류</p>}
        tagPlaceholder="영어 태그를 입력하세요"
        allTags={[]}
      />
    );
    const order = [
      screen.getByText('분류'),
      screen.getByPlaceholderText('영어 태그를 입력하세요'),
      screen.getByPlaceholderText('제목을 입력하세요'),
      button('미리보기'),
    ];
    order.slice(1).forEach((element, i) => {
      expect(
        order[i].compareDocumentPosition(element) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });
  });

  it('발행은 한 번 더 묻고, 발행하면 영어 글 화면으로 간다', async () => {
    vi.mocked(saveTranslation).mockResolvedValue({
      ...savedEnglish,
      status: 'published',
      publishedAt: new Date(),
    });
    render(editor);
    await click(button('발행'));
    expect(
      screen.getByRole('dialog', { name: '영어판을 발행할까요?' })
    ).toHaveAccessibleDescription(/영어 글이 블로그에 바로 공개됩니다/);
    expect(saveTranslation).not.toHaveBeenCalled();

    await click(inDialog('발행'));
    expect(saveTranslation).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ intent: 'publish' })
    );
    expect(push).toHaveBeenCalledWith('/en/posts/my-post');
  });

  it('제목이 비면 발행할 수 없고, 저장한 적이 없으면 관리 상자와 상태가 없다', () => {
    store().initializePost({
      ...openedEnglish,
      title: '',
      english: { isSaved: false, seen: [] },
    });
    render(editor);

    expect(button('발행')).toBeDisabled();
    expect(screen.queryByText('영어판 관리')).not.toBeInTheDocument();
    // 저장 줄의 버튼만 있고 상태 표시는 없다
    expect(screen.getAllByText('임시저장')).toHaveLength(1);
  });

  it('SEO 주소는 고칠 수 없는 영어 주소를 보여 준다', async () => {
    render(editor);
    await click(button(/SEO 설정/));

    expect(screen.getByText('/en/posts/my-post')).toBeInTheDocument();
    expect(screen.queryByLabelText(/URL/)).not.toBeInTheDocument();

    vi.mocked(generateExcerpt).mockResolvedValue({ excerpt: 'Summary' });
    await click(button('AI로 영어 요약 생성'));
    expect(generateExcerpt).toHaveBeenCalledWith('<p>Body</p>', 'en');
    expect(store().excerpt).toBe('Summary');
  });
});

describe('다른 곳에서 바뀐 영어판', () => {
  it('저장하지 않고 두 글을 보여 주며, 저장된 글을 열면 그 글로 바뀐다', async () => {
    vi.mocked(saveTranslation).mockResolvedValue(conflicted);
    render(editor);
    act(() => store().setTitle('Mine'));
    await click(button('임시저장'));

    const dialog = screen.getByRole('dialog', {
      name: '영어판이 다른 곳에서 바뀌었습니다',
    });
    expect(dialog).toHaveTextContent('By Writer');
    expect(dialog).toHaveTextContent('Mine');
    expect(dialog).toHaveTextContent(`${conflicted.error}.`);
    expect(dialog).not.toHaveTextContent('바로 공개됩니다');
    expect(toast.error).not.toHaveBeenCalled();
    expect(store().title).toBe('Mine');

    await click(inDialog('저장된 글 열기'));
    expect(store()).toMatchObject({ title: 'By Writer', tagIds: [5] });
    expect(selectIsDirty(store())).toBe(false);
    expect(refresh).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('내 글로 저장하면 본 내용을 알리고 다시 저장한다', async () => {
    vi.mocked(saveTranslation).mockResolvedValueOnce(conflicted);
    render(editor);
    act(() => store().setTitle('Mine'));
    await click(button('임시저장'));
    await click(inDialog('내 글로 저장'));

    expect(saveTranslation).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: 'Mine',
        isManual: true,
        seen: expect.arrayContaining(writerDraft.seen),
      })
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(selectIsDirty(store())).toBe(false);
  });

  it('자동 저장에서는 창으로 막지 않고 멈춘 뒤, 저장 줄에서 고를 수 있게 한다', async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(saveTranslation).mockResolvedValue(conflicted);
      render(editor);
      act(() => store().setTitle('Mine'));
      await act(() => vi.advanceTimersByTimeAsync(30_000));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(toast.warning).toHaveBeenCalledOnce();
      expect(screen.getByRole('status')).toHaveTextContent(conflicted.error);

      act(() => store().setTitle('Mine 2'));
      await act(() => vi.advanceTimersByTimeAsync(120_000));
      expect(saveTranslation).toHaveBeenCalledOnce();

      await click(button('어느 글을 남길지 고르기'));
      expect(screen.getByRole('dialog')).toHaveTextContent('Mine 2');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('영어판 관리', () => {
  it('발행 중일 때만 되돌릴 수 있고, 되돌리면 상태 표시가 바뀐다', async () => {
    vi.mocked(editTranslationStatus).mockResolvedValue({
      success: true,
      status: 'draft',
      publishedAt: null,
    });
    store().initializePost({ ...openedEnglish, status: 'published' });
    render(editor);
    expect(screen.getByText('발행 중')).toBeInTheDocument();
    await click(button('되돌리기'));

    expect(editTranslationStatus).toHaveBeenCalledExactlyOnceWith(1, 'draft');
    expect(screen.queryByText('발행 중')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '되돌리기' })
    ).not.toBeInTheDocument();
  });

  it('지우기는 한 번 더 묻고, 지우면 글 목록으로 간다', async () => {
    vi.mocked(removeTranslation).mockResolvedValue({ success: true });
    render(editor);
    await click(button('지우기'));
    expect(removeTranslation).not.toHaveBeenCalled();

    await click(inDialog('영어판 지우기'));
    expect(removeTranslation).toHaveBeenCalledExactlyOnceWith(1, ['v1']);
    expect(push).toHaveBeenCalledWith('/admin/posts');
  });

  it('지우지 못하면 까닭을 알리고 화면에 남는다', async () => {
    vi.mocked(removeTranslation).mockResolvedValue({
      success: false,
      error: '삭제에 실패했습니다',
    });
    render(editor);
    await click(button('지우기'));
    await click(inDialog('영어판 지우기'));

    expect(toast.error).toHaveBeenCalledWith('삭제에 실패했습니다');
    expect(push).not.toHaveBeenCalled();
  });

  it('그 사이 바뀐 영어판이면 지우지 않은 까닭과 두 글을 보여 주고, 저장된 글을 연 뒤에는 지운다', async () => {
    vi.mocked(removeTranslation)
      .mockResolvedValueOnce({
        success: false,
        error: '영어판이 다른 곳에서 바뀌어 지우지 않았습니다',
        conflict: { ...writerDraft, status: 'published' },
      })
      .mockResolvedValueOnce({ success: true });
    render(editor);
    await click(button('지우기'));
    await click(inDialog('영어판 지우기'));

    // 지우기 창은 닫히고 고르는 창만 남는다
    const dialog = screen.getByRole('dialog', {
      name: '영어판이 다른 곳에서 바뀌었습니다',
    });
    expect(dialog).toHaveAccessibleDescription(
      /영어판이 다른 곳에서 바뀌어 지우지 않았습니다\. .*내 글로 저장하면 블로그에 바로 공개됩니다/
    );
    expect(dialog).toHaveTextContent('By Writer');
    expect(push).not.toHaveBeenCalled();

    await click(inDialog('저장된 글 열기'));
    await click(button('지우기'));
    await click(inDialog('영어판 지우기'));
    expect(removeTranslation).toHaveBeenLastCalledWith(1, writerDraft.seen);
    expect(push).toHaveBeenCalledWith('/admin/posts');
  });
});
