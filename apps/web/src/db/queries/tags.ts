import { unstable_cache } from 'next/cache';
import {
  and,
  count,
  desc,
  eq,
  exists,
  inArray,
  notExists,
  sql,
} from 'drizzle-orm';
import { union } from 'drizzle-orm/pg-core';
import { createHash } from 'node:crypto';
import { db } from '@/db';
import { CACHE_TAGS } from '@/db/cache-tags';
import {
  categories,
  postTags,
  postTranslationTags,
  postTranslations,
  posts,
  tags,
} from '@/db/schema';
import { generateSlug } from '@/lib/slugify';
import type { PostWithCategory, TagSummary } from '@/types';
import { postCategoryColumns } from './categories';
import type { PostTagSelection } from './post-with-tags';

/**
 * 관리자용 전체 태그 목록. 글이 없는 태그도 나오고 글 수에 초안과 영어판을 포함한다.
 * 두 언어판에 모두 붙은 글은 한 번만 센다. 공개 화면에서는 selectPublishedTags를 쓴다.
 */
export const getAllTags = unstable_cache(
  async () => {
    // 태그와 그 태그를 쓰는 글. 두 언어판에 모두 붙어도 한 줄이다
    const taggedPosts = union(
      db
        .select({ tagId: postTags.tagId, postId: postTags.postId })
        .from(postTags),
      db
        .select({
          tagId: postTranslationTags.tagId,
          postId: postTranslations.postId,
        })
        .from(postTranslationTags)
        .innerJoin(
          postTranslations,
          eq(postTranslationTags.translationId, postTranslations.id)
        )
    ).as('tagged_posts');

    const result = await db
      .select({
        id: tags.id,
        name: tags.name,
        slug: tags.slug,
        createdAt: tags.createdAt,
        postCount: count(taggedPosts.postId),
      })
      .from(tags)
      .leftJoin(taggedPosts, eq(tags.id, taggedPosts.tagId))
      .groupBy(tags.id)
      .orderBy(tags.name);

    return result;
  },
  ['tags-all'],
  { tags: [CACHE_TAGS.tags] }
);

/**
 * 공개 화면용 태그 목록. 발행된 글이 있는 태그만 나오고 발행된 글만 센다.
 */
export const selectPublishedTags = unstable_cache(
  async () => {
    return db
      .select({
        id: tags.id,
        name: tags.name,
        slug: tags.slug,
        createdAt: tags.createdAt,
        postCount: count(posts.id),
      })
      .from(tags)
      .innerJoin(postTags, eq(tags.id, postTags.tagId))
      .innerJoin(
        posts,
        and(eq(postTags.postId, posts.id), eq(posts.status, 'published'))
      )
      .groupBy(tags.id)
      .orderBy(tags.name);
  },
  ['tags-published'],
  { tags: [CACHE_TAGS.tags, CACHE_TAGS.posts] }
);

/**
 * slug로 공개 태그 단건 조회. 발행된 글이 없는 태그는 없는 태그와 같이 null이다.
 */
export const getTagBySlug = unstable_cache(
  async (slug: string) => {
    const result = await db
      .select()
      .from(tags)
      .where(
        and(
          eq(tags.slug, slug),
          exists(
            db
              .select({ postId: postTags.postId })
              .from(postTags)
              .innerJoin(posts, eq(postTags.postId, posts.id))
              .where(
                and(eq(postTags.tagId, tags.id), eq(posts.status, 'published'))
              )
          )
        )
      )
      .limit(1);

    return result[0] ?? null;
  },
  ['published-tag-by-slug'],
  { tags: [CACHE_TAGS.tags, CACHE_TAGS.posts] }
);

/**
 * 특정 태그가 붙은 발행 글 목록 (category join, 최신 발행 순)
 */
