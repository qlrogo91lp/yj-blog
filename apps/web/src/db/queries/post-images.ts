import { and, eq, inArray, notExists, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { postImages, postTranslations, posts } from '@/db/schema';

/** 올린 뒤 이 시간이 지나야 정리 대상이 된다. 올리고 아직 본문에 넣지 않은 사진을 지킨다. */
const orphanGracePeriod = '24 hours';

/**
 * 이 글에 올린 사진 가운데 저장된 어떤 글의 어떤 언어판에서도 쓰지 않는 사진.
 *
 * 잘못 고르면 R2에서 되돌릴 수 없으므로 애매하면 쓰는 사진으로 본다.
 * - 한 문장으로 읽는다. 한 언어판이라도 읽지 못하면 던지고 아무것도 고르지 않는다
 * - `src` 속성만 찾지 않고 key가 본문에 글자로 남아 있기만 해도 쓰는 사진이다
 */
export async function selectOrphanImages(
  postId: number
): Promise<{ id: number; key: string }[]> {
  return db
    .select({ id: postImages.id, key: postImages.key })
    .from(postImages)
    .where(
      and(
        eq(postImages.postId, postId),
        sql`${postImages.createdAt} < now() - ${orphanGracePeriod}::interval`,
        notExists(
          db
            .select({ id: posts.id })
            .from(posts)
            .where(
              or(
                sql`strpos(${posts.content}, ${postImages.key}) > 0`,
                sql`strpos(${posts.thumbnailUrl}, ${postImages.key}) > 0`
              )
            )
        ),
        notExists(
          db
            .select({ id: postTranslations.id })
            .from(postTranslations)
            .where(
              sql`strpos(${postTranslations.content}, ${postImages.key}) > 0`
            )
        )
      )
    );
}

export async function deletePostImages(ids: number[]): Promise<void> {
  await db.delete(postImages).where(inArray(postImages.id, ids));
}
