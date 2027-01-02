import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getContentKey } from '@/lib/content-key';
import type { EnglishDraft } from '@/types';
import { editTranslationStatus } from '../_services/edit-translation-status';
import { removeTranslation } from '../_services/remove-translation';
import { savePost } from './_services/save-post';
import { saveTranslation } from './_services/save-translation';
import { selectIsDirty, selectLocale, useNewPostStore } from './_store';

vi.mock('./_services/save-post', () => ({ savePost: vi.fn() }));
vi.mock('./_services/save-translation', () => ({ saveTranslation: vi.fn() }));
vi.mock('./_utils/send-photo', () => ({ sendPhoto: vi.fn() }));
vi.mock('../_services/edit-translation-status', () => ({
  editTranslationStatus: vi.fn(),
}));
vi.mock('../_services/remove-translation', () => ({
  removeTranslation: vi.fn(),
}));

type Saved = Awaited<ReturnType<typeof saveTranslation>>;
const store = () => useNewPostStore.getState();
const sent = () =>
  vi.mocked(saveTranslation).mock.calls.map(([input]) => input);
const lost = new TypeError('Failed to fetch');

const english = {
  postId: 1,
  title: 'Title',
  content: '<p>Body</p>',
  categoryId: 3,
  seriesId: null,
  tagIds: [2],
  slug: 'post',
  excerpt: '',
  metaTitle: '',
  thumbnailUrl: null,
  status: 'draft' as const,
  publishedAt: null,
  english: { isSaved: true, seen: ['v1'] },
};
const saved = {
  success: true,
  postId: 1,
  slug: 'post',
  status: 'draft',
  publishedAt: null,
  seen: ['v2', 'k2'],
} satisfies Saved;
const theirs: EnglishDraft = {
  title: 'By Writer',
  content: '<p>Writer</p>',
  excerpt: 'Summary',
  metaTitle: '',
  tagIds: [2, 5],
  status: 'draft',
  publishedAt: null,
  updatedAt: new Date('2026-01-02T00:00:00Z'),
  seen: ['w1', 'wk'],
};
const conflicted = {
  success: false,
  error: '영어판이 다른 곳에서 바뀌어 저장하지 않았습니다',
  conflict: theirs,
} satisfies Saved;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

beforeEach(() => {
  vi.mocked(savePost).mockReset();
  vi.mocked(saveTranslation).mockReset().mockResolvedValue(saved);
  vi.mocked(editTranslationStatus).mockReset();
  vi.mocked(removeTranslation).mockReset();
  store().reset();
  store().initializePost(english);
});

