import Image from 'next/image';
import { cn } from '@/lib/utils';
import type { AppImage } from '../_utils/app-image';

type Props = {
  image: AppImage;
  /** 폭은 여기서 정한다. 높이는 비율로 따라온다. */
  className?: string;
  sizes: string;
};

/** 기기 틀 없이 찍은 iPhone 화면을 틀에 넣는다. */
export function PhoneFrame({ image, className, sizes }: Props) {
  return (
    <div
      className={cn(
        'relative aspect-1000/2094 flex-none rounded-[16.5%/7.9%] bg-black shadow-[0_0_0_1.5px_#5d5560,0_24px_60px_rgb(0_0_0/0.28)]',
        className
      )}
    >
      <div className="absolute inset-x-[3.2%] inset-y-[1.53%] overflow-hidden rounded-[14.4%/6.65%]">
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes={sizes}
          className="object-cover object-top"
        />
      </div>
    </div>
  );
}
