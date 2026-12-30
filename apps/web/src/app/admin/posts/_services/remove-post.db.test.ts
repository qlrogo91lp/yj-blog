import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/db';
import {
  comments,
  postImages,
  postTags,
  postTranslationTags,
  postTranslations,
  posts,
  referrers,
  tags,
} from '@/db/schema';
import { deleteR2Objects } from '@/lib/r2';
import { removePost } from './remove-post';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/r2', () => ({ deleteR2Objects: vi.fn(async () => undefined) }));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

/** 두 언어판, 태그, 댓글, 사진, 유입 경로가 모두 있는 글을 만든다. */
async function addPost(slug: string, tagId: number) {
  const [post] = await db
    .insert(posts)
    .values({ title: slug, slug })
    .returning();
  const [translation] = await db
    .insert(postTranslations)
    .values({ postId: post.id, locale: 'en', title: slug, status: 'published' })
    .returning();
  await db.insert(postTags).values({ postId: post.id, tagId });
  await db
    .insert(postTranslationTags)
    .values({ translationId: translation.id, tagId });
  await db.insert(comments).values({
    postId: post.id,
    authorName: 'Alex',
    passwordHash: 'hash',
    content: 'Hi',
  });
  await db.insert(postImages).values(
    ['ko', 'en'].map((name, index) => ({
      postId: post.id,
      key: `images/${slug}-${name}.png`,
      type: 'content',
      index,
    }))
  );
  await db.insert(referrers).values({ postId: post.id, locale: 'en' });
  return post.id;
}

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(tags);
});

it('글을 지우면 두 언어판, 태그 연결, 댓글, 사진이 함께 지워지고 다른 글은 남는다', async () => {
  const [tag] = await db
    .insert(tags)
    .values({ name: 'Seiko', slug: 'seiko' })
    .returning();
  const postId = await addPost('removed', tag.id);
  const otherId = await addPost('kept', tag.id);

  expect(await removePost(postId)).toEqual({ success: true });

  expect(deleteR2Objects).toHaveBeenCalledExactlyOnceWith([
    'images/removed-ko.png',
    'images/removed-en.png',
  ]);
  for (const table of [
    postTranslations,
    postTags,
    comments,
    postImages,
    referrers,
  ]) {
    const rows = await db.select({ postId: table.postId }).from(table);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.postId === otherId)).toBe(true);
  }
  expect(await db.select().from(postTranslationTags)).toHaveLength(1);
  // 태그 자체는 남는다
  expect(await db.select().from(tags)).toHaveLength(1);
});
