import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import {
  insertPostWithTags,
  updatePostWithTags,
} from '@/db/queries/post-with-tags';
import { posts } from '@/db/schema';
import { savePost } from './save-post';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

/** select().from().where().limit()이 최종적으로 이 배열을 resolve한다. (posts.publishedAt 조회) */
let selectResult: {
  status?: 'draft' | 'published';
  publishedAt: Date | null;
}[] = [];
/** update().set()에 전달된 값을 검증용으로 수집한다. */
const updateSetArgs: Record<string, unknown>[] = [];
/** insert(posts)에 전달된 값을 검증용으로 수집한다(INSERT 경로에서 사용). */
const insertPostsValuesArgs: Record<string, unknown>[] = [];
let insertPostsReturning: { id: number }[] = [{ id: 1 }];
/** select().from(table)에 전달된 테이블을 순서대로 수집한다. */
const selectFromArgs: unknown[] = [];

const selectChain = {
  from: vi.fn((table: unknown) => {
    selectFromArgs.push(table);
    return selectChain;
  }),
  where: vi.fn(() => selectChain),
  limit: vi.fn(() => Promise.resolve(selectResult)),
};

vi.mock('@/db/queries/post-with-tags', async () => ({
  postVersion: (await import('drizzle-orm')).sql`version`,
  updatePostWithTags: vi.fn(async (_where, values) => {
    updateSetArgs.push(values);
    return { id: 42 };
  }),
  insertPostWithTags: vi.fn(async (values) => {
    insertPostsValuesArgs.push(values);
    return insertPostsReturning[0];
  }),
}));

vi.mock('@/db', () => ({
  db: {
    select: vi.fn(() => selectChain),
  },
}));

const baseInput = {
  postId: 42,
  title: '제목',
  slug: 'post-slug',
  content: '<p>본문</p>',
  categoryId: null,
  seriesId: null,
  intent: 'save' as const,
};

describe('savePost — publishedAt 결정 로직', () => {
  beforeEach(() => {
    vi.mocked(db.select).mockClear();
    vi.mocked(updatePostWithTags).mockClear();
    vi.mocked(insertPostWithTags).mockClear();
    updateSetArgs.length = 0;
    insertPostsValuesArgs.length = 0;
    insertPostsReturning = [{ id: 1 }];
    selectResult = [];
    selectFromArgs.length = 0;
  });

  it('UPDATE + 발행 + 기존 publishedAt이 있으면 그대로 유지한다', async () => {
    const existing = new Date('2026-01-01T00:00:00Z');
    selectResult = [{ publishedAt: existing }];

    const result = await savePost({ ...baseInput, intent: 'publish' });

    expect(result.success).toBe(true);
    expect(updateSetArgs).toHaveLength(1);
    expect(updateSetArgs[0].publishedAt).toEqual(existing);
    if (result.success) {
      expect(result.publishedAt).toEqual(existing);
    }
  });

  it('UPDATE + 발행 + 기존 publishedAt이 null이면(첫 발행) 새 Date를 세팅한다', async () => {
    selectResult = [{ publishedAt: null }];
    const before = new Date();

    const result = await savePost({ ...baseInput, intent: 'publish' });

    expect(result.success).toBe(true);
    expect(updateSetArgs).toHaveLength(1);
    const setPublishedAt = updateSetArgs[0].publishedAt;
    expect(setPublishedAt).not.toBeNull();
    expect(setPublishedAt).toBeInstanceOf(Date);
    expect((setPublishedAt as Date).getTime()).toBeGreaterThanOrEqual(
      before.getTime()
    );
  });

  it('UPDATE + 비공개로 바꾼 글을 저장해도 기존 publishedAt을 지우지 않는다', async () => {
    const existing = new Date('2026-01-01T00:00:00Z');
    selectResult = [{ status: 'draft', publishedAt: existing }];

    const result = await savePost(baseInput);

    expect(result.success).toBe(true);
    expect(updateSetArgs).toHaveLength(1);
    expect(updateSetArgs[0].publishedAt).toEqual(existing);
    if (result.success) {
      expect(result.publishedAt).toEqual(existing);
    }
  });

  it.each([undefined, null, 'published', 'PUBLISH', true])(
    'intent가 %s이면 공개하지 않고 저장만 한다',
    async (intent) => {
      const input = { ...baseInput, intent: intent as never };
      selectResult = [{ status: 'draft', publishedAt: null }];
      expect(await savePost(input)).toMatchObject({
        success: true,
        status: 'draft',
      });
      expect(updateSetArgs[0].status).toBe('draft');

      expect(await savePost({ ...input, postId: null })).toMatchObject({
        success: true,
        status: 'draft',
      });
      expect(insertPostsValuesArgs[0].status).toBe('draft');
    }
  );

  it('저장하면 공개 목록 캐시를 바로 만료시킨다', async () => {
    selectResult = [{ publishedAt: null }];
    vi.mocked(revalidateTag).mockClear();

    await savePost({ ...baseInput, intent: 'publish' });

    for (const tag of ['posts', 'series', 'tags']) {
      expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 });
    }
  });

  it('UPDATE 대상 postId가 DB에 없으면 실패를 반환하고 updatePostWithTags를 호출하지 않는다', async () => {
    selectResult = [];

    const result = await savePost({ ...baseInput, intent: 'publish' });

    expect(result).toEqual({ success: false, error: '글을 찾을 수 없습니다' });
    expect(updatePostWithTags).not.toHaveBeenCalled();
    expect(updateSetArgs).toHaveLength(0);
  });

  it('postId가 없으면(INSERT) publishedAt은 posts.publishedAt 조회 없이 intent로만 결정한다', async () => {
    const { postId: _postId, ...withoutPostId } = baseInput;

    const result = await savePost({ ...withoutPostId, intent: 'publish' });

    expect(result.success).toBe(true);
    expect(selectFromArgs).not.toContain(posts);
    expect(insertPostsValuesArgs).toHaveLength(1);
    expect(insertPostsValuesArgs[0].publishedAt).toBeInstanceOf(Date);
  });
});

