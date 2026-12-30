import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getPostsApi } from '@/app/api/posts/route';
import { GET as getPostTagsApi } from '@/app/api/posts/tags/route';
import { GET as getFeed } from '@/app/feed.xml/route';
import { db } from '@/db';
import {
  categories,
  postTags,
  postTranslationTags,
  postTranslations,
  posts,
  series,
  tags,
} from '@/db/schema';
import {
  selectEnglishPostBySlug,
  selectIsEnglishPublished,
  selectPublishedEnglishPosts,
} from './post-translations';
import { selectPostBySlug, selectPosts } from './posts';
import { selectSeriesBySlug, selectSeriesList } from './series';
import { getPostsByTag, selectPublishedTags } from './tags';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

let postId: number;

const setKorean = (values: Partial<typeof posts.$inferInsert>) =>
  db.update(posts).set(values).where(eq(posts.id, postId));
const setEnglish = (values: Partial<typeof postTranslations.$inferInsert>) =>
  db
    .update(postTranslations)
    .set(values)
    .where(eq(postTranslations.postId, postId));

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(tags);
  await db.delete(categories);
  await db.delete(series);

  const [category] = await db
    .insert(categories)
    .values({ name: '리뷰', nameEn: 'Reviews', slug: 'review' })
    .returning();
  const [seriesRow] = await db
    .insert(series)
    .values({ name: '시계', slug: 'watch' })
    .returning();
  const [korean, english] = await db
    .insert(tags)
    .values([
      { name: '시계', slug: 'tag-ko' },
      { name: 'Dive watch', slug: 'dive-watch' },
    ])
    .returning();
  const [post] = await db
    .insert(posts)
    .values({
      title: '세이코 SNE597 리뷰',
      slug: 'seiko-sne597',
      content: '<p>한국어 본문</p>',
      excerpt: '한국어 요약',
      metaTitle: '한국어 SEO',
      thumbnailUrl: 'https://assets.example.com/thumb.png',
      status: 'published',
      views: 128,
      categoryId: category.id,
      seriesId: seriesRow.id,
      publishedAt: new Date('2026-12-28T00:00:00Z'),
    })
    .returning();
  postId = post.id;
  const [translation] = await db
    .insert(postTranslations)
    .values({
      postId,
      locale: 'en',
      title: 'Seiko SNE597 Review',
      content: '<p>English body</p>',
      excerpt: 'English summary',
      metaTitle: 'English SEO',
      status: 'published',
      views: 45,
      publishedAt: new Date('2026-12-29T00:00:00Z'),
      updatedAt: new Date('2026-12-30T00:00:00Z'),
    })
    .returning();
  await db.insert(postTags).values({ postId, tagId: korean.id });
  await db
    .insert(postTranslationTags)
    .values({ translationId: translation.id, tagId: english.id });
});

describe('selectEnglishPostBySlug', () => {
  it('영어판의 값과 함께 쓰는 썸네일, 카테고리를 돌려준다', async () => {
    expect(await selectEnglishPostBySlug('seiko-sne597')).toEqual({
      id: postId,
      slug: 'seiko-sne597',
      title: 'Seiko SNE597 Review',
      content: '<p>English body</p>',
      contentFormat: 'html',
      excerpt: 'English summary',
      metaTitle: 'English SEO',
      thumbnailUrl: 'https://assets.example.com/thumb.png',
      views: 45,
      publishedAt: new Date('2026-12-29T00:00:00Z'),
      updatedAt: new Date('2026-12-30T00:00:00Z'),
      category: { name: 'Reviews' },
      tags: [
        { id: expect.any(Number), name: 'Dive watch', slug: 'dive-watch' },
      ],
      isKoreanPublished: true,
    });
  });

  it.each([null, '', '  '])(
    '카테고리 영어 이름이 %j이면 한국어 이름을 쓴다',
    async (nameEn) => {
      await db.update(categories).set({ nameEn });
      const post = await selectEnglishPostBySlug('seiko-sne597');
      expect(post?.category).toEqual({ name: '리뷰' });
    }
  );

  it('카테고리와 태그가 없어도 읽는다', async () => {
    await setKorean({ categoryId: null });
    await db.delete(postTranslationTags);
    expect(await selectEnglishPostBySlug('seiko-sne597')).toMatchObject({
      category: null,
      tags: [],
    });
  });

  it('영어판이 없거나 초안이면 null이다', async () => {
    expect(await selectEnglishPostBySlug('none')).toBeNull();
    await setEnglish({ status: 'draft' });
    expect(await selectEnglishPostBySlug('seiko-sne597')).toBeNull();
    await db.delete(postTranslations);
    expect(await selectEnglishPostBySlug('seiko-sne597')).toBeNull();
  });

  it('한국어판을 초안으로 돌려도 발행된 영어판은 읽힌다', async () => {
    await setKorean({ status: 'draft', publishedAt: null });
    expect(await selectEnglishPostBySlug('seiko-sne597')).toMatchObject({
      title: 'Seiko SNE597 Review',
      isKoreanPublished: false,
    });
  });
});

describe('영어판 발행 여부', () => {
  it('발행된 영어판만 센다', async () => {
    expect(await selectIsEnglishPublished(postId)).toBe(true);
    await setEnglish({ status: 'draft' });
    expect(await selectIsEnglishPublished(postId)).toBe(false);
    expect(await selectPublishedEnglishPosts()).toEqual([]);
  });

  it('목록에 한국어판의 발행 여부를 함께 담는다', async () => {
    const row = {
      slug: 'seiko-sne597',
      updatedAt: new Date('2026-12-30T00:00:00Z'),
    };
    expect(await selectPublishedEnglishPosts()).toEqual([
      { ...row, isKoreanPublished: true },
    ]);
    await setKorean({ status: 'draft' });
    expect(await selectPublishedEnglishPosts()).toEqual([
      { ...row, isKoreanPublished: false },
    ]);
  });
});

describe('발행된 영어판이 한국어 화면에 섞이지 않는다', () => {
  async function readPublicSurfaces() {
    const api = (path: string) => new NextRequest(`http://localhost${path}`);
    const [category] = await db.select().from(categories);
    const [seriesItem] = await selectSeriesList();
    const allTags = await db.select().from(tags);
    return JSON.stringify([
      await selectPosts(),
      await selectPosts({ categoryId: category.id }),
      await selectPosts({ search: 'e' }),
      await selectPostBySlug('seiko-sne597'),
      await selectSeriesBySlug('watch'),
      seriesItem,
      await selectPublishedTags(),
      await Promise.all(allTags.map(({ id }) => getPostsByTag(id))),
      await (await getPostsApi(api('/api/posts'))).json(),
      await (await getPostsApi(api('/api/posts?search=English'))).json(),
      await (await getPostTagsApi(api('/api/posts/tags'))).json(),
      await (await getFeed()).text(),
    ]);
  }

  const english = /English|Seiko SNE597 Review|Reviews|Dive watch|nameEn/;

  it('목록, 검색, 상세, 카테고리, 태그, 시리즈, RSS, 공개 API', async () => {
    const result = await readPublicSurfaces();
    expect(result).toContain('세이코 SNE597 리뷰');
    expect(result).not.toMatch(english);
  });

  it('한국어판이 초안이면 영어판만 발행돼 있어도 한국어 화면에는 나오지 않는다', async () => {
    await setKorean({ status: 'draft' });
    expect((await selectPosts()).total).toBe(0);
    expect((await selectPosts({ search: 'Seiko' })).total).toBe(0);
    expect(await selectPublishedTags()).toEqual([]);
    expect(await readPublicSurfaces()).not.toMatch(english);
  });
});
