import { cn } from '@/lib/utils';
import { PhoneGallery } from '../../_components/phone-gallery';
import { PointList } from '../../_components/point-list';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { ralliRecords } from '../_utils/ralli-content';
import { markerClassName } from '../_utils/ralli-styles';

export function RecordsArea() {
  const { heading, points, galleryLabel, screens } = ralliRecords;

  return (
    <section className="overflow-hidden bg-ralli-raised pt-18 lg:pt-27.5">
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
