import { cn } from '@/lib/utils';
import { PhoneFrame } from '../../_components/phone-frame';
import { PointList } from '../_components/point-list';
import { haruchiFitRecords } from '../_utils/haruchi-fit-content';
import { headingClassName, wrapClassName } from '../_utils/haruchi-fit-styles';

export function RecordsArea() {
  const [firstLine, secondLine] = haruchiFitRecords.heading;

  return (
    <section className="overflow-hidden bg-haruchi-raised pt-18 lg:pt-27.5">
      <div
        className={cn(
          wrapClassName,
          'lg:grid lg:grid-cols-[560fr_440fr] lg:items-end lg:gap-12 xl:gap-30'
        )}
      >
        <h2 className={headingClassName}>
          <span className="sm:whitespace-nowrap">{firstLine}</span> {secondLine}
        </h2>
        <PointList points={haruchiFitRecords.points} className="mt-6 lg:mt-0" />
      </div>
      <div
        role="region"
        aria-label={haruchiFitRecords.galleryLabel}
        tabIndex={0}
        className="mt-9 flex h-102.5 items-start snap-x snap-mandatory [scrollbar-width:none] gap-4.5 overflow-x-auto overflow-y-hidden px-5 pt-1 lg:mt-20 lg:h-130 lg:justify-center lg:gap-10 xl:gap-17.5"
      >
        {haruchiFitRecords.screens.map((image, index) => (
          <PhoneFrame
            key={image.src}
            image={image}
            sizes="(min-width: 1024px) 300px, 236px"
            className={cn(
              'w-59 snap-center lg:w-72 xl:w-75',
              // 가운데 폰은 조금 내려 기록 상세 맨 아래의 Delete 버튼이 잘리게 한다
              index === 1 && 'mt-13 lg:mt-20 xl:mt-17'
            )}
          />
        ))}
      </div>
    </section>
  );
}
