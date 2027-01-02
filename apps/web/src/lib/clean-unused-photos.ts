import { after } from 'next/server';
import {
  deleteImageRecords,
  selectUnusedImages,
} from '@/db/queries/post-images';
import { deleteR2Objects } from '@/lib/r2';
import {
  revalidatePostCaches,
  revalidatePostCachesAgain,
} from '@/lib/revalidate-posts';

const logPrefix = '[clean-photos]';

/**
 * 글이나 영어판을 공개하거나, 공개된 것을 직접 저장한 뒤 부른다.
 * 캐시를 비우고, 응답을 보낸 뒤 어느 글에서도 쓰지 않는 사진을 지운다.
 */
export function revalidateShownPost(): void {
  revalidatePostCaches();
  after(cleanUnusedPhotos);
}

/**
 * 안 쓰는 사진의 파일과 기록을 지운다. 글은 이미 저장됐으므로 실패해도 로그만 남긴다.
 *
 * 먼저 찾고, 기다렸다가 캐시를 비운 뒤 지운다. 지우는 사진은 캐시를 비우기 한참 전부터 안 쓰던 것이라
 * 공개 화면의 캐시에 남지 않는다. 기다리는 사이 어느 글이 다시 쓸 수 있으므로 지우기 직전에 또 확인한다.
 */
async function cleanUnusedPhotos(): Promise<void> {
  try {
    const candidates = await selectUnusedImages().catch((error: unknown) => {
      console.error(logPrefix, '안 쓰는 사진을 찾지 못했습니다', error);
      return [];
    });
    await revalidatePostCachesAgain();
    if (candidates.length === 0) return;

    const images = await selectUnusedImages(candidates.map(({ id }) => id));
    if (images.length === 0) return;

    const failedKeys = new Set(
      await deleteR2Objects(images.map(({ key }) => key))
    );
    // 지우지 못한 파일은 기록을 남겨 다음 발행 때 다시 지운다
    const deleted = images.filter(({ key }) => !failedKeys.has(key));
    console.info(
      logPrefix,
      `안 쓰는 사진 ${deleted.length}장을 지웠고 ${failedKeys.size}장은 지우지 못했습니다`,
      { deleted: deleted.map(({ key }) => key), failed: [...failedKeys] }
    );
    if (deleted.length > 0) {
      await deleteImageRecords(deleted.map(({ id }) => id));
    }
  } catch (error) {
    console.error(logPrefix, '안 쓰는 사진을 지우다 멈췄습니다', error);
  }
}