export const getPostsByTag = unstable_cache(
  async (
    tagId: number,
    { page = 1, limit = 10 }: { page?: number; limit?: number } = {}
  ) => {
    const offset = (page - 1) * limit;
    const where = and(eq(postTags.tagId, tagId), eq(posts.status, 'published'));

    const [items, totalResult] = await Promise.all([
      db
        .select({ post: posts, category: postCategoryColumns })
        .from(posts)
        .innerJoin(postTags, eq(posts.id, postTags.postId))
        .leftJoin(categories, eq(posts.categoryId, categories.id))
        .where(where)
        .orderBy(desc(posts.publishedAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(posts)
        .innerJoin(postTags, eq(posts.id, postTags.postId))
        .where(where),
    ]);

    return {
      items: items.map(({ post, category }) => ({
        ...post,
        category,
      })) as PostWithCategory[],
      total: totalResult[0].total,
      page,
      limit,
    };
  },
  ['published-posts-by-tag'],
  { tags: [CACHE_TAGS.tags, CACHE_TAGS.posts] }
);

/**
 * 특정 글에 연결된 태그 목록
 */
export async function selectTagsByPostId(
  postId: number
): Promise<TagSummary[]> {
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .where(eq(postTags.postId, postId));
}

/**
 * unstable_cache는 결과를 직렬화하므로 Map을 그대로 통과시킬 수 없다.
 * 캐시 내부에서는 entry 배열을 반환하고 바깥 래퍼에서 Map으로 복원한다.
 */
async function selectTagsByPostIdsUncached(
  postIds: number[]
): Promise<[number, TagSummary[]][]> {
  if (postIds.length === 0) return [];

  const rows = await db
    .select({
      postId: postTags.postId,
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
    })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .where(inArray(postTags.postId, postIds));

  const map = new Map<number, TagSummary[]>();
  for (const row of rows) {
    const list = map.get(row.postId) ?? [];
    list.push({ id: row.id, name: row.name, slug: row.slug });
    map.set(row.postId, list);
  }
  return [...map];
}

/**
 * 여러 글의 태그를 일괄 조회 → Map<postId, TagSummary[]>
 */
export async function selectTagsByPostIds(
  postIds: number[]
): Promise<Map<number, TagSummary[]>> {
  if (postIds.length === 0) return new Map();

  // 같은 글 집합이면 순서가 달라도 같은 캐시 키를 쓰도록 정렬한다
  const sorted = [...postIds].sort((a, b) => a - b);

  const entries = await unstable_cache(
    () => selectTagsByPostIdsUncached(sorted),
    ['tags-by-post-ids', sorted.join(',')],
    { tags: [CACHE_TAGS.tags, CACHE_TAGS.posts] }
  )();

  return new Map(entries);
}

/**
 * 태그 이름(대소문자 무시)을 순서대로 기존 태그 번호나 새로 만들 태그로 바꾼다. 저장하지 않는다.
 *
 * slug로 찾으면 slug에서 지워지는 글자만 다른 이름(`C`, `C++`)이 같은 태그가 되므로
 * 이름으로만 찾는다. 새 slug가 이미 쓰이거나 글자가 남지 않으면(한글 이름) 이름의
 * 해시를 붙여 겹치지 않게 한다.
 */
export async function selectPostTagSelection(
  names: string[]
): Promise<PostTagSelection> {
  const byKey = new Map(names.map((name) => [name.toLowerCase(), name]));
  if (byKey.size === 0) return [];
  const orderedKeys = [...byKey.keys()];

  const existing = await db
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(inArray(sql`lower(${tags.name})`, [...byKey.keys()]));
  const selected = new Map<string, PostTagSelection[number]>();
  for (const tag of existing) {
    selected.set(tag.name.toLowerCase(), tag.id);
    byKey.delete(tag.name.toLowerCase());
  }

  const candidates = [...byKey].map(([key, name]) => {
    const hash = createHash('sha256').update(key).digest('hex').slice(0, 8);
    const base = /[a-z0-9]/.test(key) ? generateSlug(name).slice(0, 41) : 'tag';
    return { key, name, base, unique: `${base}-${hash}` };
  });
  // 'tag'는 한글 이름이 함께 쓰는 앞부분이라 그대로는 쓰지 않는다
  const usedSlugs = new Set(['tag']);
  if (candidates.length > 0) {
    const rows = await db
      .select({ slug: tags.slug })
      .from(tags)
      .where(
        inArray(
          tags.slug,
          candidates.map(({ base }) => base)
        )
      );
    for (const { slug } of rows) usedSlugs.add(slug);
  }

  for (const { key, name, base, unique } of candidates) {
    const slug = usedSlugs.has(base) ? unique : base;
    usedSlugs.add(slug);
    selected.set(key, { name, slug });
  }

  return orderedKeys.flatMap((key) => selected.get(key) ?? []);
}

/**
 * 태그 삭제 (두 언어판의 태그 연결도 cascade 삭제됨)
 */
export async function deleteTag(id: number): Promise<void> {
  await db.delete(tags).where(eq(tags.id, id));
}

/**
 * 어떤 글의 어떤 언어판에도 붙어 있지 않은 태그를 일괄 삭제한다.
 */
export async function deleteUnusedTags(): Promise<{ id: number }[]> {
  return db
    .delete(tags)
    .where(
      and(
        notExists(
          db
            .select({ postId: postTags.postId })
            .from(postTags)
            .where(eq(postTags.tagId, tags.id))
        ),
        notExists(
          db
            .select({ translationId: postTranslationTags.translationId })
            .from(postTranslationTags)
            .where(eq(postTranslationTags.tagId, tags.id))
        )
      )
    )
    .returning({ id: tags.id });
}
