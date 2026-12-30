import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { savePost } from './_services/save-post';
import { uploadImage } from './_services/upload-image';
import { selectHasUnsaved, selectIsDirty, useNewPostStore } from './_store';

vi.mock('./_services/save-post', () => ({
  savePost: vi.fn(),
}));
vi.mock('./_services/upload-image', () => ({
  uploadImage: vi.fn(),
}));

const store = () => useNewPostStore.getState();

/** 편집 화면에서 연 다른 글 */
const otherPost = {
  postId: 7,
  title: '다른 글',
  content: '<p>다른 본문</p>',
  categoryId: null,
  seriesId: null,
  tagIds: [],
  slug: 'other',
  excerpt: '',
  metaTitle: '',
  thumbnailUrl: null,
  status: 'published' as const,
  publishedAt: null,
};

/** 원할 때 답을 줄 수 있는 요청 */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useNewPostStore dirty 추적', () => {
  beforeEach(() => {
    useNewPostStore.getState().reset();
  });

  it('초기 상태는 dirty가 아니다', () => {
    expect(selectIsDirty(useNewPostStore.getState())).toBe(false);
  });

  it('사용자 편집 setter는 dirty로 만든다', () => {
    const s = useNewPostStore.getState();
    s.setTitle('제목');
    expect(selectIsDirty(useNewPostStore.getState())).toBe(true);
  });

  it.each([
    [
      'setContent',
      (s: ReturnType<typeof useNewPostStore.getState>) =>
        s.setContent('<p>a</p>'),
    ],
    [
      'setCategoryId',
      (s: ReturnType<typeof useNewPostStore.getState>) => s.setCategoryId(1),
    ],
    [
      'setSeriesId',
      (s: ReturnType<typeof useNewPostStore.getState>) => s.setSeriesId(1),
    ],
    [
      'setTagIds',
      (s: ReturnType<typeof useNewPostStore.getState>) => s.setTagIds([1]),
    ],
    [
      'setSlug',
      (s: ReturnType<typeof useNewPostStore.getState>) => s.setSlug('x'),
    ],
    [
      'setExcerpt',
      (s: ReturnType<typeof useNewPostStore.getState>) => s.setExcerpt('x'),
    ],
    [
      'setMetaTitle',
      (s: ReturnType<typeof useNewPostStore.getState>) => s.setMetaTitle('x'),
    ],
    [
      'setThumbnailUrl',
      (s: ReturnType<typeof useNewPostStore.getState>) =>
        s.setThumbnailUrl('u'),
    ],
  ])('%s 호출은 changeCount를 1 올린다', (_name, call) => {
    const before = useNewPostStore.getState().changeCount;
    call(useNewPostStore.getState());
    expect(useNewPostStore.getState().changeCount).toBe(before + 1);
  });

  it.each([
    [
      'setPostId',
      (s: ReturnType<typeof useNewPostStore.getState>) => s.setPostId(1),
    ],
    [
      'setStatus',
      (s: ReturnType<typeof useNewPostStore.getState>) =>
        s.setStatus('published'),
    ],
    [
      'setPublishedAt',
      (s: ReturnType<typeof useNewPostStore.getState>) =>
        s.setPublishedAt(new Date()),
    ],
    [
      'setSaveStatus',
      (s: ReturnType<typeof useNewPostStore.getState>) =>
        s.setSaveStatus('saving'),
    ],
    [
      'setLastSavedAt',
      (s: ReturnType<typeof useNewPostStore.getState>) =>
        s.setLastSavedAt(new Date()),
    ],
    [
      'setIsGeneratingExcerpt',
      (s: ReturnType<typeof useNewPostStore.getState>) =>
        s.setIsGeneratingExcerpt(true),
    ],
  ])('%s 호출은 changeCount를 올리지 않는다', (_name, call) => {
    const before = useNewPostStore.getState().changeCount;
    call(useNewPostStore.getState());
    expect(useNewPostStore.getState().changeCount).toBe(before);
  });

  it('initializePost 직후는 dirty가 아니다', () => {
    useNewPostStore.getState().setTitle('편집 중');
    useNewPostStore.getState().initializePost({
      postId: 1,
      title: '글',
      content: '<p>본문</p>',
      categoryId: null,
      seriesId: null,
      tagIds: [],
      slug: 'post',
      excerpt: '',
      metaTitle: '',
      thumbnailUrl: null,
      status: 'published',
      publishedAt: new Date('2026-01-01'),
    });
    expect(selectIsDirty(useNewPostStore.getState())).toBe(false);
  });

  it('reset 이후는 dirty가 아니다', () => {
    useNewPostStore.getState().setTitle('편집 중');
    useNewPostStore.getState().reset();
    expect(selectIsDirty(useNewPostStore.getState())).toBe(false);
  });

  it('스토어에 mode·contentFormat 필드가 없다', () => {
    const state = useNewPostStore.getState() as Record<string, unknown>;
    expect('mode' in state).toBe(false);
    expect('contentFormat' in state).toBe(false);
    expect('setMode' in state).toBe(false);
    expect('setContentFormat' in state).toBe(false);
  });
});

