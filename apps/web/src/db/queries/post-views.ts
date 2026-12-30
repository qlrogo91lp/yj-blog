import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { postTranslations, posts } from '@/db/schema';
import type { PostLocale } from '@/lib/post-locale';

/**
 * 방문한 언어판의 조회수를 하나 올리고 글 번호를 돌려준다. 그 언어판이 없으면 null.
 * 읽지 않고 바로 더하므로 동시에 방문해도 빠지지 않는다. updated_at은 바꾸지 않는다.
 */
export async function updatePostViews(
  slug: string,
  locale: PostLocale
): Promise<number | null> {
  const rows =
    locale === 'en'
      ? await db
          .update(postTranslations)
          .set({ views: sql`${postTranslations.views} + 1` })
          .where(
            and(
              inArray(
                postTranslations.postId,
                db
                  .select({ id: posts.id })
                  .from(posts)
                  .where(eq(posts.slug, slug))
              ),
              eq(postTranslations.locale, 'en'),
              // 초안의 영어 주소는 404다. 연 적이 없는 글로 본다
              eq(postTranslations.status, 'published')
            )
          )
          .returning({ postId: postTranslations.postId })
      : await db
          .update(posts)
          .set({ views: sql`${posts.views} + 1` })
          .where(eq(posts.slug, slug))
          .returning({ postId: posts.id });

  return rows[0]?.postId ?? null;
}
