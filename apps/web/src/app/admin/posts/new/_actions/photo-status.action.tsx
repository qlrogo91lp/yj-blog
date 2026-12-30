'use client';

import type { Editor } from '@tiptap/core';
import { Check, CircleAlert, LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Photo } from '../_utils/photo-state';
import { retryPhoto } from '../_utils/upload-photos';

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
  if (photo.status === 'failed') {
    return (
      <div
        role="alert"
        className={cn(
          boxClassName,
          'flex w-max max-w-[max(11.5rem,calc(100%-1rem))] flex-wrap items-center p-1 max-sm:max-w-46'
        )}
      >
        <span className="text-destructive inline-flex h-10 items-center gap-1.5 px-2 whitespace-nowrap">
          <CircleAlert size={18} />
          올리지 못했습니다
        </span>
        <span className="flex">
          <button
            type="button"
            className={buttonClassName}
            onClick={() => retryPhoto(editor, uploadId)}
          >
            다시 시도
          </button>
          <button
            type="button"
            className={cn(buttonClassName, 'text-destructive')}
            onClick={onRemove}
          >
            지우기
          </button>
        </span>
      </div>
    );
  }

  return (
    <span
      role="status"
      className={cn(
        boxClassName,
        'inline-flex h-10 items-center gap-1.5 px-3 whitespace-nowrap',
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
