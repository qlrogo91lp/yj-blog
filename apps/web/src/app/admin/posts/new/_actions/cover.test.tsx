import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Editor } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openedEnglish } from '@/test/english-draft';
import { savePost } from '../_services/save-post';
import { selectIsDirty, useNewPostStore } from '../_store';
import { Gallery } from '../_utils/gallery-extension';
import { ImageBlock } from '../_utils/image-extension';
import { CoverButtonAction } from './cover-button.action';
import { OutsideCoverAction } from './outside-cover.action';

vi.mock('../_services/save-post', () => ({ savePost: vi.fn() }));
const context = vi.hoisted(() => ({ editor: null as unknown }));
vi.mock('../_providers/editor.provider', () => ({
  useEditorContext: () => context,
}));

const url = (name: string) => `https://assets.yjlogs.com/images/${name}.png`;
const single = (name: string) => `<img src="${url(name)}">`;
const gallery = (...names: string[]) =>
  `<div data-gallery="">${names.map((n) => `<figure>${single(n)}</figure>`).join('')}</div>`;

const store = () => useNewPostStore.getState();
const cover = () => store().thumbnailUrl;
const coverButton = () => screen.queryByRole('button', { name: /^대표/ });
const outsideLine = () => screen.queryByText('본문에 없는 대표 사진');
const inDialog = (name: string) =>
  within(screen.getByRole('dialog')).getByRole('button', { name });

let editor: Editor;

/** 글을 열어 편집기까지 채운다 */
function open(
  content: string,
  thumbnailUrl: string | null,
  english?: typeof openedEnglish.english
) {
  store().initializePost({
    ...openedEnglish,
    content,
    thumbnailUrl,
    english,
  });
  editor = new Editor({
    extensions: [
      StarterKit,
      ImageBlock.extend({ addNodeView: undefined }),
      Gallery.extend({ addNodeView: undefined }),
    ],
    content,
    onUpdate: ({ editor: e }) => store().setContent(e.getHTML()),
  });
  context.editor = editor;
}

const renderButton = (name: string, selected = true) =>
  render(
    <CoverButtonAction
      editor={editor}
      src={name.startsWith('http') ? name : url(name)}
      selected={selected}
    />
  );

beforeEach(() => {
  store().reset();
  vi.mocked(savePost).mockReset().mockResolvedValue({
    success: true,
    postId: 1,
    status: 'draft',
    publishedAt: null,
  });
});
afterEach(() => editor.destroy());

