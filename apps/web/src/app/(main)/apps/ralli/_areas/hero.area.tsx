import { cn } from '@/lib/utils';
import { AppDownloadButton } from '../../_components/app-download-button';
import { wrapClassName } from '../../_utils/landing-styles';
import { HeroWatchAction } from '../_actions/hero-watch.action';
import { RalliCourtSvg } from '../_components/ralli-court-svg';
import { ralliHero, ralliMeta } from '../_utils/ralli-content';
import { downloadButtonClassName } from '../_utils/ralli-styles';

export function HeroArea() {
  const { eyebrow, heading, body, note, label } = ralliHero;

  return (
    <section className="ralli-hero relative overflow-hidden">
      <RalliCourtSvg className="ralli-court pointer-events-none absolute -bottom-15.5 left-[calc(50%-320px)] w-160 max-w-none lg:-top-15 lg:bottom-auto lg:left-[calc(50%-295px)] lg:w-295" />
      <div
        className={cn(
          wrapClassName,
          'relative pt-9 lg:grid lg:min-h-186 lg:grid-cols-2 lg:items-center lg:py-10'
        )}
      >
        <div>
          <p className="text-sm font-semibold text-ralli-lime lg:text-[15px]">
            {eyebrow}
          </p>
          <h1 className="mt-3 mb-4 text-[clamp(38px,11.5vw,45px)] leading-[1.02] font-bold tracking-[-0.035em] text-balance lg:mt-4.5 lg:mb-5.5 lg:text-[56px] xl:text-[70px]">
            {heading}
          </h1>
          <p className="text-[17px] text-pretty text-ralli-muted lg:max-w-117.5 lg:text-xl lg:leading-normal">
            {body}
          </p>
          <AppDownloadButton
            appStoreUrl={ralliMeta.appStoreUrl}
            note={note}
            className="mt-5.5 flex flex-col items-start gap-3 lg:mt-8 lg:flex-row lg:items-center lg:gap-4.5"
            buttonClassName={downloadButtonClassName}
            noteClassName="text-[12.5px] text-ralli-muted lg:text-sm"
          />
        </div>
        <HeroWatchAction
          label={label}
          className="mx-auto mt-6.5 mb-6 w-67.5 lg:my-0 lg:w-107.5"
        />
      </div>
    </section>
  );
}
