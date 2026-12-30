import { z } from 'zod';

/** 이 시간이 지나도 답이 없으면 끊는다. 저장과 발행이 사진을 기다리므로 끝없이 두면 안 된다 */
export const sendTimeoutMs = 60_000;

const answerSchema = z.union([
  z.object({ url: z.string(), postId: z.number() }),
  z.object({ error: z.string() }),
]);

/** 사진을 서버에 올린다. 연결이 끊기거나 답이 없거나 알 수 없는 답이면 거절한다 */
export async function sendPhoto(
  file: File,
  postId: number | null,
  type: 'thumbnail' | 'content'
): Promise<z.infer<typeof answerSchema>> {
  const body = new FormData();
  body.append('file', file);
  body.append('type', type);
  if (postId !== null) body.append('postId', String(postId));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), sendTimeoutMs);
  try {
    const response = await fetch('/admin/posts/images', {
      method: 'POST',
      body,
      signal: controller.signal,
    });
    return answerSchema.parse(await response.json());
  } finally {
    clearTimeout(timer);
  }
}
