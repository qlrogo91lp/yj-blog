import type { ReactNode } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import type { AppImage } from '../_utils/app-image';

type Props = {
  /** 폭은 여기서 정한다. 높이는 비율로 따라온다. */
  className?: string;
  /** 화면보다 짧은 이미지를 쓸 때 아래에 이어질 바탕색 */
  screenClassName?: string;
} & (
  | { image: AppImage; sizes: string; children?: never }
  | { image?: never; sizes?: never; children: ReactNode }
);

/** 기기 틀 없이 찍은 iPhone 화면이나, HTML로 그린 화면을 틀에 넣는다. */
export function PhoneFrame({
  image,
  className,
  sizes,
  screenClassName,
  children,
}: Props) {
  return (
    <div
      className={cn(
        'relative aspect-1000/2094 flex-none rounded-[16.5%/7.9%] bg-black shadow-[0_0_0_1.5px_#5d5560,0_24px_60px_rgb(0_0_0/0.28)]',
        className
      )}
    >
      <div
        className={cn(
          'absolute inset-x-[3.2%] inset-y-[1.53%] overflow-hidden rounded-[14.4%/6.65%]',
          screenClassName
        )}
      >
        {image ? (
          <Image
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            sizes={sizes}
            className="h-auto w-full"
          />
        ) : (
          children
        )}
      </div>
    </div>
  );
}
