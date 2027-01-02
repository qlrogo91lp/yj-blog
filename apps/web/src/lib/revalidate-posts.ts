import { revalidatePath, revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { CACHE_TAGS } from '@/db/cache-tags';
import { getPostPath } from '@/lib/post-locale';

/**
 * 글이 저장·발행·되돌리기·삭제된 뒤 글에서 파생된 캐시를 모두 무효화한다.
 *
 * 'max' 프로필은 다음 방문자에게 옛 내용을 한 번 더 보여 준 뒤 갱신한다.
 * 초안으로 되돌린 글이 공개 화면에 남거나 글 수가 어긋나지 않도록 바로 만료시킨다.
 */
export function revalidatePostCaches(): void {
  revalidateTag(CACHE_TAGS.posts, { expire: 0 });
  revalidateTag(CACHE_TAGS.series, { expire: 0 });
  revalidateTag(CACHE_TAGS.tags, { expire: 0 });
  revalidatePath('/admin/posts');
}

/** 캐시를 한 번 더 만료시키기까지 기다리는 시간. 공개 화면을 처음 만드는 시간보다 넉넉히 길게 둔다 */
const recheckMs = 5_000;

/**
 * 잠시 기다렸다가 글 캐시를 한 번 더 만료시킨다. 응답을 보낸 뒤 after()에서 부른다.
 *
 * 캐시는 읽기 시작한 때가 아니라 저장한 때로 새것인지 가린다. 글을 바꾸기 전에 읽기 시작한 방문이
 * 바꾼 뒤에 저장되면 옛 화면이 다음 저장 때까지 계속 보인다.
 */
export async function revalidatePostCachesAgain(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, recheckMs));
  revalidatePostCaches();
}

/** 글이나 영어판을 내리거나 지운 뒤 부른다. 내린 글이 계속 열리지 않게 한 번 더 만료시킨다. */
export function revalidateHiddenPost(): void {
  revalidatePostCaches();
  after(revalidatePostCachesAgain);
}

/**
 * 카테고리를 더하거나 고치거나 지운 뒤 카테고리와, 카테고리 이름이 담긴 글 조회를 함께 무효화한다.
 * 이름을 고친 뒤 처음 여는 글에도 새 이름이 보이도록 바로 만료시킨다.
 */
export function revalidateCategoryCaches(): void {
  revalidateTag(CACHE_TAGS.categories, { expire: 0 });
  revalidateTag(CACHE_TAGS.posts, { expire: 0 });
  revalidatePath('/admin/categories');
}

/**
 * 글 하나에 댓글이 달리거나 지워진 뒤 두 언어판의 글 화면을 갱신한다.
 *
 * selectCommentsByPostId가 unstable_cache로 감싸져 있어 revalidatePath만으로는
 * 캐시 엔트리가 무효화되지 않는다. 태그 무효화가 반드시 함께 필요하다.
 */
export function revalidatePostComments(postSlug: string): void {
  revalidateTag(CACHE_TAGS.comments, { expire: 0 });
  revalidatePath(getPostPath(postSlug, 'ko'));
  revalidatePath(getPostPath(postSlug, 'en'));
}
