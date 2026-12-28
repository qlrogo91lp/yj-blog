'use server';

import { auth } from '@clerk/nextjs/server';
import { db } from '@/db';
import { postImages, posts } from '@/db/schema';
import { putPostImage } from '@/lib/post-image-upload';

async function createDraftPost(): Promise<number> {
  const [draft] = await db
    .insert(posts)
    .values({
      title: '',
      slug: `draft-${Date.now()}`,
      content: '',
      status: 'draft',
    })
    .returning({ id: posts.id });
  return draft.id;
}

type UploadResult =
  | { url: string; postId: number; error?: never }
  | { url?: never; postId?: never; error: string };

export async function uploadImage(
  formData: FormData,
  postId: number | null,
  type: 'thumbnail' | 'content'
): Promise<UploadResult> {
  const { userId } = await auth();
  if (!userId) {
    return { error: '인증이 필요합니다' };
  }

  const file = formData.get('file') as File | null;
  if (!file) {
    return { error: '파일이 없습니다' };
  }

  if (!file.type.startsWith('image/')) {
    return { error: '이미지 파일만 업로드 가능합니다' };
  }

  if (file.size > 10 * 1024 * 1024) {
    return { error: '파일 크기는 10MB 이하여야 합니다' };
  }

  try {
    const resolvedPostId = postId ?? (await createDraftPost());
    const { key, index, url } = await putPostImage({
      postId: resolvedPostId,
      type,
      body: Buffer.from(await file.arrayBuffer()),
      contentType: file.type,
    });

    await db.insert(postImages).values({
      postId: resolvedPostId,
      key,
      type,
      index,
    });

    return { url, postId: resolvedPostId };
  } catch {
    return { error: '업로드에 실패했습니다' };
  }
}
