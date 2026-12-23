import { cn } from '@/lib/utils';
import { PhoneGallery } from '../../_components/phone-gallery';
import { PointList } from '../../_components/point-list';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { haruchiFitRecords } from '../_utils/haruchi-fit-content';
import { markerClassName } from '../_utils/haruchi-fit-styles';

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
        <PointList
          points={haruchiFitRecords.points}
          markerClassName={markerClassName}
          className="mt-6 lg:mt-0"
        />
      </div>
      <PhoneGallery
        label={haruchiFitRecords.galleryLabel}
        screens={haruchiFitRecords.screens}
        screenClassName="bg-haruchi-bg"
        frameClassNames={[undefined, 'mt-13 lg:mt-20 xl:mt-17']}
      />
    </section>
  );
}
