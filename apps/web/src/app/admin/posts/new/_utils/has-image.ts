import type { Editor } from '@tiptap/core';
import { useNewPostStore } from '../_store';
import type { GalleryImage } from './gallery-extension';
import { getPhotoSrc } from './photo-state';

/** 본문에 그 사진이 있는지. 단일 사진과 사진 묶음을 모두 본다 */
export function hasImage(doc: Editor['state']['doc'], src: string): boolean {
  const { photos } = useNewPostStore.getState();
  let isFound = false;
  doc.descendants((node) => {
    if (isFound) return false;
    if (node.type.name === 'image') {
      isFound = getPhotoSrc(node.attrs, photos) === src;
    }
    if (node.type.name === 'gallery') {
      const images: GalleryImage[] = node.attrs.images ?? [];
      isFound = images.some((image) => getPhotoSrc(image, photos) === src);
    }
  });
  return isFound;
}
