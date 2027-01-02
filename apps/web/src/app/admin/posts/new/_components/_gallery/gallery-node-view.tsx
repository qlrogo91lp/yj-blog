'use client';

import { type NodeViewProps, NodeViewWrapper } from '@tiptap/react';
import { cn } from '@/lib/utils';
import { PhotoBadgeAction } from '../../_actions/photo-badge.action';
import { useNewPostStore } from '../../_store';
import type { GalleryImage } from '../../_utils/gallery-extension';
import { PhotoImage } from '../photo-image';
import { GallerySlideToolbar } from './gallery-slide-toolbar';

export function GalleryNodeView({
  editor,
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const images = (node.attrs.images ?? []) as GalleryImage[];

  const photos = useNewPostStore((s) => s.photos);

  const patch = (index: number, next: Partial<GalleryImage>) => {
    updateAttributes({
      images: images.map((image, i) =>
        i === index ? { ...image, ...next } : image
      ),
    });
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    updateAttributes({ images: next });
  };

  const remove = (index: number) => {
    if (images.length <= 1) {
      deleteNode();
      return;
    }
    updateAttributes({ images: images.filter((_, i) => i !== index) });
  };

  return (
    <NodeViewWrapper
      data-gallery=""
      data-drag-handle
      className={cn('my-4', selected && 'ring-2 ring-primary ring-offset-2')}
    >
      {images.map((image, index) => {
        const photo = image.uploadId ? photos[image.uploadId] : undefined;
        const src = photo?.url ?? image.src;
        return (
          <figure key={`${image.uploadId ?? image.src}-${index}`}>
            <div
              data-photo-id={image.uploadId}
              className="relative isolate scroll-mt-28 scroll-mb-18"
            >
              {/* 누르는 순간 뜨는 버튼과 도구가 사진 끌기를 막지 않게, 사진 뒤에 두고 누르는 동안 비켜 준다 */}
              <PhotoImage
                src={src}
                photo={photo}
                alt={image.alt}
                width={image.width}
                height={image.height}
                className="peer"
              />
              <PhotoBadgeAction
                editor={editor}
                src={src}
                uploadId={image.uploadId}
                photo={photo}
                selected={selected}
                onRemove={() => remove(index)}
              />
              {selected && (
                <div className="absolute bottom-2 left-2 z-10 max-w-[calc(100%-1rem)] peer-active:pointer-events-none">
                  <GallerySlideToolbar
                    index={index}
                    total={images.length}
                    caption={image.caption}
                    alt={image.alt}
                    onMove={(to) => move(index, to)}
                    onCaptionChange={(caption) => patch(index, { caption })}
                    onAltChange={(alt) => patch(index, { alt })}
                    onDelete={() => remove(index)}
                  />
                </div>
              )}
            </div>
            {image.caption && <figcaption>{image.caption}</figcaption>}
          </figure>
        );
      })}
    </NodeViewWrapper>
  );
}
