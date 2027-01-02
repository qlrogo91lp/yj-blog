import { DeleteObjectsCommand, S3Client } from '@aws-sdk/client-s3';

/**
 * Cloudflare R2 클라이언트 (서버 전용).
 * 사진 업로드(관리자, 봇)와 remove-post가 공유한다.
 */
export const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

export const r2Bucket = process.env.R2_BUCKET_NAME!;
export const r2PublicUrl = process.env.R2_PUBLIC_URL ?? '';

/** DeleteObjects가 한 번에 받는 key 수. 넘으면 요청 전체가 거절된다 */
const maxDeleteKeys = 1000;

/** 한 번의 삭제 요청을 기다리는 시간. SDK는 답이 없으면 끝없이 기다린다 */
const deleteTimeoutMs = 10_000;

/**
 * 파일을 지우고, 지우지 못한 key를 돌려준다. 던지지 않는다.
 * R2는 일부만 지우지 못해도 200으로 답하므로 답 안의 Errors까지 본다.
 * 어느 파일인지 알 수 없는 오류가 있으면 묶음 전체를 지우지 못한 것으로 본다.
 */
export async function deleteR2Objects(keys: string[]): Promise<string[]> {
  const failedKeys: string[] = [];
  for (let start = 0; start < keys.length; start += maxDeleteKeys) {
    const chunk = keys.slice(start, start + maxDeleteKeys);
    try {
      const { Errors = [] } = await r2.send(
        new DeleteObjectsCommand({
          Bucket: r2Bucket,
          Delete: { Objects: chunk.map((Key) => ({ Key })) },
        }),
        { abortSignal: AbortSignal.timeout(deleteTimeoutMs) }
      );
      const errorKeys = new Set(Errors.map(({ Key }) => Key));
      const failed = chunk.filter((key) => errorKeys.has(key));
      failedKeys.push(...(failed.length < errorKeys.size ? chunk : failed));
    } catch {
      failedKeys.push(...chunk);
    }
  }
  return failedKeys;
}
