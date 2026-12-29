'use server';

import bcrypt from 'bcryptjs';
import { insertComment, selectCommentEmail } from '@/db/queries/comments';
import { selectPostBySlug } from '@/db/queries/posts';
import { sendCommentNotification } from '@/lib/discord';
import { sendReplyNotification } from '@/lib/email';
import { type PostLocale, toPostLocale } from '@/lib/post-locale';
import { revalidatePostComments } from '@/lib/revalidate-posts';
import { createCommentFormSchema } from '@/types/comment';
import { postCopy } from '../_utils/post-copy';

type Result = { success: true } | { success: false; error: string };

export async function addComment(
  postId: number,
  postSlug: string,
  formData: unknown,
  locale: PostLocale
): Promise<Result> {
  // 브라우저가 보낸 값이라 타입대로 온다고 믿지 않는다
  const safeLocale = toPostLocale(locale);
  const parsed = createCommentFormSchema(safeLocale).safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { authorName, email, password, content, parentId } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 10);
  const emailValue = email === '' ? null : (email ?? null);

  try {
    await insertComment({
      postId,
      parentId,
      authorName,
      email: emailValue,
      passwordHash,
      content,
    });

    const post = await selectPostBySlug(postSlug);
    if (post) {
      sendCommentNotification({
        postTitle: post.title,
        postSlug,
        authorName,
        content,
        isReply: !!parentId,
      }).catch(() => {});
    }

    if (parentId && post) {
      const parent = await selectCommentEmail(parentId);
      if (parent?.email) {
        await sendReplyNotification({
          to: parent.email,
          postTitle: post.title,
          postSlug,
          authorName,
          replyContent: content,
        }).catch(() => {});
      }
    }

    revalidatePostComments(postSlug);
    return { success: true };
  } catch {
    return { success: false, error: postCopy[safeLocale].commentFailed };
  }
}
