import { and, eq, inArray, lt, ne, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/db';
import { postImages, postTranslations, posts } from '@/db/schema';

/** key의 영문·숫자 조각 사이에 올 수 있는 것: 기호, 인코딩한 글자(%2F, %252F), HTML 엔티티(&amp;, &#37;2F) */
const separator =
  '([^A-Za-z0-9]|(%|&#(37|x25);)(25)*[0-9A-Fa-f]{2}|&(amp;)*#?[A-Za-z0-9]+;)+';

/**
 * key의 영문·숫자 조각이 차례대로 이어져 있는지 보는 정규식. `images/a-1 사진.png` → `images…a…1…png`
 *
 * 같은 사진도 본문에는 여러 모양으로 들어간다(%20, %2F, &amp;, `/_next/image?url=…`). 어느 모양이든
 * 영문과 숫자는 그대로이므로, 이 정규식에 걸리지 않으면 쓰지 않는 사진이다. 드물게 쓰지 않는 사진이 걸릴 수는
 * 있지만 그때는 파일이 남을 뿐이다. 영문과 숫자가 하나도 없는 key는 가릴 수 없어 모든 글에 걸린다.
 *
 * 조각 사이에 다른 영문이나 숫자가 끼는 것은 받지 않는다. 2026년 8월 전의 key(`images/post-3/image1.png`)는
 * 조각이 짧아, 받으면 다른 글의 사진 번호와 시각에 흔하게 걸린다.
 */
const keyPattern = sql`regexp_replace(
  regexp_replace(${postImages.key}, '^[^A-Za-z0-9]+|[^A-Za-z0-9]+$', '', 'g'),
  '[^A-Za-z0-9]+', ${separator}, 'g'
)`;

const owner = alias(posts, 'owner');

/**
 * 글이 post_images의 사진을 쓰는지. 글에서 사진 주소를 담는 칸은 두 언어판의 본문과 대표 사진뿐이다.
 * 사진 주소를 담는 칸을 늘리면 여기서도 봐야 한다. 발행 상태는 보지 않는다. 초안에서 쓰는 사진도 지킨다.
 * 대표 사진이 없으면 false가 아니라 null이 나오므로, 쓰지 않는 글은 `is not true`로 찾는다.
 */
const isImageUsedBy = (post: typeof posts | typeof owner) => sql`(
  ${post.content} ~ ${keyPattern}
  or ${post.thumbnailUrl} ~ ${keyPattern}
  or exists (
    select 1 from ${postTranslations}
    where ${postTranslations.postId} = ${post.id}
      and ${postTranslations.content} ~ ${keyPattern}
  )
)`;

/** 올린 지 이만큼 안 된 사진은 쓰지 않는 것으로 보지 않는다. 다른 편집 화면에 올려 두고 아직 저장하지 않았을 수 있다 */
const unusedImageMinAge = sql`interval '1 hour'`;

/**
 * 어느 글에서도 쓰지 않는 사진. ids를 주면 그 가운데서만 찾는다.
 *
 * 제목이 빈 글은 새 글에 사진을 올릴 때 만든 초안이고, 한 번도 저장한 적이 없다(저장에는 제목이 필요하다).
 * 제목을 쓰기 전에는 자동 저장도 돌지 않아 쓰는 중인 사진이 DB에 보이지 않으므로, 이 글의 사진은 뺀다.
 */
export async function selectUnusedImages(
  ids?: number[]
): Promise<{ id: number; key: string }[]> {
  return db
    .select({ id: postImages.id, key: postImages.key })
    .from(postImages)
    .innerJoin(owner, eq(owner.id, postImages.postId))
    .where(
      and(
        ne(owner.title, ''),
        ids && inArray(postImages.id, ids),
        lt(postImages.createdAt, sql`now() - ${unusedImageMinAge}`),
        // 거의 모든 사진은 올린 글에서 쓴다. 먼저 걸러야 사진마다 모든 글을 훑지 않는다
        sql`${isImageUsedBy(owner)} is not true`,
        notExists(
          db
            .select({ one: sql`1` })
            .from(posts)
            .where(isImageUsedBy(posts))
        )
      )
    )
    .orderBy(postImages.id);
}

/** 사진 기록을 지운다. 파일을 지운 뒤에 부른다. 기록이 없으면 남은 파일을 찾을 수 없다. */
export async function deleteImageRecords(ids: number[]): Promise<void> {
  await db.delete(postImages).where(inArray(postImages.id, ids));
}

/**
 * 글을 지운다(영어판, 댓글, 사진 기록은 cascade). 다른 글이 쓰는 사진의 기록은 그 글로 옮겨 남기고,
 * 아무도 쓰지 않아 파일을 지워도 되는 key를 돌려준다. 글이 없으면 null.
 *
 * neon-http는 대화형 트랜잭션이 없어 한 문장으로 실행한다. 나누면 중간에 실패했을 때 글은 남고
 * 기록만 옮겨지거나, 글과 함께 기록이 사라진다. cascade는 문장이 끝난 뒤 돌아서 옮긴 기록은 지우지 않는다.
 */
export async function deletePostKeepingUsedImages(
  postId: number
): Promise<{ unusedKeys: string[] } | null> {
  const result = await db.execute<{ unusedKeys: string[] }>(sql`
    with images as (
      select ${postImages.id} as id, ${postImages.key} as key, (
        select ${posts.id} from ${posts}
        where ${posts.id} <> ${postId} and ${isImageUsedBy(posts)}
        order by ${posts.id}
        limit 1
      ) as user_id
      from ${postImages}
      where ${postImages.postId} = ${postId}
    ),
    moved as (
      update ${postImages} set post_id = images.user_id
      from images
      where ${postImages.id} = images.id and images.user_id is not null
    ),
    deleted as (
      delete from ${posts} where ${posts.id} = ${postId} returning 1
    )
    select coalesce(
      (select json_agg(images.key order by images.id) from images where images.user_id is null),
      '[]'::json
    ) as "unusedKeys"
    from deleted
  `);

  return result.rows[0] ?? null;
}
