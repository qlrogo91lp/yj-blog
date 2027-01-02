import type { Editor } from '@tiptap/core';
import { useNewPostStore } from '../_store';
import type { GalleryImage } from './gallery-extension';
import { getPhotoSrc } from './photo-state';

/** 한글 파일 이름을 그대로 쓴 주소와 %EC…로 바꿔 쓴 주소를 같은 표기로 맞춘다. 비교할 때만 쓴다 */
function toComparable(src: string): string {
  try {
    return new URL(src, 'https://relative.invalid').href;
  } catch {
    return src;
  }
}

/** 표기만 다른 같은 사진인지 */
export function isSameImage(a: string, b: string): boolean {
  return a === b || toComparable(a) === toComparable(b);
}

/** 본문에 그 사진이 있는지. 단일 사진과 사진 묶음을 모두 본다 */
export function hasImage(doc: Editor['state']['doc'], src: string): boolean {
  const { photos } = useNewPostStore.getState();
  let isFound = false;
  doc.descendants((node) => {
    if (isFound) return false;
    if (node.type.name === 'image') {
      isFound = isSameImage(getPhotoSrc(node.attrs, photos) ?? '', src);
    }
    if (node.type.name === 'gallery') {
      const images: GalleryImage[] = node.attrs.images ?? [];
      isFound = images.some((image) =>
        isSameImage(getPhotoSrc(image, photos) ?? '', src)
      );
    }
  });
  return isFound;
}
