'use server';

import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  insertPostWithTags,
  postVersion,
  updatePostWithTags,
} from '@/db/queries/post-with-tags';
import { postImages, posts } from '@/db/schema';
import { isAdmin } from '@/lib/admin-auth';
import { deleteR2Objects, r2PublicUrl } from '@/lib/r2';
import { revalidatePostCaches } from '@/lib/revalidate-posts';
import { postFormSchema } from '@/types/post';
import { extractR2Keys } from '../_utils/extract-r2-keys';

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
  /** 올렸지만 아직 본문에 넣지 않은 사진. 정리하지 않는다 */
  unplacedPhotoUrl?: string | null;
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
  if (!(await isAdmin())) {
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

      await cleanupOrphanImages(input.postId, content, [
        input.thumbnailUrl,
        input.unplacedPhotoUrl,
      ]);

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

      await cleanupOrphanImages(newPost.id, content, [
        input.thumbnailUrl,
        input.unplacedPhotoUrl,
      ]);

      revalidatePostCaches();
      return { success: true, postId: newPost.id, status, publishedAt };
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('unique')) {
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

/**
 * 본문과 otherUrls(썸네일, 아직 넣지 않은 사진)에 쓰이지 않는 이미지를 R2와 post_images에서 정리한다.
 * 저장 시점에만 실행하므로 편집 중 잘라내기·Undo로 파일이 사라지지 않는다.
 * 실패는 무시한다 — 고아 파일이 남는 게 저장 실패보다 낫다.
 */
async function cleanupOrphanImages(
  postId: number,
  content: string,
  otherUrls: (string | null | undefined)[]
): Promise<void> {
  // r2PublicUrl이 비어 있으면(env 미설정 등) 본문·썸네일 속 이미지가 실제로
  // 어떤 R2 key를 가리키는지 안전하게 판별할 수 없다. 이 상태로 진행하면
  // extractR2Keys가 빈 Set을 반환해 모든 post_images row를 고아로 오판하고
  // 전부 삭제해버린다 — 정리를 건너뛰는 게 안전하다(고아가 한 번 더 저장될
  // 때까지 남는 건 무해하지만, 전체 오삭제는 되돌릴 수 없다).
  if (!r2PublicUrl) return;

  try {
    const keep = extractR2Keys(content, r2PublicUrl);
    for (const url of otherUrls) {
      if (url?.startsWith(`${r2PublicUrl}/`)) {
        keep.add(url.slice(r2PublicUrl.length + 1));
      }
    }

    const rows = await db
      .select({ id: postImages.id, key: postImages.key })
      .from(postImages)
      .where(eq(postImages.postId, postId));

    const orphans = rows.filter((row) => !keep.has(row.key));
    if (orphans.length === 0) return;

    await deleteR2Objects(orphans.map((row) => row.key));
    await db.delete(postImages).where(
      inArray(
        postImages.id,
        orphans.map((row) => row.id)
      )
    );
  } catch {
    // 정리 실패는 저장 결과에 영향을 주지 않는다
  }
}
