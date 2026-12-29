'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { CACHE_TAGS } from '@/db/cache-tags';
import { softDeleteComment } from '@/db/queries/comments';
import { isAdmin } from '@/lib/admin-auth';

type Result = { success: true } | { success: false; error: string };

export async function removeComment(commentId: number): Promise<Result> {
  if (!(await isAdmin())) return { success: false, error: '인증이 필요합니다' };

  try {
    await softDeleteComment(commentId);
    revalidateTag(CACHE_TAGS.comments, { expire: 0 });
    revalidatePath('/admin/comments');
    return { success: true };
  } catch {
    return { success: false, error: '삭제에 실패했습니다' };
  }
}
