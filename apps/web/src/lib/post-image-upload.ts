import { PutObjectCommand } from '@aws-sdk/client-s3';
import { eq, max } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { db } from '@/db';
import { postImages } from '@/db/schema';
import { r2, r2Bucket, r2PublicUrl } from '@/lib/r2';

export type PostImageKind = 'thumbnail' | 'content';

type PutPostImageInput = {
  postId: number;
  type: PostImageKind;
  body: Buffer;
  contentType: string;
};

function getExtension(mimeType: string): string {
  const map: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'image/avif': '.avif',
  };
  return map[mimeType] ?? '.png';
}

/**
 * 글 이미지를 R2에 올리고 post_images에 남길 key와 index를 돌려준다.
 * 관리자 업로드와 봇 API가 함께 쓴다. 인증과 post_images 기록은 호출하는 쪽이 맡는다.
 */
export async function putPostImage({
  postId,
  type,
  body,
  contentType,
}: PutPostImageInput): Promise<{ key: string; index: number; url: string }> {
  // 동시에 올리면 index와 시각이 같을 수 있어 무작위 값으로 주소를 구분한다
  const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}${getExtension(contentType)}`;

  let index: number;
  let key: string;

  if (type === 'thumbnail') {
    index = 0;
    key = `images/post-${postId}/thumbnail-${suffix}`;
  } else {
    const result = await db
      .select({ maxIndex: max(postImages.index) })
      .from(postImages)
      .where(eq(postImages.postId, postId));
    index = (result[0]?.maxIndex ?? 0) + 1;
    key = `images/post-${postId}/image${index}-${suffix}`;
  }

  await r2.send(
    new PutObjectCommand({
      Bucket: r2Bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      // 업로드 키에 타임스탬프와 무작위 값이 포함돼 매 업로드마다 유일한 키가 생성되므로
      // (썸네일 재업로드·인덱스 재사용 시에도 충돌하지 않는다) immutable이 안전하다.
      // 이 헤더가 없으면 next/image는 minimumCacheTTL로 폴백하고,
      // 본문 raw <img>는 브라우저 캐시가 아예 걸리지 않는다.
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return { key, index, url: `${r2PublicUrl}/${key}` };
}
