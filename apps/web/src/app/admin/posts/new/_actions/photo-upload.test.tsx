import { useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { Editor } from '@tiptap/react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { photoFile, stubPhotos } from '@/test/fake-photos';
import { SaveStatusAction } from '../_actions/save-status.action';
import { AutoSaveProvider } from '../_providers/auto-save.provider';
import {
  EditorProvider,
  useEditorContext,
} from '../_providers/editor.provider';
import { savePost } from '../_services/save-post';
import { selectHasUnsaved, useNewPostStore } from '../_store';
import { sendPhoto } from '../_utils/send-photo';
import { ImageUploadDialogAction } from './_image-upload/image-upload.action';
import { PublishAction } from './publish.action';
import { WysiwygEditorAction } from './wysiwyg-editor.action';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn() } }));
vi.mock('./image-bubble-menu.action', () => ({
  ImageBubbleMenuAction: () => null,
}));
vi.mock('../_services/save-post', () => ({ savePost: vi.fn() }));
vi.mock('../_utils/send-photo', () => ({ sendPhoto: vi.fn() }));

const store = () => useNewPostStore.getState();
const url = (name: string) => `https://assets.yjlogs.com/images/${name}`;
const body = '<p>앞 글</p><p>뒷글</p>';

let editor: Editor;
let photos: ReturnType<typeof stubPhotos>;
/** 서버에 도착해 답을 기다리는 사진 */
let requests: {
  name: string;
  succeed: () => Promise<void>;
  fail: (error?: string) => Promise<void>;
  /** 제한 시간이 지나 끊는다 */
  timeOut: () => Promise<void>;
}[];

function CaptureEditor({ onEditor }: { onEditor: (editor: Editor) => void }) {
  const context = useEditorContext();
  onEditor(context.editor!);
  return null;
}

function ImageButton() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button onClick={() => setIsOpen(true)}>이미지</button>
      <ImageUploadDialogAction
        editor={editor}
        open={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  );
}

const post = {
  postId: 1,
  title: '제목',
  content: body,
  categoryId: null,
  seriesId: null,
  tagIds: [],
  slug: 'post',
  excerpt: '',
  metaTitle: '',
  thumbnailUrl: null,
  status: 'draft' as const,
  publishedAt: null,
};
const open = (overrides: Partial<typeof post> = {}) =>
  act(() => store().initializePost({ ...post, ...overrides }));

const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 5)));

/** 본문에서 글자가 시작하는 자리 */
function posOf(text: string) {
  let found = -1;
  editor.state.doc.descendants((node, pos) => {
    if (node.isText && node.text?.includes(text)) {
      found = pos + node.text.indexOf(text);
    }
  });
  return found;
}

async function paste(files: File[], at = posOf('앞 글') + 3) {
  act(() => void editor.commands.setTextSelection(at));
  fireEvent.paste(editor.view.dom, {
    clipboardData: { files, getData: () => '', items: [] },
  });
  await settle();
}

const savedContent = () => vi.mocked(savePost).mock.lastCall![0].content;
/** 본문의 블록을 차례대로 짧게 적는다 */
const outline = () =>
  editor.state.doc.children.map((node) => node.textContent || node.type.name);

