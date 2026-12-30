import { eq } from 'drizzle-orm';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/db';
import {
  comments,
  postImages,
  postTranslationTags,
  postTranslations,
  posts,
  tags,
} from '@/db/schema';
import {
  deleteTranslation,
  selectEnglishVersion,
  updateTranslationStatus,
} from './post-translations';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

let postId: number;
let tagIds: number[];
const readPost = async () =>
  (await db.select().from(posts).where(eq(posts.id, postId)))[0];

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(tags);
  [{ id: postId }] = await db
    .insert(posts)
    .values({ title: '제목', slug: 'post', content: '본문' })
    .returning();
  tagIds = (
    await db
      .insert(tags)
      .values(['a', 'b'].map((name) => ({ name, slug: name })))
      .returning()
  ).map(({ id }) => id);
});

const addEnglish = async () => {
  const [{ id }] = await db
    .insert(postTranslations)
    .values({ postId, locale: 'en', title: 'Title', content: 'Body' })
    .returning();
  await db
    .insert(postTranslationTags)
    .values(tagIds.map((tagId) => ({ translationId: id, tagId })));
};

it('글이 없는 것과 영어판이 없는 것을 구분하고, 있으면 태그까지 읽는다', async () => {
  expect(await selectEnglishVersion(postId + 1)).toBeNull();
  expect(await selectEnglishVersion(postId)).toEqual({
    slug: 'post',
    english: null,
  });

  await addEnglish();
  const found = await selectEnglishVersion(postId);
  expect(found?.english).toMatchObject({ title: 'Title', status: 'draft' });
  expect(found?.english?.tagIds.sort()).toEqual(tagIds);
});

it('상태를 바꿔도 처음 발행한 날짜와 한국어판은 그대로이고 버전은 바뀐다', async () => {
  await addEnglish();
  const before = await readPost();
  const readVersion = async () =>
    (await selectEnglishVersion(postId))?.english?.version;
  const version = await readVersion();

  const published = await updateTranslationStatus(postId, 'published');
  expect(published?.status).toBe('published');
  expect(published?.publishedAt).toBeInstanceOf(Date);
  expect(await readVersion()).not.toBe(version);

  const drafted = await updateTranslationStatus(postId, 'draft');
  expect(drafted?.publishedAt).toEqual(published?.publishedAt);
  const republished = await updateTranslationStatus(postId, 'published');
  expect(republished?.publishedAt).toEqual(published?.publishedAt);
  expect(await readPost()).toEqual(before);
});

it('영어판이 없으면 상태를 바꾸거나 지울 것이 없다', async () => {
  expect(await updateTranslationStatus(postId, 'published')).toBeNull();
  expect(await deleteTranslation(postId, '')).toBe(false);
});

it('지우면 영어판과 태그 연결만 없어진다', async () => {
  await addEnglish();
  await db
    .insert(postImages)
    .values({ postId, key: 'k', type: 'content', index: 1 });
  await db.insert(comments).values({
    postId,
    authorName: 'a',
    passwordHash: 'x',
    content: 'c',
    locale: 'en',
  });
  const before = await readPost();

  expect(await deleteTranslation(postId, '다른 버전')).toBe(false);
  const { version } = (await selectEnglishVersion(postId))!.english!;
  expect(await deleteTranslation(postId, version)).toBe(true);

  expect(await db.select().from(postTranslations)).toEqual([]);
  expect(await db.select().from(postTranslationTags)).toEqual([]);
  expect(await readPost()).toEqual(before);
  expect(await db.select().from(postImages)).toHaveLength(1);
  expect(await db.select().from(comments)).toHaveLength(1);
  expect(await db.select().from(tags)).toHaveLength(2);
});
