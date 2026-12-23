import { cn } from '@/lib/utils';
import { PhoneFrame } from '../../_components/phone-frame';
import { PointList } from '../../_components/point-list';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { ShadePoint } from '../_components/shade-point';
import {
  haruchiFitGrid,
  haruchiFitScreens,
} from '../_utils/haruchi-fit-content';
import { bodyClassName, markerClassName } from '../_utils/haruchi-fit-styles';

export function GridArea() {
  return (
    <section
      className={cn(
        wrapClassName,
        'flex flex-col gap-16.5 py-18 lg:flex-row-reverse lg:items-center lg:justify-end lg:gap-20 lg:pt-17.5 lg:pb-30 xl:gap-27.5 xl:pl-20'
      )}
    >
      <div className="lg:max-w-135">
        <h2 className={headingClassName}>{haruchiFitGrid.heading}</h2>
        <p className={bodyClassName}>{haruchiFitGrid.body}</p>
        <PointList
          lead={<ShadePoint label={haruchiFitGrid.shades} />}
          markerClassName={markerClassName}
          points={haruchiFitGrid.points}
          className="mt-7"
        />
      </div>
      <PhoneFrame
        image={haruchiFitScreens.home}
        sizes="(min-width: 1024px) 310px, 250px"
        className="w-62.5 self-center lg:w-77.5"
      />
    </section>
  );
}