describe('useNewPostStore.submitPost', () => {
  beforeEach(() => {
    useNewPostStore.getState().reset();
    vi.mocked(savePost).mockReset();
  });

  it('성공 시 서버가 돌려준 status·publishedAt·postId를 스토어에 반영하고 dirty를 해제한다', async () => {
    const publishedAt = new Date('2026-08-19T10:00:00Z');
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 42,
      status: 'published',
      publishedAt,
    });
    const s = useNewPostStore.getState();
    s.setTitle('제목');
    s.setContent('<p>본문</p>');
    expect(selectIsDirty(useNewPostStore.getState())).toBe(true);

    const result = await useNewPostStore.getState().submitPost('publish');

    expect(result.success).toBe(true);
    const after = useNewPostStore.getState();
    expect(after.postId).toBe(42);
    expect(after.status).toBe('published');
    expect(after.publishedAt).toEqual(publishedAt);
    expect(after.saveStatus).toBe('saved');
    expect(selectIsDirty(after)).toBe(false);
  });

  it('저장 중에 추가 편집이 있었으면 저장 성공 후에도 dirty가 유지된다', async () => {
    let resolveSave: (
      v: Awaited<ReturnType<typeof savePost>>
    ) => void = () => {};
    vi.mocked(savePost).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        })
    );
    const s = useNewPostStore.getState();
    s.setTitle('제목');
    s.setContent('<p>본문</p>');

    const pending = useNewPostStore.getState().submitPost('save');
    // submitPost 내부는 'use server' 파일의 동적 import(DATABASE_URL 크래시 회피용)를
    // 거친 뒤에야 savePost를 호출한다 — 즉 최소 1 microtask tick 이후다.
    // savePost가 실제로 호출된(=resolveSave가 교체된) 시점까지 기다린 뒤 중간 편집을 넣는다.
    await vi.waitFor(() => expect(savePost).toHaveBeenCalled());
    useNewPostStore.getState().setTitle('저장 중 수정');
    resolveSave({
      success: true,
      postId: 1,
      status: 'draft',
      publishedAt: null,
    });
    await pending;

    expect(selectIsDirty(useNewPostStore.getState())).toBe(true);
  });

  it.each([
    ['draft', 'save', 'published', 'published'],
    ['published', 'save', 'draft', 'draft'],
    ['published', 'save', 'published', null],
    ['draft', 'publish', 'published', null],
  ] as const)(
    '%s로 알던 글에 %s를 보내 서버가 %s라고 답하면 달라진 상태는 %s이다',
    async (known, intent, status, changedStatus) => {
      store().initializePost({ ...otherPost, status: known });
      vi.mocked(savePost).mockResolvedValue({
        success: true,
        postId: 7,
        status,
        publishedAt: null,
      });

      expect(await store().submitPost(intent)).toMatchObject({
        status,
        changedStatus,
      });
      expect(store().status).toBe(status);
    }
  );

  it('화면이 아는 발행 상태를 서버로 보내지 않는다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 7,
      status: 'published',
      publishedAt: null,
    });
    store().initializePost(otherPost);
    await store().submitPost('save');
    const arg = vi.mocked(savePost).mock.calls[0][0];
    expect('status' in arg).toBe(false);
    expect(arg.intent).toBe('save');
  });

  it('publishedAt을 서버로 보내지 않는다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 1,
      status: 'draft',
      publishedAt: null,
    });
    useNewPostStore.getState().setTitle('제목');
    useNewPostStore.getState().setContent('<p>본문</p>');
    await useNewPostStore.getState().submitPost('save');
    const arg = vi.mocked(savePost).mock.calls[0][0];
    expect('publishedAt' in arg).toBe(false);
  });

  it('실패 시 saveStatus가 error가 되고 dirty는 유지된다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      success: false,
      error: '저장에 실패했습니다',
    });
    useNewPostStore.getState().setTitle('제목');
    useNewPostStore.getState().setContent('<p>본문</p>');
    const result = await useNewPostStore.getState().submitPost('save');
    expect(result.success).toBe(false);
    expect(useNewPostStore.getState().saveStatus).toBe('error');
    expect(selectIsDirty(useNewPostStore.getState())).toBe(true);
  });

  it('저장이 진행 중일 때 새로운 submitPost 호출은 서버로 나가지 않고 즉시 실패를 반환한다 (자동저장 vs 수동 발행 레이스 방지)', async () => {
    let resolveSave: (
      v: Awaited<ReturnType<typeof savePost>>
    ) => void = () => {};
    vi.mocked(savePost).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        })
    );
    const s = useNewPostStore.getState();
    s.setTitle('제목');
    s.setContent('<p>본문</p>');

    // 자동저장이 먼저 시작돼 아직 서버 응답을 기다리는 중이라고 가정한다.
    const firstCall = useNewPostStore.getState().submitPost('save');
    await vi.waitFor(() => expect(savePost).toHaveBeenCalledTimes(1));
    expect(useNewPostStore.getState().saveStatus).toBe('saving');

    // 그 사이 사용자가 "완료(발행)" 버튼을 누른다.
    const secondResult = await useNewPostStore.getState().submitPost('publish');

    expect(secondResult).toEqual({
      success: false,
      error: '이미 저장 중입니다',
    });
    // savePost는 첫 번째 호출 한 번만 나갔다 — 동시 INSERT/UPDATE 레이스가 없다.
    expect(savePost).toHaveBeenCalledTimes(1);

    resolveSave({
      success: true,
      postId: 1,
      status: 'draft',
      publishedAt: null,
    });
    await firstCall;
    expect(useNewPostStore.getState().saveStatus).toBe('saved');
  });
});

