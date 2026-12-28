export type RasterImageType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/gif'
  | 'image/avif';

/**
 * 파일 앞부분으로 이미지 형식을 판별한다. 보낸 쪽이 적은 형식과 확장자는 믿지 않는다.
 * SVG는 스크립트를 담을 수 있어 받지 않으므로 null이다.
 */
export function detectImageType(bytes: Uint8Array): RasterImageType | null {
  const head = String.fromCharCode(...bytes.subarray(0, 12));

  if (head.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (head.startsWith('GIF87a') || head.startsWith('GIF89a')) {
    return 'image/gif';
  }
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return 'image/webp';
  if (['ftypavif', 'ftypavis'].includes(head.slice(4))) return 'image/avif';
  return null;
}
