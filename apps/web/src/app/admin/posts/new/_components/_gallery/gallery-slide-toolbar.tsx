'use client';

import { ArrowLeft, ArrowRight, Settings, Trash2 } from 'lucide-react';
import { Label } from '@/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useFollowUpPress } from '../../_hooks/useFollowUpPress';
import { EditorInput } from '../editor-input';

type Props = {
  index: number;
  total: number;
  caption: string;
  alt: string;
  onMove: (to: number) => void;
  onCaptionChange: (caption: string) => void;
  onAltChange: (alt: string) => void;
  onDelete: () => void;
};

export function GallerySlideToolbar({
  index,
  total,
  caption,
  alt,
  onMove,
  onCaptionChange,
  onAltChange,
  onDelete,
}: Props) {
  const isFollowUpPress = useFollowUpPress();

  return (
    <div
      className="flex flex-wrap items-center gap-0.5 rounded-md border border-border bg-background p-1 shadow-md"
      role="toolbar"
    >
      <button
        type="button"
        aria-label="왼쪽으로 이동"
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
        className="flex size-10 items-center justify-center rounded-md hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
      >
        <ArrowLeft size={20} />
      </button>
      <button
        type="button"
        aria-label="오른쪽으로 이동"
        disabled={index === total - 1}
        onClick={() => onMove(index + 1)}
        className="flex size-10 items-center justify-center rounded-md hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
      >
        <ArrowRight size={20} />
      </button>

      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="캡션과 대체 텍스트 설정"
            className="flex size-10 items-center justify-center rounded-md hover:bg-accent cursor-pointer"
          >
            <Settings size={20} />
          </button>
        </PopoverTrigger>
        <PopoverContent side="bottom" align="center" className="w-72">
          <Label
            htmlFor={`gallery-caption-${index}`}
            className="mb-1 block text-xs"
          >
            캡션
          </Label>
          <EditorInput
            id={`gallery-caption-${index}`}
            value={caption}
            onChange={(e) => onCaptionChange(e.target.value)}
            placeholder="사진 아래에 붙는 설명"
          />
          <Label
            htmlFor={`gallery-alt-${index}`}
            className="mt-3 mb-1 block text-xs"
          >
            대체 텍스트 (alt)
          </Label>
          <EditorInput
            id={`gallery-alt-${index}`}
            value={alt}
            onChange={(e) => onAltChange(e.target.value)}
            placeholder="이미지를 설명하는 짧은 문장"
          />
        </PopoverContent>
      </Popover>

      <button
        type="button"
        aria-label="슬라이드 삭제"
        // 두 번 누르기의 두 번째가 그 자리에 뜬 이 버튼에 와도 지우지 않는다
        onClick={(e) => {
          if (isFollowUpPress(e)) return;
          onDelete();
        }}
        className="flex size-10 items-center justify-center rounded-md text-destructive hover:bg-destructive/10 cursor-pointer"
      >
        <Trash2 size={20} />
      </button>
    </div>
  );
}
