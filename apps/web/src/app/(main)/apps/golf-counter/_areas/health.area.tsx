import { cn } from '@/lib/utils';
import { WatchFrame, WatchScreen } from '../../_components/watch-frame';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { golfHealth, golfScreens } from '../_utils/golf-counter-content';
import { bodyClassName } from '../_utils/golf-styles';

const watchSizes = '(min-width: 1024px) 400px, 280px';

export function HealthArea() {
  return (
    <section
      className={cn(
        wrapClassName,
        'flex flex-col gap-8 py-18 lg:flex-row lg:items-center lg:justify-between lg:py-22.5 xl:pr-22.5'
      )}
    >
      <div className="lg:max-w-150">
        <h2 className={headingClassName}>{golfHealth.heading}</h2>
        <p className={bodyClassName}>{golfHealth.body}</p>
      </div>
      <WatchFrame
        sizes={watchSizes}
        className="w-full max-w-70 self-center lg:w-100 lg:max-w-none"
      >
        <WatchScreen image={golfScreens.watchMetrics} sizes={watchSizes} />
      </WatchFrame>
    </section>
  );
}
