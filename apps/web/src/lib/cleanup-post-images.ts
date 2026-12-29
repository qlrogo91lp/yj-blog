import { deletePostImages, selectOrphanImages } from '@/db/queries/post-images';
import { deleteR2Objects, r2PublicUrl } from '@/lib/r2';

/**
 * 어느 언어판에서도 더 이상 쓰지 않는 사진을 R2와 post_images에서 정리한다.
 * 어느 언어판이든 **저장이 끝난 뒤에** 부른다. DB에 저장된 내용을 기준으로 고르기 때문이다.
 *
 * 실패는 무시한다. 안 쓰는 파일이 남는 게 저장 실패나 잘못된 삭제보다 낫다.
 */
export async function cleanupOrphanImages(postId: number): Promise<void> {
  // R2 설정이 없는 환경에서는 어떤 파일도 지우지 않는다
  if (!r2PublicUrl) return;

  try {
    const orphans = await selectOrphanImages(postId);
    if (orphans.length === 0) return;

    // R2를 먼저 지운다. 실패하면 기록이 남아 다음 저장 때 다시 지울 수 있다
    await deleteR2Objects(orphans.map(({ key }) => key));
    await deletePostImages(orphans.map(({ id }) => id));
  } catch {
    // 정리 실패는 저장 결과에 영향을 주지 않는다
  }
}
