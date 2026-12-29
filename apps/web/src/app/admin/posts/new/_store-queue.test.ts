import { beforeEach, expect, it, vi } from 'vitest';
import { uploadImage } from './_services/upload-image';
import { useNewPostStore } from './_store';

const chunk = vi.hoisted(() => {
  let load!: () => void;
  const loaded = new Promise<void>((resolve) => (load = resolve));
  return { loaded, load };
});
vi.mock('./_services/save-post', async () => {
  await chunk.loaded;
  return { savePost: vi.fn() };
});
vi.mock('./_services/upload-image', () => ({ uploadImage: vi.fn() }));

const store = () => useNewPostStore.getState();
const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(() => store().reset());

it('저장 코드를 받는 사이 새 글로 옮겨도 새 글의 업로드가 겹쳐 나가지 않는다', async () => {
  let finishFirst!: (value: { url: string; postId: number }) => void;
  vi.mocked(uploadImage)
    .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
    .mockResolvedValue({ url: 'b', postId: 7 });
  const upload = () =>
    store().runEdit((isCurrent) =>
      store().uploadPhoto(new File(['x'], 'a.png'), 'content', isCurrent)
    );

  store().setTitle('앞 글');
  store().setContent('<p>본문</p>');
  const save = store().submitPost('save');
  store().reset();
  const first = upload();
  await flush();
  chunk.load();
  await save;
  const second = upload();
  await flush();
  expect(uploadImage).toHaveBeenCalledTimes(1);

  finishFirst({ url: 'a', postId: 7 });
  await Promise.all([first, second]);
  expect(vi.mocked(uploadImage).mock.calls.map((call) => call[1])).toEqual([
    null,
    7,
  ]);
});
