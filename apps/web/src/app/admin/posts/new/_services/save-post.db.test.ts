import { type SQL, eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { selectBotPostById, updateDraft } from '@/db/queries/bot-posts';
import { updatePostStatus } from '@/db/queries/posts';
import { postTags, posts, tags } from '@/db/schema';
import { savePost } from './save-post';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const input = {
  title: '제목',
  slug: 'post',
  content: '<p>본문</p>',
  categoryId: null,
  seriesId: null,
  intent: 'save' as const,
};

let tagIds: number[];

async function save(override: object = {}) {
  const result = await savePost({ ...input, ...override });
  if (!result.success) throw new Error(result.error);
  return result.postId;
}

const readTagIds = async (postId: number) =>
  (await db.select().from(postTags).where(eq(postTags.postId, postId)))
    .map((row) => row.tagId)
    .sort();

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(tags);
  const rows = await db
    .insert(tags)
    .values(['a', 'b', 'c'].map((name) => ({ name, slug: name })))
    .returning();
  tagIds = rows.map((row) => row.id);
});

describe('savePost — 글과 태그를 한 번에 저장한다', () => {
  it('새 글에 태그를 붙이고, 고칠 때 통째로 바꾸고, 주지 않으면 모두 뗀다', async () => {
    const [a, b, c] = tagIds;
    const postId = await save({ tagIds: [a, b] });
    expect(await readTagIds(postId)).toEqual([a, b]);

    await save({ postId, tagIds: [b, c] });
    expect(await readTagIds(postId)).toEqual([b, c]);

    await save({ postId });
    expect(await readTagIds(postId)).toEqual([]);
  });

  it('글과 태그를 한 문장으로 쓴다', async () => {
    const postId = await save();
    const execute = vi.spyOn(db, 'execute');
    const writes = [
      vi.spyOn(db, 'insert'),
      vi.spyOn(db, 'update'),
      vi.spyOn(db, 'delete'),
    ];

    await save({ postId, tagIds });

    expect(execute).toHaveBeenCalledTimes(1);
    // update는 문장을 조립할 때 한 번 쓰고, 따로 실행하는 쓰기는 없다
    expect(writes.map((spy) => spy.mock.calls.length)).toEqual([0, 1, 0]);
    vi.restoreAllMocks();
  });

  it('태그 연결이 실패하면 글도 바뀌지 않는다', async () => {
    const postId = await save({ tagIds });

    expect(
      await savePost({ ...input, postId, title: '새 제목', tagIds: [999999] })
    ).toEqual({ success: false, error: '저장에 실패했습니다' });

    const [post] = await db.select().from(posts);
    expect(post.title).toBe('제목');
    expect(await readTagIds(postId)).toEqual(tagIds);
  });

  it('slug가 겹칠 때만 slug를 안내한다', async () => {
    await save({ slug: 'taken' });
    const postId = await save();
    const slugError = {
      success: false,
      error:
        '이미 사용 중인 slug입니다. 글 목록에 같은 글이 있으면 그 글을 이어서 쓰고, 없으면 SEO 설정에서 slug를 바꿔 주세요',
    };

    expect(await savePost({ ...input, slug: 'taken' })).toEqual(slugError);
    expect(await savePost({ ...input, postId, slug: 'taken' })).toEqual(
      slugError
    );

    // 본문에 unique가 있어도 다른 까닭의 실패를 slug 문제로 안내하지 않는다
    expect(
      await savePost({
        ...input,
        postId,
        content: '<p>a unique watch</p>',
        tagIds: [999999],
      })
    ).toEqual({ success: false, error: '저장에 실패했습니다' });
  });

  it('저장할 때마다 봇이 읽는 version이 바뀐다', async () => {
    const postId = await save();
    await db.execute(sql`update posts set updated_at = '2999-01-01'`);
    const before = await selectBotPostById(postId);

    await save({ postId });

    const after = await selectBotPostById(postId);
    expect(after!.version > before!.version).toBe(true);
  });

  it('대표 사진을 저장하고, 바꾸고, 풀면 비운다', async () => {
    const readCover = async () =>
      (await db.select().from(posts)).map((post) => post.thumbnailUrl);
    const postId = await save({ thumbnailUrl: 'https://cdn/a.png' });
    expect(await readCover()).toEqual(['https://cdn/a.png']);

    await save({ postId, thumbnailUrl: 'https://cdn/b.png' });
    expect(await readCover()).toEqual(['https://cdn/b.png']);

    await save({ postId, thumbnailUrl: null });
    expect(await readCover()).toEqual([null]);
  });

  it('발행하면 발행 시각이 남고, 다시 저장해도 그대로다', async () => {
    const postId = await save({ intent: 'publish' });
    const [first] = await db.select().from(posts);
    expect(first.publishedAt).toBeInstanceOf(Date);

    await save({ postId, title: '새 제목' });

    const [second] = await db.select().from(posts);
    expect(second.publishedAt).toEqual(first.publishedAt);
    expect(second.title).toBe('새 제목');
  });

  it.each([
    ['비공개로 바꾼', 'draft'],
    ['발행한', 'published'],
  ] as const)(
    '다른 곳에서 %s 글을 저장해도 발행 상태가 그대로다',
    async (_, status) => {
      const postId = await save({
        intent: status === 'draft' ? 'publish' : 'save',
      });
      await updatePostStatus(postId, status);
      const [before] = await db.select().from(posts);

      const result = await savePost({ ...input, postId, title: '새 제목' });

      const [after] = await db.select().from(posts);
      expect(result).toMatchObject({ success: true, status });
      expect(after).toMatchObject({ status, title: '새 제목' });
      if (status === 'published') {
        expect(after.publishedAt).toEqual(before.publishedAt);
      }
    }
  );

  it('비공개로 바꾼 글은 발행을 확인했을 때만 다시 공개된다', async () => {
    const postId = await save({ intent: 'publish' });
    await updatePostStatus(postId, 'draft');

    await save({ postId, intent: 'publish' });

    const [post] = await db.select().from(posts);
    expect(post.status).toBe('published');
    expect(post.publishedAt).toBeInstanceOf(Date);
  });

  it.each([
    ['편집 화면에서', (postId: number) => save({ postId, intent: 'publish' })],
    ['글 목록에서', (postId: number) => updatePostStatus(postId, 'published')],
  ])(
    '비공개로 바꾼 글을 저장한 뒤 %s 다시 공개해도 처음 발행일이 그대로다',
    async (_, publish) => {
      const publishedAt = new Date('2026-01-02T03:04:05Z');
      const postId = await save({ intent: 'publish' });
      await db.update(posts).set({ publishedAt });
      await updatePostStatus(postId, 'draft');

      await save({ postId, title: '새 제목' });
      await save({ postId, title: '새 제목 2' });
      const [draft] = await db.select().from(posts);
      expect(draft).toMatchObject({ status: 'draft', publishedAt });

      await publish(postId);
      const [published] = await db.select().from(posts);
      expect(published).toMatchObject({ status: 'published', publishedAt });
    }
  );

  it.each([
    ['편집 화면에서', (postId: number) => save({ postId, intent: 'publish' })],
    ['글 목록에서', (postId: number) => updatePostStatus(postId, 'published')],
  ])(
    '발행한 적 없는 글은 저장해도 발행일이 비어 있고, %s 처음 발행할 때 채운다',
    async (_, publish) => {
      const postId = await save();
      await save({ postId, title: '새 제목' });
      const [draft] = await db.select().from(posts);
      expect(draft).toMatchObject({ status: 'draft', publishedAt: null });

      await publish(postId);
      const [published] = await db.select().from(posts);
      expect(published.publishedAt).toBeInstanceOf(Date);
    }
  );

  it('읽고 저장하는 사이 비공개로 바뀌어도 다시 공개하지 않는다', async () => {
    // 앞의 저장과 같은 밀리초에 바뀌어도 알아채야 한다
    vi.useFakeTimers({ toFake: ['Date'] });
    const postId = await save({ intent: 'publish' });
    const execute = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementationOnce((async (query: SQL) => {
      await updatePostStatus(postId, 'draft');
      return execute(query);
    }) as never);

    const result = await savePost({ ...input, postId, title: '새 제목' });
    vi.restoreAllMocks();
    vi.useRealTimers();

    expect(result).toMatchObject({ success: true, status: 'draft' });
    const [post] = await db.select().from(posts);
    expect(post).toMatchObject({ status: 'draft', title: '새 제목' });
  });

  it('고른 순서대로 행을 넣고, 순서만 바꿔 저장해도 다시 넣는다', async () => {
    const [a, b, c] = tagIds;
    // 넣은 순서를 보려고 행의 물리적 위치로 읽는다. 앱의 조회 순서와는 다르다
    const readInsertedOrder = async (id: number) =>
      (
        await db
          .select()
          .from(postTags)
          .where(eq(postTags.postId, id))
          .orderBy(sql`${postTags}.ctid`)
      ).map((row) => row.tagId);

    const postId = await save({ tagIds: [c, a, b] });
    expect(await readInsertedOrder(postId)).toEqual([c, a, b]);

    await save({ postId, tagIds: [b, c, a] });
    expect(await readInsertedOrder(postId)).toEqual([b, c, a]);

    await save({ postId, tagIds: [b, b, a] });
    expect(await readInsertedOrder(postId)).toEqual([b, a]);
  });
});

