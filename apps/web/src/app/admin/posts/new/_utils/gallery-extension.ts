import { Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { GalleryNodeView } from '../_components/_gallery/gallery-node-view';
import { useNewPostStore } from '../_store';
import { parseUploadId } from './image-extension';
import { getPhotoSrc } from './photo-state';

export type GalleryImage = {
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  /** 이 화면에서 넣은 사진이면 그 상태를 찾는 값. 저장할 때는 뺀다 */
  uploadId?: string;
};

function toNumber(value: string | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseFigures(el: HTMLElement): GalleryImage[] {
  return Array.from(el.querySelectorAll('figure')).flatMap((figure) => {
    const img = figure.querySelector('img');
    if (!img) return [];
    const uploadId = parseUploadId(img);
    if (!uploadId && !img.hasAttribute('src')) return [];
    return [
      {
        src: img.getAttribute('src') ?? '',
        alt: img.getAttribute('alt') ?? '',
        caption: figure.querySelector('figcaption')?.textContent ?? '',
        width: toNumber(img.getAttribute('width')),
        height: toNumber(img.getAttribute('height')),
        ...(uploadId ? { uploadId } : {}),
      },
    ];
  });
}

export const Gallery = Node.create({
  name: 'gallery',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      images: {
        default: [] as GalleryImage[],
        parseHTML: (el) => parseFigures(el as HTMLElement),
        renderHTML: () => ({}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-gallery]' }];
  },

  renderHTML({ node }) {
    const images = (node.attrs.images ?? []) as GalleryImage[];
    const { photos } = useNewPostStore.getState();
    return [
      'div',
      { 'data-gallery': '' },
      ...images.map((image) => {
        const img = [
          'img',
          {
            src: getPhotoSrc(image, photos),
            ...(image.uploadId ? { 'data-upload-id': image.uploadId } : {}),
            alt: image.alt,
            ...(image.width ? { width: String(image.width) } : {}),
            ...(image.height ? { height: String(image.height) } : {}),
          },
        ];
        return image.caption
          ? ['figure', {}, img, ['figcaption', {}, image.caption]]
          : ['figure', {}, img];
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(GalleryNodeView);
  },
});
