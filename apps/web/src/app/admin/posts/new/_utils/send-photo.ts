import { z } from 'zod';

/** 이 시간이 지나도 답이 없으면 끊는다. 저장과 발행이 사진을 기다리므로 끝없이 두면 안 된다 */
export const sendTimeoutMs = 60_000;

/** 느린 연결(0.2Mbps)에서도 큰 사진을 다 보낼 수 있게, 보낼 크기만큼 더 기다린다 */
const slowestBytesPerMs = 25;

const answerSchema = z.union([
  z.object({ url: z.string(), postId: z.number() }),
  z.object({ error: z.string() }),
]);

/** 사진을 서버에 올린다. 연결이 끊기거나 답이 없거나 알 수 없는 답이면 거절한다 */
export async function sendPhoto(
  file: File,
  postId: number | null
): Promise<z.infer<typeof answerSchema>> {
  const body = new FormData();
  body.append('file', file);
  if (postId !== null) body.append('postId', String(postId));

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    sendTimeoutMs + file.size / slowestBytesPerMs
  );
  try {
    const response = await fetch('/admin/posts/images', {
      method: 'POST',
      body,
      signal: controller.signal,
    });
    // Vercel은 4.5MB가 넘는 요청을 우리 코드에 닿기 전에 글자로 거절한다
    if (response.status === 413) {
      return { error: '사진이 4.5MB를 넘어 올리지 못했습니다. 줄여 주세요' };
    }
    return answerSchema.parse(await response.json());
  } finally {
    clearTimeout(timer);
  }
}
