'use client';

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronsLeftRight,
  LucideIcon,
  Settings,
  Trash2,
} from 'lucide-react';
import { Label } from '@/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useFollowUpPress } from '../../_hooks/useFollowUpPress';
import type { ImageAlign, ImageSize } from '../../_utils/image-extension';
import { EditorInput } from '../editor-input';

type Props = {
  size: ImageSize;
  align: ImageAlign;
  alt: string;
  onSizeChange: (size: ImageSize) => void;
  onAlignChange: (align: ImageAlign) => void;
  onAltChange: (alt: string) => void;
  onDelete: () => void;
};

// prose.css 에 figure 참조
const sizeOptions: { value: ImageSize; label: string; icon?: LucideIcon }[] = [
  { value: 'small', label: '40%' },
  { value: 'default', label: '기본' },
  { value: 'full', label: '전체 폭', icon: ChevronsLeftRight },
];

const alignOptions: {
  value: ImageAlign;
  label: string;
  icon: LucideIcon;
}[] = [
  { value: 'left', label: '왼쪽 정렬', icon: AlignLeft },
  { value: 'center', label: '가운데 정렬', icon: AlignCenter },
  { value: 'right', label: '오른쪽 정렬', icon: AlignRight },
];

export function ImageToolbar({
  size,
  align,
  alt,
  onSizeChange,
  onAlignChange,
  onAltChange,
  onDelete,
}: Props) {
  const alignDisabled = size !== 'small';
  const isFollowUpPress = useFollowUpPress();

  return (
    <div
      className="flex max-w-[calc(100vw-1rem)] items-center gap-0.5 rounded-md border border-border bg-background p-1 shadow-md"
      role="toolbar"
    >
      {alignOptions.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={align === value}
          disabled={alignDisabled}
          title={
            alignDisabled ? '40% 크기에서만 정렬할 수 있습니다' : undefined
          }
          onClick={() => onAlignChange(value)}
          className={cn(
            'flex size-10 items-center justify-center rounded-md hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer',
            align === value &&
              !alignDisabled &&
              'bg-primary text-primary-foreground hover:bg-primary/90',
            alignDisabled && 'cursor-not-allowed'
          )}
        >
          <Icon size={20} />
        </button>
      ))}

      <div className="mx-0.5 h-5 w-px shrink-0 bg-border sm:mx-1" />

      {sizeOptions.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={size === value}
          onClick={() => onSizeChange(value)}
          className={cn(
            'flex h-10 min-w-10 items-center justify-center rounded-md px-2 text-[15px] whitespace-nowrap hover:bg-accent cursor-pointer',
            size === value &&
              'bg-primary text-primary-foreground hover:bg-primary/90'
          )}
        >
          {Icon ? <Icon size={20} /> : label}
        </button>
      ))}

      <div className="mx-0.5 h-5 w-px shrink-0 bg-border sm:mx-1" />

      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="대체 텍스트 설정"
            className="flex size-10 items-center justify-center rounded-md hover:bg-accent cursor-pointer"
          >
            <Settings size={20} />
          </button>
        </PopoverTrigger>
        <PopoverContent side="bottom" align="center" className="w-72">
          <Label htmlFor="image-alt-input" className="mb-1 block text-xs">
            대체 텍스트 (alt)
          </Label>
          <EditorInput
            id="image-alt-input"
            value={alt}
            onChange={(e) => onAltChange(e.target.value)}
            placeholder="이미지를 설명하는 짧은 문장"
          />
        </PopoverContent>
      </Popover>

      <div className="mx-0.5 h-5 w-px shrink-0 bg-border sm:mx-1" />

      <button
        type="button"
        aria-label="이미지 삭제"
        // 두 번 누르면 이어서 골라진 다음 사진까지 지워진다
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
