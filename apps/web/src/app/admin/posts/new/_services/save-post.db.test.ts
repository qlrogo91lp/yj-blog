import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { selectBotPostById } from '@/db/queries/bot-posts';
import { postTags, posts, tags } from '@/db/schema';
import { savePost } from './save-post';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/r2', () => ({
  deleteR2Objects: vi.fn(async () => undefined),
  r2PublicUrl: '',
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
  status: 'draft' as const,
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

  it('저장할 때마다 봇이 읽는 version이 바뀐다', async () => {
    const postId = await save();
    await db.execute(sql`update posts set updated_at = '2999-01-01'`);
    const before = await selectBotPostById(postId);

    await save({ postId });

    const after = await selectBotPostById(postId);
    expect(after!.version > before!.version).toBe(true);
  });

  it('발행하면 발행 시각이 남고, 다시 저장해도 그대로다', async () => {
    const postId = await save({ status: 'published' });
    const [first] = await db.select().from(posts);
    expect(first.publishedAt).toBeInstanceOf(Date);

    await save({ postId, status: 'published', title: '새 제목' });

    const [second] = await db.select().from(posts);
    expect(second.publishedAt).toEqual(first.publishedAt);
    expect(second.title).toBe('새 제목');
  });
});
