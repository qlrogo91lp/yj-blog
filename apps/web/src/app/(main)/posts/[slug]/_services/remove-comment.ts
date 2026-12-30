'use server';

import bcrypt from 'bcryptjs';
import {
  selectCommentPasswordHash,
  softDeleteComment,
} from '@/db/queries/comments';
import { type PostLocale, toPostLocale } from '@/lib/post-locale';
import { revalidatePostComments } from '@/lib/revalidate-posts';
import { createCommentPasswordSchema } from '@/types/comment';
import { postCopy } from '../_utils/post-copy';

type Result = { success: true } | { success: false; error: string };

export async function removeComment(
  commentId: number,
  postSlug: string,
  formData: unknown,
  locale: PostLocale
): Promise<Result> {
  // 브라우저가 보낸 값이라 타입대로 온다고 믿지 않는다
  const safeLocale = toPostLocale(locale);
  const copy = postCopy[safeLocale];
  const parsed = createCommentPasswordSchema(safeLocale).safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const comment = await selectCommentPasswordHash(commentId);
  if (!comment) return { success: false, error: copy.commentNotFound };

  const isValid = await bcrypt.compare(
    parsed.data.password,
    comment.passwordHash
  );
  if (!isValid) return { success: false, error: copy.wrongPassword };

  await softDeleteComment(commentId);
  revalidatePostComments(postSlug);
  return { success: true };
}
