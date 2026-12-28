import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getPostsApi } from '@/app/api/posts/route';
import { GET as getPostTagsApi } from '@/app/api/posts/tags/route';
import sitemap from '@/app/sitemap';
import { db } from '@/db';
import { categories, postTags, posts, series, tags } from '@/db/schema';
import { selectPosts } from './posts';
import { selectSeriesBySlug, selectSeriesList } from './series';
import {
  getAllTags,
  getPostsByTag,
  getTagBySlug,
  selectPublishedTags,
} from './tags';

vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
}));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

let publishedPostId: number;
let draftPostId: number;
let mixedTagId: number;

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(tags);
  await db.delete(categories);
  await db.delete(series);

  const [category] = await db
    .insert(categories)
    .values({ name: '개발', slug: 'dev' })
    .returning();
  const [draftSeries] = await db
    .insert(series)
    .values({ name: '초안만 있는 시리즈', slug: 'draft-series' })
    .returning();

  const [published, draft] = await db
    .insert(posts)
    .values([
      {
        title: '발행 글',
        slug: 'published-post',
        content: '본문',
        status: 'published',
        categoryId: category.id,
        publishedAt: new Date('2026-01-01T00:00:00Z'),
      },
      {
        title: '비밀 초안',
        slug: 'draft-post',
        content: '본문',
        status: 'draft',
        categoryId: category.id,
        seriesId: draftSeries.id,
      },
    ])
    .returning();
  publishedPostId = published.id;
  draftPostId = draft.id;

  const [mixed, draftOnly] = await db
    .insert(tags)
    .values([
      { name: '함께', slug: 'mixed' },
      { name: '초안만', slug: 'draft-only' },
      { name: '글없음', slug: 'empty' },
    ])
    .returning();
  mixedTagId = mixed.id;

  await db.insert(postTags).values([
    { postId: published.id, tagId: mixed.id },
    { postId: draft.id, tagId: mixed.id },
    { postId: draft.id, tagId: draftOnly.id },
  ]);
});

describe('공개 태그 조회', () => {
  it('발행된 글이 있는 태그만 나오고 글 수는 발행된 글만 센다', async () => {
    const result = await selectPublishedTags();

    expect(result.map(({ slug, postCount }) => ({ slug, postCount }))).toEqual([
      { slug: 'mixed', postCount: 1 },
    ]);
  });

  it('발행된 글이 있는 태그는 slug로 찾을 수 있다', async () => {
    expect((await getTagBySlug('mixed'))?.name).toBe('함께');
  });

  it('초안만 붙은 태그는 slug로 찾아도 나오지 않는다', async () => {
    expect(await getTagBySlug('draft-only')).toBeNull();
  });

  it('글이 없는 태그는 slug로 찾아도 나오지 않는다', async () => {
    expect(await getTagBySlug('empty')).toBeNull();
  });

  it('태그별 글 목록과 총 개수에 초안이 섞이지 않는다', async () => {
    const result = await getPostsByTag(mixedTagId);

    expect(result.items.map((post) => post.id)).toEqual([publishedPostId]);
    expect(result.total).toBe(1);
  });

  it('초안을 발행하면 그 태그가 공개 목록에 나온다', async () => {
    await db.update(posts).set({ status: 'published' });

    const result = await selectPublishedTags();

    expect(
      Object.fromEntries(result.map((tag) => [tag.slug, tag.postCount]))
    ).toEqual({ mixed: 2, 'draft-only': 1 });
  });
});

describe('관리자 태그 조회', () => {
  it('초안만 붙은 태그와 글 없는 태그도 그대로 보여 준다', async () => {
    const result = await getAllTags();

    expect(
      Object.fromEntries(result.map((tag) => [tag.slug, tag.postCount]))
    ).toEqual({ mixed: 2, 'draft-only': 1, empty: 0 });
  });
});

describe('다른 공개 화면에 초안이 나오지 않는다', () => {
  it('글 목록과 카테고리별 목록', async () => {
    const [category] = await db.select().from(categories);

    expect((await selectPosts()).items.map((p) => p.id)).toEqual([
      publishedPostId,
    ]);
    const byCategory = await selectPosts({ categoryId: category.id });
    expect(byCategory.items.map((p) => p.id)).toEqual([publishedPostId]);
    expect(byCategory.total).toBe(1);
  });

  it('검색', async () => {
    expect((await selectPosts({ search: '비밀' })).total).toBe(0);
  });

  it('시리즈 목록과 상세', async () => {
    const [item] = await selectSeriesList();
    expect(item.postCount).toBe(0);
    expect((await selectSeriesBySlug('draft-series'))?.posts).toEqual([]);
  });

  it('사이트맵', async () => {
    const urls = (await sitemap()).map((entry) => entry.url).join('\n');

    expect(urls).toContain('/posts/published-post');
    expect(urls).not.toContain('draft');
  });

  it('공개 API', async () => {
    const list = await getPostsApi(
      new NextRequest('http://localhost/api/posts?tag=mixed')
    );
    expect((await list.json()).total).toBe(1);

    const tagMap = await getPostTagsApi(
      new NextRequest('http://localhost/api/posts/tags')
    );
    const body = await tagMap.json();
    expect(Object.keys(body)).toEqual([String(publishedPostId)]);
    expect(body).not.toHaveProperty(String(draftPostId));
  });
});
