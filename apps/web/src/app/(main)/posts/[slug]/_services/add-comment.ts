'use server';

import bcrypt from 'bcryptjs';
import {
  insertComment,
  selectCommentPostId,
  selectReplyTarget,
} from '@/db/queries/comments';
import { selectPublicPost } from '@/db/queries/post-translations';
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
  const failure: Result = {
    success: false,
    error: postCopy[safeLocale].commentFailed,
  };
  const parsed = createCommentFormSchema(safeLocale).safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { authorName, email, password, content, parentId } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 10);
  const emailValue = email === '' ? null : (email ?? null);

  try {
    // 번호도 브라우저가 보낸 값이라, 공개된 글과 그 글에 달린 댓글일 때만 저장한다.
    // 영어판만 발행된 글도 댓글을 받는다. 아니면 이유를 나누지 않고 같은 답을 준다
    const post = await selectPublicPost(postId);
    if (!post) return failure;
    if (parentId && (await selectCommentPostId(parentId)) !== post.id) {
      return failure;
    }

    await insertComment({
      postId: post.id,
      parentId,
      authorName,
      email: emailValue,
      passwordHash,
      content,
      locale: safeLocale,
    });

    // postSlug는 브라우저가 보낸 값이라 알림의 주소는 DB에서 찾은 것을 쓴다
    sendCommentNotification({
      postTitle: post.title,
      postSlug: post.slug,
      locale: post.locale,
      authorName,
      content,
      isReply: !!parentId,
    }).catch(() => {});

    if (parentId) {
      const parent = await selectReplyTarget(parentId);
      // 받는 사람이 댓글을 쓴 언어로 보낸다
      const mailPost = await selectPublicPost(post.id, parent?.locale);
      if (parent?.email && mailPost) {
        await sendReplyNotification({
          to: parent.email,
          postTitle: mailPost.title,
          postSlug: mailPost.slug,
          locale: mailPost.locale,
          authorName,
          replyContent: content,
        }).catch(() => {});
      }
    }

    revalidatePostComments(postSlug);
    return { success: true };
  } catch {
    return failure;
  }
}
