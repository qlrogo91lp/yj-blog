import { act, render } from '@testing-library/react';
import type { Editor } from '@tiptap/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useNewPostStore } from '../_store';
import { WysiwygEditorAction } from './wysiwyg-editor.action';

const shared = vi.hoisted(() => ({ editor: null as unknown }));
vi.mock('../_providers/editor.provider', () => ({
  useEditorContext: () => ({
    setEditor: (editor: unknown) => {
      shared.editor = editor;
    },
    setUploadFiles: () => {},
  }),
}));
vi.mock('./image-bubble-menu.action', () => ({
  ImageBubbleMenuAction: () => null,
}));
vi.mock('../_services/save-post', () => ({ savePost: vi.fn() }));
vi.mock('../_services/upload-image', () => ({ uploadImage: vi.fn() }));

const store = () => useNewPostStore.getState();
const editor = () => shared.editor as Editor;
const open = (postId: number, content: string) =>
  act(() =>
    store().initializePost({
      postId,
      title: '제목',
      content,
      categoryId: null,
      seriesId: null,
      tagIds: [],
      slug: 'post',
      excerpt: '',
      metaTitle: '',
      thumbnailUrl: null,
      status: 'published',
      publishedAt: null,
    })
  );
const repeat = (command: 'undo' | 'redo') =>
  act(() => {
    for (let i = 0; i < 3; i++) editor().commands[command]();
  });

describe('WysiwygEditorAction 되돌리기', () => {
  beforeEach(() => {
    store().reset();
    render(<WysiwygEditorAction />);
  });

  it('끝까지 되돌려도 글을 채우기 전의 빈 본문이 되지 않는다', () => {
    open(1, '<p>원래 본문</p>');
    repeat('undo');
    expect(editor().getHTML()).toBe('<p>원래 본문</p>');

    act(() => void editor().commands.insertContentAt(1, '고친 '));
    expect(store().content).toBe('<p>고친 원래 본문</p>');
    repeat('undo');
    expect(store().content).toBe('<p>원래 본문</p>');
    repeat('redo');
    expect(store().content).toBe('<p>고친 원래 본문</p>');
  });

  it.each([
    ['첫 문단을 지운', { from: 0, to: 3 }],
    ['끝 문단을 지운', { from: 3, to: 6 }],
  ])(
    '%s 뒤 본문을 새로 채우면 되돌리기와 다시 실행이 앞 본문을 가져오지 않는다',
    (_, range) => {
      open(1, '<p>가</p><p>나</p>');
      act(() => void editor().commands.deleteRange(range));
      open(2, '<p>다른 글</p>');

      repeat('undo');
      expect(editor().getHTML()).toBe('<p>다른 글</p>');
      repeat('redo');
      expect(editor().getHTML()).toBe('<p>다른 글</p>');
      expect(store().content).toBe('<p>다른 글</p>');
    }
  );

  it('되돌린 상태에서 본문을 새로 채우면 다시 실행이 앞 본문을 가져오지 않는다', () => {
    open(1, '<p>가</p>');
    act(() => void editor().commands.insertContentAt(0, '<p>넣음</p>'));
    repeat('undo');
    open(2, '<p>가</p>');

    repeat('redo');
    expect(editor().getHTML()).toBe('<p>가</p>');
  });
});