describe('useNewPostStore submitPost 중복 요청', () => {
  beforeEach(() => {
    useNewPostStore.getState().reset();
    vi.mocked(savePost).mockReset();
  });

  it('같은 순간에 두 번 불러도 서버에는 한 번만 저장한다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 1,
      status: 'published',
      publishedAt: new Date(),
    });
    useNewPostStore.getState().setTitle('제목');
    useNewPostStore.getState().setContent('<p>본문</p>');

    // 동적 import를 먼저 끝내 둔다 — 첫 로드가 겹치면 vitest가 mock 대신 원본을 읽는다
    await import('./_services/save-post');

    const { submitPost } = useNewPostStore.getState();
    await Promise.all([submitPost('publish'), submitPost('publish')]);

    expect(savePost).toHaveBeenCalledTimes(1);
  });
});

describe('useNewPostStore submitPost 예외', () => {
  beforeEach(() => {
    useNewPostStore.getState().reset();
    useNewPostStore.getState().setTitle('제목');
    useNewPostStore.getState().setContent('<p>본문</p>');
    vi.mocked(savePost).mockReset();
  });

  it('요청이 예외로 끝나면 실패를 돌려주고 잠금을 풀어 다시 저장할 수 있다', async () => {
    vi.mocked(savePost)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        success: true,
        postId: 1,
        status: 'draft',
        publishedAt: null,
      });

    const failed = await useNewPostStore.getState().submitPost('save');

    expect(failed).toEqual({
      success: false,
      error:
        '응답을 받지 못했습니다. 저장됐을 수 있으니 글 목록에서 확인해 주세요',
    });
    expect(useNewPostStore.getState().saveStatus).toBe('error');
    expect(useNewPostStore.getState().content).toBe('<p>본문</p>');
    expect(selectIsDirty(useNewPostStore.getState())).toBe(true);

    const retried = await useNewPostStore.getState().submitPost('save');
    expect(retried.success).toBe(true);
    expect(useNewPostStore.getState().saveStatus).toBe('saved');
  });
});

