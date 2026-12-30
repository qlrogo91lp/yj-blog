import { unstable_cache } from 'next/cache';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { CACHE_TAGS } from '@/db/cache-tags';
import {
  categories,
  postTranslationTags,
  postTranslations,
  posts,
  tags,
} from '@/db/schema';
import type { PostLocale } from '@/lib/post-locale';
import { nextUpdatedAt, translationVersion } from './post-with-tags';

const isPublishedEnglish = and(
  eq(postTranslations.locale, 'en'),
  eq(postTranslations.status, 'published')
);

async function selectEnglishPostBySlugUncached(slug: string) {
  const [row] = await db
    .select({
      translationId: postTranslations.id,
      post: {
        id: posts.id,
        slug: posts.slug,
        title: postTranslations.title,
        content: postTranslations.content,
        contentFormat: postTranslations.contentFormat,
        excerpt: postTranslations.excerpt,
        metaTitle: postTranslations.metaTitle,
        thumbnailUrl: posts.thumbnailUrl,
        views: postTranslations.views,
        publishedAt: postTranslations.publishedAt,
        updatedAt: postTranslations.updatedAt,
      },
      category: { name: categories.name, nameEn: categories.nameEn },
      koreanStatus: posts.status,
    })
    .from(postTranslations)
    .innerJoin(posts, eq(postTranslations.postId, posts.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(and(eq(posts.slug, slug), isPublishedEnglish))
    .limit(1);
  if (!row) return null;

  const tagRows = await db
    .select({ id: tags.id, name: tags.name, slug: tags.slug })
    .from(postTranslationTags)
    .innerJoin(tags, eq(postTranslationTags.tagId, tags.id))
    .where(eq(postTranslationTags.translationId, row.translationId));

  const { post, category, koreanStatus } = row;
  return {
    ...post,
    category: category && { name: category.nameEn?.trim() || category.name },
    tags: tagRows,
    isKoreanPublished: koreanStatus === 'published',
  };
}

export type EnglishPost = NonNullable<
  Awaited<ReturnType<typeof selectEnglishPostBySlugUncached>>
>;

/**
 * 발행된 영어판 상세. 영어판이 없거나 초안이면 null이고, 한국어판의 상태는 보지 않는다.
 * 카테고리 이름이 들어 있어 카테고리가 바뀌어도 갱신한다.
 */
export async function selectEnglishPostBySlug(
  slug: string
): Promise<EnglishPost | null> {
  return unstable_cache(
    () => selectEnglishPostBySlugUncached(slug),
    ['english-post-by-slug', slug],
    { tags: [CACHE_TAGS.posts, CACHE_TAGS.categories] }
  )();
}

/**
 * 발행된 영어판 목록 (최신 발행 순). 사이트맵과 프리렌더에 쓴다.
 */
export const selectPublishedEnglishPosts = unstable_cache(
  async () => {
    const rows = await db
      .select({
        slug: posts.slug,
        updatedAt: postTranslations.updatedAt,
        koreanStatus: posts.status,
      })
      .from(postTranslations)
      .innerJoin(posts, eq(postTranslations.postId, posts.id))
      .where(isPublishedEnglish)
      .orderBy(desc(postTranslations.publishedAt));

    return rows.map(({ koreanStatus, ...row }) => ({
      ...row,
      isKoreanPublished: koreanStatus === 'published',
    }));
  },
  ['published-english-posts'],
  { tags: [CACHE_TAGS.posts] }
);

/**
 * 이 글의 영어판이 발행돼 있는지. 한국어 글의 전환 버튼과 hreflang에 쓴다.
 */
export const selectIsEnglishPublished = unstable_cache(
  async (postId: number): Promise<boolean> => {
    const rows = await db
      .select({ id: postTranslations.id })
      .from(postTranslations)
      .where(and(eq(postTranslations.postId, postId), isPublishedEnglish))
      .limit(1);

    return rows.length > 0;
  },
  ['is-english-published'],
  { tags: [CACHE_TAGS.posts] }
);

/**
 * 방문자가 열 수 있는 글의 제목과 언어판. 댓글을 받을지와 알림에 쓸 제목, 주소를 정한다.
 * preferred 언어판이 공개돼 있으면 그것, 아니면 공개된 다른 언어판이고, 둘 다 비공개이면 null이다.
 * 공개하지 않은 언어판의 제목은 돌려주지 않는다.
 */
export async function selectPublicPost(
  postId: number,
  preferred: PostLocale = 'ko'
): Promise<{
  id: number;
  slug: string;
  title: string;
  locale: PostLocale;
} | null> {
  const [row] = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      status: posts.status,
      englishTitle: postTranslations.title,
    })
    .from(posts)
    .leftJoin(
      postTranslations,
      and(eq(postTranslations.postId, posts.id), isPublishedEnglish)
    )
    .where(eq(posts.id, postId))
    .limit(1);
  if (!row) return null;

  const { id, slug, title, status, englishTitle } = row;
  const korean =
    status === 'published' ? { id, slug, title, locale: 'ko' as const } : null;
  const english =
    englishTitle === null
      ? null
      : { id, slug, title: englishTitle, locale: 'en' as const };
  return preferred === 'en' ? (english ?? korean) : (korean ?? english);
}

