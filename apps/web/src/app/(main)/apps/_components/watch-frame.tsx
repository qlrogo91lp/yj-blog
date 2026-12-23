import type { ReactNode } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import type { AppImage } from '../_utils/app-image';

type WatchFrameProps = {
  /** 화면 영역에 들어갈 내용. 보통 `WatchScreen`이다. */
  children: ReactNode;
  /** 틀 위에 겹칠 것 (크라운 등). */
  overlay?: ReactNode;
  className?: string;
  sizes: string;
  /** 첫 화면에 보이는 워치면 켠다. 틀 그림을 바로 받는다. */
  isEager?: boolean;
};

/**
 * 빈 워치 틀에 화면을 넣는다. 안쪽 위치는 모두 틀 크기에 대한 비율이라
 * 폭만 바꾸면 전체가 같이 커지고 작아진다.
 */
export function WatchFrame({
  children,
  overlay,
  className,
  sizes,
  isEager = false,
}: WatchFrameProps) {
  return (
    <div className={cn('relative aspect-422/514 flex-none', className)}>
      <Image
        src="/apps/watch-frame.webp"
        alt=""
        fill
        sizes={sizes}
        loading={isEager ? 'eager' : 'lazy'}
        className="mask-t-from-87% mask-b-from-87%"
      />
      <div className="absolute top-[17.12%] left-[15.64%] isolate h-[65.76%] w-[68.48%] overflow-hidden rounded-[24.2%/20.7%] bg-black">
        {children}
      </div>
      {overlay}
    </div>
  );
}

type WatchScreenProps = {
  image: AppImage;
  sizes: string;
  /** 이미지의 일부만 보일 때 쓴다. */
  clipPath?: string;
  children?: ReactNode;
};

/** 기기 틀 없이 찍은 워치 화면 한 장. 자르지 않고 화면 영역 높이에 맞춘다. */
export function WatchScreen({
  image,
  sizes,
  clipPath,
  children,
}: WatchScreenProps) {
  return (
    <div
      className="relative mx-auto h-full max-w-full"
      style={{ aspectRatio: `${image.width} / ${image.height}`, clipPath }}
    >
      <Image
        src={image.src}
        alt={image.alt}
        fill
        sizes={sizes}
        className="object-contain"
      />
      {children}
    </div>
  );
}
