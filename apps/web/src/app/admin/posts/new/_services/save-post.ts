'use server';

import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  insertPostWithTags,
  postVersion,
  updatePostWithTags,
} from '@/db/queries/post-with-tags';
import { posts } from '@/db/schema';
import { isAdmin } from '@/lib/admin-auth';
import { revalidateShownPost } from '@/lib/clean-unused-photos';
import { findConstraint } from '@/lib/db-error';
import { revalidatePostCaches } from '@/lib/revalidate-posts';
import { postFormSchema } from '@/types/post';

/** 저장하는 사이 봇이 글을 바꿨을 때 다시 읽고 저장하는 횟수의 상한 */
const maxSaveAttempts = 5;

type SavePostInput = {
  postId?: number | null;
  title: string;
  slug: string;
  content: string;
  excerpt?: string;
  metaTitle?: string;
  thumbnailUrl?: string | null;
  categoryId: number | null;
  seriesId: number | null;
  tagIds?: number[];
  /** save는 DB의 지금 발행 상태를 유지하고, publish만 공개한다 */
  intent: 'save' | 'publish';
  /** 직접 누른 저장인지. 공개된 글이면 안 쓰는 사진을 지운다. 자동 저장은 쓰던 중이라 지우지 않는다 */
  isManual?: boolean;
};

type SavePostResult =
  | {
      success: true;
      postId: number;
      status: 'draft' | 'published';
      publishedAt: Date | null;
    }
  | { success: false; error: string };

/**
 * 글을 저장한다. 발행하거나 공개된 글을 직접 눌러 저장했을 때만, 응답을 보낸 뒤 안 쓰는 사진을 지운다.
 * 임시저장과 자동 저장은 지우지 않는다. 쓰는 중이라 되돌리거나 다시 붙여 넣을 수 있다.
 */
export async function savePost(input: SavePostInput): Promise<SavePostResult> {
  if (!(await isAdmin())) {
    return { success: false, error: '인증이 필요합니다' };
  }

  const isPublishing = input.intent === 'publish';
  const parsed = postFormSchema.safeParse({
    ...input,
    // 새 글에만 쓴다. 있는 글은 DB의 상태를 따른다
    status: isPublishing ? 'published' : 'draft',
    contentFormat: 'html',
  });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const {
    title,
    slug,
    content,
    contentFormat,
    excerpt,
    categoryId,
    seriesId,
    status,
    metaTitle,
  } = parsed.data;

  const tagIds = input.tagIds ?? [];

  try {
    if (input.postId) {
      const values = {
        title,
        slug,
        content,
        contentFormat,
        excerpt: excerpt && excerpt.length > 0 ? excerpt : null,
        metaTitle: metaTitle && metaTitle.length > 0 ? metaTitle : null,
        thumbnailUrl: input.thumbnailUrl ?? null,
        categoryId,
        seriesId,
      };
      const saved = await updateLatestPost(
        input.postId,
        values,
        tagIds,
        isPublishing
      );
      if (!saved) {
        return { success: false, error: '글을 찾을 수 없습니다' };
      }

      if (saved.status === 'published' && (isPublishing || input.isManual)) {
        revalidateShownPost();
      } else {
        revalidatePostCaches();
      }
      return { success: true, postId: input.postId, ...saved };
    } else {
      // INSERT
      const publishedAt = status === 'published' ? new Date() : null;
      const newPost = await insertPostWithTags(
        {
          title,
          slug,
          content,
          contentFormat,
          excerpt: excerpt && excerpt.length > 0 ? excerpt : null,
          metaTitle: metaTitle && metaTitle.length > 0 ? metaTitle : null,
          thumbnailUrl: input.thumbnailUrl ?? null,
          categoryId,
          seriesId,
          status,
          publishedAt,
        },
        tagIds
      );

      if (isPublishing) revalidateShownPost();
      else revalidatePostCaches();
      return { success: true, postId: newPost.id, status, publishedAt };
    }
  } catch (error) {
    if (findConstraint(error) === 'posts_slug_unique') {
      // 저장은 됐는데 답이 끊긴 뒤 다시 저장해도 여기로 온다
      return {
        success: false,
        error:
          '이미 사용 중인 slug입니다. 글 목록에 같은 글이 있으면 그 글을 이어서 쓰고, 없으면 SEO 설정에서 slug를 바꿔 주세요',
      };
    }
    return { success: false, error: '저장에 실패했습니다' };
  }
}

/**
 * 글을 읽고, 읽은 그대로일 때만 저장한다. 그 사이 봇이 저장했으면 다시 읽고 저장한다.
 *
 * 조건 없이 저장하면 봇의 저장이 끝나기를 기다렸다가 이어서 실행되는데, 봇이 붙인 태그는
 * 문장이 시작된 뒤에 생겨 보이지 않으므로 지워지지 않고 섞인다. 글이 없으면 null.
 *
 * 발행 상태도 읽은 값을 유지한다. 편집 화면이 아는 상태는 열었을 때의 것이라, 그 값을 쓰면 다른 곳에서
 * 비공개로 바꾼 글이 다시 공개되거나 발행한 글이 비공개로 돌아간다.
 */
async function updateLatestPost(
  postId: number,
  values: Partial<typeof posts.$inferInsert>,
  tagIds: number[],
  isPublishing: boolean
): Promise<{
  status: 'draft' | 'published';
  publishedAt: Date | null;
} | null> {
  for (let attempt = 1; attempt <= maxSaveAttempts; attempt++) {
    const [current] = await db
      .select({
        status: posts.status,
        publishedAt: posts.publishedAt,
        version: postVersion,
      })
      .from(posts)
      .where(eq(posts.id, postId))
      .limit(1);
    if (!current) return null;

    // publishedAt은 클라이언트 입력을 신뢰하지 않고 DB 현재값 기준으로 결정한다.
    // - 이미 있으면 유지한다. 비공개로 바꾼 글도 다시 공개할 때 처음 발행일을 쓴다
    // - 없으면 발행할 때(첫 발행) 지금으로 채운다
    const status = isPublishing ? 'published' : current.status;
    const publishedAt =
      current.publishedAt ?? (status === 'published' ? new Date() : null);

    const saved = await updatePostWithTags(
      and(eq(posts.id, postId), eq(postVersion, current.version)),
      { ...values, status, publishedAt },
      tagIds
    );
    if (saved) return { status, publishedAt };
  }
  throw new Error('저장하는 동안 글이 계속 바뀌었습니다');
}
