'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import bcrypt from 'bcryptjs';
import { CACHE_TAGS } from '@/db/cache-tags';
import {
  insertComment,
  selectCommentEmail,
  selectCommentPostId,
} from '@/db/queries/comments';
import { selectPostById } from '@/db/queries/posts';
import { sendCommentNotification } from '@/lib/discord';
import { sendReplyNotification } from '@/lib/email';
import { commentFormSchema } from '@/types/comment';

type Result = { success: true } | { success: false; error: string };

const failure: Result = { success: false, error: '댓글 작성에 실패했습니다' };

export async function addComment(
  postId: number,
  postSlug: string,
  formData: unknown
): Promise<Result> {
  const parsed = commentFormSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { authorName, email, password, content, parentId } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 10);
  const emailValue = email === '' ? null : (email ?? null);

  try {
    // 번호도 브라우저가 보낸 값이라, 공개된 글과 그 글에 달린 댓글일 때만 저장한다.
    // 아니면 이유를 나누지 않고 같은 답을 준다
    const post = await selectPostById(postId);
    if (post?.status !== 'published') return failure;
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
    });

    // postSlug는 브라우저가 보낸 값이라 알림의 주소는 DB에서 찾은 것을 쓴다
    sendCommentNotification({
      postTitle: post.title,
      postSlug: post.slug,
      authorName,
      content,
      isReply: !!parentId,
    }).catch(() => {});

    if (parentId) {
      const parent = await selectCommentEmail(parentId);
      if (parent?.email) {
        await sendReplyNotification({
          to: parent.email,
          postTitle: post.title,
          postSlug: post.slug,
          authorName,
          replyContent: content,
        }).catch(() => {});
      }
    }

    // selectCommentsByPostId가 unstable_cache로 감싸져 있어 revalidatePath만으로는
    // 캐시 엔트리가 무효화되지 않는다. 태그 무효화가 반드시 함께 필요하다.
    revalidateTag(CACHE_TAGS.comments, { expire: 0 });
    revalidatePath(`/posts/${postSlug}`);
    return { success: true };
  } catch {
    return failure;
  }
}
