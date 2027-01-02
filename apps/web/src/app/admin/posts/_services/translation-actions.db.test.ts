import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { eq } from 'drizzle-orm';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { selectEnglishVersion } from '@/db/queries/post-translations';
import { comments, postImages, postTranslations, posts } from '@/db/schema';
import { getContentKey } from '@/lib/content-key';
import { deleteR2Objects } from '@/lib/r2';
import { revalidatePostCachesAgain } from '@/lib/revalidate-posts';
import { editTranslationStatus } from './edit-translation-status';
import { removeTranslation } from './remove-translation';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));
vi.mock('next/server', () => ({ after: vi.fn() }));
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
/** 편집 화면을 열 때 받는 표시 */
const readSeen = async () => {
  const english = (await selectEnglishVersion(postId))!.english!;
  return [english.version, getContentKey(english)];
};
const readPost = async () =>
  (await db.select().from(posts).where(eq(posts.id, postId)))[0];

beforeEach(async () => {
  vi.mocked(revalidateTag).mockClear();
  vi.mocked(after).mockClear();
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
  // 내린 뒤에도 나중에 한 번 더 비운다
  expect(after).toHaveBeenLastCalledWith(revalidatePostCachesAgain);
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

  expect(await removeTranslation(postId, await readSeen())).toEqual({
    success: true,
  });

  expect(await db.select().from(postTranslations)).toEqual([]);
  expect(await readPost()).toEqual(before);
  expect(await db.select().from(comments)).toHaveLength(1);
  expect(await db.select().from(postImages)).toHaveLength(1);
  expect(deleteR2Objects).not.toHaveBeenCalled();
  expect(revalidateTag).toHaveBeenCalledWith('posts', { expire: 0 });
  expect(after).toHaveBeenCalledOnce();

  expect(await removeTranslation(postId, [])).toEqual({
    success: false,
    error: '영어판을 찾을 수 없습니다',
  });
});

it('화면이 모르는 내용이 저장돼 있으면 지우지 않고, 발행 상태만 바뀌었으면 지운다', async () => {
  const seen = await readSeen();
  const updatedAt = new Date(Date.now() + 1000);
  await db.update(postTranslations).set({ title: 'By Writer', updatedAt });
  expect(await removeTranslation(postId, seen)).toMatchObject({
    success: false,
    error: '영어판이 다른 곳에서 바뀌어 지우지 않았습니다',
    conflict: { title: 'By Writer' },
  });
  expect(revalidateTag).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
  expect(await db.select().from(postTranslations)).toHaveLength(1);

  await db.update(postTranslations).set({ title: 'Title' });
  await editTranslationStatus(postId, 'published');
  expect(await removeTranslation(postId, seen)).toEqual({ success: true });
});
