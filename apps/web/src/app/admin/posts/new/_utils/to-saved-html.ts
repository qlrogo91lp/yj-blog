import { getHTMLFromFragment } from '@tiptap/core';
import { Fragment, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { GalleryImage } from './gallery-extension';
import { type Photos, getPhotoSrc } from './photo-state';

/** 저장해도 되는 주소로 바꾼다. 아직 올리지 않은 사진과 이 화면에서만 열리는 임시 주소(blob:)는 null */
function toSavedSrc(
  attrs: Parameters<typeof getPhotoSrc>[0],
  photos: Photos
): string | null {
  const src = getPhotoSrc(attrs, photos);
  return src && !/^\s*blob:/i.test(src) ? src : null;
}

/** 저장할 노드. 저장하지 않을 사진이면 null */
function toSavedNode(
  node: ProseMirrorNode,
  photos: Photos
): ProseMirrorNode | null {
  if (node.type.name === 'image') {
    const src = toSavedSrc(node.attrs, photos);
    if (!src) return null;
    return node.type.create({ ...node.attrs, src, uploadId: null });
  }
  if (node.type.name === 'gallery') {
    const images: GalleryImage[] = node.attrs.images ?? [];
    const saved = images.flatMap(({ uploadId, ...image }) => {
      const src = toSavedSrc({ src: image.src, uploadId }, photos);
      return src ? [{ ...image, src }] : [];
    });
    return saved.length > 0 ? node.type.create({ images: saved }) : null;
  }
  if (node.childCount === 0) return node;

  const children = node.children.map((child) => toSavedNode(child, photos));
  if (children.every((child, i) => child === node.child(i))) return node;
  // 사진만 있던 인용문이나 목록은 빈 문단을 채워야 올바른 본문이다
  return node.type.createAndFill(
    node.attrs,
    Fragment.from(children.filter((child) => child !== null)),
    node.marks
  );
}

/**
 * 편집기의 본문을 저장할 HTML로 바꾼다. 올라간 사진은 그 주소로 적고, 올리는 중이거나 올리지 못한 사진은
 * 뺀다. store에 본문을 넣을 때는 editor.getHTML() 대신 이것을 쓴다.
 */
export function toSavedHtml(doc: ProseMirrorNode, photos: Photos): string {
  const saved = toSavedNode(doc, photos);
  return saved ? getHTMLFromFragment(saved.content, doc.type.schema) : '';
}

/** 본문에 있는, 이 화면에서 넣은 사진. 본문 차례대로 준다 */
export function collectPhotoIds(doc: ProseMirrorNode): string[] {
  const ids = new Set<string>();
  doc.descendants((node) => {
    if (node.type.name === 'image' && node.attrs.uploadId) {
      ids.add(node.attrs.uploadId);
    }
    if (node.type.name === 'gallery') {
      const images: GalleryImage[] = node.attrs.images ?? [];
      images.forEach(({ uploadId }) => uploadId && ids.add(uploadId));
    }
  });
  return [...ids];
}