describe('savePost — 읽고 저장하는 사이 봇이 저장하면', () => {
  /** 관리자의 저장 문장이 실행되기 직전에 봇의 저장을 times번 끼워 넣는다. */
  function interleaveBot(postId: number, times: number) {
    const execute = db.execute.bind(db);
    let left = times;
    let isBotSaving = false;
    return vi.spyOn(db, 'execute').mockImplementation((async (query: SQL) => {
      if (!isBotSaving && left > 0) {
        left -= 1;
        isBotSaving = true;
        const post = await selectBotPostById(postId);
        const saved = await updateDraft(
          postId,
          post!.version,
          { title: '봇 제목', content: '<p>봇</p>' },
          ['봇 태그']
        );
        expect(saved).not.toBeNull();
        isBotSaving = false;
      }
      return execute(query);
    }) as never);
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('다시 읽고 저장해 관리자의 제목, 본문, 태그만 남긴다', async () => {
    const [a, b] = tagIds;
    const postId = await save({ tagIds: [a] });
    interleaveBot(postId, 2);

    await save({ postId, title: '관리자 제목', tagIds: [b] });

    const post = await selectBotPostById(postId);
    expect(post).toMatchObject({
      title: '관리자 제목',
      content: input.content,
    });
    expect(post!.tags.map((tag) => tag.id)).toEqual([b]);
  });

  it('계속 바뀌면 다섯 번까지만 시도하고 원래 오류 문구로 끝낸다', async () => {
    const postId = await save();
    // 봇 저장 한 번에 문장 하나, 관리자 시도 한 번에 문장 하나를 쓴다
    const execute = interleaveBot(postId, 100);

    expect(await savePost({ ...input, postId })).toEqual({
      success: false,
      error: '저장에 실패했습니다',
    });
    expect(execute).toHaveBeenCalledTimes(10);
  });

  it('읽은 뒤 글이 지워지면 찾을 수 없다고 답한다', async () => {
    const postId = await save();
    const execute = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementationOnce((async (query: SQL) => {
      await db.delete(posts);
      return execute(query);
    }) as never);

    expect(await savePost({ ...input, postId })).toEqual({
      success: false,
      error: '글을 찾을 수 없습니다',
    });
  });
});
