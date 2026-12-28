import { revalidatePath, revalidateTag } from 'next/cache';
import { CACHE_TAGS } from '@/db/cache-tags';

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
