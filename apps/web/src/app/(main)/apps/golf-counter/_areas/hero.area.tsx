import { cn } from '@/lib/utils';
import { AppDownloadButton } from '../../_components/app-download-button';
import { wrapClassName } from '../../_utils/landing-styles';
import { HeroWatchAction } from '../_actions/hero-watch.action';
import { golfCounterMeta, golfHero } from '../_utils/golf-counter-content';
import { downloadButtonClassName } from '../_utils/golf-styles';

export function HeroArea() {
  const { eyebrow, heading, body, note, label } = golfHero;

  return (
    <section className="golf-hero overflow-hidden">
      <div
        className={cn(
          wrapClassName,
          'pt-9 lg:grid lg:min-h-186 lg:grid-cols-[500fr_620fr] lg:items-center lg:py-10'
        )}
      >
        <div>
          <p className="text-sm font-semibold text-golf-green lg:text-[15px]">
            {eyebrow}
          </p>
          <h1 className="mt-3 mb-4 text-[clamp(38px,11.5vw,45px)] leading-[1.02] font-bold tracking-[-0.035em] text-balance lg:mt-4.5 lg:mb-5.5 lg:text-[56px] xl:text-[70px]">
            {heading}
          </h1>
          <p className="text-[17px] text-pretty text-golf-muted lg:max-w-110 lg:text-xl lg:leading-normal">
            {body}
          </p>
          <AppDownloadButton
            appStoreUrl={golfCounterMeta.appStoreUrl}
            note={note}
            className="mt-5.5 flex flex-col items-start gap-3 lg:mt-8 lg:flex-row lg:items-center lg:gap-4.5"
            buttonClassName={downloadButtonClassName}
            noteClassName="text-[12.5px] text-golf-muted lg:text-sm"
          />
        </div>
        <HeroWatchAction
          label={label}
          className="mx-auto mt-5.5 mb-6.5 w-full max-w-72.5 lg:my-0 lg:max-w-110"
        />
      </div>
    </section>
  );
}
