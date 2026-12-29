import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { savePost } from './_services/save-post';
import { selectIsDirty, useNewPostStore } from './_store';

vi.mock('./_services/save-post', () => ({
  savePost: vi.fn(),
}));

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

    const result = await useNewPostStore.getState().submitPost('published');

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

    const pending = useNewPostStore.getState().submitPost('draft');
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

  it('publishedAt을 서버로 보내지 않는다', async () => {
    vi.mocked(savePost).mockResolvedValue({
      success: true,
      postId: 1,
      status: 'draft',
      publishedAt: null,
    });
    useNewPostStore.getState().setTitle('제목');
    useNewPostStore.getState().setContent('<p>본문</p>');
    await useNewPostStore.getState().submitPost('draft');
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
    const result = await useNewPostStore.getState().submitPost('draft');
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
    const firstCall = useNewPostStore.getState().submitPost('draft');
    await vi.waitFor(() => expect(savePost).toHaveBeenCalledTimes(1));
    expect(useNewPostStore.getState().saveStatus).toBe('saving');

    // 그 사이 사용자가 "완료(발행)" 버튼을 누른다.
    const secondResult = await useNewPostStore
      .getState()
      .submitPost('published');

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
    await Promise.all([submitPost('published'), submitPost('published')]);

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

    const failed = await useNewPostStore.getState().submitPost('draft');

    expect(failed).toEqual({
      success: false,
      error:
        '응답을 받지 못했습니다. 저장됐을 수 있으니 글 목록에서 확인해 주세요',
    });
    expect(useNewPostStore.getState().saveStatus).toBe('error');
    expect(useNewPostStore.getState().content).toBe('<p>본문</p>');
    expect(selectIsDirty(useNewPostStore.getState())).toBe(true);

    const retried = await useNewPostStore.getState().submitPost('draft');
    expect(retried.success).toBe(true);
    expect(useNewPostStore.getState().saveStatus).toBe('saved');
  });
});

describe('useNewPostStore submitPost 자동 slug', () => {
  const lost = new TypeError('Failed to fetch');
  const rejected = { success: false, error: '저장에 실패했습니다' } as const;
  const sentSlugs = () => vi.mocked(savePost).mock.calls.map(([x]) => x.slug);
  const save = () => useNewPostStore.getState().submitPost('draft');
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
        useNewPostStore.getState().setPostId(7);
        return rejected;
      });
      await save();

      expect(useNewPostStore.getState().slug).toBe('same-title');
    }
  );

  // 시각으로 만든 slug는 post- 뒤에 13자리가 붙는다
  it('발행이 거절되면 시각으로 만든 slug를 남긴다', async () => {
    vi.setSystemTime(1_800_000_000_000);
    vi.mocked(savePost).mockResolvedValue(rejected);
    await useNewPostStore.getState().submitPost('published');
    advance();
    await useNewPostStore.getState().submitPost('published');

    expect(sentSlugs()).toEqual(['post-1800000000000', 'post-1800000000000']);
  });

  it.each([
    ['임시저장이 거절되면 시각으로 만든 slug도', 'draft', '한글 제목'],
    ['발행이 거절돼도 영어 제목으로 만든 slug는', 'published', 'first title'],
  ] as const)('%s 비운다', async (_, status, title) => {
    vi.setSystemTime(1_800_000_000_000);
    useNewPostStore.getState().setTitle(title);
    vi.mocked(savePost).mockResolvedValue(rejected);
    await useNewPostStore.getState().submitPost(status);

    expect(useNewPostStore.getState().slug).toBe('');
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
