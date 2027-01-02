'use client';

import type { CSSProperties } from 'react';
import { type NodeViewProps, NodeViewWrapper } from '@tiptap/react';
import { cn } from '@/lib/utils';
import { PhotoBadgeAction } from '../../_actions/photo-badge.action';
import { useNewPostStore } from '../../_store';
import type { ImageAlign, ImageSize } from '../../_utils/image-extension';
import type { Photo } from '../../_utils/photo-state';
import { PhotoImage } from '../photo-image';

/** 다 올라간 사진이 차지할 폭(prose.css의 단일 이미지 규칙)을 미리 정한다 */
function getFrameWidth({ width, height }: Photo): string {
  return `min(100%, ${width}px, calc(80vh * ${width / height}))`;
}

/**
 * 본문 이미지 NodeView.
 * - 툴바는 여기 두지 않는다 — 에디터 레벨 ImageBubbleMenuAction이 담당(폭·overflow 문제 회피).
 * - <img>가 드래그 핸들: TipTap React NodeView는 [data-drag-handle]에서 시작한 드래그만 노드 이동으로 처리한다.
 */
export function ImageNodeView({
  editor,
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const size = (node.attrs.size as ImageSize) ?? 'default';
  const align = (node.attrs.align as ImageAlign) ?? 'center';
  const uploadId = node.attrs.uploadId as string | null;
  const photo = useNewPostStore((s) =>
    uploadId ? s.photos[uploadId] : undefined
  );
  const src = photo?.url ?? (node.attrs.src as string | null);
  const alt = (node.attrs.alt as string) ?? '';
  const caption = (node.attrs.caption as string) ?? '';

  const isFramed = !!photo?.width;
  const frameStyle: CSSProperties | undefined =
    isFramed && size !== 'full' ? { width: getFrameWidth(photo) } : undefined;

  return (
    <NodeViewWrapper
      as="figure"
      className="relative my-4"
      data-size={size}
      data-align={align}
    >
      {/* 세로 사진은 본문 폭보다 좁으므로, 대표 버튼이 본문 칸이 아니라 사진에 붙게 감싼다 */}
      <div
        data-photo-id={uploadId ?? undefined}
        style={frameStyle}
        className={cn(
          'relative isolate max-w-full scroll-mt-28 scroll-mb-18',
          size === 'full' ? 'w-full' : 'w-fit',
          align !== 'left' && 'ml-auto',
          align !== 'right' && 'mr-auto'
        )}
      >
        <PhotoImage
          src={src}
          photo={photo}
          alt={alt}
          data-size={size}
          data-align={align}
          data-drag-handle
          className={cn(
            'peer cursor-grab active:cursor-grabbing',
            selected && 'ring-2 ring-primary ring-offset-2'
          )}
          style={
            isFramed
              ? { width: '100%', height: 'auto', maxHeight: 'none' }
              : undefined
          }
        />
        <PhotoBadgeAction
          editor={editor}
          src={src}
          uploadId={uploadId}
          photo={photo}
          selected={selected}
          onRemove={deleteNode}
        />
      </div>
      {(selected || caption) && (
        <input
          type="text"
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              e.preventDefault();
              (e.target as HTMLInputElement).blur();
            }
          }}
          placeholder="캡션 추가..."
          className="mt-1.5 w-full border-0 border-b border-muted-foreground/30 bg-transparent px-0 py-0.5 text-sm italic text-muted-foreground placeholder:text-muted-foreground/40 focus:border-primary focus:outline-none focus:ring-0"
        />
      )}
    </NodeViewWrapper>
  );
}