/** 글에 영어판을 붙일 때 쓰는 join 조건. 초안도 붙는다 */
export const isEnglishOfPost = and(
  eq(postTranslations.postId, posts.id),
  eq(postTranslations.locale, 'en')
);

const isEnglishOf = (postId: number) =>
  and(eq(postTranslations.postId, postId), eq(postTranslations.locale, 'en'));

/**
 * 관리자가 고칠 영어판. 초안도 읽는다. 내용, 태그, 버전이 서로 다른 시점의 값이 되지 않도록 한 문장으로 읽는다.
 * 글이 없으면 null, 글은 있고 영어판이 없으면 english가 null이다.
 */
export async function selectEnglishVersion(postId: number) {
  const [row] = await db
    .select({
      slug: posts.slug,
      english: {
        title: postTranslations.title,
        content: postTranslations.content,
        contentFormat: postTranslations.contentFormat,
        excerpt: postTranslations.excerpt,
        metaTitle: postTranslations.metaTitle,
        status: postTranslations.status,
        views: postTranslations.views,
        publishedAt: postTranslations.publishedAt,
        updatedAt: postTranslations.updatedAt,
      },
      version: translationVersion.as('version'),
      tagIds: sql<number[]>`coalesce((
        select json_agg(${postTranslationTags.tagId})
        from ${postTranslationTags}
        where ${postTranslationTags.translationId} = ${postTranslations.id}
      ), '[]'::json)`,
    })
    .from(posts)
    .leftJoin(postTranslations, isEnglishOfPost)
    .where(eq(posts.id, postId))
    .limit(1);
  if (!row) return null;

  const { slug, english, version, tagIds } = row;
  return { slug, english: english && { ...english, version, tagIds } };
}

export type EnglishVersion = NonNullable<
  NonNullable<Awaited<ReturnType<typeof selectEnglishVersion>>>['english']
>;

/**
 * 영어판의 발행 상태만 바꾼다. 처음 발행한 날짜를 남기고 한국어판은 건드리지 않는다. 영어판이 없으면 null.
 */
export async function updateTranslationStatus(
  postId: number,
  status: 'draft' | 'published'
) {
  const [updated] = await db
    .update(postTranslations)
    .set({
      status,
      publishedAt:
        status === 'published'
          ? sql`coalesce(${postTranslations.publishedAt}, now())`
          : postTranslations.publishedAt,
      updatedAt: nextUpdatedAt(postTranslations.updatedAt),
    })
    .where(isEnglishOf(postId))
    .returning({
      status: postTranslations.status,
      publishedAt: postTranslations.publishedAt,
    });

  return updated ?? null;
}

/**
 * 영어판이 읽은 버전 그대로일 때만 그 태그 연결과 함께 지운다. 글, 댓글, 사진 기록은 남는다.
 * 지운 것이 있으면 true.
 */
export async function deleteTranslation(
  postId: number,
  version: string
): Promise<boolean> {
  const deleted = await db
    .delete(postTranslations)
    .where(and(isEnglishOf(postId), eq(translationVersion, version)))
    .returning({ id: postTranslations.id });

  return deleted.length > 0;
}
