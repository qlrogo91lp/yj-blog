'use client';

import { type CSSProperties, type ComponentProps, useState } from 'react';
import { cn } from '@/lib/utils';
import type { Photo } from '../_utils/photo-state';

type Props = Omit<ComponentProps<'img'>, 'src' | 'width' | 'height'> & {
  /** 저장된 사진의 주소. 이 화면에서 넣은 사진이면 photo가 우선한다 */
  src: string | null;
  photo?: Photo;
  width?: number;
  height?: number;
};

/**
 * 편집기 안의 사진. 이 화면에서 넣은 사진은 새 주소를 다 받을 때까지 붙여넣은 사진을 보여 주고,
 * 크기를 고정해 아래 글이 움직이지 않게 한다.
 */
export function PhotoImage({
  src,
  photo,
  width,
  height,
  alt,
  className,
  style,
  ...props
}: Props) {
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const shownSrc = photo
    ? photo.isRemoteReady
      ? photo.url
      : photo.previewUrl
    : src;
  const shownStyle: CSSProperties | undefined = photo?.width
    ? { aspectRatio: `${photo.width} / ${photo.height}`, ...style }
    : style;

  if (photo && brokenSrc === shownSrc) {
    return (
      <div
        role="img"
        aria-label={alt || '보여 줄 수 없는 사진'}
        className={cn('bg-muted rounded-(--radius-image)', className)}
        style={shownStyle}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...props}
      src={shownSrc ?? undefined}
      alt={alt}
      width={width || undefined}
      height={height || undefined}
      onError={() => setBrokenSrc(shownSrc)}
      className={cn(photo?.status === 'failed' && 'opacity-40', className)}
      style={shownStyle}
    />
  );
}
