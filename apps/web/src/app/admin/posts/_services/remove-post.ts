'use server';

import { revalidateTag } from 'next/cache';
import { CACHE_TAGS } from '@/db/cache-tags';
import { deletePostKeepingUsedImages } from '@/db/queries/post-images';
import { isAdmin } from '@/lib/admin-auth';
import { deleteR2Objects } from '@/lib/r2';
import { revalidateHiddenPost } from '@/lib/revalidate-posts';

type Result =
  /** warning은 글은 지웠지만 사진 파일이 남았을 때만 있다 */
  { success: true; warning?: string } | { success: false; error: string };

function revalidateRemovedPost(): void {
  revalidateHiddenPost();
  revalidateTag(CACHE_TAGS.comments, { expire: 0 });
}

/**
 * 글과 그 글에서만 쓰던 사진을 지운다. 다른 글이 쓰는 사진은 남긴다.
 * 파일은 글을 지운 뒤에 지운다. 먼저 지우면 글 삭제가 실패했을 때 사진만 없는 글이 남는다.
 */
export async function removePost(postId: number): Promise<Result> {
  if (!(await isAdmin())) {
    return { success: false, error: '인증이 필요합니다' };
  }

  let unusedKeys: string[];
  try {
    const deleted = await deletePostKeepingUsedImages(postId);
    if (!deleted) {
      // 앞서 지웠는데 답이 끊겼으면 목록과 공개 화면에 아직 남아 있다
      revalidateRemovedPost();
      return { success: false, error: '글을 찾을 수 없습니다' };
    }
    unusedKeys = deleted.unusedKeys;
  } catch (error) {
    console.error('[remove-post] 글을 지웠는지 알 수 없음', postId, error);
    return {
      success: false,
      error: '삭제하지 못했거나 답이 끊겼습니다. 다시 눌러 확인해 주세요',
    };
  }

  revalidateRemovedPost();

  const failedKeys = await deleteR2Objects(unusedKeys);
  if (failedKeys.length === 0) return { success: true };

  // 사진 기록은 글과 함께 지워져, 남은 파일을 찾을 단서가 이 로그뿐이다
  console.error('[remove-post] 지우지 못한 사진 파일', failedKeys);
  return {
    success: true,
    warning: `글은 지웠지만 사진 파일 ${failedKeys.length}개를 지우지 못해 저장소에 남았습니다`,
  };
}
