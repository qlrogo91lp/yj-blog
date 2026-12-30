'use client';

import { type MouseEvent, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { Star, X } from 'lucide-react';
import { isAssetUrl } from '@/lib/asset-url';
import { cn } from '@/lib/utils';
import { CoverConfirmDialog } from '../_components/cover-confirm-dialog';
import { selectLocale, useNewPostStore } from '../_store';
import { hasImage, isSameImage } from '../_utils/has-image';

type Props = {
  editor: Editor;
  src: string;
  /** 사진을 골랐는지. 고르지 않은 사진에는 대표 표시만 보인다 */
  selected: boolean;
};

/** 본문 사진 왼쪽 위에서 대표 사진을 정하고 푼다. 대표 사진은 두 언어가 함께 써서 영어판에서는 바꿀 수 없다 */
export function CoverButtonAction({ editor, src, selected }: Props) {
  const isCover = useNewPostStore(
    (s) => !!s.thumbnailUrl && isSameImage(s.thumbnailUrl, src)
  );
  const isReadOnly = useNewPostStore((s) => selectLocale(s) === 'en');
  const setThumbnailUrl = useNewPostStore((s) => s.setThumbnailUrl);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const canChange = selected && !isReadOnly;
  if (!isCover && !(canChange && isAssetUrl(src))) return null;

  const className = cn(
    'absolute top-2 left-2 z-10 inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-[15px] font-medium whitespace-nowrap shadow-md [&_svg]:pointer-events-none',
    isCover
      ? 'border-transparent bg-primary text-primary-foreground'
      : 'border-border bg-background hover:bg-accent'
  );
  const label = (
    <>
      <Star size={18} className={cn(isCover && 'fill-current')} />
      대표
    </>
  );

  // 표시를 잡고 끌어도 사진이 끌리게 한다
  if (!canChange) {
    return (
      <span className={cn(className, 'pointer-events-none')}>{label}</span>
    );
  }

  const handleClick = (e: MouseEvent) => {
    // 두 번 누르기의 첫 번째는 사진을 고르고, 두 번째가 그 자리에 뜬 이 버튼에 온다
    if (e.detail > 1) return;
    if (isCover) {
      setThumbnailUrl(null);
      return;
    }
    const { thumbnailUrl } = useNewPostStore.getState();
    if (thumbnailUrl && !hasImage(editor.state.doc, thumbnailUrl)) {
      setIsConfirmOpen(true);
      return;
    }
    setThumbnailUrl(src);
  };

  return (
    <>
      <button
        type="button"
        aria-label={isCover ? '대표 사진 해제' : '대표 사진으로 정하기'}
        onClick={handleClick}
        // 고르지 않은 사진을 누르는 순간 이 버튼이 떠서, 그대로 끌면 사진 대신 버튼이 잡힌다
        className={cn(
          className,
          'cursor-pointer peer-active:pointer-events-none'
        )}
      >
        {label}
        {isCover && <X size={16} className="-mr-1" />}
      </button>
      <CoverConfirmDialog
        kind="replace"
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        onConfirm={() => setThumbnailUrl(src)}
      />
    </>
  );
}