describe('영어판 저장', () => {
  it('영어판은 영어판 저장만 부르고, 한국어판과 함께 쓰는 항목은 보내지 않는다', async () => {
    expect(selectLocale(store())).toBe('en');
    store().setTitle('New');
    expect(await store().submitPost('save')).toMatchObject({
      success: true,
      slug: 'post',
    });

    expect(savePost).not.toHaveBeenCalled();
    expect(sent()).toEqual([
      {
        postId: 1,
        title: 'New',
        content: '<p>Body</p>',
        excerpt: '',
        metaTitle: '',
        tagIds: [2],
        isSaved: true,
        seen: ['v1'],
        intent: 'save',
        isManual: false,
      },
    ]);
    expect(selectIsDirty(store())).toBe(false);
  });

  it('한국어판은 한국어판 저장만 부른다', async () => {
    vi.mocked(savePost).mockResolvedValue(saved);
    store().initializePost({ ...english, english: undefined });
    expect(selectLocale(store())).toBe('ko');
    await store().submitPost('save');

    expect(savePost).toHaveBeenCalledOnce();
    expect(saveTranslation).not.toHaveBeenCalled();
  });

  it('저장하면 서버가 준 표시로 바꾸고 다음부터 저장된 영어판으로 보낸다', async () => {
    store().initializePost({
      ...english,
      english: { isSaved: false, seen: [] },
    });
    await store().submitPost('save');
    await store().submitPost('publish');

    expect(sent().map(({ isSaved, seen }) => ({ isSaved, seen }))).toEqual([
      { isSaved: false, seen: [] },
      { isSaved: true, seen: ['v2', 'k2'] },
    ]);
  });

  it('답이 끊기면 보낸 내용을 아는 내용에 더해 다음 저장이 자기 글에 막히지 않게 한다', async () => {
    vi.mocked(saveTranslation).mockRejectedValueOnce(lost);
    store().setTitle('First');
    expect((await store().submitPost('save')).success).toBe(false);
    expect(store().saveStatus).toBe('error');

    store().setTitle('Second');
    await store().submitPost('save');

    expect(sent()[1].seen).toEqual([
      'v1',
      getContentKey({ ...english, title: 'First' }),
    ]);
  });

  it('답을 기다리는 사이 다시 열어도 보낸 내용으로 열고, 답이 오면 이어서 저장한다', async () => {
    const response = deferred<Saved>();
    vi.mocked(saveTranslation).mockReturnValueOnce(response.promise);
    store().setTitle('Sent');
    const saving = store().submitPost('save');
    await vi.waitFor(() => expect(saveTranslation).toHaveBeenCalled());

    store().reset();
    store().initializePost(english);
    expect(store().title).toBe('Sent');
    response.resolve(saved);
    await saving;

    expect(selectIsDirty(store())).toBe(false);
    expect(store().english).toMatchObject({ seen: ['v2', 'k2'] });
  });

  it('답을 기다리는 사이 다시 열 때 서버가 준 새 내용을 아는 것으로 세지 않는다', async () => {
    const answer = deferred<Saved>();
    vi.mocked(saveTranslation).mockReturnValueOnce(answer.promise);
    store().setTitle('Mine');
    const leaving = store().submitPost('save');
    await vi.waitFor(() => expect(saveTranslation).toHaveBeenCalled());

    // 그 사이 Writer가 고친 글이 내려오지만 화면에는 보낸 내용이 보인다
    store().initializePost({
      ...english,
      title: theirs.title,
      english: { isSaved: true, seen: theirs.seen },
    });
    expect(store().title).toBe('Mine');
    answer.resolve(conflicted);
    await leaving;
    await store().submitPost('save');

    expect(sent()[1].seen).toEqual([
      'v1',
      getContentKey({ ...english, title: 'Mine' }),
    ]);
  });

  it('같은 글의 한국어판을 열면 답을 기다리는 영어판의 내용을 넣지 않는다', async () => {
    const response = deferred<Saved>();
    vi.mocked(saveTranslation).mockReturnValueOnce(response.promise);
    const saving = store().submitPost('save');
    await vi.waitFor(() => expect(saveTranslation).toHaveBeenCalled());

    store().initializePost({ ...english, title: '제목', english: undefined });
    response.resolve(saved);
    await saving;

    expect(store()).toMatchObject({ title: '제목', english: null });
  });
});

describe('다른 곳에서 바뀐 영어판', () => {
  beforeEach(async () => {
    vi.mocked(saveTranslation).mockResolvedValueOnce(conflicted);
    store().setTitle('Mine');
    expect(await store().submitPost('publish')).toEqual({
      success: false,
      error: conflicted.error,
      isConflict: true,
    });
  });

  it('쓴 글을 그대로 두고 저장돼 있는 글을 보관한다', () => {
    expect(store()).toMatchObject({
      title: 'Mine',
      saveStatus: 'error',
      saveError: conflicted.error,
      english: { conflict: theirs, isConflictOpen: false },
    });
    expect(selectIsDirty(store())).toBe(true);

    store().openConflict();
    expect(store().english?.isConflictOpen).toBe(true);
    store().closeConflict();
    expect(store().english).toMatchObject({
      conflict: theirs,
      isConflictOpen: false,
    });
  });

  it('저장된 글을 열면 새로 연 것과 같아진다', async () => {
    const { openCount } = store();
    store().openSavedDraft();

    expect(store()).toMatchObject({
      postId: 1,
      slug: 'post',
      categoryId: 3,
      title: 'By Writer',
      content: '<p>Writer</p>',
      excerpt: 'Summary',
      tagIds: [2, 5],
      saveError: null,
      english: { isSaved: true, seen: ['w1', 'wk'], conflict: null },
    });
    expect(store().openCount).toBeGreaterThan(openCount);
    expect(selectIsDirty(store())).toBe(false);

    await store().submitPost('save');
    expect(sent()[1]).toMatchObject({ title: 'By Writer', seen: ['w1', 'wk'] });
  });

  it('내 글로 저장하면 발행을 눌렀더라도 저장만 한다', async () => {
    expect((await store().keepMyDraft()).success).toBe(true);

    expect(sent()[1]).toMatchObject({
      title: 'Mine',
      isSaved: true,
      seen: ['v1', 'w1', 'wk'],
      intent: 'save',
    });
    expect(store().english).toMatchObject({ conflict: null });
    expect(selectIsDirty(store())).toBe(false);
  });
});