beforeEach(() => {
  photos = stubPhotos();
  requests = [];
  Element.prototype.scrollIntoView = vi.fn();
  // jsdom에 없어 편집기가 커서로 화면을 옮길 때 실패한다
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  push.mockReset();
  vi.mocked(toast.error).mockReset();
  vi.mocked(toast.warning).mockReset();
  vi.mocked(savePost)
    .mockReset()
    .mockImplementation(async ({ postId, intent }) => ({
      success: true,
      postId: postId ?? 1,
      status: intent === 'publish' ? 'published' : 'draft',
      publishedAt: null,
    }));
  vi.mocked(sendPhoto)
    .mockReset()
    .mockImplementation(
      (file, postId) =>
        new Promise((resolve, reject) => {
          const answer = async (value: Parameters<typeof resolve>[0]) => {
            resolve(value);
            await settle();
          };
          requests.push({
            name: file.name,
            succeed: () => answer({ url: url(file.name), postId: postId ?? 1 }),
            fail: (error = '업로드에 실패했습니다') => answer({ error }),
            timeOut: async () => {
              reject(new DOMException('aborted', 'AbortError'));
              await settle();
            },
          });
        })
    );
  store().reset();
  render(
    <EditorProvider>
      <CaptureEditor onEditor={(current) => (editor = current)} />
      <WysiwygEditorAction />
      <SaveStatusAction />
      <PublishAction />
      <AutoSaveProvider />
      <ImageButton />
    </EditorProvider>
  );
  open();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('사진을 넣으면', () => {
  it('붙여넣은 사진을 바로 보여 주고, 다 올라가면 같은 자리에서 새 주소로 바꾼다', async () => {
    await paste([photoFile('a.png')]);
    const figure = () => editor.view.dom.querySelector('figure')!;
    expect(figure().querySelector('img')).toHaveAttribute(
      'src',
      expect.stringMatching(/^blob:/)
    );
    expect(within(figure()).getByRole('status')).toHaveTextContent('올리는 중');
    expect(outline()).toEqual(['앞 글', 'image', '뒷글']);

    const before = figure();
    await requests[0].succeed();
    expect(figure()).toBe(before);
    expect(figure().querySelector('img')).toHaveAttribute('src', url('a.png'));
    expect(within(figure()).getByRole('status')).toHaveTextContent(
      '올렸습니다'
    );
    expect(store().content).toContain(`src="${url('a.png')}"`);
    expect(photos.live.size).toBe(0);
    await act(() => new Promise((resolve) => setTimeout(resolve, 1050)));
    expect(within(figure()).queryByRole('status')).not.toBeInTheDocument();
  });

  it('여러 장은 처음부터 묶음으로 보이고 한 장씩 올리며, 묶음에 크기를 저장한다', async () => {
    await paste(['a.png', 'tall.png', 'c.png'].map((n) => photoFile(n)));
    const labels = () =>
      within(editor.view.dom)
        .getAllByRole('status')
        .map((el) => el.textContent);
    expect(labels()).toEqual(['올리는 중', '대기 중', '대기 중']);
    expect(requests).toHaveLength(1);
    expect(screen.getByText('사진 올리는 중 1/3')).toBeInTheDocument();

    await requests[0].succeed();
    expect(labels()).toEqual(['올렸습니다', '올리는 중', '대기 중']);
    expect(screen.getByText('사진 올리는 중 2/3')).toBeInTheDocument();
    await requests[1].succeed();
    await requests[2].succeed();

    const saved = new DOMParser().parseFromString(store().content, 'text/html');
    expect(
      [...saved.querySelectorAll('[data-gallery] img')].map((img) =>
        ['src', 'width', 'height'].map((name) => img.getAttribute(name))
      )
    ).toEqual([
      [url('a.png'), '1600', '1200'],
      [url('tall.png'), '800', '1600'],
      [url('c.png'), '1600', '1200'],
    ]);
    expect(store().content).not.toContain('upload-id');
  });

  it('"이미지" 버튼도 파일을 고르면 바로 본문에 넣는다', async () => {
    fireEvent.click(screen.getByRole('button', { name: '이미지' }));
    const input = document.querySelector('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [photoFile('a.png')] } });
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(outline()).toContain('image');
    expect(requests).toHaveLength(1);
  });

  it('열 수 없는 사진과 10MB를 넘는 사진은 넣지 않고 알린다', async () => {
    await paste([photoFile('broken.heic', '')]);
    expect(toast.error).toHaveBeenCalledWith(
      '열 수 없는 사진이라 넣지 않았습니다. JPG나 PNG로 바꿔 주세요.'
    );
    const large = photoFile('large.png');
    Object.defineProperty(large, 'size', { value: 10 * 1024 * 1024 + 1 });
    await paste([large]);
    expect(toast.error).toHaveBeenCalledWith('1장이 10MB를 넘어 제외됐습니다');

    expect(outline()).toEqual(['앞 글', '뒷글']);
    expect(requests).toHaveLength(0);
    expect(photos.live.size).toBe(0);
  });

  it('미리보기를 그리지 못하면 같은 크기의 회색 칸을 보여 준다', async () => {
    await paste([photoFile('a.png')]);
    fireEvent.error(editor.view.dom.querySelector('figure img')!);
    const box = editor.view.dom.querySelector('figure .bg-muted');
    expect(box).toHaveStyle({ aspectRatio: '1600 / 1200', width: '100%' });
    expect(screen.getByText('올리는 중')).toBeInTheDocument();
  });

  it('크기를 읽는 사이 이어 쓰거나 앞을 고쳐도 붙여넣은 자리에 들어간다', async () => {
    const release = photos.holdImages();
    await paste([photoFile('a.png')]);
    act(() => {
      editor.commands.insertContentAt(0, '<p>새 문단</p>');
      editor.commands.insertContentAt(posOf('뒷글') + 2, ' 이어 씀');
    });
    release();
    await settle();
    expect(outline()).toEqual(['새 문단', '앞 글', 'image', '뒷글 이어 씀']);
  });
});

describe('감싼 글의 끝에 넣으면', () => {
  it.each([
    ['인용문', '<blockquote><p>앞 글</p></blockquote>', 'blockquote'],
    [
      '목록의 마지막 항목',
      '<ul><li><p>항목</p></li><li><p>앞 글</p></li></ul>',
      'listItem',
    ],
    [
      '표 칸',
      '<table><tbody><tr><td><p>앞 글</p></td><td><p>옆</p></td></tr></tbody></table>',
      'tableCell',
    ],
  ])('%s 안에서 이어 쓴다', async (_, html, wrapper) => {
    open({ content: `${html}<p>뒷글</p>` });
    await paste([photoFile('a.png')]);
    act(() => void editor.commands.insertContent('이어 쓴 글'));
    const { $from } = editor.state.selection;
    expect($from.parent.textContent).toBe('이어 쓴 글');
    expect($from.node(-1).type.name).toBe(wrapper);
    expect($from.node(-1).textContent).toBe('앞 글이어 쓴 글');
  });
});

describe('끌어 놓으면', () => {
  const drop = async (pos: number) => {
    act(() => void editor.commands.setTextSelection(1));
    vi.spyOn(editor.view, 'posAtCoords').mockReturnValue({ pos, inside: -1 });
    fireEvent.drop(editor.view.dom, {
      dataTransfer: { files: [photoFile('a.png')], getData: () => '' },
    });
    await settle();
  };

  it('커서가 있던 자리가 아니라 놓은 자리에 들어간다', async () => {
    await drop(posOf('뒷글') + 2);
    expect(outline().slice(0, 3)).toEqual(['앞 글', '뒷글', 'image']);
  });

  it('글 중간에 놓으면 문단을 쪼개지 않는다', async () => {
    open({ content: '<p>하나둘셋넷다섯</p><p>끝</p>' });
    await drop(posOf('하나') + 6);
    expect(outline()).toEqual(['하나둘셋넷다섯', 'image', '끝']);
  });
});

describe('되돌리기', () => {
  const history = async (command: 'undo' | 'redo') => {
    act(() => void editor.commands[command]());
    await settle();
  };

  it('다 올라간 뒤 되돌리면 올리는 중이 남지 않고, 다시 실행하면 사진이 돌아온다', async () => {
    await paste([photoFile('a.png')]);
    // 편집기는 0.5초 안에 이어진 변경을 하나로 묶어 되돌린다. 실제 업로드는 그보다 오래 걸린다
    await act(() => new Promise((resolve) => setTimeout(resolve, 550)));
    await requests[0].succeed();
    await history('undo');
    expect(outline()).toEqual(['앞 글', '뒷글']);
    expect(screen.queryByText(/올리는 중/)).not.toBeInTheDocument();
    expect(store().content).toBe(body);

    await history('redo');
    expect(store().content).toContain(url('a.png'));
    expect(editor.view.dom.querySelector('figure img')).toHaveAttribute(
      'src',
      url('a.png')
    );
  });

  it('차례가 오기 전에 지운 사진은 올리지 않고, 되돌리면 다시 시도할 수 있다', async () => {
    await paste([photoFile('a.png')]);
    await paste([photoFile('b.png')], posOf('뒷글') + 2);
    await history('undo');
    await requests[0].succeed();
    expect(requests.map((r) => r.name)).toEqual(['a.png']);
    expect(screen.queryByText(/못 올린 사진/)).not.toBeInTheDocument();

    await history('redo');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await settle();
    await requests[1].succeed();
    expect(store().content).toContain(url('b.png'));
  });

  it('올리는 중에 잘라내 옮겨도 이어서 올라간다', async () => {
    await paste([photoFile('a.png')]);
    let pos = -1;
    editor.state.doc.descendants((node, at) => {
      if (node.type.name === 'image') pos = at;
    });
    act(() => void editor.commands.setNodeSelection(pos));
    const { dom } = editor.view.serializeForClipboard(
      editor.state.selection.content()
    );
    act(() => {
      editor.commands.deleteSelection();
      editor.commands.setTextSelection(posOf('뒷글') + 2);
      editor.view.pasteHTML(
        dom.innerHTML,
        new Event('paste') as ClipboardEvent
      );
    });
    await requests[0].succeed();
    expect(outline().slice(0, 3)).toEqual(['앞 글', '뒷글', 'image']);
    expect(store().content).toContain(url('a.png'));
  });
});

describe('올리지 못하면', () => {
  it('제자리에 남아 다시 올리거나 지울 수 있다', async () => {
    await paste([photoFile('a.png')]);
    await requests[0].fail();
    expect(screen.getByRole('alert')).toHaveTextContent('올리지 못했습니다');
    expect(selectHasUnsaved(store())).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '못 올린 사진 1장' }));
    expect(
      vi.mocked(Element.prototype.scrollIntoView).mock.contexts.at(-1)
    ).toBe(editor.view.dom.querySelector('[data-photo-id]'));

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await settle();
    await requests[1].fail('인증이 필요합니다');
    expect(toast.error).toHaveBeenCalledWith('인증이 필요합니다');

    fireEvent.click(screen.getByRole('button', { name: '지우기' }));
    await settle();
    expect(outline()).toEqual(['앞 글', '뒷글']);
    expect(screen.queryByText(/못 올린 사진/)).not.toBeInTheDocument();
  });

  it.each(['다시 시도', '지우기'])(
    '"%s"를 누른 뒤 이어서 쓸 수 있다',
    async (name) => {
      await paste([photoFile('a.png')]);
      await requests[0].fail();
      const failedButton = screen.getByRole('button', {
        name: '못 올린 사진 1장',
      });
      failedButton.focus();
      fireEvent.click(failedButton);
      expect(screen.getByRole('button', { name: '다시 시도' })).toHaveFocus();

      const button = screen.getByRole('button', { name });
      button.focus();
      fireEvent.click(button);
      await settle();
      expect(editor.view.dom).toHaveFocus();
    }
  );

  it('답이 없어 끊으면 뒤의 사진을 기다리지 않고 저장한다', async () => {
    await paste(['a.png', 'b.png', 'c.png'].map((n) => photoFile(n)));
    let saving!: Promise<unknown>;
    act(() => void (saving = store().submitPost('save')));
    await requests[0].timeOut();
    await act(async () => void (await saving));
    expect(requests).toHaveLength(1);
    expect(savedContent()).toBe(body);
    expect(
      screen.getByRole('button', { name: '못 올린 사진 3장' })
    ).toBeInTheDocument();
  });

  it('묶음에서는 그 사진만 남고, 저장하면 그 사진만 빠진다', async () => {
    await paste(['a.png', 'b.png', 'c.png'].map((n) => photoFile(n)));
    await requests[0].succeed();
    await requests[1].fail();
    await requests[2].succeed();
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    await act(() => store().submitPost('save'));
    expect(savedContent()).toContain(url('a.png'));
    expect(savedContent()).toContain(url('c.png'));
    expect(savedContent().match(/<img/g)).toHaveLength(2);
    // 저장한 뒤에도 못 올린 사진은 화면에만 있다. 나갈 때 묻는다
    expect(selectHasUnsaved(store())).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: '지우기' }));
    await settle();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(editor.view.dom.querySelectorAll('figure')).toHaveLength(2);
  });

  // iPhone은 두 번째 두드림도 detail이 1이다
  it.each([2, 1])(
    '묶음에서 "지우기"를 두 번 눌러도(두 번째 detail %i) 다음 사진은 남는다',
    async (detail) => {
      await paste(['a.png', 'b.png', 'c.png'].map((n) => photoFile(n)));
      for (const i of [0, 1, 2]) await requests[i].fail();
      await act(() => new Promise((resolve) => setTimeout(resolve, 450)));
      const removeButton = () =>
        screen.getAllByRole('button', { name: '지우기' })[0];
      fireEvent.click(removeButton(), { detail: 1 });
      await settle();
      fireEvent.click(removeButton(), { detail });
      await settle();
      expect(editor.view.dom.querySelectorAll('figure')).toHaveLength(2);
    }
  );

  it('따로 넣은 사진이 붙어 있어도 "지우기"를 두 번 두드리면 한 장만 지워진다', async () => {
    for (const [i, name] of ['a.png', 'b.png', 'c.png'].entries()) {
      await paste([photoFile(name)]);
      await requests[i].fail();
    }
    expect(outline()).toEqual(['앞 글', 'image', 'image', 'image', '뒷글']);
    await act(() => new Promise((resolve) => setTimeout(resolve, 450)));
    const press = async (detail: number) => {
      fireEvent.click(screen.getAllByRole('button', { name: '지우기' })[0], {
        detail,
      });
      await settle();
    };
    // 아래 사진의 버튼은 새로 뜨지 않고 그 자리로 올라온다
    await press(1);
    await press(1);
    expect(editor.view.dom.querySelectorAll('figure')).toHaveLength(2);
    // 키보드는 거르지 않는다
    await press(0);
    expect(editor.view.dom.querySelectorAll('figure')).toHaveLength(1);
    await act(() => new Promise((resolve) => setTimeout(resolve, 450)));
    await press(1);
    expect(editor.view.dom.querySelectorAll('figure')).toHaveLength(0);
  });

  it.each(['다시 시도', '지우기'])(
    '묶음을 고른 채 "%s"를 누르고 이어 써도 묶음이 남는다',
    async (name) => {
      await paste(['a.png', 'b.png', 'c.png'].map((n) => photoFile(n)));
      for (const i of [0, 1, 2]) await requests[i].fail();
      act(() => void editor.commands.setNodeSelection(5));
      expect(editor.isActive('gallery')).toBe(true);
      fireEvent.click(screen.getAllByRole('button', { name })[0]);
      await settle();
      const { state, view } = editor;
      act(() => view.dispatch(state.tr.insertText('이어 쓴 글')));
      expect(outline()).toEqual(['앞 글', 'gallery', '이어 쓴 글뒷글']);
    }
  );

  it('공개된 글의 "완료"는 저장만 하고 글 화면으로 옮기지 않는다', async () => {
    open({ status: 'published' as 'draft' });
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 1,
      status: 'published',
      publishedAt: null,
    });
    await paste([photoFile('a.png')]);
    await requests[0].fail();
    fireEvent.click(screen.getByRole('button', { name: '완료' }));
    await settle();
    expect(savedContent()).not.toContain('<img');
    expect(push).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(
      expect.stringContaining('올리지 못한 사진 1장을 빼고 저장했습니다')
    );
  });
});

