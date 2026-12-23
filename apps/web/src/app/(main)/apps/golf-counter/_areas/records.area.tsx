import { cn } from '@/lib/utils';
import { PhoneGallery } from '../../_components/phone-gallery';
import { PointList } from '../../_components/point-list';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { golfRecords } from '../_utils/golf-counter-content';
import { markerClassName } from '../_utils/golf-styles';

export function RecordsArea() {
  const { heading, points, galleryLabel, screens } = golfRecords;

  return (
    <section className="overflow-hidden bg-golf-raised pt-18 lg:pt-27.5">
      <div
        className={cn(
          wrapClassName,
          'lg:grid lg:grid-cols-[560fr_440fr] lg:items-end lg:gap-12 xl:gap-30'
        )}
      >
        <h2 className={headingClassName}>{heading}</h2>
        <PointList
          points={points}
          markerClassName={markerClassName}
          className="mt-6 lg:mt-0"
        />
      </div>
      <PhoneGallery
        label={galleryLabel}
        screens={screens}
        screenClassName="bg-black"
      />
    </section>
  );
}
