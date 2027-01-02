import { Image } from '@tiptap/extension-image';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { ImageNodeView } from '../_components/_image-block/image-node-view';
import { useNewPostStore } from '../_store';
import { getPhotoSrc } from './photo-state';

export type ImageSize = 'small' | 'default' | 'full';
export type ImageAlign = 'left' | 'center' | 'right';

function isImageSize(v: string | null): v is ImageSize {
  return v === 'small' || v === 'default' || v === 'full';
}

function isImageAlign(v: string | null): v is ImageAlign {
  return v === 'left' || v === 'center' || v === 'right';
}

/** 복사한 HTML에 적힌 uploadId. 이 화면에서 넣은 사진일 때만 쓴다 */
export function parseUploadId(el: Element): string | null {
  const id = el.getAttribute('data-upload-id');
  return id && useNewPostStore.getState().photos[id] ? id : null;
}

export const ImageBlock = Image.extend({
  draggable: true,

  parseHTML() {
    return [
      ...(this.parent?.() ?? []),
      // 올리는 중인 사진을 잘라내 옮길 때. 저장된 본문에는 없다
      {
        tag: 'img[data-upload-id]:not([src])',
        getAttrs: (el) => (parseUploadId(el) ? null : false),
      },
    ];
  },

  addAttributes() {
    return {
      ...this.parent?.(),
      src: {
        default: null,
        renderHTML: (attrs) => {
          const src = getPhotoSrc(attrs, useNewPostStore.getState().photos);
          return src ? { src } : {};
        },
      },
      /** 이 화면에서 넣은 사진의 상태를 찾는 값. 저장할 때는 뺀다 */
      uploadId: {
        default: null as string | null,
        parseHTML: parseUploadId,
        renderHTML: (attrs) =>
          attrs.uploadId ? { 'data-upload-id': attrs.uploadId } : {},
      },
      size: {
        default: 'default' as ImageSize,
        parseHTML: (el) => {
          const v = el.getAttribute('data-size');
          return isImageSize(v) ? v : 'default';
        },
        renderHTML: (attrs) => ({ 'data-size': attrs.size ?? 'default' }),
      },
      align: {
        default: 'center' as ImageAlign,
        parseHTML: (el) => {
          const v = el.getAttribute('data-align');
          return isImageAlign(v) ? v : 'center';
        },
        renderHTML: (attrs) => ({ 'data-align': attrs.align ?? 'center' }),
      },
      caption: {
        default: '' as string,
        parseHTML: (el) => el.getAttribute('data-caption') ?? '',
        renderHTML: (attrs) => {
          if (!attrs.caption) return {};
          return { 'data-caption': attrs.caption };
        },
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },
});
