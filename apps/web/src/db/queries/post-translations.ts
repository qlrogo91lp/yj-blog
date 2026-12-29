import { unstable_cache } from 'next/cache';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { CACHE_TAGS } from '@/db/cache-tags';
import {
  categories,
  postTranslationTags,
  postTranslations,
  posts,
  tags,
} from '@/db/schema';

const isPublishedEnglish = and(
  eq(postTranslations.locale, 'en'),
  eq(postTranslations.status, 'published')
);

async function selectEnglishPostBySlugUncached(slug: string) {
  const [row] = await db
    .select({
      translationId: postTranslations.id,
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

  const {
    translationId: _translationId,
    koreanStatus,
    category,
    ...post
  } = row;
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
