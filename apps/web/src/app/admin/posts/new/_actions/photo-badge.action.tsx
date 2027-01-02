'use client';

import type { Editor } from '@tiptap/core';
import type { Photo } from '../_utils/photo-state';
import { CoverButtonAction } from './cover-button.action';
import { PhotoStatusAction } from './photo-status.action';

type Props = {
  editor: Editor;
  src: string | null;
  uploadId?: string | null;
  photo?: Photo;
  /** 사진을 골랐는지 */
  selected: boolean;
  onRemove: () => void;
};

/** 사진 왼쪽 위의 표시. 올라가는 동안은 상태를, 다 올라가면 대표 버튼을 보여 준다 */
export function PhotoBadgeAction({
  editor,
  src,
  uploadId,
  photo,
  selected,
  onRemove,
}: Props) {
  if (uploadId && photo && (!photo.url || photo.isJustUploaded)) {
    return (
      <PhotoStatusAction
        editor={editor}
        uploadId={uploadId}
        photo={photo}
        onRemove={onRemove}
      />
    );
  }
  if (!src) return null;
  return <CoverButtonAction editor={editor} src={src} selected={selected} />;
}
