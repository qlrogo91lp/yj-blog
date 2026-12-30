'use server';

import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { insertComment, selectReplyTarget } from '@/db/queries/comments';
import { selectPublicPost } from '@/db/queries/post-translations';
import { getBlogSettings } from '@/db/queries/settings';
import { isAdmin } from '@/lib/admin-auth';
import { sendReplyNotification } from '@/lib/email';
import { revalidatePostComments } from '@/lib/revalidate-posts';
import { adminReplyFormSchema } from '@/types/comment';

type Result =
  | {
      success: true;
      /** 댓글 쓴 사람이 메일 주소를 남겼지만 공개된 언어판이 없어 보내지 않았는지 */
      isMailSkipped: boolean;
    }
  | { success: false; error: string };

export async function addAdminReply(
  postId: number,
  postSlug: string,
  parentId: number,
  formData: unknown
): Promise<Result> {
  if (!(await isAdmin())) {
    return { success: false, error: '인증이 필요합니다' };
  }

  const parsed = adminReplyFormSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    const settings = await getBlogSettings();
    const authorName = settings?.blogName ?? '운영자';
    const passwordHash = await bcrypt.hash(crypto.randomUUID(), 10);

    // 관리자 화면에는 언어가 없어 답하는 댓글의 언어를 따른다
    const parent = await selectReplyTarget(parentId);
    const locale = parent?.locale ?? 'ko';

    await insertComment({
      postId,
      parentId,
      authorName,
      email: null,
      passwordHash,
      content: parsed.data.content,
      isAuthor: true,
      locale,
    });

    // 공개된 언어판이 없으면 열 수 있는 주소가 없어 메일을 보내지 않는다
    const post = await selectPublicPost(postId, locale);
    if (parent?.email && post) {
      await sendReplyNotification({
        to: parent.email,
        postTitle: post.title,
        // postSlug는 브라우저가 보낸 값이라 메일 링크에 쓰지 않는다
        postSlug: post.slug,
        locale: post.locale,
        authorName,
        replyContent: parsed.data.content,
      }).catch(() => {});
    }

    // 관리자 답글에는 Discord 알림(sendCommentNotification)을 태우지 않는다 — 본인 답글까지 울리면 소음이다
    revalidatePostComments(postSlug);
    revalidatePath('/admin/comments');
    return { success: true, isMailSkipped: !!parent?.email && !post };
  } catch {
    return { success: false, error: '답글 작성에 실패했습니다' };
  }
}