describe('초안으로 되돌리기와 영어판 지우기', () => {
  const reverted = {
    success: true,
    status: 'draft',
    publishedAt: new Date(),
  } as const;

  it('되돌리면 상태만 바뀌고 쓰던 글이 남는다', async () => {
    store().initializePost({ ...english, status: 'published' });
    vi.mocked(editTranslationStatus).mockResolvedValue(reverted);
    store().setTitle('Mine');
    expect(await store().revertToDraft()).toEqual({ success: true });

    expect(editTranslationStatus).toHaveBeenCalledWith(1, 'draft');
    expect(store()).toMatchObject({
      title: 'Mine',
      status: 'draft',
      saveStatus: 'idle',
    });
    expect(selectIsDirty(store())).toBe(true);
    expect(store().english?.seen).toEqual(['v1']);
  });

  it('저장하는 중에는 되돌리거나 지우지 않고, 되돌리는 중에는 저장하지 않는다', async () => {
    const saving = deferred<Saved>();
    vi.mocked(saveTranslation).mockReturnValueOnce(saving.promise);
    const save = store().submitPost('save');
    const busy = { success: false, error: '이미 저장 중입니다' };
    expect(await store().revertToDraft()).toEqual(busy);
    expect(await store().removeEnglish()).toEqual(busy);
    saving.resolve(saved);
    await save;

    const reverting = deferred<typeof reverted>();
    vi.mocked(editTranslationStatus).mockReturnValueOnce(reverting.promise);
    const revert = store().revertToDraft();
    expect(await store().submitPost('save')).toEqual(busy);
    reverting.resolve(reverted);
    await revert;
    expect(store().saveStatus).toBe('saved');
    expect(saveTranslation).toHaveBeenCalledOnce();
  });

  it('지우면 저장하지 않은 내용으로 세지 않아 다시 저장되지 않는다', async () => {
    vi.mocked(removeTranslation).mockResolvedValue({ success: true });
    store().setTitle('Mine');
    expect(await store().removeEnglish()).toEqual({ success: true });

    expect(selectIsDirty(store())).toBe(false);
    expect(store().english).toMatchObject({ isSaved: false, seen: [] });
  });

  it('지울 때 이 화면이 아는 표시를 보내고, 다른 곳에서 바뀌었으면 저장 줄에서 고르게 한다', async () => {
    vi.mocked(removeTranslation).mockResolvedValue({
      success: false,
      error: '영어판이 다른 곳에서 바뀌어 지우지 않았습니다',
      conflict: theirs,
    });
    expect((await store().removeEnglish()).success).toBe(false);

    expect(removeTranslation).toHaveBeenCalledWith(1, ['v1']);
    expect(store()).toMatchObject({
      saveError: '영어판이 다른 곳에서 바뀌어 지우지 않았습니다',
      english: { isSaved: true, conflict: theirs },
    });
  });

  it('거절되거나 답이 끊기면 그대로 두고 까닭을 돌려준다', async () => {
    const rejected = { success: false, error: '삭제에 실패했습니다' } as const;
    vi.mocked(removeTranslation).mockResolvedValue(rejected);
    store().setTitle('Mine');
    expect(await store().removeEnglish()).toEqual(rejected);
    expect(selectIsDirty(store())).toBe(true);

    vi.mocked(editTranslationStatus).mockRejectedValue(lost);
    expect(await store().revertToDraft()).toEqual({
      success: false,
      error:
        '응답을 받지 못했습니다. 바뀌었을 수 있으니 새로 고침해 확인해 주세요',
    });
    expect(store()).toMatchObject({ status: 'draft', saveStatus: 'idle' });
  });
});
