import { cn } from '@/lib/utils';
import { PointList } from '../../_components/point-list';
import { WatchFrame, WatchScreen } from '../../_components/watch-frame';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { hanjanScreens, hanjanWatch } from '../_utils/hanjan-content';
import { bodyClassName, markerClassName } from '../_utils/hanjan-styles';

const watchSizes = '(min-width: 1024px) 350px, 250px';

export function WatchArea() {
  return (
    <section
      className={cn(
        wrapClassName,
        'flex flex-col gap-8 pb-18 lg:flex-row-reverse lg:items-center lg:justify-end lg:gap-20 lg:pb-27.5 xl:gap-27.5 xl:pl-20'
      )}
    >
      <div className="lg:max-w-135">
        <h2 className={cn(headingClassName, 'break-keep')}>
          {hanjanWatch.heading}
        </h2>
        <p className={bodyClassName}>{hanjanWatch.body}</p>
        <PointList
          points={hanjanWatch.points}
          markerClassName={markerClassName}
          className="mt-7 break-keep"
        />
      </div>
      <WatchFrame sizes={watchSizes} className="w-62.5 self-center lg:w-87.5">
        <WatchScreen image={hanjanScreens.watch} sizes={watchSizes} />
      </WatchFrame>
    </section>
  );
}