describe('savePost — contentFormat은 항상 html로 저장된다', () => {
  beforeEach(() => {
    vi.mocked(db.select).mockClear();
    vi.mocked(updatePostWithTags).mockClear();
    vi.mocked(insertPostWithTags).mockClear();
    updateSetArgs.length = 0;
    insertPostsValuesArgs.length = 0;
    insertPostsReturning = [{ id: 1 }];
    selectResult = [];
    selectFromArgs.length = 0;
  });

  it('UPDATE 경로는 contentFormat을 html로 저장한다', async () => {
    selectResult = [{ publishedAt: null }];

    const result = await savePost(baseInput);

    expect(result.success).toBe(true);
    expect(updateSetArgs).toHaveLength(1);
    expect(updateSetArgs[0].contentFormat).toBe('html');
  });

  it('INSERT 경로는 contentFormat을 html로 저장한다', async () => {
    const { postId: _postId, ...withoutPostId } = baseInput;

    const result = await savePost(withoutPostId);

    expect(result.success).toBe(true);
    expect(insertPostsValuesArgs).toHaveLength(1);
    expect(insertPostsValuesArgs[0].contentFormat).toBe('html');
  });

  it('호출자가 contentFormat을 다른 값으로 끼워 넣어도 무시하고 html로 저장한다', async () => {
    // SavePostInput 타입에는 contentFormat 필드가 없다 — 타입을 우회해 다른 값을
    // 넣더라도 savePost 내부에서 항상 'html'로 덮어쓰는지를 검증한다(호출자 입력은
    // 무관하다는 것이 실제 테스트 대상 계약이다).
    const { postId: _postId, ...withoutPostId } = baseInput;
    const inputWithForeignContentFormat = {
      ...withoutPostId,
      contentFormat: 'markdown',
    };

    const result = await savePost(inputWithForeignContentFormat);

    expect(result.success).toBe(true);
    expect(insertPostsValuesArgs).toHaveLength(1);
    expect(insertPostsValuesArgs[0].contentFormat).toBe('html');
  });
});
