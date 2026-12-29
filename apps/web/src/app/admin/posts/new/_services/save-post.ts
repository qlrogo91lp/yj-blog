'use server';

import { auth } from '@clerk/nextjs/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  insertPostWithTags,
  postVersion,
  updatePostWithTags,
} from '@/db/queries/post-with-tags';
import { posts } from '@/db/schema';
import { cleanupOrphanImages } from '@/lib/cleanup-post-images';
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
  status: 'draft' | 'published';
};

type SavePostResult =
  | {
      success: true;
      postId: number;
      status: 'draft' | 'published';
      publishedAt: Date | null;
    }
  | { success: false; error: string };

export async function savePost(input: SavePostInput): Promise<SavePostResult> {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: '인증이 필요합니다' };
  }

  const parsed = postFormSchema.safeParse({ ...input, contentFormat: 'html' });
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
        status,
      };
      const saved = await updateLatestPost(input.postId, values, tagIds);
      if (!saved) {
        return { success: false, error: '글을 찾을 수 없습니다' };
      }
      const { publishedAt } = saved;

      await cleanupOrphanImages(input.postId);

      revalidatePostCaches();
      return { success: true, postId: input.postId, status, publishedAt };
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

      await cleanupOrphanImages(newPost.id);

      revalidatePostCaches();
      return { success: true, postId: newPost.id, status, publishedAt };
    }
  } catch (error) {
    if (findConstraint(error) === 'posts_slug_unique') {
      return { success: false, error: '이미 사용 중인 slug입니다' };
    }
    return { success: false, error: '저장에 실패했습니다' };
  }
}

/**
 * 글을 읽고, 읽은 그대로일 때만 저장한다. 그 사이 봇이 저장했으면 다시 읽고 저장한다.
 *
 * 조건 없이 저장하면 봇의 저장이 끝나기를 기다렸다가 이어서 실행되는데, 봇이 붙인 태그는
 * 문장이 시작된 뒤에 생겨 보이지 않으므로 지워지지 않고 섞인다. 글이 없으면 null.
 */
async function updateLatestPost(
  postId: number,
  values: Partial<typeof posts.$inferInsert> & {
    status: 'draft' | 'published';
  },
  tagIds: number[]
): Promise<{ publishedAt: Date | null } | null> {
  for (let attempt = 1; attempt <= maxSaveAttempts; attempt++) {
    const [current] = await db
      .select({ publishedAt: posts.publishedAt, version: postVersion })
      .from(posts)
      .where(eq(posts.id, postId))
      .limit(1);
    if (!current) return null;

    // publishedAt은 클라이언트 입력을 신뢰하지 않고 DB 현재값 기준으로 결정한다.
    // - published: 이미 있으면 유지, 없으면(첫 발행) 지금
    // - draft: null
    const publishedAt =
      values.status === 'published'
        ? (current.publishedAt ?? new Date())
        : null;

    const saved = await updatePostWithTags(
      and(eq(posts.id, postId), eq(postVersion, current.version)),
      { ...values, publishedAt },
      tagIds
    );
    if (saved) return { publishedAt };
  }
  throw new Error('저장하는 동안 글이 계속 바뀌었습니다');
}
