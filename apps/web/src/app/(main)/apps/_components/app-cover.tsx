import Image from 'next/image';
import { cn } from '@/lib/utils';
import type { AppCover as AppCoverData } from '../_utils/apps-data';
import { CharacterCounterPreview } from './character-counter-preview';
import { PhoneFrame } from './phone-frame';
import { WatchFrame, WatchScreen } from './watch-frame';

type Props = {
  cover: AppCoverData;
};

const boxClassName =
  'relative h-57.5 overflow-hidden transition-[filter] group-hover:brightness-108 lg:h-67.5';
const watchSizes = '(min-width: 1024px) 250px, 215px';

/** 목록 카드 위쪽의 앱 화면 */
export function AppCover({ cover }: Props) {
  if (cover.kind === 'character-counter') {
    return (
      <div className={cn(boxClassName, 'bg-foreground/5')}>
        <CharacterCounterPreview />
      </div>
    );
  }

  if (cover.kind === 'watch') {
    return (
      <div className={cn(boxClassName, cover.className)}>
        <Image
          src={cover.watch.src}
          alt={cover.watch.alt}
          width={cover.watch.width}
          height={cover.watch.height}
          sizes={watchSizes}
          className="mx-auto -mt-4 w-53.75 lg:w-62.5"
        />
      </div>
    );
  }

  return (
    <div className={cn(boxClassName, cover.className)}>
      <div className="relative mx-auto h-full max-w-120">
        <PhoneFrame
          image={cover.phone}
          sizes="(min-width: 1024px) 204px, 162px"
          className="absolute top-6 left-4.5 w-40.5 lg:top-7 lg:left-8 lg:w-51"
        />
        <WatchFrame
          sizes={watchSizes}
          className="absolute -top-0.5 right-0.5 w-48 lg:-top-1.5 lg:right-2.5 lg:w-58"
        >
          <WatchScreen image={cover.watch} sizes={watchSizes} />
        </WatchFrame>
      </div>
    </div>
  );
}