describe('useNewPostStore submitPost 자동 slug', () => {
  const lost = new TypeError('Failed to fetch');
  const rejected = { success: false, error: '저장에 실패했습니다' } as const;
  const sentSlugs = () => vi.mocked(savePost).mock.calls.map(([x]) => x.slug);
  const save = () => useNewPostStore.getState().submitPost('save');
  const advance = () => vi.setSystemTime(Date.now() + 30_000);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1_000);
    useNewPostStore.getState().reset();
    useNewPostStore.getState().setTitle('한글 제목');
    useNewPostStore.getState().setContent('<p>본문</p>');
    vi.mocked(savePost).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('응답을 받지 못하면 처음 보낸 slug를 다시 보내 글이 하나 더 생기지 않는다', async () => {
    vi.mocked(savePost).mockRejectedValue(lost);
    await save();
    advance();
    await save();

    expect(sentSlugs()).toEqual(['post-1000', 'post-1000']);
  });

  it('다시 보낸 요청을 서버가 거절해도 처음 slug를 버리지 않는다', async () => {
    vi.mocked(savePost).mockRejectedValueOnce(lost).mockResolvedValue(rejected);
    for (let i = 0; i < 3; i++) {
      await save();
      advance();
    }

    expect(sentSlugs()).toEqual(['post-1000', 'post-1000', 'post-1000']);
  });

  it('서버가 거절한 뒤 제목을 고치면 slug를 새 제목으로 다시 만든다', async () => {
    useNewPostStore.getState().setTitle('first title');
    vi.mocked(savePost).mockResolvedValue(rejected);
    await save();
    useNewPostStore.getState().setTitle('second title');
    await save();

    expect(sentSlugs()).toEqual(['first-title', 'second-title']);
  });

  it.each([
    ['제목', () => useNewPostStore.getState().setTitle('')],
    ['본문', () => useNewPostStore.getState().setContent('')],
  ])(
    '%s이 비어 저장될 수 없는 요청은 slug를 남기지 않는다',
    async (_, clear) => {
      clear();
      vi.mocked(savePost).mockRejectedValue(lost);
      await save();

      expect(useNewPostStore.getState().slug).toBe('');
    }
  );

  it.each([
    ['서버가 거절해도', () => vi.mocked(savePost).mockResolvedValue(rejected)],
    ['응답이 끊겨도', () => vi.mocked(savePost).mockRejectedValue(lost)],
  ])('직접 넣었거나 저장돼 있던 slug는 %s 바뀌지 않는다', async (_, fail) => {
    useNewPostStore.getState().setSlug('my-slug');
    fail();
    await save();

    expect(sentSlugs()).toEqual(['my-slug']);
    expect(useNewPostStore.getState().slug).toBe('my-slug');
  });

  it('사진을 먼저 올려 글 번호가 있는 새 글은 거절되면 slug를 비운다', async () => {
    useNewPostStore.getState().setPostId(5);
    useNewPostStore.getState().setTitle('first title');
    vi.mocked(savePost).mockResolvedValue(rejected);
    await save();
    useNewPostStore.getState().setTitle('second title');
    await save();

    expect(sentSlugs()).toEqual(['first-title', 'second-title']);
  });

  it.each([
    ['새 글', null],
    ['사진을 먼저 올린 새 글', 5],
  ])(
    '%s의 답을 기다리는 사이에 다른 글을 열었으면 거절당해도 slug를 비우지 않는다',
    async (_, postId) => {
      // slug가 같은 기존 글의 편집 화면을 연 경우
      if (postId) useNewPostStore.getState().setPostId(postId);
      useNewPostStore.getState().setTitle('same title');
      vi.mocked(savePost).mockImplementation(async () => {
        store().initializePost({ ...otherPost, slug: 'same-title' });
        return rejected;
      });
      await save();

      expect(useNewPostStore.getState().slug).toBe('same-title');
    }
  );

  // 시각으로 만든 slug는 post- 뒤에 13자리가 붙는다
  it.each(['save', 'publish'] as const)(
    '%s가 거절되면 시각으로 만든 slug를 남겨 글이 하나 더 생기지 않는다',
    async (intent) => {
      vi.setSystemTime(1_800_000_000_000);
      vi.mocked(savePost).mockResolvedValue(rejected);
      await useNewPostStore.getState().submitPost(intent);
      advance();
      await useNewPostStore.getState().submitPost(intent);

      expect(sentSlugs()).toEqual(['post-1800000000000', 'post-1800000000000']);
    }
  );

  it('발행이 거절돼도 영어 제목으로 만든 slug는 비운다', async () => {
    useNewPostStore.getState().setTitle('first title');
    vi.mocked(savePost).mockResolvedValue(rejected);
    await useNewPostStore.getState().submitPost('publish');

    expect(useNewPostStore.getState().slug).toBe('');
  });

  it('실패한 까닭을 남기고, 다음 저장을 시작하면 지운다', async () => {
    vi.mocked(savePost).mockResolvedValueOnce(rejected);
    await save();
    expect(store().saveError).toBe('저장에 실패했습니다');

    vi.mocked(savePost).mockRejectedValueOnce(lost);
    const saving = save();
    expect(store().saveError).toBeNull();
    await saving;
    expect(store().saveError).toMatch(/응답을 받지 못했습니다/);

    store().reset();
    expect(store().saveError).toBeNull();
  });

  it('요청 중에 slug를 직접 고치면 서버가 거절해도 그 값을 지킨다', async () => {
    vi.mocked(savePost).mockImplementation(async () => {
      useNewPostStore.getState().setSlug('typed');
      return rejected;
    });
    await save();

    expect(useNewPostStore.getState().slug).toBe('typed');
  });
});

