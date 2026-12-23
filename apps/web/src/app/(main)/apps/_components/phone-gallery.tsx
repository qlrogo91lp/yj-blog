import { cn } from '@/lib/utils';
import type { AppImage } from '../_utils/app-image';
import { PhoneFrame } from './phone-frame';

type Props = {
  label: string;
  screens: AppImage[];
  /** 화면보다 짧은 이미지 아래에 이어질 바탕색 */
  screenClassName?: string;
  /** 폰마다 따로 줄 모양. `screens`와 순서가 같다. */
  frameClassNames?: (string | undefined)[];
};

/** iPhone 화면 세 대. 좁은 화면에서는 옆으로 밀어 본다. */
export function PhoneGallery({
  label,
  screens,
  screenClassName,
  frameClassNames,
}: Props) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="mt-9 flex h-102.5 items-start snap-x snap-mandatory [scrollbar-width:none] gap-4.5 overflow-x-auto overflow-y-hidden px-5 pt-1 lg:mt-20 lg:h-130 lg:justify-center lg:gap-10 xl:gap-17.5"
    >
      {screens.map((image, index) => (
        <PhoneFrame
          key={image.src}
          image={image}
          sizes="(min-width: 1024px) 300px, 236px"
          screenClassName={screenClassName}
          className={cn(
            'w-59 snap-center lg:w-72 xl:w-75',
            frameClassNames?.[index]
          )}
        />
      ))}
    </div>
  );
}
