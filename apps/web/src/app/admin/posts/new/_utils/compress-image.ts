import { isHeic } from './open-photo';

const maxEdgePx = 1600;
const quality = 0.85;
const compressibleTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const extensions: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

type Size = { width: number; height: number };

export function isCompressible(file: File): boolean {
  return compressibleTypes.has(file.type) || isHeic(file);
}

/**
 * 원본 크기로 올라갈 사진의 크기를 구한다. 화면이 처음부터 끝난 뒤와 같은 자리를 잡는 데 쓴다.
 * 줄인 결과가 더 커서 원본을 올려도 가로세로 비율은 같다.
 */
export function getUploadSize(file: File, { width, height }: Size): Size {
  const longEdge = Math.max(width, height);
  if (!isCompressible(file) || longEdge <= maxEdgePx) return { width, height };
  const scale = maxEdgePx / longEdge;
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** 만들 형식. 브라우저가 만들지 못하면 다음 것을 쓴다 (Safari는 WebP를 만들지 못한다) */
function getOutputTypes(file: File): string[] {
  if (isHeic(file)) return ['image/jpeg'];
  // PNG와 WebP는 투명할 수 있어 JPG로 바꾸지 않는다
  return [
    'image/webp',
    file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png',
  ];
}

async function convert(file: File): Promise<File | null> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = getUploadSize(file, bitmap);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const baseName = file.name.replace(/\.[^.]+$/, '');
  for (const type of getOutputTypes(file)) {
    const blob = await toBlob(canvas, type);
    // 만들지 못하는 형식을 부탁하면 브라우저는 PNG를 준다
    if (blob?.type === type) {
      return new File([blob], `${baseName}.${extensions[type]}`, { type });
    }
  }
  return null;
}

/**
 * 업로드 전 클라이언트 압축: 긴 변 1600px, webp 0.85.
 * - gif(애니메이션)·svg·avif는 건드리지 않는다.
 * - 실패하거나 결과가 원본보다 크면 원본을 그대로 쓴다.
 * - HEIC는 Chrome에서 보이지 않으므로 늘 JPG로 바꾸고, 바꾸지 못하면 거절한다.
 */
export async function compressImage(file: File): Promise<File> {
  if (!isCompressible(file)) return file;

  const converted = await convert(file).catch(() => null);
  if (isHeic(file)) {
    if (!converted) throw new Error('HEIC 사진을 JPG로 바꾸지 못했습니다');
    return converted;
  }
  return converted && converted.size < file.size ? converted : file;
}
