/** 올린 사진이 있는 곳. next/image는 여기 사진만 열 수 있다 */
export const assetHostname = 'assets.yjlogs.com';

/** 글 목록과 공유 미리보기에 쓸 수 있는 사진 주소인지 */
export function isAssetUrl(url: string): boolean {
  return url.startsWith(`https://${assetHostname}/`);
}
