import type { Editor } from '@tiptap/core';
import type { GalleryImage } from './gallery-extension';

/** 본문에 그 사진이 있는지. 단일 사진과 사진 묶음을 모두 본다 */
export function hasImage(doc: Editor['state']['doc'], src: string): boolean {
  let isFound = false;
  doc.descendants((node) => {
    if (isFound) return false;
    if (node.type.name === 'image') isFound = node.attrs.src === src;
    if (node.type.name === 'gallery') {
      const images: GalleryImage[] = node.attrs.images ?? [];
      isFound = images.some((image) => image.src === src);
    }
  });
  return isFound;
}