describe('useNewPostStore 저장 중 다른 글을 열었을 때', () => {
  type Saved = Awaited<ReturnType<typeof savePost>>;
  const saved: Saved = {
    success: true,
    postId: 1,
    status: 'published',
    publishedAt: new Date('2026-01-01'),
  };

  beforeEach(() => {
    store().reset();
    vi.mocked(savePost).mockReset();
  });

  it.each([
    ['새 글 화면', () => store().reset()],
    ['다른 글의 편집 화면', () => store().initializePost(otherPost)],
  ])(
    '%s으로 옮기면 늦게 온 답을 버린다 (성공, 거절, 끊김)',
    async (_, open) => {
      const answers: ((d: ReturnType<typeof deferred<Saved>>) => void)[] = [
        (d) => d.resolve(saved),
        (d) => d.resolve({ success: false, error: '실패' }),
        (d) => d.reject(new TypeError('Failed to fetch')),
      ];
      for (const answer of answers) {
        store().initializePost({ ...otherPost, postId: 1, slug: 'first' });
        const response = deferred<Saved>();
        vi.mocked(savePost).mockReset().mockReturnValueOnce(response.promise);
        const pending = store().submitPost('publish');
        await vi.waitFor(() => expect(savePost).toHaveBeenCalled());

        open();
        store().setTitle('새로 쓰는 글');
        const before = store();
        answer(response);
        await pending;

        expect(store()).toBe(before);
      }
    }
  );

  it('늦게 온 답에 화면이 바뀌었다고 표시하고, 실패는 어느 글인지 알린다', async () => {
    store().setTitle('앞 글');
    store().setContent('<p>본문</p>');
    vi.mocked(savePost).mockImplementation(async () => {
      store().reset();
      return saved;
    });
    expect(await store().submitPost('publish')).toMatchObject({
      success: true,
      isCurrent: false,
    });

    store().setTitle('앞 글');
    store().setContent('<p>본문</p>');
    vi.mocked(savePost).mockImplementation(async () => {
      store().reset();
      return { success: false, error: '이유' };
    });
    expect(await store().submitPost('publish')).toEqual({
      success: false,
      error: '"앞 글" 글을 저장하지 못했습니다: 이유',
    });
  });

  describe('답이 오기 전에 같은 글을 다시 열면', () => {
    const old = {
      ...otherPost,
      postId: 1,
      slug: 'kept',
      status: 'draft' as const,
      content: '<p>옛 본문</p>',
    };
    /** 새 본문을 보내고 답이 오기 전에 나갔다가 다시 연다 */
    const saveAndReopen = async (edit = () => {}) => {
      const response = deferred<Saved>();
      vi.mocked(savePost).mockReturnValueOnce(response.promise);
      store().initializePost(old);
      store().setContent('<p>새 본문</p>');
      edit();
      const pending = store().submitPost('save');
      await vi.waitFor(() => expect(savePost).toHaveBeenCalledTimes(1));
      store().reset();
      store().initializePost(old);
      return { response, pending };
    };

    it('보낸 내용으로 열고, 답이 오면 저장된 것으로 센다', async () => {
      const { response, pending } = await saveAndReopen();
      expect(store().content).toBe('<p>새 본문</p>');
      expect(selectIsDirty(store())).toBe(true);

      response.resolve(saved);
      await pending;
      expect(selectIsDirty(store())).toBe(false);
      expect(store().status).toBe('published');

      store().reset();
      store().initializePost(old);
      expect(store().content).toBe('<p>옛 본문</p>');
    });

    it('이어 쓴 내용은 답이 와도 저장되지 않은 것으로 센다', async () => {
      const { response, pending } = await saveAndReopen();
      store().setContent('<p>새 본문!</p>');
      response.resolve(saved);
      await pending;

      expect(store().content).toBe('<p>새 본문!</p>');
      expect(selectIsDirty(store())).toBe(true);
    });

    it.each([
      [
        '거절',
        (d: ReturnType<typeof deferred<Saved>>) =>
          d.resolve({ success: false, error: '실패' }),
      ],
      [
        '끊김',
        (d: ReturnType<typeof deferred<Saved>>) =>
          d.reject(new TypeError('Failed to fetch')),
      ],
    ])('%s이면 저장되지 않은 것으로 남는다', async (_, answer) => {
      const { response, pending } = await saveAndReopen();
      answer(response);
      await pending;

      expect(store().content).toBe('<p>새 본문</p>');
      expect(selectIsDirty(store())).toBe(true);
    });

    it('다음 저장은 앞의 저장이 끝난 뒤에 보낸다', async () => {
      const { response, pending } = await saveAndReopen();
      vi.mocked(savePost).mockResolvedValueOnce(saved);
      store().setContent('<p>새 본문!</p>');
      const next = store().submitPost('save');
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(savePost).toHaveBeenCalledTimes(1);

      response.resolve(saved);
      await Promise.all([pending, next]);
      expect(vi.mocked(savePost).mock.calls[1][0].content).toBe(
        '<p>새 본문!</p>'
      );
      expect(selectIsDirty(store())).toBe(false);
    });

    it('사진도 앞의 저장이 끝난 뒤에 보낸다', async () => {
      const { response, pending } = await saveAndReopen();
      vi.mocked(uploadImage)
        .mockReset()
        .mockResolvedValue({ url: 'a', postId: 1 });
      const upload = store().uploadPhoto(
        new File(['x'], 'a.png'),
        'content',
        () => true
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(uploadImage).not.toHaveBeenCalled();

      response.resolve(saved);
      await Promise.all([pending, upload]);
      expect(uploadImage).toHaveBeenCalledTimes(1);
    });

    it('비워 둔 slug에 자동으로 만든 값은 옮기지 않는다', async () => {
      const { response, pending } = await saveAndReopen(() =>
        store().setSlug('')
      );
      expect(store().slug).toBe('kept');
      response.resolve({ success: false, error: '실패' });
      await pending;
    });
  });

  it('앞 글의 저장이 끝나지 않아도 새로 연 글을 저장할 수 있다', async () => {
    store().initializePost({ ...otherPost, postId: 1 });
    vi.mocked(savePost)
      .mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValueOnce({ ...saved, postId: 9 } as Saved);
    void store().submitPost('publish');
    await vi.waitFor(() => expect(savePost).toHaveBeenCalledTimes(1));

    store().reset();
    store().setTitle('새 글');
    store().setContent('<p>새 본문</p>');
    await store().submitPost('save');

    expect(vi.mocked(savePost).mock.calls[1][0]).toMatchObject({
      postId: null,
      title: '새 글',
    });
    expect(store().postId).toBe(9);
  });

  it('저장하는 동안 고친 slug는 저장이 끝나도 남는다', async () => {
    store().setTitle('title');
    store().setContent('<p>본문</p>');
    vi.mocked(savePost).mockImplementation(async () => {
      store().setSlug('typed');
      return saved;
    });
    await store().submitPost('save');

    expect(store().slug).toBe('typed');
    expect(selectIsDirty(store())).toBe(true);
  });
});

describe('useNewPostStore 사진·태그와 저장이 겹칠 때', () => {
  type Uploaded = Awaited<ReturnType<typeof uploadImage>>;
  const photo = new File(['x'], 'a.png', { type: 'image/png' });
  const upload = (type: 'thumbnail' | 'content' = 'content') =>
    store().runEdit(async (isCurrent) => {
      const result = await store().uploadPhoto(photo, type, isCurrent);
      if (result && 'url' in result) {
        store().setContent(`${store().content}<img src="${result.url}">`);
      }
      return result;
    });

  beforeEach(() => {
    store().reset();
    store().setTitle('제목');
    store().setContent('<p>본문</p>');
    vi.mocked(savePost).mockReset();
    vi.mocked(uploadImage).mockReset();
    vi.mocked(savePost).mockImplementation(async (input) => ({
      success: true,
      postId: input.postId ?? 100,
      status: 'draft',
      publishedAt: null,
    }));
    vi.mocked(uploadImage).mockImplementation(async (_, postId) => ({
      url: 'https://pub.example.com/a.png',
      postId: postId ?? 200,
    }));
  });

  it('새 글을 저장하는 중에 올린 사진은 저장이 만든 글에 붙는다', async () => {
    const response = deferred<Awaited<ReturnType<typeof savePost>>>();
    vi.mocked(savePost).mockReturnValueOnce(response.promise);
    const saving = store().submitPost('save');
    await vi.waitFor(() => expect(savePost).toHaveBeenCalled());
    const uploading = upload();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(uploadImage).not.toHaveBeenCalled();

    response.resolve({
      success: true,
      postId: 100,
      status: 'draft',
      publishedAt: null,
    });
    await Promise.all([saving, uploading]);

    expect(vi.mocked(uploadImage).mock.calls[0][1]).toBe(100);
    expect(store().postId).toBe(100);
    // 사진은 저장이 끝난 뒤 본문에 들어갔으므로 다음 저장에 남는다
    expect(selectIsDirty(store())).toBe(true);
  });

  it('사진을 올리는 중에 저장하면 업로드가 만든 글에 사진이 든 본문을 저장한다', async () => {
    const response = deferred<Uploaded>();
    vi.mocked(uploadImage).mockReturnValueOnce(response.promise);
    const uploading = upload();
    await vi.waitFor(() => expect(uploadImage).toHaveBeenCalled());
    const saving = store().submitPost('save');
    expect(store().saveStatus).toBe('saving');
    response.resolve({ url: 'https://pub.example.com/a.png', postId: 200 });
    await Promise.all([saving, uploading]);

    expect(savePost).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        postId: 200,
        content: '<p>본문</p><img src="https://pub.example.com/a.png">',
      })
    );
    expect(selectIsDirty(store())).toBe(false);
  });

  it('새 글에 사진 두 장을 동시에 올려도 초안을 하나만 만든다', async () => {
    await Promise.all([upload('thumbnail'), upload()]);

    expect(vi.mocked(uploadImage).mock.calls.map((call) => call[1])).toEqual([
      null,
      200,
    ]);
    expect(store().postId).toBe(200);
  });

  it('업로드가 실패하거나 끊겨도 저장이 이어진다', async () => {
    vi.mocked(uploadImage)
      .mockResolvedValueOnce({ error: '이유' })
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const uploads = Promise.all([upload(), upload()]);
    const saving = store().submitPost('save');

    expect(await uploads).toEqual([
      { error: '이유' },
      { error: '업로드에 실패했습니다' },
    ]);
    expect((await saving).success).toBe(true);
  });

  it('올리는 중에 다른 글을 열면 그 글에 번호도 사진도 넣지 않는다', async () => {
    const response = deferred<Uploaded>();
    vi.mocked(uploadImage).mockReturnValueOnce(response.promise);
    const uploading = upload();
    await vi.waitFor(() => expect(uploadImage).toHaveBeenCalled());
    store().reset();
    const before = store();
    response.resolve({ url: 'https://pub.example.com/a.png', postId: 200 });

    expect(await uploading).toBeNull();
    expect(store()).toBe(before);
  });

  it('올리기 전 사진을 줄이는 사이에 다른 글을 열어도 그 글에 올리지 않는다', async () => {
    const compressed = deferred<void>();
    const uploading = store().runEdit(async (isCurrent) => {
      await compressed.promise;
      return store().uploadPhoto(photo, 'content', isCurrent);
    });
    store().initializePost(otherPost);
    compressed.resolve();

    expect(await uploading).toBeNull();
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('첫 사진을 올리는 동안 건 저장이 거절돼도 slug를 새 제목으로 다시 만든다', async () => {
    store().setTitle('first title');
    vi.mocked(savePost).mockResolvedValueOnce({
      success: false,
      error: '이미 사용 중인 slug입니다',
    });
    const uploading = upload();
    await store().submitPost('save');
    await uploading;
    expect(store().postId).toBe(200);
    expect(store().slug).toBe('');

    store().setTitle('second title');
    await store().submitPost('save');
    expect(vi.mocked(savePost).mock.calls[1][0].slug).toBe('second-title');
  });

  it('답을 기다리는 사진·태그는 나가면 사라지는 내용으로 센다', async () => {
    store().initializePost(otherPost);
    const edit = deferred<void>();
    const running = store().runEdit(() => edit.promise);
    expect(selectIsDirty(store())).toBe(false);
    expect(selectHasUnsaved(store())).toBe(true);
    edit.resolve();
    await running;
    expect(selectHasUnsaved(store())).toBe(false);
  });
});
