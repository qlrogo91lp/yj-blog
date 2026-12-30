import { revalidateTag } from 'next/cache';
import { eq } from 'drizzle-orm';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { comments, postImages, postTranslations, posts } from '@/db/schema';
import { deleteR2Objects } from '@/lib/r2';
import { editTranslationStatus } from './edit-translation-status';
import { removeTranslation } from './remove-translation';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));
vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('@/lib/r2', () => ({ deleteR2Objects: vi.fn() }));
vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

let postId: number;
const readPost = async () =>
  (await db.select().from(posts).where(eq(posts.id, postId)))[0];

beforeEach(async () => {
  vi.mocked(revalidateTag).mockClear();
  await db.delete(posts);
  [{ id: postId }] = await db
    .insert(posts)
    .values({ title: '제목', slug: 'post', status: 'published' })
    .returning();
  await db
    .insert(postTranslations)
    .values({ postId, locale: 'en', title: 'Title', content: 'Body' });
  await db
    .insert(postImages)
    .values({ postId, key: 'k', type: 'content', index: 1 });
  await db
    .insert(comments)
    .values({ postId, authorName: 'a', passwordHash: 'x', content: 'c' });
});

it('영어판의 발행 상태만 바꾸고 공개 화면을 갱신한다', async () => {
  const before = await readPost();

  const published = await editTranslationStatus(postId, 'published');
  expect(published).toMatchObject({
    success: true,
    status: 'published',
    publishedAt: expect.any(Date),
  });
  expect(revalidateTag).toHaveBeenCalledWith('posts', { expire: 0 });
  expect(await editTranslationStatus(postId, 'draft')).toMatchObject({
    success: true,
    status: 'draft',
  });
  expect(await readPost()).toEqual(before);
});

it('잘못된 상태나 영어판이 없는 글은 거절한다', async () => {
  // @ts-expect-error 브라우저가 보낸 값은 타입을 지키지 않을 수 있다
  expect((await editTranslationStatus(postId, 'gone')).success).toBe(false);
  expect(await editTranslationStatus(postId + 1, 'published')).toEqual({
    success: false,
    error: '영어판을 찾을 수 없습니다',
  });
});

it('영어판을 지워도 한국어판, 댓글, 사진 기록과 파일이 남는다', async () => {
  const before = await readPost();

  expect(await removeTranslation(postId)).toEqual({ success: true });

  expect(await db.select().from(postTranslations)).toEqual([]);
  expect(await readPost()).toEqual(before);
  expect(await db.select().from(comments)).toHaveLength(1);
  expect(await db.select().from(postImages)).toHaveLength(1);
  expect(deleteR2Objects).not.toHaveBeenCalled();
  expect(revalidateTag).toHaveBeenCalledWith('posts', { expire: 0 });

  expect(await removeTranslation(postId)).toEqual({
    success: false,
    error: '영어판을 찾을 수 없습니다',
  });
});
