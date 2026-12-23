import { cn } from '@/lib/utils';
import { WatchFrame, WatchScreen } from '../../_components/watch-frame';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { ralliHealth, ralliScreens } from '../_utils/ralli-content';
import { bodyClassName } from '../_utils/ralli-styles';

const watchSizes = '(min-width: 1024px) 350px, 250px';

export function HealthArea() {
  return (
    <section
      className={cn(
        wrapClassName,
        'flex flex-col gap-8 py-18 lg:flex-row lg:items-center lg:justify-between lg:py-22.5 xl:pr-22.5'
      )}
    >
      <div className="lg:max-w-150">
        <h2 className={headingClassName}>{ralliHealth.heading}</h2>
        <p className={bodyClassName}>{ralliHealth.body}</p>
      </div>
      <WatchFrame sizes={watchSizes} className="w-62.5 self-center lg:w-87.5">
        <WatchScreen image={ralliScreens.watchMetrics} sizes={watchSizes} />
      </WatchFrame>
    </section>
  );
}