describe('임시 주소는 저장되지 않는다', () => {
  const assertClean = () => {
    for (const [input] of vi.mocked(savePost).mock.calls) {
      expect(input.content).not.toMatch(/blob:|upload-id|data-image-uploading/);
    }
  };

  it('올리는 중에 저장하면 까닭을 알리고, 다 올린 뒤 사진까지 저장한다', async () => {
    await paste(['a.png', 'b.png'].map((n) => photoFile(n)));
    expect(store().content).not.toContain('blob:');
    let saving!: Promise<unknown>;
    act(() => void (saving = store().submitPost('save')));
    expect(screen.getByText('사진 올린 뒤 저장 1/2')).toBeInTheDocument();
    await requests[0].succeed();
    expect(savePost).not.toHaveBeenCalled();
    await requests[1].succeed();
    await act(async () => void (await saving));

    expect(savePost).toHaveBeenCalledTimes(1);
    expect(savedContent()).toContain(url('a.png'));
    expect(savedContent()).toContain(url('b.png'));
    assertClean();
  });

  it('실패한 사진이 있을 때 자동 저장해도 들어가지 않는다', async () => {
    await paste([photoFile('a.png')]);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await requests[0].fail();
    act(() => void editor.commands.insertContentAt(0, '<p>더 씀</p>'));
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(savePost).toHaveBeenCalledTimes(1);
    expect(savedContent()).toBe(`<p>더 씀</p>${body}`);
  });

  it('올리는 중에 발행하면 기다린다고 알리고 사진까지 발행한다', async () => {
    await paste(['a.png', 'b.png'].map((n) => photoFile(n)));
    fireEvent.click(screen.getByRole('button', { name: '발행' }));
    const dialog = screen.getByRole('dialog', { name: '지금 발행할까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '발행' }));
    expect(dialog).toHaveAccessibleDescription(
      '사진을 모두 올린 뒤 발행합니다. (1/2)'
    );
    expect(
      within(dialog).getByRole('button', { name: '발행 중' })
    ).toBeDisabled();

    await requests[0].succeed();
    await requests[1].succeed();
    expect(vi.mocked(savePost).mock.lastCall![0].intent).toBe('publish');
    expect(savedContent()).toContain(url('b.png'));
    assertClean();
    expect(push).toHaveBeenCalledWith('/posts/post');
  });

  it('발행을 기다리는 사이 실패하면 멈추고, 다시 확인하면 그 사진을 빼고 발행한다', async () => {
    await paste([photoFile('a.png')]);
    fireEvent.click(screen.getByRole('button', { name: '발행' }));
    const dialog = screen.getByRole('dialog', { name: '지금 발행할까요?' });
    const confirm = () =>
      fireEvent.click(within(dialog).getByRole('button', { name: '발행' }));
    confirm();
    await requests[0].fail();
    expect(savePost).not.toHaveBeenCalled();
    expect(dialog).toHaveAccessibleDescription(
      '발행하면 블로그에 바로 공개됩니다. 올리지 못한 사진 1장은 빠집니다.'
    );

    confirm();
    await settle();
    expect(savedContent()).toBe(body);
    expect(push).toHaveBeenCalledWith('/posts/post');
  });
});

describe('다른 글을 열면', () => {
  it('올리던 사진이 새 글에 들어가지 않고 임시 주소를 해제한다', async () => {
    await paste(['a.png', 'b.png'].map((n) => photoFile(n)));
    open({ postId: 2, content: '<p>다른 글</p>' });
    expect(photos.live.size).toBe(0);
    await requests[0].succeed();
    expect(requests).toHaveLength(1);
    expect(store().content).toBe('<p>다른 글</p>');
    expect(editor.getHTML()).toBe('<p>다른 글</p>');
  });

  it('크기를 읽는 사이에 열어도 들어가지 않는다', async () => {
    const release = photos.holdImages();
    await paste([photoFile('a.png')]);
    open({ postId: 2, content: '<p>다른 글</p>' });
    release();
    await settle();
    expect(editor.getHTML()).toBe('<p>다른 글</p>');
    expect(requests).toHaveLength(0);
    expect(photos.live.size).toBe(0);
  });
});
