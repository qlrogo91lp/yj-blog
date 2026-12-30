import { cn } from '@/lib/utils';
import { PhoneGallery } from '../../_components/phone-gallery';
import { PointList } from '../../_components/point-list';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { hanjanRecords } from '../_utils/hanjan-content';
import { markerClassName } from '../_utils/hanjan-styles';

export function RecordsArea() {
  return (
    <section className="overflow-hidden bg-hanjan-raised pt-18 lg:pt-27.5">
      <div
        className={cn(
          wrapClassName,
          'lg:grid lg:grid-cols-[500fr_500fr] lg:items-end lg:gap-12 xl:gap-30'
        )}
      >
        <h2 className={cn(headingClassName, 'break-keep')}>
          {hanjanRecords.heading}
        </h2>
        <PointList
          points={hanjanRecords.points}
          markerClassName={markerClassName}
          className="mt-6 break-keep lg:mt-0"
        />
      </div>
      <PhoneGallery
        label={hanjanRecords.galleryLabel}
        screens={hanjanRecords.screens}
        screenClassName="bg-hanjan-bg"
        frameClassNames={[undefined, 'mt-13 lg:mt-20 xl:mt-17']}
      />
    </section>
  );
}
