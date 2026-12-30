'use server';

import { deleteTranslation } from '@/db/queries/post-translations';
import { isAdmin } from '@/lib/admin-auth';
import { revalidatePostCaches } from '@/lib/revalidate-posts';

type Result = { success: true } | { success: false; error: string };

/**
 * 영어판만 지운다. 사진은 한국어판도 쓸 수 있어 파일도 기록도 지우지 않는다.
 */
export async function removeTranslation(postId: number): Promise<Result> {
  if (!(await isAdmin())) {
    return { success: false, error: '인증이 필요합니다' };
  }

  try {
    if (!(await deleteTranslation(postId))) {
      return { success: false, error: '영어판을 찾을 수 없습니다' };
    }

    revalidatePostCaches();
    return { success: true };
  } catch {
    return { success: false, error: '삭제에 실패했습니다' };
  }
}
