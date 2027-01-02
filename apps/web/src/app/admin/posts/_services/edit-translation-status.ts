'use server';

import { updateTranslationStatus } from '@/db/queries/post-translations';
import { isAdmin } from '@/lib/admin-auth';
import { revalidateShownPost } from '@/lib/clean-unused-photos';
import { revalidateHiddenPost } from '@/lib/revalidate-posts';

type Result =
  | {
      success: true;
      status: 'draft' | 'published';
      publishedAt: Date | null;
    }
  | { success: false; error: string };

/** 영어판만 공개하거나 내린다. 한국어판의 상태는 그대로다. */
export async function editTranslationStatus(
  postId: number,
  status: 'draft' | 'published'
): Promise<Result> {
  if (!(await isAdmin())) {
    return { success: false, error: '인증이 필요합니다' };
  }

  if (status !== 'draft' && status !== 'published') {
    return { success: false, error: '잘못된 상태값입니다' };
  }

  try {
    const updated = await updateTranslationStatus(postId, status);
    if (!updated) {
      return { success: false, error: '영어판을 찾을 수 없습니다' };
    }

    if (status === 'draft') revalidateHiddenPost();
    else revalidateShownPost();
    return { success: true, ...updated };
  } catch {
    return { success: false, error: '상태 변경에 실패했습니다' };
  }
}