describe('사진 위의 대표 버튼', () => {
  it('고른 사진을 대표로 정하고, 한 번 더 누르면 푼다', () => {
    open(single('a'), null);
    renderButton('a');
    fireEvent.click(coverButton()!);
    expect(cover()).toBe(url('a'));
    expect(coverButton()).toHaveAccessibleName('대표 사진 해제');

    fireEvent.click(coverButton()!);
    expect(cover()).toBeNull();
    expect(coverButton()).toHaveAccessibleName('대표 사진으로 정하기');
  });

  it('고르지 않으면 대표인 사진에만 표시가 보인다', () => {
    open(single('a') + single('b'), url('a'));
    const { unmount } = renderButton('a', false);
    expect(screen.getByText('대표')).toBeInTheDocument();
    unmount();
    renderButton('b', false);
    expect(screen.queryByText('대표')).not.toBeInTheDocument();
  });

  it.each(['https://example.com/x.png', 'http://assets.yjlogs.com/x.png'])(
    '글 목록이 열 수 없는 %s에는 버튼이 없다',
    (src) => {
      open(`<img src="${src}">`, null);
      renderButton(src);
      expect(screen.queryByText('대표')).not.toBeInTheDocument();
    }
  );

  it.each([
    ['단일 사진', single('a') + single('b')],
    ['사진 묶음', gallery('c', 'a') + single('b')],
  ])('지금 대표가 본문의 %s이면 묻지 않고 바꾼다', (_, content) => {
    open(content, url('a'));
    renderButton('b');
    fireEvent.click(coverButton()!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cover()).toBe(url('b'));
  });

  it('지금 대표가 본문에 없으면 묻고, 취소하면 그대로다', () => {
    open(single('b'), url('old'));
    renderButton('b');
    fireEvent.click(coverButton()!);
    expect(
      screen.getByRole('dialog', { name: '대표 사진을 바꿀까요?' })
    ).toHaveAccessibleDescription(
      '지금 대표 사진은 본문에 없어서, 바꾸면 이 글에서 빠집니다.'
    );
    fireEvent.click(inDialog('취소'));
    expect(cover()).toBe(url('old'));
    expect(selectIsDirty(store())).toBe(false);

    fireEvent.click(coverButton()!);
    fireEvent.click(inDialog('바꾸기'));
    expect(cover()).toBe(url('b'));
  });

  it('두 번 누르기의 두 번째 누름으로는 대표가 바뀌지 않는다', () => {
    open(single('a'), null);
    renderButton('a');
    fireEvent.click(coverButton()!, { detail: 2 });
    expect(cover()).toBeNull();
    fireEvent.click(coverButton()!, { detail: 1 });
    expect(cover()).toBe(url('a'));
  });

  it('영어판에서는 표시만 보이고 누를 수 없다', () => {
    open(single('a') + single('b'), url('a'), openedEnglish.english);
    const { unmount } = renderButton('a');
    expect(screen.getByText('대표')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    unmount();
    renderButton('b');
    expect(screen.queryByText('대표')).not.toBeInTheDocument();
  });
});

describe('본문에 없는 대표 사진', () => {
  it('대표가 없거나 본문에 있으면 줄이 없고, 본문에서 지우면 대표를 둔 채 줄이 나온다', () => {
    open(single('a') + '<p>글</p>', url('a'));
    render(<OutsideCoverAction />);
    expect(outsideLine()).not.toBeInTheDocument();

    act(() => void editor.commands.setContent('<p>글</p>'));
    expect(outsideLine()).toBeInTheDocument();
    expect(cover()).toBe(url('a'));

    act(() => store().setThumbnailUrl(null));
    expect(outsideLine()).not.toBeInTheDocument();
  });

  it.each([
    ['단일 사진', single],
    ['사진 묶음', gallery],
  ])('한글 파일 이름의 %s은 주소 표기가 달라도 같은 사진이다', (_, build) => {
    const raw = url('지갑');
    open(build(encodeURI('지갑')) + '<p>글</p>', raw);
    render(<OutsideCoverAction />);
    expect(outsideLine()).not.toBeInTheDocument();
    renderButton(encodeURI(raw));
    expect(coverButton()).toHaveAccessibleName('대표 사진 해제');
    expect(cover()).toBe(raw);
  });

  it('편집기가 나중에 준비돼도 본문을 건드리기 전에 줄이 나온다', () => {
    open('<p>글</p>', url('old'));
    context.editor = null;
    const { rerender } = render(<OutsideCoverAction />);
    expect(outsideLine()).not.toBeInTheDocument();

    context.editor = editor;
    rerender(<OutsideCoverAction />);
    expect(outsideLine()).toBeInTheDocument();
  });

  it('본문에 넣으면 맨 위에 들어가고 대표는 그대로다', () => {
    open('<p>글</p>', url('old'));
    render(<OutsideCoverAction />);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '본문에 넣기' }));
    });

    expect(editor.getJSON().content?.[0]).toMatchObject({
      type: 'image',
      attrs: { src: url('old') },
    });
    expect(store().content).toContain('글');
    expect(cover()).toBe(url('old'));
    expect(outsideLine()).not.toBeInTheDocument();
  });

  it('빼기는 묻고, 확인해야 빠진다', () => {
    open('<p>글</p>', url('old'));
    render(<OutsideCoverAction />);
    fireEvent.click(screen.getByRole('button', { name: '빼기' }));
    expect(
      screen.getByRole('dialog', { name: '대표 사진을 뺄까요?' })
    ).toHaveAccessibleDescription('빼면 이 글에서 빠집니다.');
    fireEvent.click(inDialog('취소'));
    expect(cover()).toBe(url('old'));

    fireEvent.click(screen.getByRole('button', { name: '빼기' }));
    fireEvent.click(inDialog('빼기'));
    expect(cover()).toBeNull();
  });

  it('영어판에는 나오지 않는다', () => {
    open('<p>글</p>', url('old'), openedEnglish.english);
    render(<OutsideCoverAction />);
    expect(outsideLine()).not.toBeInTheDocument();
  });

  it('따로 올린 썸네일이 있는 글을 고쳐 저장해도 썸네일이 그대로 간다', async () => {
    open(single('a') + '<p>글</p>', url('old'));
    render(<OutsideCoverAction />);
    renderButton('a');
    act(() => void editor.commands.insertContentAt(0, '<p>고침</p>'));
    await act(() => store().submitPost('save'));

    expect(savePost).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        content: expect.stringContaining('고침'),
        thumbnailUrl: url('old'),
      })
    );
    expect(cover()).toBe(url('old'));
  });
});
