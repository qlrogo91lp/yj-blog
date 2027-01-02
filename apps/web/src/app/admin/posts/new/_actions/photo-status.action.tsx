'use client';

import type { Editor } from '@tiptap/core';
import { Check, CircleAlert, LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFollowUpPress } from '../_hooks/useFollowUpPress';
import type { Photo } from '../_utils/photo-state';
import { focusEditor, retryPhoto } from '../_utils/upload-photos';

type Props = {
  editor: Editor;
  uploadId: string;
  photo: Photo;
  onRemove: () => void;
};

const boxClassName =
  'absolute top-2 left-2 z-10 rounded-md border border-border bg-background text-[15px] font-medium shadow-md';
const buttonClassName =
  'inline-flex h-10 cursor-pointer items-center rounded-md px-3 text-[15px] font-medium whitespace-nowrap hover:bg-accent';

/** "대표"가 뜨는 자리에서 사진이 올라가는 상태를 알린다. 다 올라가고 1초가 지나면 대표 버튼에 자리를 준다 */
export function PhotoStatusAction({
  editor,
  uploadId,
  photo,
  onRemove,
}: Props) {
  const isFollowUpPress = useFollowUpPress();

  if (photo.status === 'failed') {
    // 누르면 버튼이 사라지므로 포커스를 본문으로 돌려준다
    return (
      <div
        role="alert"
        className={cn(
          boxClassName,
          'flex w-max max-w-[max(11.5rem,calc(100%-1rem))] flex-wrap items-center p-1 max-sm:max-w-46',
          // 묶음에서는 옆 사진의 표시를 가리지 않게 사진 폭 안에서 접는다
          'in-data-gallery:max-w-[min(11.5rem,calc(100%-1rem))]! sm:in-data-gallery:max-w-[calc(100%-1rem)]!'
        )}
      >
        <span className="text-destructive inline-flex min-h-10 items-center gap-1.5 px-2 break-keep">
          <CircleAlert size={18} className="shrink-0" />
          올리지 못했습니다
        </span>
        <span className="flex flex-wrap">
          <button
            type="button"
            className={buttonClassName}
            onClick={() => {
              retryPhoto(editor, uploadId);
              focusEditor(editor);
            }}
          >
            다시 시도
          </button>
          <button
            type="button"
            className={cn(buttonClassName, 'text-destructive')}
            onClick={(e) => {
              // 묶음에서 두 번 누르면 그 자리로 온 다음 사진까지 지워진다
              if (isFollowUpPress(e)) return;
              onRemove();
              focusEditor(editor);
            }}
          >
            지우기
          </button>
        </span>
      </div>
    );
  }

  // 표시를 잡고 끌어도 사진이 끌리게 한다
  return (
    <span
      role="status"
      className={cn(
        boxClassName,
        'pointer-events-none inline-flex h-10 items-center gap-1.5 px-3 whitespace-nowrap',
        photo.status === 'waiting' && 'text-muted-foreground'
      )}
    >
      {photo.status === 'waiting' && '대기 중'}
      {photo.status === 'uploading' && (
        <>
          <LoaderCircle
            size={18}
            className="animate-spin motion-reduce:animate-none"
          />
          올리는 중
        </>
      )}
      {photo.status === 'uploaded' && (
        <>
          <Check size={18} />
          올렸습니다
        </>
      )}
    </span>
  );
}
